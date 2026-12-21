/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — o simulado em abas de planilha.

   Cada simulado é um .xlsx próprio (o "banco" do simulado). As abas de
   conteúdo são legíveis no Excel — uma linha por cenário, por pergunta, por
   item da lista de verificação — e as abas da aplicação guardam o que
   acontece na sala (participantes, contribuições, decisões, avaliação).

   paraAbas(registro) → abas para xlsx.escrever
   deAbas(abas)       → registro { meta, conteudo, sala }
   ========================================================================== */
'use strict';

const LINHAS = '\n';

function s(v) { return v == null ? '' : String(v); }
function n(v, d) { const x = parseFloat(v); return isFinite(x) ? x : d; }
function linhas(v) { return s(v) === '' ? [] : s(v).split(/\r?\n/); }
function json(v, d) { if (v === '' || v == null) return d; try { return JSON.parse(v); } catch (e) { return d; } }
function semCabecalho(aba) { return (aba || []).slice(1).filter(l => l && l.some(c => c !== '' && c != null)); }

/* campos simples da aba "Simulado" */
const CAMPOS = [
  ['modelo'], ['pais'], ['emergencia'], ['ambiente'], ['foco'], ['tipo_exercicio'], ['centro'],
  ['titulo'], ['subtitulo'], ['local'], ['data_aplicacao'], ['introducao'], ['finalidade'], ['palavra_codigo'],
  ['abertura_min', 'num'], ['hotwash_min', 'num'],
  ['escopo_inclui', 'lista'], ['escopo_exclui', 'lista'], ['referencias', 'lista'], ['requisitos', 'lista'],
  ['monitoramento', 'lista'], ['hotwash', 'lista'], ['termos_locais', 'lista']
];

const ABAS = {
  sobre: 'Sobre', simulado: 'Simulado', objetivos: 'Objetivos', regras: 'Regras', cenarios: 'Cenários',
  injects: 'Injects', perguntas: 'Perguntas', acoes: 'Ações esperadas', checklist: 'Lista de verificação',
  papeis: 'Papéis na aplicação', funcoes: 'Funções no SGI', grupos: 'Grupos', definicoes: 'Definições',
  territorio: 'Território', notas: 'Notas e tarefas', estado: 'Estado da sala', calendario: 'Calendário', participantes: 'Participantes', contribuicoes: 'Contribuições', decisoes: 'Decisões',
  avaliacao: 'Avaliação', lacunas: 'Lacunas', melhoria: 'Plano de melhoria', eventos: 'Eventos'
};

