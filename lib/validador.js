/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — validador.

   As regras saem das cinco revisões da ToT lusófona (Praia, nov/2026): o que
   os revisores pediram a todos os grupos vira verificação automática.
   Roda no servidor (antes de publicar) e no navegador (enquanto se edita).

   Cada item: { nivel: 'erro' | 'aviso' | 'dica', secao, caminho, msg }
   - erro  : impede a publicação
   - aviso : publica, mas a revisão por pares apontaria
   - dica  : sugestão
   ========================================================================== */
/* Texto no idioma escolhido: no navegador vem do i18n.js; no servidor, do idioma de cada pedido. */
var __ = (typeof window !== 'undefined' && window.__) || (typeof require === 'function' ? require('./idioma').__ : function (s) { return s; });
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.VALIDADOR = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function vazio(s) { return !String(s == null ? '' : s).trim(); }
  function txt(s) { return String(s == null ? '' : s).trim(); }
  function preenchidos(lista) { return (lista || []).filter(function (x) { return !vazio(x); }); }

  var SIM_NAO = /^(é|há|existe|existem|foi|foram|está|estão|deve|devem|pode|podem|justifica-se|tem|têm|houve|haverá|será|serão|caso sim)\b/i;
  var TESTE_CONHECIMENTO = /^(menciona|mencione|cite|liste|enumere|que figura)\b/i;
  var OBJ_NAO_SMART = /^(verificar se|observar se|avaliar se|testar se|determinar se|verificar|observar|avaliar|testar|determinar|conhecer|compreender)\b/i;
  var DECISAO_PRONTA = /\b(foi|foram) (ativad|desativad)|\bdeclar(ou|a) (o |a )?(fim|surto|epidemia)|autoriz(ou|a) a ativação|sem consenso para ativar|não houve consenso em ativar/i;
  var PLACEHOLDER = /\[[^\]]{0,60}\]|\bXX+\b/;

  function validar(s, ctx) {
    ctx = ctx || {};
    var itens = [];
    function add(nivel, secao, caminho, msg) { itens.push({ nivel: nivel, secao: secao, caminho: caminho, msg: msg }); }
    s = s || {};

    /* ---------- identificação ---------- */
    if (vazio(s.titulo)) add('erro', 'identificacao', 'titulo', __('Dê um título ao simulado.'));
    if (vazio(s.pais)) add('erro', 'identificacao', 'pais', __('Escolha o país.'));
    if (vazio(s.local)) add('aviso', 'identificacao', 'local', __('Indique o local do cenário (município, província ou bairro).'));
    if (vazio(s.ambiente)) add('aviso', 'identificacao', 'ambiente', __('Escolha o ambiente onde a história acontece (hospital, comunidade, atenção básica…).'));

    /* ---------- território, marcadores e formato ---------- */
    var t = s.territorio || {}, L = s.localidade || {}, f = s.formato || {};
    if (s.pais === 'BR' && ['bairro', 'distrito', 'municipio'].indexOf(t.abrangencia) >= 0 && vazio(L.municipio)) add('aviso', 'territorio', 'localidade', __('Escolha o estado e o município.'));
    if (!(+t.populacao > 0)) add('erro', 'territorio', 'territorio.populacao', __('Indique a população estimada do território: é ela que dá a escala dos números.'));
    else if (t.abrangencia === 'bairro' && +t.populacao > 200000) add('aviso', 'territorio', 'territorio.populacao', __('A população de um bairro está acima de 200 mil habitantes. Confira a abrangência.'));
    var conhecidos = ctx.marcadores || ['casos', 'casos_novos', 'internados', 'obitos', 'incidencia', 'populacao', 'dia', 'data', 'dias_total'];
    var vistos = {};
    (function andar(o, caminho) {
      if (typeof o === 'string') {
        var re = /\{([a-z_]+)\}/g, m;
        while ((m = re.exec(o))) if (conhecidos.indexOf(m[1]) < 0 && !vistos[m[1]]) { vistos[m[1]] = 1; add('erro', 'identificacao', caminho, 'Marcador desconhecido {' + m[1] + '} (em ' + caminho + __('). Use um da lista ou escreva o texto.')); }
      } else if (Array.isArray(o)) o.forEach(function (x, i) { andar(x, caminho + '.' + i); });
      else if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (k !== 'auto' && k !== 'fonte') andar(o[k], caminho ? caminho + '.' + k : k); });
    })(s, '');
    if (f.modo === 'dias') {
      var nd = +f.dias_virtuais, mr = +f.dias_reais_min;
      if (!(nd >= 5 && nd <= 60)) add('erro', 'formato', 'formato.dias_virtuais', __('O calendário precisa de 5 a 60 dias virtuais.'));
      if (!(mr >= 1 && mr <= nd)) add('erro', 'formato', 'formato.dias_reais_min', __('O mínimo de dias reais vai de 1 até o número de dias virtuais.'));
      if (ctx.dias_minimos && nd < ctx.dias_minimos) add('aviso', 'formato', 'formato.dias_virtuais', __('Esta situação pede pelo menos ') + ctx.dias_minimos + __(' dias virtuais para a história caber (incubação, investigação, resposta).'));
      var antes = 0;
      (s.cenarios || []).forEach(function (c, i) {
        var d = +c.dia;
        if (!(d >= 1 && d <= nd - 1)) add('erro', 'formato', 'cenarios.' + i + '.dia', __('Cenário ') + (i + 1) + __(': escolha um dia entre 1 e ') + (nd - 1) + __(' (o último dia é o hotwash).'));
        else if (d <= antes) add('erro', 'formato', 'cenarios.' + i + '.dia', __('Cenário ') + (i + 1) + __(' está no dia ') + d + __(', que não vem depois do cenário anterior.'));
        antes = Math.max(antes, d || 0);
      });
      if (!(s.grupos || []).filter(function (g) { return !vazio(g.nome); }).length) add('aviso', 'formato', 'grupos', __('Sem grupos, todos os participantes avançam juntos, como um só grupo («Sala»).'));
      if (!(s.hotwash || []).filter(function (x) { return !vazio(x); }).length) add('erro', 'formato', 'hotwash', __('O último dia é o hotwash: escreva pelo menos uma pergunta.'));
      if (mr > 0 && nd / mr > 10) add('dica', 'formato', 'formato.dias_reais_min', __('São ') + Math.ceil(nd / mr) + __(' dias virtuais por dia real. Pode ser muito para discutir com calma.'));
    }

    /* ---------- nota conceitual ---------- */
    if (vazio(s.introducao)) add('aviso', 'nota', 'introducao', __('Escreva a introdução: contexto do país, por que fazer o exercício agora e que o cenário é fictício.'));
    if (vazio(s.finalidade)) add('erro', 'nota', 'finalidade', __('Escreva a finalidade em uma frase.'));
    else {
      if (/^(testar|avaliar)\b/i.test(txt(s.finalidade))) add('aviso', 'nota', 'finalidade', __('A finalidade começa com «') + txt(s.finalidade).split(/\s/)[0] + __('». As revisões pedem «Explorar…»: em um exercício de mesa não se testa, explora-se.'));
      if (PLACEHOLDER.test(s.finalidade)) add('erro', 'nota', 'finalidade', __('A finalidade ainda tem campos entre parênteses retos para preencher.'));
      if (txt(s.finalidade).length > 280) add('dica', 'nota', 'finalidade', __('A finalidade está longa. Basta uma frase, do alerta à desativação.'));
    }
    var objs = preenchidos(s.objetivos);
    if (!objs.length) add('erro', 'nota', 'objetivos', __('Escreva pelo menos um objetivo específico (até 3, formato SMART).'));
    if (objs.length > 3) add('aviso', 'nota', 'objetivos', __('São ') + objs.length + __(' objetivos. O modelo pede até 3.'));
    (s.objetivos || []).forEach(function (o, i) {
      if (vazio(o)) return;
      if (OBJ_NAO_SMART.test(txt(o))) add('aviso', 'nota', 'objetivos.' + i, __('Objetivo ') + (i + 1) + __(' começa com «') + txt(o).split(/\s/).slice(0, 2).join(' ') + __('»: vira pergunta de sim/não. Diga o que o grupo produz (identificar, registrar, atribuir responsável e prazo…).'));
      if (!/\d/.test(o) && !/cenário/i.test(o)) add('aviso', 'nota', 'objetivos.' + i, __('Objetivo ') + (i + 1) + __(' não está ligado a um cenário nem a um número. Ligue-o a um cenário e a um resultado observável.'));
    });
    if (!preenchidos(s.escopo_inclui).length) add('aviso', 'nota', 'escopo_inclui', __('Diga o que entra no exercício (escopo).'));
    if (!preenchidos(s.escopo_exclui).length) add('dica', 'nota', 'escopo_exclui', __('Diga o que fica fora do exercício: ajuda a manter a discussão no objetivo.'));

    /* ---------- cenário inicial ---------- */
    var ci = s.cenario_inicial || {};
    if (vazio(ci.data_local)) add('aviso', 'inicial', 'cenario_inicial.data_local', __('Indique a data e o local do cenário inicial.'));
    if (vazio(ci.estado_centro)) add('aviso', 'inicial', 'cenario_inicial.estado_centro', __('Diga em que modo está o centro de operações no início (vigilância, monitoramento, alerta…).'));
    if (vazio(ci.contexto) && vazio(ci.situacao_pais)) add('aviso', 'inicial', 'cenario_inicial.contexto', __('Descreva o contexto antes do primeiro alerta.'));

    /* ---------- cenários ---------- */
    var cens = s.cenarios || [];
    if (!cens.length) add('erro', 'cenarios', 'cenarios', __('O simulado precisa de pelo menos um cenário.'));
    var locais = null;
    if (ctx.ambientes && s.ambiente) {
      var amb = ctx.ambientes.filter(function (a) { return a.id === s.ambiente; })[0];
      if (amb) locais = amb.locais.map(function (l) { return l.id; });
    }
    cens.forEach(function (c, i) {
      var p = 'cenarios.' + i, n = __('Cenário ') + (i + 1);
      if (vazio(c.titulo)) add('erro', 'cenarios', p + '.titulo', n + __(': falta o título.'));
      if (vazio(c.tempo_simulado)) add('aviso', 'cenarios', p + '.tempo_simulado', n + __(': indique a data e a hora simuladas.'));
      var sit = preenchidos(c.situacao), inj = (c.injects || []).filter(function (x) { return x && !vazio(x.texto); });
      if (!sit.length && !inj.length) add('erro', 'cenarios', p + '.situacao', n + __(': falta a situação.'));
      var tamanho = sit.join(' ').length;
      if (sit.length > 5 || tamanho > 1100) add('aviso', 'cenarios', p + '.situacao', n + __(': a situação está longa (') + sit.length + ' frases). Deixe 4 ou 5 frases no ecrã; o detalhe vai para os injects ou para o guia do facilitador.');
      sit.concat(inj.map(function (x) { return x.texto; })).forEach(function (t) {
        var m = DECISAO_PRONTA.exec(t);
        if (m) add('aviso', 'cenarios', p + '.situacao', n + __(': o texto já traz uma decisão («') + m[0] + '»). Cada cenário dá a informação do momento; a decisão é dos participantes.');
        if (PLACEHOLDER.test(t)) add('aviso', 'cenarios', p + '.situacao', n + __(': há texto entre parênteses retos por preencher.'));
      });
      var perg = preenchidos(c.perguntas);
      if (!perg.length) add('erro', 'cenarios', p + '.perguntas', n + __(': escreva as perguntas norteadoras.'));
      if (perg.length > 4) add('aviso', 'cenarios', p + '.perguntas', n + __(': são ') + perg.length + ' perguntas norteadoras. O modelo pede até 4; passe as outras para reserva.');
      (c.perguntas || []).forEach(function (q, k) {
        if (vazio(q)) return;
        var t = txt(q).replace(/^[\d\-–.)\s]+/, '');
        if (SIM_NAO.test(t)) add('aviso', 'cenarios', p + '.perguntas.' + k, n + ', pergunta ' + (k + 1) + __(': começa com «') + t.split(/\s/)[0] + __('» e pede sim/não. Comece com «como», «quem», «que critérios»…'));
        else if (TESTE_CONHECIMENTO.test(t)) add('aviso', 'cenarios', p + '.perguntas.' + k, n + ', pergunta ' + (k + 1) + __(': parece teste de conhecimento. Pergunte quem decide, como e em que prazo.'));
        else if (/\bdeve(m)? (permanecer|manter-se|continuar) .* ou /i.test(t)) add('aviso', 'cenarios', p + '.perguntas.' + k, n + ', pergunta ' + (k + 1) + __(': é uma escolha entre duas opções. Pergunte que critérios decidem e quem decide.'));
        if (!/\?\s*$/.test(txt(q))) add('dica', 'cenarios', p + '.perguntas.' + k, n + ', pergunta ' + (k + 1) + __(': termine com ponto de interrogação.'));
      });
      if (!preenchidos(c.reserva).length) add('aviso', 'cenarios', p + '.reserva', n + __(': adicione 1 ou 2 perguntas de reserva, para quando a discussão parar.'));
      if (!preenchidos(c.acoes_esperadas).length) add('aviso', 'cenarios', p + '.acoes_esperadas', n + __(': escreva as ações esperadas (guia do facilitador e do avaliador).'));
      if (!preenchidos(c.capacidades).length) add('dica', 'cenarios', p + '.capacidades', n + __(': indique as capacidades avaliadas.'));
      var dur = +c.duracao || 0;
      if (dur < 5 || dur > 120) add('aviso', 'cenarios', p + '.duracao', n + __(': duração de ') + dur + __(' min fora do habitual.'));
      var f = (c.fases || []).map(Number);
      if (f.length === 3 && f[0] + f[1] + f[2] !== dur) add('aviso', 'cenarios', p + '.fases', n + __(': apresentação + discussão + fechamento (') + f.join(' + ') + __(') não somam os ') + dur + __(' min do cenário.'));
      if (locais && c.local && locais.indexOf(c.local) < 0) add('aviso', 'cenarios', p + '.local', n + __(': o local escolhido não existe no ambiente atual. Escolha de novo.'));
    });

    /* ---------- equipa ---------- */
    var papeis = s.papeis_aplicacao || [];
    if (!papeis.length) add('aviso', 'equipe', 'papeis_aplicacao', __('Indique a equipe de gestão do exercício (controlador, facilitador, cronometrista, relator, avaliador).'));
    var porPessoa = {};
    papeis.forEach(function (r, i) {
      if (vazio(r.responsavel)) add('aviso', 'equipe', 'papeis_aplicacao.' + i + '.responsavel', '«' + (r.papel || __('Papel')) + __('» sem responsável. Indique o nome de uma pessoa.'));
      else txt(r.responsavel).split(/\s+e\s+|,\s*/).forEach(function (nome) {
        var k = nome.trim().toLowerCase(); if (!k) return;
        (porPessoa[k] = porPessoa[k] || []).push(r.papel);
      });
    });
    Object.keys(porPessoa).forEach(function (k) {
      if (porPessoa[k].length >= 3) add('aviso', 'equipe', 'papeis_aplicacao', __('Uma pessoa acumula ') + porPessoa[k].length + __(' papéis (') + porPessoa[k].join(', ') + __('). Funções que decorrem ao mesmo tempo não devem ficar com a mesma pessoa.'));
    });
    (s.funcoes_sgi || []).forEach(function (r, i) {
      if (vazio(r.instituicao)) add('aviso', 'equipe', 'funcoes_sgi.' + i + '.instituicao', __('Função «') + (r.funcao || '') + __('» sem instituição.'));
      if (PLACEHOLDER.test(r.instituicao || '') || PLACEHOLDER.test(r.responsabilidade || '')) add('aviso', 'equipe', 'funcoes_sgi.' + i, __('Função «') + (r.funcao || '') + __('» tem texto entre parênteses retos por preencher.'));
    });
    if (!(s.grupos || []).filter(function (g) { return !vazio(g.nome); }).length) add('aviso', 'equipe', 'grupos', __('Crie os grupos de participantes (por exemplo, Grupo A — Saúde e Grupo B — Setores parceiros). Os participantes escolhem o grupo ao entrar.'));

    /* ---------- avaliação ---------- */
    var ck = (s.checklist || []).filter(function (x) { return !vazio(x.item); });
    if (!ck.length) add('aviso', 'avaliacao', 'checklist', __('Monte a lista de verificação do avaliador (escala 0–2 + N/A).'));
    else {
      cens.forEach(function (c, i) {
        if (!ck.some(function (x) { return x.cenario === c.id; })) add('aviso', 'avaliacao', 'checklist', __('A lista de verificação não tem itens para o Cenário ') + (i + 1) + '.');
      });
      if (!ck.some(function (x) { return x.cenario === 'T'; })) add('dica', 'avaliacao', 'checklist', __('Adicione linhas transversais: coordenação intersetorial e decisões baseadas em procedimentos nacionais.'));
    }
    if (!preenchidos(s.referencias).length) add('aviso', 'avaliacao', 'referencias', __('Indique os documentos de referência.'));
    (s.referencias || []).forEach(function (r, i) {
      if (/vers[aã]o em vigor|indicar t[ií]tulo/i.test(r || '')) add('dica', 'avaliacao', 'referencias.' + i, __('Indique o plano nacional e os POP pelo título e pelo ano, não só «versão em vigor».'));
    });
    var hw = s.hotwash || [];
    if (preenchidos(hw).length < hw.length || !hw.length) add('aviso', 'avaliacao', 'hotwash', __('Escreva as perguntas do hotwash (as respostas ficam em branco: são dos participantes).'));

    /* ---------- adaptação de outro país ---------- */
    if (s.adaptado_de && s.adaptado_de.termos && s.adaptado_de.termos.length) {
      var corpo = JSON.stringify({ t: s.titulo, st: s.subtitulo, l: s.local, i: s.introducao, f: s.finalidade, o: s.objetivos, e: s.escopo_inclui, ci: s.cenario_inicial, c: s.cenarios, fs: s.funcoes_sgi, g: s.grupos });
      var achados = s.adaptado_de.termos.filter(function (t) { return t && new RegExp('(^|[^\\wÀ-ú])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\wÀ-ú]|$)').test(corpo); });
      if (achados.length) add('aviso', 'identificacao', 'adaptado_de', __('Este simulado veio do modelo de ') + (s.adaptado_de.pais_nome || s.adaptado_de.pais) + __(' e ainda cita: ') + achados.slice(0, 10).join(', ') + (achados.length > 10 ? '…' : '') + '. Troque pelos lugares e instituições do país escolhido.');
    }

    var erros = itens.filter(function (x) { return x.nivel === 'erro'; }).length;
    var avisos = itens.filter(function (x) { return x.nivel === 'aviso'; }).length;
    return { itens: itens, erros: erros, avisos: avisos, dicas: itens.length - erros - avisos, publicavel: erros === 0 };
  }

  /** Cronograma a partir das durações. */
  function cronograma(s) {
    var linhas = [], t = 0;
    function hm(min) { var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
    function bloco(nome, dur, tipo, id) { linhas.push({ inicio: hm(t), fim: hm(t + dur), atividade: nome, duracao: dur, tipo: tipo, id: id || null }); t += dur; }
    bloco(__('Abertura: nota conceitual, regras e papéis'), +s.abertura_min || 15, 'abertura', 'abertura');
    (s.cenarios || []).forEach(function (c, i) {
      bloco(__('Cenário ') + (i + 1) + ' · ' + (c.titulo || ''), +c.duracao || 20, 'cenario', c.id);
      if (s.intervalo && +s.intervalo.apos === i + 1 && +s.intervalo.duracao) bloco(__('Intervalo'), +s.intervalo.duracao, 'intervalo', 'intervalo');
    });
    bloco(__('Debriefing (hotwash)'), +s.hotwash_min || 15, 'hotwash', 'hotwash');
    return { linhas: linhas, total: t, totalTexto: hm(t).replace(/^0/, '').replace(':', 'h') };
  }

  return { validar: validar, cronograma: cronograma };
});
