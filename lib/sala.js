/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — o motor da sala.

   O roteiro sai do conteúdo: entrada → abertura → cenário inicial → para
   cada cenário (situação → perguntas → respostas esperadas) → intervalo →
   hotwash → encerramento. O controlador avança; o cronómetro conta o bloco.

   Segredos: as ações esperadas, as perguntas de reserva, o que observar, o
   fecho e a lista de verificação nunca saem para o participante antes da
   etapa «respostas esperadas» (e a lista de verificação nunca sai).
   ========================================================================== */
'use strict';
const { __ } = require('./idioma');
const crypto = require('crypto');
const V = require('./validador');
const D = require('./dias');
const M = require('./modelos');
const Tt = require('./territorio');
const { idCurto, agoraISO } = require('./armazenamento');

const LIMITE_TEXTO = 2000;

function roteiro(c) {
  const e = [{ tipo: 'lobby', titulo: __('Entrada dos participantes'), bloco: null },
    { tipo: 'abertura', titulo: __('Abertura: regras e papéis'), bloco: 'abertura' },
    { tipo: 'inicial', titulo: __('Cenário inicial'), bloco: 'abertura' }];
  (c.cenarios || []).forEach((x, i) => {
    const t = __('Cenário ') + (i + 1);
    e.push({ tipo: 'situacao', c: i, titulo: t + ' · ' + (x.titulo || ''), bloco: x.id });
    e.push({ tipo: 'perguntas', c: i, titulo: t + ' · perguntas', bloco: x.id });
    e.push({ tipo: 'respostas', c: i, titulo: t + __(' · respostas esperadas'), bloco: x.id });
    if (c.intervalo && +c.intervalo.apos === i + 1) e.push({ tipo: 'intervalo', titulo: __('Intervalo'), bloco: 'intervalo' });
  });
  e.push({ tipo: 'hotwash', titulo: __('Debriefing (hotwash)'), bloco: 'hotwash' });
  e.push({ tipo: 'encerramento', titulo: __('Encerramento'), bloco: null });
  return e;
}

function duracaoBloco(c, bloco) {
  if (bloco === 'abertura') return { duracao: +c.abertura_min || 15, fases: null };
  if (bloco === 'hotwash') return { duracao: +c.hotwash_min || 15, fases: null };
  if (bloco === 'intervalo') return { duracao: c.intervalo ? +c.intervalo.duracao : 15, fases: null };
  const x = (c.cenarios || []).find(k => k.id === bloco);
  return x ? { duracao: +x.duracao || 20, fases: x.fases } : { duracao: 0, fases: null };
}

function hash(t) { return crypto.createHash('sha256').update(String(t)).digest('hex'); }
function limpar(t, max) { return String(t == null ? '' : t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max || LIMITE_TEXTO); }
function evento(reg, quem, ev, det) {
  reg.sala.eventos.push({ quando: agoraISO(), quem, evento: ev, detalhe: det || '' });
  if (reg.sala.eventos.length > 4000) reg.sala.eventos.splice(0, reg.sala.eventos.length - 4000);
}

function etapaAtual(reg) {
  const r = roteiro(reg.conteudo);
  const i = Math.max(0, Math.min(r.length - 1, reg.sala.estado.etapa || 0));
  return { indice: i, etapa: r[i], roteiro: r };
}

function online(p) { return p.ultimo_acesso && (Date.now() - new Date(p.ultimo_acesso).getTime()) < 75 * 1000; }
function pubParticipante(p) {
  return { id: p.id, nome: p.nome, instituicao: p.instituicao, grupo: p.grupo, funcao: p.funcao, avatar: p.avatar, online: online(p) };
}

/** Conteúdo com os marcadores dinâmicos resolvidos ({casos} no dia de cada cenário, {data}…). */
function conteudoResolvido(c) {
  const cache = Tt.serie(c);
  const n = Tt.diasTotal(c);
  const padrao = Tt.diasPadrao(n, (c.cenarios || []).length);
  const R = (x, d) => Tt.resolverObj(x, c, d, cache);
  const o = Object.assign({}, c);
  ['titulo', 'subtitulo', 'introducao', 'finalidade'].forEach(k => { o[k] = R(c[k], 1); });
  o.objetivos = R(c.objetivos || [], 1);
  o.cenario_inicial = R(c.cenario_inicial || {}, 1);
  o.cenarios = (c.cenarios || []).map((x, i) => R(x, +x.dia || padrao[i] || 1));
  o.notas_dias = (c.notas_dias || []).map(x => ({ dia: x.dia, texto: R(x.texto, x.dia) }));
  o.checklist = (c.checklist || []).map(x => ({ cenario: x.cenario, item: R(x.item, 1) }));
  return o;
}
function faixaTerritorio(c) {
  const r = Tt.resumoTerritorio(c, M.catalogo());
  const t = c.territorio || {};
  r.valores = { abrangencia: t.abrangencia, zona: t.zona, agua: t.agua, esgoto: t.esgoto, energia: t.energia, sinal: t.sinal, acesso: t.acesso };
  r.local = c.local;
  r.localidade = c.localidade;
  return r;
}