function paraAbas(reg, opcoes) {
  opcoes = opcoes || {};
  const copia = !!opcoes.copia;   // cópia para baixar: sem a chave da equipa nem os códigos dos participantes
  const m = reg.meta || {}, c = reg.conteudo || {}, sala = reg.sala || {};
  const abas = [];
  abas.push({
    nome: ABAS.sobre, cabecalho: false, larguras: [22, 90],
    linhas: [
      ['Construtor de Simulados', 'dotLAB Brazil · parceria com o ProEpi'],
      ['Simulado', s(m.slug)],
      ['Título', s(c.titulo)],
      ['Estado', s(m.status)],
      ['Código da sala', s(m.codigo)],
      ['Criado em', s(m.criado_em)],
      ['Publicado em', s(m.publicado_em)],
      ['Atualizado em', s(m.atualizado_em)],
      ['', ''],
      ['Atenção', 'Este arquivo é o banco de dados do simulado. Enquanto o servidor estiver a funcionar, não o abra no Excel para editar: use o botão «Baixar Excel» no painel, que entrega uma cópia. Se abrir este arquivo, feche-o para o servidor conseguir gravar.'],
      ['meta', JSON.stringify({ slug: m.slug, n: m.n, status: m.status, codigo: m.codigo, chave: copia ? '' : m.chave, criado_em: m.criado_em, publicado_em: m.publicado_em, atualizado_em: m.atualizado_em })]
    ]
  });
  const ci = c.cenario_inicial || {};
  const simulado = [['campo', 'valor']];
  CAMPOS.forEach(([k, t]) => simulado.push([k, t === 'lista' ? (c[k] || []).join(LINHAS) : (t === 'num' ? n(c[k], 0) : s(c[k]))]));
  simulado.push(['cenario_inicial.data_local', s(ci.data_local)]);
  simulado.push(['cenario_inicial.situacao_pais', s(ci.situacao_pais)]);
  simulado.push(['cenario_inicial.estado_centro', s(ci.estado_centro)]);
  simulado.push(['cenario_inicial.contexto', s(ci.contexto)]);
  simulado.push(['intervalo.apos', c.intervalo ? c.intervalo.apos : '']);
  simulado.push(['intervalo.duracao', c.intervalo ? c.intervalo.duracao : '']);
  const f = c.fonte || {};
  simulado.push(['fonte.grupo', s(f.grupo)]);
  simulado.push(['fonte.revisao', s(f.revisao)]);
  simulado.push(['fonte.arquivos', (f.arquivos || []).join(LINHAS)]);
  simulado.push(['fonte.correcoes', (f.correcoes || []).join(LINHAS)]);
  simulado.push(['fonte.rascunho', f.rascunho ? 'sim' : '']);
  simulado.push(['adaptado_de', c.adaptado_de ? JSON.stringify(c.adaptado_de) : '']);
  abas.push({ nome: ABAS.simulado, linhas: simulado, larguras: [30, 100] });

  abas.push({ nome: ABAS.objetivos, linhas: [['n', 'objetivo']].concat((c.objetivos || []).map((o, i) => [i + 1, o])), larguras: [5, 110] });
  abas.push({ nome: ABAS.regras, linhas: [['n', 'titulo', 'texto']].concat((c.regras || []).map((r, i) => [i + 1, r.titulo, r.texto])), larguras: [5, 26, 80] });

  const cens = c.cenarios || [];
  abas.push({
    nome: ABAS.cenarios, larguras: [5, 6, 34, 28, 16, 9, 10, 50, 70, 40, 40, 30, 50, 8],
    linhas: [['n', 'id', 'titulo', 'tempo_simulado', 'local', 'duracao', 'fases', 'ponto_situacao', 'situacao', 'funcoes_acionadas', 'observar', 'capacidades', 'fecho', 'dia']]
      .concat(cens.map((x, i) => [i + 1, x.id, x.titulo, x.tempo_simulado, x.local, x.duracao, (x.fases || []).join('+'), x.ponto_situacao,
        (x.situacao || []).join(LINHAS), x.funcoes_acionadas, x.observar, (x.capacidades || []).join(LINHAS), x.fecho, n(x.dia, 0)]))
  });
  const inj = [['cenario', 'n', 'tipo', 'rotulo', 'origem', 'texto']];
  cens.forEach(x => (x.injects || []).forEach((j, k) => inj.push([x.id, k + 1, j.tipo, j.rotulo, j.origem, j.texto])));
  abas.push({ nome: ABAS.injects, linhas: inj, larguras: [9, 5, 12, 26, 30, 90] });
  const per = [['cenario', 'tipo', 'n', 'texto']];
  cens.forEach(x => {
    (x.perguntas || []).forEach((q, k) => per.push([x.id, 'norteadora', k + 1, q]));
    (x.reserva || []).forEach((q, k) => per.push([x.id, 'reserva', k + 1, q]));
  });
  abas.push({ nome: ABAS.perguntas, linhas: per, larguras: [9, 12, 5, 100] });
  const ac = [['cenario', 'n', 'texto']];
  cens.forEach(x => (x.acoes_esperadas || []).forEach((q, k) => ac.push([x.id, k + 1, q])));
  abas.push({ nome: ABAS.acoes, linhas: ac, larguras: [9, 5, 110] });
  abas.push({ nome: ABAS.checklist, linhas: [['n', 'cenario', 'item']].concat((c.checklist || []).map((x, i) => [i + 1, x.cenario, x.item])), larguras: [5, 9, 100] });
  abas.push({ nome: ABAS.papeis, linhas: [['papel', 'descricao', 'responsavel']].concat((c.papeis_aplicacao || []).map(x => [x.papel, x.descricao, x.responsavel])), larguras: [24, 70, 30] });
  abas.push({ nome: ABAS.funcoes, linhas: [['funcao', 'instituicao', 'responsabilidade']].concat((c.funcoes_sgi || []).map(x => [x.funcao, x.instituicao, x.responsabilidade])), larguras: [28, 50, 60] });
  abas.push({ nome: ABAS.grupos, linhas: [['grupo', 'instituicoes']].concat((c.grupos || []).map(x => [x.nome, x.instituicoes])), larguras: [32, 110] });
  abas.push({ nome: ABAS.definicoes, linhas: [['termo', 'definicao']].concat((c.definicoes || []).map(x => [x.termo, x.definicao])), larguras: [32, 110] });
  const L = c.localidade || {}, t = c.territorio || {}, fm = c.formato || {};
  abas.push({
    nome: ABAS.territorio, larguras: [26, 100],
    linhas: [['campo', 'valor'],
      ['localidade.uf', s(L.uf)], ['localidade.estado', s(L.estado)], ['localidade.municipio', s(L.municipio)], ['localidade.codigo_ibge', s(L.codigo_ibge)],
      ['localidade.regiao', s(L.regiao)], ['localidade.lugar', s(L.lugar)],
      ['territorio.abrangencia', s(t.abrangencia)], ['territorio.populacao', n(t.populacao, 0)], ['territorio.zona', s(t.zona)],
      ['territorio.agua', s(t.agua)], ['territorio.esgoto', s(t.esgoto)], ['territorio.energia', s(t.energia)], ['territorio.sinal', s(t.sinal)], ['territorio.acesso', s(t.acesso)],
      ['formato.modo', s(fm.modo)], ['formato.dias_virtuais', n(fm.dias_virtuais, 21)], ['formato.dias_reais_min', n(fm.dias_reais_min, 3)],
      ['formato.fuso', s(fm.fuso)], ['formato.data_historia', s(fm.data_historia)],
      ['curva', c.curva ? JSON.stringify(c.curva) : ''], ['territorio.auto', JSON.stringify(t.auto || [])]]
  });
  abas.push({
    nome: ABAS.notas, larguras: [10, 14, 100],
    linhas: [['tipo', 'dia_ou_fase', 'texto']]
      .concat((c.notas_dias || []).map(x => ['nota', x.dia, x.texto]))
      .concat((c.tarefas || []).map(x => ['tarefa', x.fase, x.texto]))
  });

  /* ---------- aplicação ---------- */
  const e = sala.estado || {};
  abas.push({
    nome: ABAS.estado, larguras: [20, 100],
    linhas: [['campo', 'valor'],
      ['etapa', n(e.etapa, 0)], ['versao', n(e.versao, 1)], ['iniciado_em', s(e.iniciado_em)], ['encerrado_em', s(e.encerrado_em)],
      ['crono', e.crono ? JSON.stringify(e.crono) : ''], ['injects', JSON.stringify(e.injects || {})], ['suspenso', e.suspenso ? JSON.stringify(e.suspenso) : ''],
      ['dias', e.dias ? JSON.stringify(e.dias) : '']]
  });
  const cal = [['grupo', 'dia', 'concluido_em', 'por']];
  const gd = (e.dias && e.dias.grupos) || {};
  Object.keys(gd).forEach(g => Object.keys(gd[g].concluidos || {}).map(Number).sort((a, b) => a - b).forEach(d => {
    const x = gd[g].concluidos[d] || {};
    cal.push([g, d, s(x.em), s(x.por)]);
  }));
  abas.push({ nome: ABAS.calendario, linhas: cal, larguras: [34, 6, 24, 30] });
  abas.push({
    nome: ABAS.participantes, larguras: [12, 30, 30, 26, 26, 40, 20, 22, 22],
    linhas: [['id', 'nome', 'instituicao', 'grupo', 'funcao', 'avatar', 'token_hash', 'entrou_em', 'ultimo_acesso']]
      .concat((sala.participantes || []).map(p => [p.id, p.nome, p.instituicao, p.grupo, p.funcao, p.avatar ? JSON.stringify(p.avatar) : '', copia ? '' : p.token_hash, p.entrou_em, p.ultimo_acesso]))
  });
  abas.push({
    nome: ABAS.contribuicoes, larguras: [12, 12, 26, 22, 9, 8, 90, 22, 6, 10],
    linhas: [['id', 'participante', 'nome', 'grupo', 'cenario', 'pergunta', 'texto', 'criado_em', 'dia', 'tipo']]
      .concat((sala.contribuicoes || []).map(x => [x.id, x.participante, x.nome, x.grupo, x.cenario, x.pergunta, x.texto, x.criado_em, x.dia || '', x.tipo || '']))
  });
  abas.push({
    nome: ABAS.decisoes, larguras: [12, 9, 8, 90, 20, 22],
    linhas: [['id', 'cenario', 'pergunta', 'texto', 'autor', 'criado_em']]
      .concat((sala.decisoes || []).map(x => [x.id, x.cenario, x.pergunta, x.texto, x.autor, x.criado_em]))
  });
  abas.push({
    nome: ABAS.avaliacao, larguras: [6, 9, 70, 8, 60, 22, 30],
    linhas: [['item', 'cenario', 'descricao', 'nota', 'observacao', 'atualizado_em', 'grupo']]
      .concat((sala.avaliacao || []).map(x => [x.item, x.cenario, x.descricao, x.nota, x.observacao, x.atualizado_em, x.grupo || '']))
  });
  abas.push({
    nome: ABAS.lacunas, larguras: [12, 9, 26, 30, 80, 20, 22],
    linhas: [['id', 'cenario', 'funcao', 'secao_plano', 'texto', 'autor', 'criado_em']]
      .concat((sala.lacunas || []).map(x => [x.id, x.cenario, x.funcao, x.secao_plano, x.texto, x.autor, x.criado_em]))
  });
  abas.push({
    nome: ABAS.melhoria, larguras: [12, 70, 30, 16, 30, 22],
    linhas: [['id', 'acao', 'responsavel', 'prazo', 'origem', 'criado_em']]
      .concat((sala.melhoria || []).map(x => [x.id, x.acao, x.responsavel, x.prazo, x.origem, x.criado_em]))
  });
  abas.push({
    nome: ABAS.eventos, larguras: [22, 22, 26, 80],
    linhas: [['quando', 'quem', 'evento', 'detalhe']].concat((sala.eventos || []).slice(-2000).map(x => [x.quando, x.quem, x.evento, x.detalhe]))
  });
  return abas;
}

