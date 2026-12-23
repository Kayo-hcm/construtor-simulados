/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — catálogo e modelos.

   Carrega o catálogo (países da CPLP, emergências, ambientes) e os modelos
   prontos da pasta modelos/, preenche o que o modelo não traz com o padrão
   ProEpi e cria o conteúdo de um simulado novo a partir de
   (país, emergência, ambiente).
   ========================================================================== */
'use strict';
const { __ } = require('./idioma');
const fs = require('fs');
const path = require('path');
const T = require('./territorio');

const PASTA = path.join(__dirname, '..', 'modelos');

const REGRAS_PADRAO = [
  { titulo: __('Baseado em discussão'), texto: 'Exercício teórico; nenhum recurso é mobilizado.' },
  { titulo: __('Sem respostas erradas'), texto: __('O foco é identificar pontos fortes e lacunas.') },
  { titulo: __('Planos reais'), texto: __('Responder de acordo com os planos e procedimentos do país.') },
  { titulo: __('Aceitem o cenário'), texto: __('Não discutir a plausibilidade das informações.') },
  { titulo: __('Facilitação neutra'), texto: __('O facilitador orienta o tempo e a discussão, sem dar soluções.') },
  { titulo: __('Tempo por cenário'), texto: __('O cronometrista controla o tempo de cada cenário e sinaliza o tempo restante.') }
];
const HOTWASH_PADRAO = [
  __('O que funcionou bem?'),
  __('Quais foram os principais desafios?'),
  __('Que lacunas foram identificadas?'),
  __('Que ações devem ser implementadas após o exercício?')
];
const PAPEIS_PADRAO = [
  { papel: 'Controlador(a)', descricao: __('Dirige o exercício, apresenta os cenários e injects e garante que o cenário segue o planejado.'), responsavel: '' },
  { papel: 'Facilitador(a)', descricao: __('Faz as perguntas norteadoras e estimula a discussão, sem dar soluções.'), responsavel: '' },
  { papel: __('Cronometrista'), descricao: __('Controla o tempo de cada cenário e sinaliza o tempo restante.'), responsavel: '' },
  { papel: 'Relator(a)', descricao: __('Registra as respostas, decisões e lacunas identificadas.'), responsavel: '' },
  { papel: 'Avaliador(a)', descricao: __('Observa e preenche a lista de verificação, sem interferir.'), responsavel: '' },
  { papel: __('Apoio aos slides'), descricao: __('Avança a tela da mesa e mostra os injects no momento certo.'), responsavel: '' }
];
const TIPOS_INJECT = ['telefone', 'whatsapp', 'rede', 'imprensa', 'tutela', 'laboratorio', 'oficio', 'outro'];

let CATALOGO = null, BRASIL = null, REGRAS = null, TAREFAS = null;
const CACHE = {};

function catalogo() {
  if (!CATALOGO) CATALOGO = JSON.parse(fs.readFileSync(path.join(PASTA, 'catalogo.json'), 'utf8'));
  return CATALOGO;
}
function existeModelo(id) { return /^[a-z0-9-]+$/.test(id) && fs.existsSync(path.join(PASTA, id + '.json')); }
function modeloBruto(id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(__('Modelo inválido.'));
  if (!CACHE[id]) CACHE[id] = JSON.parse(fs.readFileSync(path.join(PASTA, id + '.json'), 'utf8'));
  return JSON.parse(JSON.stringify(CACHE[id]));
}
function regras() { if (!REGRAS) REGRAS = JSON.parse(fs.readFileSync(path.join(PASTA, 'condicoes.json'), 'utf8')).regras; return REGRAS; }
function tarefas() { if (!TAREFAS) TAREFAS = JSON.parse(fs.readFileSync(path.join(PASTA, 'tarefas.json'), 'utf8')); return TAREFAS; }