/** O que todos podem ver (participante e ecrã da mesa). */
function visaoPublica(reg, opcoes) {
  opcoes = opcoes || {};
  const c = conteudoResolvido(reg.conteudo), e = reg.sala.estado, m = reg.meta;
  const { indice, etapa, roteiro: r } = etapaAtual(reg);
  const v = {
    slug: m.slug, status: m.status, versao: e.versao, agora: Date.now(),
    titulo: c.titulo, subtitulo: c.subtitulo, local: c.local, pais: c.pais, emergencia: c.emergencia, ambiente: c.ambiente,
    centro: c.centro, tipo_exercicio: c.tipo_exercicio, palavra_codigo: c.palavra_codigo,
    etapa: { indice, total: r.length, tipo: etapa.tipo, titulo: etapa.titulo, c: etapa.c == null ? null : etapa.c },
    roteiro: r.map(x => ({ tipo: x.tipo, titulo: x.titulo, c: x.c == null ? null : x.c })),
    cenarios: (c.cenarios || []).map(x => ({ id: x.id, titulo: x.titulo, local: x.local, duracao: x.duracao })),
    crono: e.crono || null,
    suspenso: e.suspenso || null,
    encerrado: !!e.encerrado_em,
    grupos: (c.grupos || []).map(g => g.nome).filter(Boolean),
    funcoes: (c.funcoes_sgi || []).map(f => f.funcao).filter(Boolean),
    participantes: reg.sala.participantes.map(pubParticipante)
  };
  if (etapa.tipo === 'abertura' || etapa.tipo === 'lobby') {
    v.abertura = {
      finalidade: c.finalidade, objetivos: (c.objetivos || []).filter(Boolean), regras: c.regras,
      papeis: (c.papeis_aplicacao || []).map(p => ({ papel: p.papel, responsavel: p.responsavel })),
      funcoes_sgi: c.funcoes_sgi, cronograma: V.cronograma(c).linhas, total: V.cronograma(c).totalTexto, tipo: c.tipo_exercicio
    };
  }
  if (etapa.tipo === 'inicial') v.inicial = c.cenario_inicial;
  if (etapa.c != null) {
    const x = c.cenarios[etapa.c];
    const nInj = Math.min((e.injects || {})[x.id] || 0, (x.injects || []).length);
    v.cenario = {
      n: etapa.c + 1, id: x.id, titulo: x.titulo, tempo_simulado: x.tempo_simulado, local: x.local, duracao: x.duracao, fases: x.fases,
      ponto_situacao: x.ponto_situacao, situacao: (x.situacao || []).filter(Boolean),
      injects: (x.injects || []).slice(0, nInj), injects_total: (x.injects || []).length,
      funcoes_acionadas: x.funcoes_acionadas
    };
    if (etapa.tipo !== 'situacao') v.cenario.perguntas = (x.perguntas || []).filter(Boolean);
    if (etapa.tipo === 'respostas') { v.cenario.acoes_esperadas = (x.acoes_esperadas || []).filter(Boolean); v.cenario.fecho = x.fecho; }
    if (etapa.tipo !== 'situacao') v.contribuicoes = reg.sala.contribuicoes.filter(k => k.cenario === x.id).map(pubContrib);
  }
  if (etapa.tipo === 'hotwash' || etapa.tipo === 'encerramento') {
    v.hotwash = c.hotwash;
    v.contribuicoes = reg.sala.contribuicoes.filter(k => k.cenario === 'hotwash').map(pubContrib);
  }
  v.modo = D.ativo(reg) ? 'dias' : 'ao_vivo';
  v.territorio = faixaTerritorio(reg.conteudo);
  let p = null;
  if (opcoes.participante) {
    p = reg.sala.participantes.find(x => x.id === opcoes.participante);
    if (p) v.eu = pubParticipante(p);
  }
  if (v.modo === 'dias') {
    const d = D.estado(reg);
    v.dias = p ? D.visaoGrupo(reg, p) : { ativo: true, aberto: !!d.aberto_em, total: D.total(reg), por_dia: D.porDia(reg), dias_reais_min: reg.conteudo.formato.dias_reais_min };
    if (p) v.eu.grupo = v.dias.grupo;
  }
  return v;
}
function pubContrib(k) { return { id: k.id, participante: k.participante, nome: k.nome, grupo: k.grupo, pergunta: k.pergunta, texto: k.texto, criado_em: k.criado_em, dia: k.dia || null, tipo: k.tipo || null }; }
function concluirDia(reg, p, dados) {
  const r = D.concluir(reg, p, dados);
  evento(reg, p.nome, __('dia concluído'), r.grupo + ' · dia ' + r.dia);
  return r;
}

