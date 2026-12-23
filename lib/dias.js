/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — o motor do modo em dias.

   O mesmo TTX espalhado por N dias virtuais da história, jogados em pelo
   menos M dias reais. Cada grupo avança no seu ritmo:
     • por dia real, cada grupo pode chegar até ⌈N ÷ M⌉ dias virtuais
       (contados a partir da abertura do calendário, à meia-noite do fuso);
     • o controlador abre, pausa, libera mais dias (todos ou um grupo) e
       devolve um grupo ao dia anterior;
     • o grupo conclui o dia quando respondeu: uma contribuição em cada
       pergunta (dia de cenário ou hotwash) ou um registo (dia de tarefa);
     • ao concluir um dia de cenário, o grupo passa a ver as ações esperadas.

   Estado em reg.sala.estado.dias:
     { aberto_em, pausado_em, extra, extra_grupos: {grupo: n},
       grupos: { grupo: { concluidos: { dia: {em, por} } } } }
   ========================================================================== */
'use strict';
const { __ } = require('./idioma');
const T = require('./territorio');
const M = require('./modelos');
const { idCurto, agoraISO } = require('./armazenamento');

const SALA = __('Sala');
function erro(status, msg) { return Object.assign(new Error(msg), { status }); }

function ativo(reg) { return !!(reg.conteudo.formato && reg.conteudo.formato.modo === 'dias'); }
function total(reg) { return T.diasTotal(reg.conteudo); }
function porDia(reg) {
  const f = reg.conteudo.formato || {};
  return Math.max(1, Math.ceil(total(reg) / Math.max(1, +f.dias_reais_min || 1)));
}
function fuso(reg) { return (reg.conteudo.formato && reg.conteudo.formato.fuso) || 'America/Sao_Paulo'; }
function estado(reg) {
  const e = reg.sala.estado;
  if (!e.dias || typeof e.dias !== 'object') e.dias = {};
  const d = e.dias;
  d.aberto_em = d.aberto_em || '';
  d.pausado_em = d.pausado_em || '';
  d.extra = +d.extra || 0;
  d.extra_grupos = d.extra_grupos || {};
  d.grupos = d.grupos || {};
  return d;
}