/* ---------------- Brasil: estados e municípios (IBGE, Censo 2022) ---------------- */
function brasil() {
  if (!BRASIL) {
    const b = JSON.parse(fs.readFileSync(path.join(PASTA, 'br-municipios.json'), 'utf8'));
    const porUF = {}, porCodigo = {};
    b.municipios.forEach(m => {
      const o = { codigo: String(m[0]), nome: m[1], uf: m[2], populacao: m[3], lat: m[4], lon: m[5], capital: !!m[6], fuso: b.fusos[m[7]], bioma: b.biomas[m[8]] || '' };
      (porUF[o.uf] = porUF[o.uf] || []).push(o);
      porCodigo[o.codigo] = o;
    });
    BRASIL = { fonte: b.fonte, ufs: b.ufs, porUF, porCodigo };
  }
  return BRASIL;
}
function ufs() {
  const b = brasil();
  return b.ufs.map(u => Object.assign({}, u, { populacao: (b.porUF[u.sigla] || []).reduce((a, m) => a + m.populacao, 0), municipios: (b.porUF[u.sigla] || []).length }));
}
function municipios(uf) {
  const lista = brasil().porUF[String(uf || '').toUpperCase()] || [];
  return lista.map(m => ({ codigo: m.codigo, nome: m.nome, populacao: m.populacao, capital: m.capital, bioma: m.bioma }));
}
function municipio(codigo) { return brasil().porCodigo[String(codigo || '')] || null; }

function pais(id) { return catalogo().paises.find(p => p.id === id) || null; }
function emergencia(id) { return catalogo().emergencias.find(e => e.id === id) || null; }
function ambiente(id) { return catalogo().ambientes.find(a => a.id === id) || null; }

function umDe(v, lista, padrao) { return lista.indexOf(v) >= 0 ? v : padrao; }
function idsDe(lista) { return (lista || []).map(x => x.id); }
function real(v, def, min, max) { v = parseFloat(v); if (!isFinite(v)) v = def; return Math.max(min, Math.min(max, v)); }
function str(v, max) { v = v == null ? '' : String(v); return max ? v.slice(0, max) : v; }
function listaStr(v, max) { return Array.isArray(v) ? v.map(x => str(x, max)) : (v == null || v === '' ? [] : String(v).split('\n')); }
function int(v, def, min, max) { v = parseInt(v, 10); if (!isFinite(v)) v = def; return Math.max(min, Math.min(max, v)); }