/** Tudo, para a equipa de gestão (exige a chave). */
function visaoEquipe(reg, armazem) {
  const v = visaoPublica(reg);
  v.conteudo = conteudoResolvido(reg.conteudo);
  if (v.modo === 'dias') v.dias_mesa = D.visaoMesa(reg);
  v.meta = { slug: reg.meta.slug, codigo: reg.meta.codigo, status: reg.meta.status, publicado_em: reg.meta.publicado_em };
  v.cronograma = V.cronograma(reg.conteudo);
  v.contribuicoes_todas = reg.sala.contribuicoes.map(k => Object.assign(pubContrib(k), { cenario: k.cenario }));
  v.decisoes = reg.sala.decisoes;
  v.avaliacao = reg.sala.avaliacao;
  v.lacunas = reg.sala.lacunas;
  v.melhoria = reg.sala.melhoria;
  v.injects_mostrados = reg.sala.estado.injects || {};
  v.eventos = reg.sala.eventos.slice(-40);
  v.gravacao = armazem ? armazem.estadoGravacao(reg.meta.slug) : null;
  return v;
}

/* ---------------- ações do participante ---------------- */
function entrar(reg, dados) {
  const nome = limpar(dados.nome, 80);
  if (nome.length < 3) throw Object.assign(new Error(__('Escreva seu nome completo.')), { status: 400 });
  const c = reg.conteudo;
  const grupo = limpar(dados.grupo, 80), funcao = limpar(dados.funcao, 100);
  let p = null;
  if (dados.token) p = reg.sala.participantes.find(x => x.token_hash === hash(dados.token)) || null;
  let token = dados.token;
  if (!p) {
    token = crypto.randomBytes(18).toString('hex');
    p = { id: idCurto(), token_hash: hash(token), entrou_em: agoraISO() };
    reg.sala.participantes.push(p);
    evento(reg, nome, 'entrou', grupo + ' · ' + funcao);
  }
  p.nome = nome;
  p.instituicao = limpar(dados.instituicao, 120);
  p.grupo = (c.grupos || []).some(g => g.nome === grupo) ? grupo : (grupo || '');
  p.funcao = funcao || __('Participante');
  p.avatar = dados.avatar && typeof dados.avatar === 'object' ? limparAvatar(dados.avatar) : (p.avatar || null);
  p.ultimo_acesso = agoraISO();
  return { participante: pubParticipante(p), token };
}
function limparAvatar(a) {
  const o = {};
  ['pele', 'cabelo', 'corCabelo', 'roupa', 'corRoupa', 'oculos', 'barba', 'acessorio'].forEach(k => { if (a[k] != null) o[k] = String(a[k]).slice(0, 24); });
  return o;
}
function participantePorToken(reg, token) {
  if (!token) return null;
  const h = hash(token);
  return reg.sala.participantes.find(x => x.token_hash === h) || null;
}