/* ---------------- tempo real (no fuso do simulado) ---------------- */
function partes(ms, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const o = {};
  f.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
  return { data: o.year + '-' + o.month + '-' + o.day, h: +o.hour % 24, m: +o.minute, s: +o.second };
}
function dataLocal(ms, tz) { try { return partes(ms, tz).data; } catch (e) { return new Date(ms).toISOString().slice(0, 10); } }
function diasEntre(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
/** Dia real do calendário: 1 no dia da abertura (0 se não abriu). Parado enquanto está pausado. */
function diaReal(reg, agora) {
  const d = estado(reg);
  if (!d.aberto_em) return 0;
  const fim = d.pausado_em ? Date.parse(d.pausado_em) : agora;
  return Math.max(1, diasEntre(dataLocal(Date.parse(d.aberto_em), fuso(reg)), dataLocal(fim, fuso(reg))) + 1);
}
function proximaMeiaNoite(reg, agora) {
  try {
    const p = partes(agora, fuso(reg));
    return agora + ((24 * 3600) - (p.h * 3600 + p.m * 60 + p.s)) * 1000;
  } catch (e) { return agora + 864e5; }
}

/* ---------------- grupos e progresso ---------------- */
function grupos(reg) {
  const g = (reg.conteudo.grupos || []).map(x => x.nome).filter(Boolean);
  return g.length ? g : [SALA];
}
function grupoDe(reg, p) {
  const g = grupos(reg);
  return p && g.indexOf(p.grupo) >= 0 ? p.grupo : g[0];
}
function limite(reg, grupo, agora) {
  const d = estado(reg);
  if (!d.aberto_em) return 0;
  return Math.min(total(reg), porDia(reg) * diaReal(reg, agora || Date.now()) + d.extra + (+d.extra_grupos[grupo] || 0));
}
function progresso(reg, grupo) {
  const g = estado(reg).grupos[grupo] || { concluidos: {} };
  const dias = Object.keys(g.concluidos || {}).map(Number).filter(n => n > 0);
  const ultimo = dias.length ? Math.max.apply(null, dias) : 0;
  const n = total(reg);
  return { ultimo, proximo: Math.min(n, ultimo + 1), terminou: ultimo >= n, concluidos: g.concluidos || {} };
}
function cenarioDoDia(reg, dia) {
  return (reg.conteudo.cenarios || []).findIndex(c => +c.dia === +dia);
}
function contribsDoGrupo(reg, grupo, dia) {
  return reg.sala.contribuicoes.filter(k => k.grupo === grupo && (dia == null || +k.dia === +dia) && k.dia);
}
/** O que falta para concluir o dia. */
function requisitos(reg, grupo, dia) {
  const c = reg.conteudo, n = total(reg);
  const ks = contribsDoGrupo(reg, grupo, dia);
  const ci = cenarioDoDia(reg, dia);
  const itens = [];
  if (ci >= 0) {
    (c.cenarios[ci].perguntas || []).filter(Boolean).forEach((q, i) => {
      itens.push({ rotulo: __('Pergunta ') + (i + 1), feito: ks.some(k => k.tipo === 'pergunta' && k.pergunta === i) });
    });
  } else if (+dia === n) {
    (c.hotwash || []).forEach((q, i) => { itens.push({ rotulo: __('Hotwash ') + (i + 1), feito: ks.some(k => k.tipo === 'hotwash' && k.pergunta === i) }); });
  } else {
    itens.push({ rotulo: __('Registro do grupo para a tarefa do dia'), feito: ks.some(k => k.tipo === 'tarefa') });
  }
  if (!itens.length) itens.push({ rotulo: __('Um registro do grupo'), feito: ks.length > 0 });
  return { itens, completo: itens.every(x => x.feito) };
}

/* ---------------- conteúdo de um dia ---------------- */
function conteudoDia(reg, dia, opcoes) {
  opcoes = opcoes || {};
  const c = reg.conteudo, n = total(reg);
  const cache = opcoes.cache || T.serie(c);
  const ci = cenarioDoDia(reg, dia);
  const e = M.emergencia(c.emergencia) || {};
  const valores = opcoes.valores || M.valoresMarcadores(c);
  const R = x => T.resolverObj(x, c, dia, cache);
  const out = {
    dia, data: T.dataDoDia(c, dia), fase: T.fase(c, dia), fase_nome: __(T.NOME_FASE[T.fase(c, dia)]), ultimo: dia === n,
    boletim: T.boletim(c, dia, cache),
    notas: (c.notas_dias || []).filter(x => +x.dia === +dia).map(x => R(x.texto)),
    cenario: null, tarefa: null, hotwash: null
  };
  if (dia === 1 && c.cenario_inicial) out.inicial = R(c.cenario_inicial);
  if (ci >= 0) {
    const x = c.cenarios[ci];
    out.cenario = R({
      n: ci + 1, id: x.id, titulo: x.titulo, tempo_simulado: x.tempo_simulado, local: x.local,
      ponto_situacao: x.ponto_situacao, situacao: (x.situacao || []).filter(Boolean), injects: x.injects || [],
      perguntas: (x.perguntas || []).filter(Boolean), funcoes_acionadas: x.funcoes_acionadas
    });
    if (opcoes.concluido) { out.cenario.acoes_esperadas = R((x.acoes_esperadas || []).filter(Boolean)); out.cenario.fecho = R(x.fecho || ''); }
  } else if (dia === n) {
    out.hotwash = c.hotwash || [];
  } else {
    const t = T.tarefaDoDia(c, dia, M.tarefas(), e.categoria || 'geral');
    out.tarefa = { fase: t.fase, fase_nome: t.fase_nome, texto: T.resolverEstatico(R(t.texto), valores) };
  }
  return out;
}

function pubContrib(k) {
  return { id: k.id, participante: k.participante, nome: k.nome, grupo: k.grupo, dia: k.dia, tipo: k.tipo, cenario: k.cenario, pergunta: k.pergunta, texto: k.texto, criado_em: k.criado_em };
}

/** O que o participante vê: o calendário do seu grupo. */
function visaoGrupo(reg, p, agora) {
  agora = agora || Date.now();
  const d = estado(reg), n = total(reg);
  const grupo = grupoDe(reg, p);
  const pr = progresso(reg, grupo);
  const lim = limite(reg, grupo, agora);
  const cache = T.serie(reg.conteudo);
  const valores = M.valoresMarcadores(reg.conteudo);
  const visiveis = d.aberto_em ? Math.min(pr.proximo, Math.max(lim, pr.ultimo)) : 0;
  const dias = [];
  for (let i = 1; i <= visiveis; i++) dias.push(Object.assign(conteudoDia(reg, i, { cache, valores, concluido: !!pr.concluidos[i] }), { concluido: pr.concluidos[i] || null }));
  const atualAberto = !!d.aberto_em && !pr.terminou && pr.proximo <= lim;
  return {
    ativo: true, aberto: !!d.aberto_em, aberto_em: d.aberto_em, pausado: !!d.pausado_em, total: n, por_dia: porDia(reg),
    dias_reais_min: reg.conteudo.formato.dias_reais_min, dia_real: diaReal(reg, agora), limite: lim, grupo,
    ultimo: pr.ultimo, proximo: pr.proximo, terminou: pr.terminou, dia_atual: atualAberto ? pr.proximo : null,
    proxima_abertura: (!atualAberto && !pr.terminou && d.aberto_em && !d.pausado_em) ? proximaMeiaNoite(reg, agora) : null,
    requisitos: atualAberto ? requisitos(reg, grupo, pr.proximo) : null,
    dias, serie: cache.slice(0, Math.max(1, visiveis)).map(x => ({ dia: x.dia, casos: x.casos, casos_novos: x.casos_novos })),
    cenarios: (reg.conteudo.cenarios || []).map((c, i) => ({ n: i + 1, dia: +c.dia || 0, local: c.local })),
    contribuicoes: contribsDoGrupo(reg, grupo).map(pubContrib)
  };
}

/** Para a mesa e o painel: a corrida dos grupos. */
function visaoMesa(reg, agora) {
  agora = agora || Date.now();
  const d = estado(reg), n = total(reg);
  const lista = grupos(reg).map(g => {
    const pr = progresso(reg, g);
    const ks = contribsDoGrupo(reg, g);
    const membros = reg.sala.participantes.filter(p => grupoDe(reg, p) === g);
    const ult = ks.length ? ks[ks.length - 1].criado_em : '';
    return {
      nome: g, ultimo: pr.ultimo, proximo: pr.proximo, terminou: pr.terminou, limite: limite(reg, g, agora),
      extra: +d.extra_grupos[g] || 0, membros: membros.length, contribuicoes: ks.length, ultimo_movimento: ult,
      requisitos: pr.terminou ? null : requisitos(reg, g, pr.proximo), concluidos: pr.concluidos
    };
  });
  const maxDia = Math.max.apply(null, lista.map(x => x.terminou ? n : x.proximo).concat([1]));
  const cache = T.serie(reg.conteudo);
  return {
    ativo: true, aberto: !!d.aberto_em, aberto_em: d.aberto_em, pausado: !!d.pausado_em, pausado_em: d.pausado_em, total: n,
    por_dia: porDia(reg), dias_reais_min: reg.conteudo.formato.dias_reais_min, dia_real: diaReal(reg, agora), extra: d.extra,
    proxima_abertura: d.aberto_em && !d.pausado_em ? proximaMeiaNoite(reg, agora) : null, fuso: fuso(reg),
    grupos: lista, max_dia: maxDia, rotulo: (reg.conteudo.curva && reg.conteudo.curva.rotulo) || 'casos',
    serie: cache.slice(0, maxDia), serie_total: cache.length ? cache[cache.length - 1].casos : 0,
    cenarios: (reg.conteudo.cenarios || []).map((c, i) => ({ n: i + 1, id: c.id, dia: c.dia, titulo: c.titulo })),
    recentes: reg.sala.contribuicoes.filter(k => k.dia).slice(-8).reverse().map(pubContrib)
  };
}

/* ---------------- ações ---------------- */
function exigirAtivo(reg) { if (!ativo(reg)) throw erro(400, __('Este simulado não está no modo em dias.')); }

function contribuir(reg, p, dados) {
  exigirAtivo(reg);
  const d = estado(reg);
  if (!d.aberto_em) throw erro(409, __('O calendário ainda não foi aberto pela equipe.'));
  if (reg.sala.estado.suspenso) throw erro(409, __('O exercício está suspenso.'));
  const grupo = grupoDe(reg, p);
  const pr = progresso(reg, grupo);
  const dia = parseInt(dados.dia, 10);
  if (pr.terminou) throw erro(409, __('Seu grupo já concluiu o simulado.'));
  if (dia !== pr.proximo) throw erro(409, __('Este dia já foi concluído pelo grupo (ou ainda não abriu).'));
  if (dia > limite(reg, grupo, Date.now())) throw erro(409, __('Este dia ainda não abriu.'));
  const texto = String(dados.texto == null ? '' : dados.texto).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, 2000);
  if (!texto) throw erro(400, __('Escreva sua contribuição.'));
  const ci = cenarioDoDia(reg, dia), n = total(reg);
  let tipo, cenario, pergunta = Math.max(0, parseInt(dados.pergunta, 10) || 0);
  if (ci >= 0) {
    tipo = 'pergunta'; cenario = reg.conteudo.cenarios[ci].id;
    if (pergunta >= (reg.conteudo.cenarios[ci].perguntas || []).filter(Boolean).length) throw erro(400, __('Pergunta inexistente.'));
  } else if (dia === n) {
    tipo = 'hotwash'; cenario = 'hotwash';
    if (pergunta >= (reg.conteudo.hotwash || []).length) throw erro(400, __('Pergunta inexistente.'));
  } else { tipo = 'tarefa'; cenario = 'tarefa'; pergunta = 0; }
  const k = { id: idCurto(), participante: p.id, nome: p.nome, grupo, cenario, pergunta, texto, dia, tipo, criado_em: agoraISO() };
  reg.sala.contribuicoes.push(k);
  return pubContrib(k);
}