/** Garante que todos os campos existem, com o tipo certo. Usado em tudo o que entra no servidor. */
function normalizar(s) {
  s = s && typeof s === 'object' ? s : {};
  const o = {};
  ['modelo', 'pais', 'emergencia', 'ambiente', 'foco', 'tipo_exercicio', 'centro', 'titulo', 'subtitulo', 'local', 'data_aplicacao',
    'introducao', 'finalidade', 'palavra_codigo'].forEach(k => { o[k] = str(s[k], 6000); });
  o.foco = o.foco || 'coesp';
  o.idioma = ['pt-BR', 'pt', 'en'].indexOf(s.idioma) >= 0 ? s.idioma : 'pt-BR';
  o.tipo_exercicio = o.tipo_exercicio || __('Exercício de mesa (TTX)');
  o.centro = o.centro || 'COESP';
  o.palavra_codigo = o.palavra_codigo || __('Não é exercício');
  o.termos_locais = listaStr(s.termos_locais, 80).filter(Boolean);
  o.escopo_inclui = listaStr(s.escopo_inclui, 600);
  o.escopo_exclui = listaStr(s.escopo_exclui, 600);
  o.objetivos = listaStr(s.objetivos, 1200);
  o.regras = (Array.isArray(s.regras) && s.regras.length ? s.regras : REGRAS_PADRAO).map(r => ({ titulo: str(r && r.titulo, 80), texto: str(r && r.texto, 300) }));
  const ci = s.cenario_inicial || {};
  o.cenario_inicial = { data_local: str(ci.data_local, 300), situacao_pais: str(ci.situacao_pais, 1200), estado_centro: str(ci.estado_centro, 300), contexto: str(ci.contexto, 3000) };
  const usados = new Set();
  o.cenarios = (Array.isArray(s.cenarios) ? s.cenarios : []).slice(0, 12).map((c, i) => {
    c = c || {};
    let id = /^c\d+$/.test(c.id) ? c.id : '';
    if (!id || usados.has(id)) { let k = i + 1; while (usados.has('c' + k)) k++; id = 'c' + k; }
    usados.add(id);
    const dur = int(c.duracao, 20, 1, 240);
    let fases = Array.isArray(c.fases) ? c.fases.map(x => int(x, 0, 0, 240)) : [];
    if (fases.length !== 3) fases = [3, Math.max(dur - 6, 1), 3];
    return {
      id,
      dia: int(c.dia, 0, 0, 60),
      titulo: str(c.titulo, 200),
      tempo_simulado: str(c.tempo_simulado, 200),
      local: str(c.local, 40),
      duracao: dur,
      fases,
      ponto_situacao: str(c.ponto_situacao, 3000),
      situacao: listaStr(c.situacao, 1500),
      injects: (Array.isArray(c.injects) ? c.injects : []).slice(0, 8).map(x => ({
        tipo: TIPOS_INJECT.indexOf(x && x.tipo) >= 0 ? x.tipo : 'outro',
        rotulo: str(x && x.rotulo, 80), origem: str(x && x.origem, 120), texto: str(x && x.texto, 2000)
      })),
      funcoes_acionadas: str(c.funcoes_acionadas, 600),
      perguntas: listaStr(c.perguntas, 500),
      reserva: listaStr(c.reserva, 500),
      acoes_esperadas: listaStr(c.acoes_esperadas, 800),
      observar: str(c.observar, 1500),
      capacidades: listaStr(c.capacidades, 120),
      fecho: str(c.fecho, 3000)
    };
  });
  o.papeis_aplicacao = (Array.isArray(s.papeis_aplicacao) && s.papeis_aplicacao.length ? s.papeis_aplicacao : PAPEIS_PADRAO)
    .slice(0, 20).map(r => ({ papel: str(r && r.papel, 80), descricao: str(r && r.descricao, 300), responsavel: str(r && r.responsavel, 160) }));
  o.funcoes_sgi = (Array.isArray(s.funcoes_sgi) ? s.funcoes_sgi : []).slice(0, 20)
    .map(r => ({ funcao: str(r && r.funcao, 100), instituicao: str(r && r.instituicao, 300), responsabilidade: str(r && r.responsabilidade, 400) }));
  o.grupos = (Array.isArray(s.grupos) ? s.grupos : []).slice(0, 12).map(g => ({ nome: str(g && g.nome, 80), instituicoes: str(g && g.instituicoes, 1200) }));
  o.definicoes = (Array.isArray(s.definicoes) ? s.definicoes : []).slice(0, 30).map(d => ({ termo: str(d && d.termo, 120), definicao: str(d && d.definicao, 1000) }));
  const ids = new Set(o.cenarios.map(c => c.id).concat(['T']));
  o.checklist = (Array.isArray(s.checklist) ? s.checklist : []).slice(0, 80)
    .map(x => ({ cenario: ids.has(x && x.cenario) ? x.cenario : 'T', item: str(x && x.item, 400) }));
  o.referencias = listaStr(s.referencias, 600);
  o.abertura_min = int(s.abertura_min, 15, 0, 120);
  o.hotwash_min = int(s.hotwash_min, 15, 0, 120);
  o.intervalo = s.intervalo && +s.intervalo.duracao ? { apos: int(s.intervalo.apos, 2, 1, 12), duracao: int(s.intervalo.duracao, 15, 1, 120) } : null;
  o.hotwash = (Array.isArray(s.hotwash) && s.hotwash.length ? s.hotwash : HOTWASH_PADRAO).slice(0, 6).map(x => str(x, 300));
  o.requisitos = listaStr(s.requisitos, 600);
  o.monitoramento = listaStr(s.monitoramento, 600);
  const f = s.fonte || {};
  o.fonte = { grupo: str(f.grupo, 400), arquivos: listaStr(f.arquivos, 300), revisao: str(f.revisao, 120), correcoes: listaStr(f.correcoes, 600) };
  o.fonte.rascunho = !!f.rascunho;
  const cat = catalogo();
  const tc = cat.territorio || {};
  const L = s.localidade || {};
  o.localidade = {
    uf: str(L.uf, 2).toUpperCase(), estado: str(L.estado, 80), municipio: str(L.municipio, 120), codigo_ibge: str(L.codigo_ibge, 7).replace(/\D/g, ''),
    regiao: str(L.regiao, 120), lugar: str(L.lugar, 160)
  };
  const t = s.territorio || {};
  const cond = id => idsDe(((tc.condicoes || []).find(c => c.id === id) || {}).opcoes);
  o.territorio = {
    abrangencia: umDe(t.abrangencia, idsDe(tc.abrangencias), 'municipio'),
    populacao: int(t.populacao, 0, 0, 2000000000),
    zona: umDe(t.zona, idsDe(tc.zonas), 'urbana'),
    agua: umDe(t.agua, cond('agua'), 'rede'), esgoto: umDe(t.esgoto, cond('esgoto'), 'rede'), energia: umDe(t.energia, cond('energia'), 'estavel'),
    sinal: umDe(t.sinal, cond('sinal'), 'internet'), acesso: umDe(t.acesso, cond('acesso'), 'pavimentada'),
    auto: (Array.isArray(t.auto) ? t.auto : []).slice(0, 200).map(a => ({
      regra: str(a && a.regra, 60), lista: umDe(a && a.lista, ['contexto', 'acoes_esperadas', 'reserva', 'injects', 'checklist', 'tarefas'], 'acoes_esperadas'),
      cenario: str(a && a.cenario, 4), fase: str(a && a.fase, 20), texto: str(a && a.texto, 2000),
      ...(a && a.mexido ? { mexido: true } : {})
    }))
  };
  const fm = s.formato || {};
  const dv = int(fm.dias_virtuais, 21, 5, 60);
  o.formato = {
    modo: fm.modo === 'dias' ? 'dias' : 'ao_vivo', dias_virtuais: dv, dias_reais_min: Math.min(dv, int(fm.dias_reais_min, 3, 1, 30)),
    fuso: /^[A-Za-z_]+\/[A-Za-z_\/-]+$/.test(fm.fuso || '') ? fm.fuso : 'America/Sao_Paulo',
    data_historia: /^\d{4}-\d{2}-\d{2}$/.test(fm.data_historia || '') ? fm.data_historia : ''
  };
  const cv = s.curva;
  o.curva = cv && cv.forma ? {
    forma: umDe(cv.forma, ['crescente', 'propagada', 'pos_evento', 'prolongada', 'pontual', 'esporadica'], 'propagada'),
    escala: cv.escala === 'populacao' ? 'populacao' : 'fixa', taxa_100k: real(cv.taxa_100k, 0, 0, 100000), min_total: int(cv.min_total, 1, 0, 1e7),
    max_total: int(cv.max_total, 1e7, 1, 1e8), total: int(cv.total, 0, 0, 1e8), inicio: int(cv.inicio, 1, 0, 1e6),
    internacao: real(cv.internacao, 0, 0, 1), obito: real(cv.obito, 0, 0, 1), obitos_min: int(cv.obitos_min, 0, 0, 1e6), obitos_dia: int(cv.obitos_dia, 1, 1, 60), atraso_obito: int(cv.atraso_obito, 0, 0, 30),
    passos: (Array.isArray(cv.passos) ? cv.passos : []).slice(0, 12).map(x => int(x, 0, 0, 1e6)), rotulo: str(cv.rotulo, 80)
  } : null;
  o.notas_dias = (Array.isArray(s.notas_dias) ? s.notas_dias : []).slice(0, 80).map(n => ({ dia: int(n && n.dia, 1, 1, 60), texto: str(n && n.texto, 600) })).filter(n => n.texto);
  o.tarefas = (Array.isArray(s.tarefas) ? s.tarefas : []).slice(0, 60).map(x => ({ fase: umDe(x && x.fase, T.FASES, ''), texto: str(x && x.texto, 400) })).filter(x => x.texto);
  o.adaptado_de = s.adaptado_de && s.adaptado_de.modelo ? {
    modelo: str(s.adaptado_de.modelo, 60), pais: str(s.adaptado_de.pais, 4), pais_nome: str(s.adaptado_de.pais_nome, 60),
    termos: listaStr(s.adaptado_de.termos, 80).filter(Boolean)
  } : null;
  return o;
}