function contribuir(reg, p, dados) {
  if (D.ativo(reg)) return D.contribuir(reg, p, dados);
  const texto = limpar(dados.texto);
  if (!texto) throw Object.assign(new Error(__('Escreva sua contribuição.')), { status: 400 });
  const { etapa } = etapaAtual(reg);
  let cenario = null;
  if (etapa.tipo === 'perguntas' || etapa.tipo === 'respostas') cenario = reg.conteudo.cenarios[etapa.c].id;
  else if (etapa.tipo === 'hotwash') cenario = 'hotwash';
  if (!cenario || (dados.cenario && dados.cenario !== cenario)) throw Object.assign(new Error(__('Esta pergunta já não está aberta. A mesa avançou.')), { status: 409 });
  if (reg.sala.estado.suspenso) throw Object.assign(new Error(__('O exercício está suspenso.')), { status: 409 });
  const k = { id: idCurto(), participante: p.id, nome: p.nome, grupo: p.grupo, cenario, pergunta: Math.max(0, parseInt(dados.pergunta, 10) || 0), texto, criado_em: agoraISO() };
  reg.sala.contribuicoes.push(k);
  return pubContrib(k);
}
function apagarContribuicao(reg, p, id) {
  const i = reg.sala.contribuicoes.findIndex(k => k.id === id && (!p || k.participante === p.id));
  if (i < 0) throw Object.assign(new Error(__('Contribuição não encontrada.')), { status: 404 });
  const k = reg.sala.contribuicoes[i];
  if (p && k.dia && D.ativo(reg) && D.progresso(reg, k.grupo).concluidos[k.dia]) throw Object.assign(new Error(__('Este dia já foi concluído pelo grupo.')), { status: 409 });
  reg.sala.contribuicoes.splice(i, 1);
}

/* ---------------- ações da equipa ---------------- */
const ACOES_DIAS = ['abrir_calendario', 'pausar_calendario', 'retomar_calendario', 'liberar_dias', 'devolver_dia', 'zerar_calendario'];
function controlar(reg, dados) {
  if (ACOES_DIAS.indexOf(dados.acao) >= 0) {
    const r = D.controlar(reg, dados);
    evento(reg, 'equipa', __('calendário'), dados.acao + (dados.grupo ? ' · ' + dados.grupo : '') + (dados.dias ? ' · ' + dados.dias : ''));
    return r;
  }
  const e = reg.sala.estado, c = reg.conteudo;
  const { indice, etapa, roteiro: r } = etapaAtual(reg);
  const acao = dados.acao;
  const ir = (destino) => {
    destino = Math.max(0, Math.min(r.length - 1, destino));
    e.etapa = destino;
    const nova = r[destino];
    if (destino > 0 && !e.iniciado_em) e.iniciado_em = agoraISO();
    if (nova.tipo === 'encerramento' && !e.encerrado_em) e.encerrado_em = agoraISO();
    if (nova.tipo !== 'encerramento') e.encerrado_em = '';
    if (!nova.bloco) e.crono = null;
    else if (!e.crono || e.crono.bloco !== nova.bloco) {
      const d = duracaoBloco(c, nova.bloco);
      e.crono = { bloco: nova.bloco, inicio: null, pausado_em: null, pausa: 0, duracao: d.duracao, fases: d.fases };
    }
    evento(reg, 'equipa', 'etapa', nova.titulo);
  };
  if (acao === 'avancar') ir(indice + 1);
  else if (acao === 'voltar') ir(indice - 1);
  else if (acao === 'ir') ir(parseInt(dados.etapa, 10) || 0);
  else if (acao === 'iniciar_tempo' || acao === 'retomar_tempo') {
    if (!e.crono && etapa.bloco) { const d = duracaoBloco(c, etapa.bloco); e.crono = { bloco: etapa.bloco, inicio: null, pausado_em: null, pausa: 0, duracao: d.duracao, fases: d.fases }; }
    if (!e.crono) throw Object.assign(new Error(__('Esta etapa não tem tempo.')), { status: 400 });
    const agora = Date.now();
    if (!e.crono.inicio) e.crono.inicio = agora;
    else if (e.crono.pausado_em) { e.crono.pausa += agora - e.crono.pausado_em; e.crono.pausado_em = null; }
    evento(reg, 'equipa', 'tempo', 'iniciado/retomado');
  } else if (acao === 'pausar_tempo') {
    if (e.crono && e.crono.inicio && !e.crono.pausado_em) e.crono.pausado_em = Date.now();
  } else if (acao === 'zerar_tempo') {
    if (e.crono) { e.crono.inicio = null; e.crono.pausado_em = null; e.crono.pausa = 0; }
  } else if (acao === 'mais_tempo') {
    if (e.crono) e.crono.duracao = Math.min(240, (e.crono.duracao || 0) + (parseInt(dados.minutos, 10) || 5));
  } else if (acao === 'proximo_inject' || acao === 'inject_anterior') {
    if (etapa.c == null) throw Object.assign(new Error(__('Não há cenário nesta etapa.')), { status: 400 });
    const x = c.cenarios[etapa.c];
    e.injects = e.injects || {};
    const atual = e.injects[x.id] || 0;
    e.injects[x.id] = Math.max(0, Math.min((x.injects || []).length, atual + (acao === 'proximo_inject' ? 1 : -1)));
    evento(reg, 'equipa', 'inject', x.id + ' → ' + e.injects[x.id]);
  } else if (acao === 'suspender') {
    e.suspenso = { desde: agoraISO(), motivo: limpar(dados.motivo, 200) || __('Exercício suspenso pela equipe de gestão.') };
    if (e.crono && e.crono.inicio && !e.crono.pausado_em) e.crono.pausado_em = Date.now();
    evento(reg, 'equipa', 'suspenso', e.suspenso.motivo);
  } else if (acao === 'retomar') {
    e.suspenso = null;
    evento(reg, 'equipa', 'retomado', '');
  } else throw Object.assign(new Error(__('Ação desconhecida.')), { status: 400 });
  return { etapa: e.etapa };
}