function deAbas(abas) {
  const A = nome => abas[nome] || [];
  // meta
  let meta = {};
  A(ABAS.sobre).forEach(l => { if (l[0] === 'meta') meta = json(l[1], {}); });
  // conteúdo
  const c = {};
  const kv = {};
  semCabecalho(A(ABAS.simulado)).forEach(l => { kv[s(l[0])] = l[1]; });
  CAMPOS.forEach(([k, t]) => { c[k] = t === 'lista' ? linhas(kv[k]) : (t === 'num' ? n(kv[k], undefined) : s(kv[k])); });
  c.cenario_inicial = {
    data_local: s(kv['cenario_inicial.data_local']), situacao_pais: s(kv['cenario_inicial.situacao_pais']),
    estado_centro: s(kv['cenario_inicial.estado_centro']), contexto: s(kv['cenario_inicial.contexto'])
  };
  c.intervalo = n(kv['intervalo.duracao'], 0) ? { apos: n(kv['intervalo.apos'], 2), duracao: n(kv['intervalo.duracao'], 15) } : null;
  c.fonte = { grupo: s(kv['fonte.grupo']), revisao: s(kv['fonte.revisao']), arquivos: linhas(kv['fonte.arquivos']), correcoes: linhas(kv['fonte.correcoes']) };
  c.fonte.rascunho = s(kv['fonte.rascunho']) === 'sim';
  c.adaptado_de = json(kv.adaptado_de, null);
  c.objetivos = semCabecalho(A(ABAS.objetivos)).map(l => s(l[1]));
  const reg = semCabecalho(A(ABAS.regras)).map(l => ({ titulo: s(l[1]), texto: s(l[2]) }));
  if (reg.length) c.regras = reg;
  const porId = {};
  c.cenarios = semCabecalho(A(ABAS.cenarios)).sort((a, b) => n(a[0], 0) - n(b[0], 0)).map(l => {
    const x = {
      id: s(l[1]), titulo: s(l[2]), tempo_simulado: s(l[3]), local: s(l[4]), duracao: n(l[5], 20),
      fases: s(l[6]).split('+').map(v => n(v, 0)), ponto_situacao: s(l[7]), situacao: linhas(l[8]),
      funcoes_acionadas: s(l[9]), observar: s(l[10]), capacidades: linhas(l[11]), fecho: s(l[12]), dia: n(l[13], 0),
      injects: [], perguntas: [], reserva: [], acoes_esperadas: []
    };
    porId[x.id] = x;
    return x;
  });
  semCabecalho(A(ABAS.injects)).sort((a, b) => n(a[1], 0) - n(b[1], 0)).forEach(l => {
    const x = porId[s(l[0])]; if (x) x.injects.push({ tipo: s(l[2]), rotulo: s(l[3]), origem: s(l[4]), texto: s(l[5]) });
  });
  semCabecalho(A(ABAS.perguntas)).sort((a, b) => n(a[2], 0) - n(b[2], 0)).forEach(l => {
    const x = porId[s(l[0])]; if (!x) return;
    (s(l[1]) === 'reserva' ? x.reserva : x.perguntas).push(s(l[3]));
  });
  semCabecalho(A(ABAS.acoes)).sort((a, b) => n(a[1], 0) - n(b[1], 0)).forEach(l => {
    const x = porId[s(l[0])]; if (x) x.acoes_esperadas.push(s(l[2]));
  });
  c.checklist = semCabecalho(A(ABAS.checklist)).sort((a, b) => n(a[0], 0) - n(b[0], 0)).map(l => ({ cenario: s(l[1]), item: s(l[2]) }));
  c.papeis_aplicacao = semCabecalho(A(ABAS.papeis)).map(l => ({ papel: s(l[0]), descricao: s(l[1]), responsavel: s(l[2]) }));
  c.funcoes_sgi = semCabecalho(A(ABAS.funcoes)).map(l => ({ funcao: s(l[0]), instituicao: s(l[1]), responsabilidade: s(l[2]) }));
  c.grupos = semCabecalho(A(ABAS.grupos)).map(l => ({ nome: s(l[0]), instituicoes: s(l[1]) }));
  c.definicoes = semCabecalho(A(ABAS.definicoes)).map(l => ({ termo: s(l[0]), definicao: s(l[1]) }));
  const tkv = {};
  semCabecalho(A(ABAS.territorio)).forEach(l => { tkv[s(l[0])] = l[1]; });
  if (Object.keys(tkv).length) {
    c.localidade = { uf: s(tkv['localidade.uf']), estado: s(tkv['localidade.estado']), municipio: s(tkv['localidade.municipio']), codigo_ibge: s(tkv['localidade.codigo_ibge']), regiao: s(tkv['localidade.regiao']), lugar: s(tkv['localidade.lugar']) };
    c.territorio = {
      abrangencia: s(tkv['territorio.abrangencia']), populacao: n(tkv['territorio.populacao'], 0), zona: s(tkv['territorio.zona']), agua: s(tkv['territorio.agua']),
      esgoto: s(tkv['territorio.esgoto']), energia: s(tkv['territorio.energia']), sinal: s(tkv['territorio.sinal']), acesso: s(tkv['territorio.acesso']),
      auto: json(tkv['territorio.auto'], [])
    };
    c.formato = { modo: s(tkv['formato.modo']), dias_virtuais: n(tkv['formato.dias_virtuais'], 21), dias_reais_min: n(tkv['formato.dias_reais_min'], 3), fuso: s(tkv['formato.fuso']), data_historia: s(tkv['formato.data_historia']) };
    c.curva = json(tkv.curva, null);
  }
  const notas = semCabecalho(A(ABAS.notas));
  c.notas_dias = notas.filter(l => s(l[0]) === 'nota').map(l => ({ dia: n(l[1], 1), texto: s(l[2]) }));
  c.tarefas = notas.filter(l => s(l[0]) === 'tarefa').map(l => ({ fase: s(l[1]), texto: s(l[2]) }));

  // aplicação
  const ekv = {};
  semCabecalho(A(ABAS.estado)).forEach(l => { ekv[s(l[0])] = l[1]; });
  const sala = {
    estado: {
      etapa: n(ekv.etapa, 0), versao: n(ekv.versao, 1), iniciado_em: s(ekv.iniciado_em), encerrado_em: s(ekv.encerrado_em),
      crono: json(ekv.crono, null), injects: json(ekv.injects, {}), suspenso: json(ekv.suspenso, null), dias: json(ekv.dias, null) || undefined
    },
    participantes: semCabecalho(A(ABAS.participantes)).map(l => ({
      id: s(l[0]), nome: s(l[1]), instituicao: s(l[2]), grupo: s(l[3]), funcao: s(l[4]), avatar: json(l[5], null),
      token_hash: s(l[6]), entrou_em: s(l[7]), ultimo_acesso: s(l[8])
    })),
    contribuicoes: semCabecalho(A(ABAS.contribuicoes)).map(l => ({
      id: s(l[0]), participante: s(l[1]), nome: s(l[2]), grupo: s(l[3]), cenario: s(l[4]), pergunta: n(l[5], 0), texto: s(l[6]), criado_em: s(l[7]),
      dia: n(l[8], 0) || undefined, tipo: s(l[9]) || undefined
    })),
    decisoes: semCabecalho(A(ABAS.decisoes)).map(l => ({ id: s(l[0]), cenario: s(l[1]), pergunta: l[2] === '' ? '' : n(l[2], ''), texto: s(l[3]), autor: s(l[4]), criado_em: s(l[5]) })),
    avaliacao: semCabecalho(A(ABAS.avaliacao)).map(l => ({ item: n(l[0], 0), cenario: s(l[1]), descricao: s(l[2]), nota: s(l[3]), observacao: s(l[4]), atualizado_em: s(l[5]), grupo: s(l[6]) })),
    lacunas: semCabecalho(A(ABAS.lacunas)).map(l => ({ id: s(l[0]), cenario: s(l[1]), funcao: s(l[2]), secao_plano: s(l[3]), texto: s(l[4]), autor: s(l[5]), criado_em: s(l[6]) })),
    melhoria: semCabecalho(A(ABAS.melhoria)).map(l => ({ id: s(l[0]), acao: s(l[1]), responsavel: s(l[2]), prazo: s(l[3]), origem: s(l[4]), criado_em: s(l[5]) })),
    eventos: semCabecalho(A(ABAS.eventos)).map(l => ({ quando: s(l[0]), quem: s(l[1]), evento: s(l[2]), detalhe: s(l[3]) }))
  };
  return { meta, conteudo: c, sala };
}

module.exports = { paraAbas, deAbas, ABAS };