/** O modelo de partida: o do próprio país, senão o genérico, senão o primeiro (adaptação). */
function escolherModelo(e, paisId) {
  const lista = (e.modelos || [e.modelo]).filter(existeModelo).map(modeloBruto);
  if (!lista.length) throw Object.assign(new Error(__('Ainda não há modelo para esta situação.')), { status: 400 });
  return lista.find(m => m.pais === paisId) || lista.find(m => m.generico) || lista[0];
}
function hojeEm(fuso) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  catch (e) { return new Date().toISOString().slice(0, 10); }
}
/** Localidade escolhida no assistente → { uf, estado, municipio, codigo_ibge, regiao, lugar } + fuso e população sugeridos. */
function lerLocalidade(p, l) {
  l = l || {};
  const out = { uf: '', estado: '', municipio: '', codigo_ibge: '', regiao: '', lugar: str(l.lugar, 160).trim() };
  let fuso = p.fuso || 'America/Sao_Paulo', populacao = 0;
  if (p.id === 'BR') {
    const m = municipio(l.codigo_ibge || l.municipio_codigo);
    const uf = String(l.uf || (m && m.uf) || '').toUpperCase();
    const u = brasil().ufs.find(x => x.sigla === uf);
    if (u) { out.uf = u.sigla; out.estado = u.nome; }
    if (m && (!u || m.uf === u.sigla)) { out.municipio = m.nome; out.codigo_ibge = m.codigo; fuso = m.fuso || fuso; populacao = m.populacao; }
  } else {
    out.regiao = str(l.regiao, 120).trim();
    out.municipio = str(l.municipio || l.cidade, 120).trim();
  }
  return { loc: out, fuso, populacao };
}
function populacaoSugerida(p, loc, abrangencia, popMunicipio) {
  if (p.id === 'BR') {
    if (abrangencia === 'estado' && loc.uf) return (brasil().porUF[loc.uf] || []).reduce((a, m) => a + m.populacao, 0);
    if (abrangencia === 'nacional') return Object.values(brasil().porCodigo).reduce((a, m) => a + m.populacao, 0);
    if (abrangencia === 'bairro') return popMunicipio ? Math.max(2000, Math.min(30000, Math.round(popMunicipio * 0.05 / 1000) * 1000)) : 10000;
    if (abrangencia === 'distrito') return popMunicipio ? Math.max(5000, Math.round(popMunicipio * 0.25 / 1000) * 1000) : 50000;
    return popMunicipio || 50000;
  }
  return { bairro: 10000, distrito: 60000, municipio: 150000, estado: 1500000, nacional: 10000000 }[abrangencia] || 50000;
}
/** Valores dos marcadores estáticos de um simulado (local + glossário). */
function valoresMarcadores(s) {
  const cat = catalogo();
  return Object.assign({}, T.glossario(cat, s.pais), T.valoresLocal(cat, s.pais, s.localidade));
}
/** Reaplica as regras do território (tira o automático antigo e põe o novo). */
function aplicarTerritorio(s) {
  const e = emergencia(s.emergencia) || {};
  return T.aplicarRegras(s, regras(), e.categoria || 'geral', valoresMarcadores(s));
}
/** Redistribui os dias dos cenários pelo calendário (modo em dias). */
function distribuirDias(s, ref, refN) {
  const n = s.formato.dias_virtuais;
  const dias = T.diasPadrao(n, s.cenarios.length, ref, refN);
  s.cenarios.forEach((c, i) => { c.dia = dias[i]; });
  s.notas_dias = (s.notas_dias || []).map(x => ({ dia: Math.max(1, Math.min(n, refN ? 1 + Math.round((x.dia - 1) * (n - 1) / Math.max(1, refN - 1)) : x.dia)), texto: x.texto }));
  return s;
}