function registrarDecisao(reg, dados) {
  const texto = limpar(dados.texto);
  if (!texto) throw Object.assign(new Error(__('Escreva a decisão.')), { status: 400 });
  const d = { id: idCurto(), cenario: limpar(dados.cenario, 20), pergunta: dados.pergunta === '' || dados.pergunta == null ? '' : parseInt(dados.pergunta, 10), texto, autor: limpar(dados.autor, 60) || 'Relator(a)', criado_em: agoraISO() };
  reg.sala.decisoes.push(d);
  return d;
}
function avaliar(reg, dados) {
  const i = parseInt(dados.item, 10);
  const item = (reg.conteudo.checklist || [])[i];
  if (!item) throw Object.assign(new Error(__('Item da lista de verificação inexistente.')), { status: 400 });
  const nota = ['0', '1', '2', 'NA', ''].indexOf(String(dados.nota)) >= 0 ? String(dados.nota) : '';
  const grupo = limpar(dados.grupo, 80);
  let a = reg.sala.avaliacao.find(x => x.item === i && (x.grupo || '') === grupo);
  if (!a) { a = { item: i, grupo }; reg.sala.avaliacao.push(a); }
  a.cenario = item.cenario; a.descricao = item.item; a.nota = nota;
  if (dados.observacao != null) a.observacao = limpar(dados.observacao, 600);
  a.observacao = a.observacao || '';
  a.atualizado_em = agoraISO();
  return a;
}
function registrarLacuna(reg, dados) {
  const texto = limpar(dados.texto);
  if (!texto) throw Object.assign(new Error(__('Descreva a lacuna.')), { status: 400 });
  const l = { id: idCurto(), cenario: limpar(dados.cenario, 20), funcao: limpar(dados.funcao, 100), secao_plano: limpar(dados.secao_plano, 160), texto, autor: limpar(dados.autor, 60) || 'Avaliador(a)', criado_em: agoraISO() };
  reg.sala.lacunas.push(l);
  return l;
}
function registrarMelhoria(reg, dados) {
  const acao = limpar(dados.acao, 600);
  if (!acao) throw Object.assign(new Error(__('Descreva a ação de melhoria.')), { status: 400 });
  const x = { id: idCurto(), acao, responsavel: limpar(dados.responsavel, 120), prazo: limpar(dados.prazo, 40), origem: limpar(dados.origem, 120), criado_em: agoraISO() };
  reg.sala.melhoria.push(x);
  return x;
}
function apagarRegistro(reg, lista, id) {
  const l = reg.sala[lista];
  if (!Array.isArray(l) || ['decisoes', 'lacunas', 'melhoria', 'contribuicoes'].indexOf(lista) < 0) throw Object.assign(new Error(__('Lista inválida.')), { status: 400 });
  const i = l.findIndex(x => x.id === id);
  if (i < 0) throw Object.assign(new Error(__('Registro não encontrado.')), { status: 404 });
  l.splice(i, 1);
}

module.exports = {
  roteiro, etapaAtual, visaoPublica, visaoEquipe, entrar, participantePorToken, contribuir, apagarContribuicao, concluirDia, conteudoResolvido,
  controlar, registrarDecisao, avaliar, registrarLacuna, registrarMelhoria, apagarRegistro, hash
};