function concluir(reg, p, dados) {
  exigirAtivo(reg);
  const d = estado(reg);
  if (!d.aberto_em) throw erro(409, __('O calendário ainda não foi aberto pela equipe.'));
  const grupo = grupoDe(reg, p);
  const pr = progresso(reg, grupo);
  const dia = parseInt(dados.dia, 10);
  if (pr.terminou || dia !== pr.proximo) throw erro(409, __('Este dia já foi concluído pelo grupo.'));
  if (dia > limite(reg, grupo, Date.now())) throw erro(409, __('Este dia ainda não abriu.'));
  const rq = requisitos(reg, grupo, dia);
  if (!rq.completo) throw erro(409, __('Ainda falta: ') + rq.itens.filter(x => !x.feito).map(x => x.rotulo.toLowerCase()).join(', ') + '.');
  const g = d.grupos[grupo] = d.grupos[grupo] || { concluidos: {} };
  g.concluidos = g.concluidos || {};
  g.concluidos[dia] = { em: agoraISO(), por: p.nome };
  return { grupo, dia, terminou: dia >= total(reg) };
}

/** Ações do controlador. */
function controlar(reg, dados) {
  exigirAtivo(reg);
  const d = estado(reg), n = total(reg);
  const acao = dados.acao;
  const gs = grupos(reg);
  const grupo = dados.grupo && gs.indexOf(dados.grupo) >= 0 ? dados.grupo : '';
  if (acao === 'abrir_calendario') {
    if (!d.aberto_em) d.aberto_em = agoraISO();
    d.pausado_em = '';
    return { aberto_em: d.aberto_em };
  }
  if (!d.aberto_em) throw erro(409, __('Abra o calendário primeiro.'));
  if (acao === 'pausar_calendario') { if (!d.pausado_em) d.pausado_em = agoraISO(); return { pausado_em: d.pausado_em }; }
  if (acao === 'retomar_calendario') {
    if (d.pausado_em) {
      // o calendário anda o tempo que esteve parado: a abertura desloca-se para a frente
      const parado = Date.now() - Date.parse(d.pausado_em);
      d.aberto_em = new Date(Date.parse(d.aberto_em) + Math.max(0, parado)).toISOString();
      d.pausado_em = '';
    }
    return { aberto_em: d.aberto_em };
  }
  if (acao === 'liberar_dias') {
    const q = dados.dias === 'fim' ? n : Math.max(1, Math.min(n, parseInt(dados.dias, 10) || 1));
    if (grupo) d.extra_grupos[grupo] = Math.min(n, (+d.extra_grupos[grupo] || 0) + q);
    else d.extra = Math.min(n, d.extra + q);
    return { extra: d.extra, extra_grupos: d.extra_grupos };
  }
  if (acao === 'devolver_dia') {
    if (!grupo) throw erro(400, __('Escolha o grupo.'));
    const pr = progresso(reg, grupo);
    if (!pr.ultimo) throw erro(409, __('Este grupo ainda não concluiu nenhum dia.'));
    delete d.grupos[grupo].concluidos[pr.ultimo];
    return { grupo, dia: pr.ultimo };
  }
  if (acao === 'zerar_calendario') {
    reg.sala.estado.dias = {};
    estado(reg);
    return { ok: true };
  }
  throw erro(400, __('Ação desconhecida.'));
}

module.exports = {
  ativo, total, porDia, estado, diaReal, limite, progresso, grupos, grupoDe, requisitos, conteudoDia, visaoGrupo, visaoMesa,
  contribuir, concluir, controlar, proximaMeiaNoite, SALA
};