/** Conteúdo de um simulado novo. */
function criar(opcoes) {
  const cat = catalogo();
  const p = pais(opcoes.pais);
  if (!p) throw new Error(__('País desconhecido.'));
  const e = emergencia(opcoes.emergencia);
  if (!e) throw new Error(__('Emergência desconhecida.'));
  const m = escolherModelo(e, p.id);
  const origem = m.pais;
  const { loc, fuso, populacao: popMun } = lerLocalidade(p, opcoes.localidade);
  const valores = Object.assign({}, T.glossario(cat, p.id), T.valoresLocal(cat, p.id, loc));
  const s = normalizar(m.generico ? T.resolverTudo(m, valores) : m);
  s.pais = p.id;
  s.emergencia = e.id;
  s.idioma = ['pt-BR', 'pt', 'en'].indexOf(opcoes.idioma) >= 0 ? opcoes.idioma : 'pt-BR';
  s.localidade = loc;
  const temLocal = !!(loc.municipio || loc.regiao || loc.lugar);
  if (e.id === 'branco') {
    s.centro = p.centro;
    s.finalidade = s.finalidade.replace(__('[país]'), p.nome);
    s.titulo = '';
  } else if (!m.generico && origem && origem !== p.id) {
    const po = pais(origem);
    s.adaptado_de = { modelo: m.modelo, pais: origem, pais_nome: po ? po.nome : origem, termos: m.termos_locais || [] };
    s.local = '';
    s.titulo = __('SimEx ') + e.curto + ' · ' + (loc.municipio || p.nome);
  }
  if (m.generico || (temLocal && origem !== p.id) || e.id === 'branco') s.local = temLocal ? valores.local + ' · ' + p.nome : p.nome;
  if (m.generico) s.centro = p.id === 'BR' ? 'COE' : p.centro;
  s.termos_locais = [];
  // território
  const ot = opcoes.territorio || {};
  const abr = ot.abrangencia || 'municipio';
  s.territorio = Object.assign({}, s.territorio, {
    abrangencia: abr, zona: ot.zona || s.territorio.zona, agua: ot.agua || 'rede', esgoto: ot.esgoto || 'rede', energia: ot.energia || 'estavel',
    sinal: ot.sinal || 'internet', acesso: ot.acesso || 'pavimentada',
    populacao: +ot.populacao > 0 ? Math.round(+ot.populacao) : populacaoSugerida(p, loc, abr, popMun)
  });
  // formato
  const of = opcoes.formato || {};
  const refN = (m.formato && m.formato.dias_virtuais) || 21;
  s.formato = {
    modo: of.modo === 'dias' ? 'dias' : 'ao_vivo', dias_virtuais: +of.dias_virtuais || refN, dias_reais_min: +of.dias_reais_min || 3,
    fuso, data_historia: /^\d{4}-\d{2}-\d{2}$/.test(of.data_historia || '') ? of.data_historia : hojeEm(fuso)
  };
  // ambiente
  const amb = ambiente(opcoes.ambiente) || ambiente(e.ambiente) || ambiente(m.ambiente) || cat.ambientes[0];
  if (amb.id !== m.ambiente) {
    const antigo = ambiente(m.ambiente);
    s.cenarios.forEach((c, i) => {
      const k = antigo ? antigo.locais.findIndex(l => l.id === c.local) : -1;
      c.local = amb.locais[k >= 0 ? k : i % amb.locais.length].id;
    });
  }
  s.ambiente = amb.id;
  s.modelo = m.modelo;
  const sn = normalizar(s);
  distribuirDias(sn, (m.cenarios || []).map(c => +c.dia || 0), refN);
  aplicarTerritorio(sn);
  return normalizar(sn);
}

