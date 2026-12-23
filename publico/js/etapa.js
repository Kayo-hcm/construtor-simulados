/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — o conteúdo de cada etapa, desenhado igual no
   celular, na mesa e no painel da equipa. Só usa a visão pública (o que o
   servidor já deixou sair); os segredos ficam a cargo do painel da equipa.
   ========================================================================== */
window.ETAPA = (function (U) {
  'use strict';
  var esc = U.esc;

  function paragrafos(t) { return String(t || '').split(/\n+/).filter(function (x) { return x.trim(); }).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join(''); }

  function cabCenario(v) {
    var c = v.cenario, loc = U.local(v.ambiente, c.local);
    return '<div class="etapa-cab"><span class="n">' + c.n + '</span><div><h2>' + esc(c.titulo) + '</h2><small>' + esc(c.tempo_simulado) + (loc ? ' · ' + esc(loc.nome) : '') + '</small></div></div>';
  }

  function lobby(v, modo) {
    return '<div class="etapa-cab"><span class="n">' + U.icone('equipe', 26) + __('</span><div><h2>A sala está abrindo</h2><small>') + v.participantes.length + __(' participantes já entraram</small></div></div>') +
      '<p class="bloco-sit">' + (modo === 'celular' ? __('Seu crachá está pronto. Quando a equipe de gestão começar, o cenário aparece aqui.') : __('Leiam o QR code, criem o crachá e escolham o grupo e a função.')) + '</p>';
  }

  function abertura(v) {
    var a = v.abertura || {};
    var h = '<div class="etapa-cab"><span class="n">' + U.icone('escudo', 26) + __('</span><div><h2>Abertura</h2><small>') + esc(a.tipo || '') + ' · ' + esc(a.total || '') + '</small></div></div>';
    if (a.finalidade) h += __('<h3 style="margin-top:14px">Finalidade</h3><p class="bloco-sit" style="margin-top:0">') + esc(a.finalidade) + '</p>';
    if ((a.objetivos || []).length) h += __('<h3>Objetivos</h3><ol class="bloco-sit">') + a.objetivos.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ol>';
    h += __('<h3>Regras do exercício</h3><div class="regras">') + (a.regras || []).map(function (r, i) { return '<div class="regra"><span class="num">' + (i + 1) + '</span><div><b>' + esc(r.titulo) + '</b><span>' + esc(r.texto) + '</span></div></div>'; }).join('') + '</div>';
    if (v.palavra_codigo) h += __('<p class="aviso" style="margin-top:14px">Em caso de emergência real, a palavra-código <b>«') + esc(v.palavra_codigo) + __('»</b> suspende o exercício.</p>');
    return h;
  }

  function inicial(v) {
    var i = v.inicial || {};
    return __('<div class="etapa-cab"><span class="n">0</span><div><h2>Cenário inicial</h2><small>O ponto de partida, antes do primeiro alerta</small></div></div>') +
      __('<div class="inicial-grade" style="margin-top:12px"><div><b>Data e local</b>') + esc(i.data_local) + __('</div><div><b>Situação do país</b>') + esc(i.situacao_pais) + __('</div><div><b>Estado do ') + esc(v.centro || 'centro') + '</b>' + esc(i.estado_centro) + '</div></div>' +
      '<div class="bloco-sit">' + paragrafos(i.contexto) + '</div>';
  }

  function situacao(v) {
    var c = v.cenario, h = cabCenario(v);
    if (c.ponto_situacao) h += __('<div class="ponto-sit" style="margin-top:12px"><div class="rot">O que aconteceu até agora</div>') + esc(c.ponto_situacao) + '</div>';
    if ((c.situacao || []).length) h += '<div class="bloco-sit"><ul>' + c.situacao.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>';
    (c.injects || []).forEach(function (j) { h += U.inject(j); });
    if (c.funcoes_acionadas) h += __('<div class="funcoes"><b>Funções acionadas</b><br>') + esc(c.funcoes_acionadas) + '</div>';
    return h;
  }

  function contribuicao(k, v, eu, mesa) {
    var p = (v.participantes || []).filter(function (x) { return x.id === k.participante; })[0] || { nome: k.nome };
    var minha = eu && k.participante === eu.id;
    var txt = mesa && k.texto.length > 180 ? k.texto.slice(0, 178) + '…' : k.texto;
    return '<div class="contrib' + (minha ? ' minha' : '') + '">' + U.rosto(p, mesa ? 40 : 30) + '<div class="bolha"><b>' + esc(U.nomeCurto(k.nome)) + (k.grupo ? ' <small>· ' + esc(k.grupo) + '</small>' : '') + '</b><br>' + esc(txt) + '</div>' +
      (minha ? '<button class="apagar-c" data-acao="apagar-contrib" data-id="' + esc(k.id) + __('" title="Apagar">✕</button>') : '') + '</div>';
  }
  function listaContrib(v, k, eu, mesa) {
    var ks = (v.contribuicoes || []).filter(function (x) { return x.pergunta === k; });
    if (mesa) ks = ks.slice(-3);
    return ks.map(function (x) { return contribuicao(x, v, eu, mesa); }).join('');
  }
  /** perguntas: modo 'celular' (com formulário), 'mesa' (contagem + últimas) ou 'equipe' (todas). */
  function blocoPerguntas(v, lista, chave, modo, eu) {
    return lista.map(function (q, k) {
      var n = (v.contribuicoes || []).filter(function (x) { return x.pergunta === k; }).length;
      var h = '<div class="pergunta"><div class="q"><span class="num">' + (k + 1) + '</span><span>' + esc(q) + '</span></div>';
      if (modo === 'celular' && !v.encerrado) {
        h += '<form data-acao="contribuir" data-pergunta="' + k + '" data-chave="' + chave + '-' + k + __('"><textarea class="campo" rows="2" maxlength="2000" placeholder="Sua contribuição…" data-rascunho="') + chave + '-' + k + __('"></textarea><button class="bt pri" type="submit">Enviar</button></form>');
      }
      h += (modo === 'mesa' ? '<div class="suave" style="margin-top:8px;font-weight:800">' + n + __(' contribuições</div>') : '') +
        '<div class="contribs" data-contribs="' + k + '">' + listaContrib(v, k, eu, modo === 'mesa') + '</div></div>';
      return h;
    }).join('');
  }
  function perguntas(v, modo, eu) {
    var c = v.cenario;
    return cabCenario(v) + __('<h3 style="margin:14px 0 10px">Perguntas norteadoras</h3>') + blocoPerguntas(v, c.perguntas || [], c.id, modo, eu);
  }
  function respostas(v, modo, eu) {
    var c = v.cenario;
    var h = cabCenario(v) + '<div class="respostas" style="margin-top:12px"><h3>' + U.icone('check', 22) + __(' Respostas esperadas</h3><ul class="bloco-sit">') +
      (c.acoes_esperadas || []).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
    if (c.fecho) h += __('<div class="fecho"><div class="rot">Fechamento do cenário</div>') + paragrafos(c.fecho) + '</div>';
    if (modo !== 'mesa') h += __('<h3 style="margin:16px 0 10px">As perguntas e as contribuições</h3>') + blocoPerguntas(v, c.perguntas || [], c.id, modo, eu);
    return h;
  }
  function intervalo() {
    return '<div class="etapa-cab"><span class="n">' + U.icone('relogio', 26) + __('</span><div><h2>Intervalo</h2><small>O exercício recomeça quando o tempo terminar</small></div></div>');
  }
  function hotwash(v, modo, eu) {
    return '<div class="etapa-cab"><span class="n">' + U.icone('balao', 26) + __('</span><div><h2>Debriefing (hotwash)</h2><small>Todos respondem: não há respostas certas</small></div></div><div style="margin-top:12px">') +
      blocoPerguntas(v, v.hotwash || [], 'hotwash', modo, eu) + '</div>';
  }
  function encerramento(v) {
    var n = (v.contribuicoes || []).length;
    return '<div class="etapa-cab"><span class="n">' + U.icone('trofeu', 26) + __('</span><div><h2>Exercício encerrado</h2><small>Obrigado pela participação</small></div></div>') +
      '<p class="bloco-sit">' + v.participantes.length + ' participantes · ' + n + __(' contribuições no debriefing. A equipe de gestão prepara o relatório com o plano de melhoria.</p>');
  }

  function conteudo(v, modo, eu) {
    var t = v.etapa.tipo;
    if (t === 'lobby') return lobby(v, modo);
    if (t === 'abertura') return abertura(v);
    if (t === 'inicial') return inicial(v);
    if (t === 'situacao') return situacao(v);
    if (t === 'perguntas') return perguntas(v, modo, eu);
    if (t === 'respostas') return respostas(v, modo, eu);
    if (t === 'intervalo') return intervalo();
    if (t === 'hotwash') return hotwash(v, modo, eu);
    return encerramento(v);
  }
  /** O que muda a estrutura do ecrã (o resto — contribuições, presenças — é remendado). */
  function assinatura(v) {
    var c = v.cenario || {};
    return [v.etapa.indice, v.etapa.tipo, c.id || '', (c.injects || []).length, c.titulo || '', (c.perguntas || []).join('|'), (c.situacao || []).join('|'), c.ponto_situacao || '',
      (c.acoes_esperadas || []).join('|'), v.encerrado ? 1 : 0, (v.hotwash || []).join('|'), v.titulo].join('#');
  }

  return { conteudo: conteudo, assinatura: assinatura, listaContrib: listaContrib, paragrafos: paragrafos };
})(window.U);