/** Resumo dos modelos para o assistente (sem o conteúdo inteiro). */
function resumos() {
  const out = [];
  catalogo().emergencias.forEach(e => {
    (e.modelos || [e.modelo]).filter(existeModelo).forEach(id => {
      const m = modeloBruto(id);
      out.push({
        emergencia: e.id, modelo: m.modelo, pais: m.pais, generico: !!m.generico, ambiente: m.ambiente, titulo: m.titulo, subtitulo: m.subtitulo,
        cenarios: (m.cenarios || []).map(c => c.titulo), revisao: m.fonte && m.fonte.revisao, rascunho: !!(m.fonte && m.fonte.rascunho),
        correcoes: (m.fonte && m.fonte.correcoes || []).length, dias: (m.formato && m.formato.dias_virtuais) || 21,
        dias_cenarios: (m.cenarios || []).map(c => +c.dia || 0)
      });
    });
  });
  return out;
}

module.exports = {
  catalogo, modeloBruto, normalizar, criar, resumos, pais, emergencia, ambiente, regras, tarefas, ufs, municipios, municipio, brasil,
  escolherModelo, aplicarTerritorio, distribuirDias, valoresMarcadores, populacaoSugerida, REGRAS_PADRAO, HOTWASH_PADRAO, PAPEIS_PADRAO, TIPOS_INJECT
};
