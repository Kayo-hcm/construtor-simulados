/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — a mesa projetada (ecrã do controlador).
   Mostra só o que os participantes podem ver; as respostas esperadas só
   aparecem na etapa própria. Teclas: → ou espaço avança · ← volta ·
   I mostra o inject seguinte · T inicia/pausa o tempo · F ecrã inteiro.
   ========================================================================== */
(function (U, A, CENAS, ETAPA, DIA) {
  'use strict';
  var esc = U.esc, $ = U.$, $$ = U.$$;
  var SIM = window.SIM || {};
  var API = '/api/s/' + SIM.slug;
  var CHAVE = U.chaveDaURL();
  var app = $('#app');
  var S = { v: null, assin: '', cenaAssin: '', sondagem: null };

  if (!CHAVE) {
    app.innerHTML = __('<div class="pagina estreita" style="padding-top:60px"><div class="cartao cantos"><div class="cartao-corpo" style="padding:26px"><img src="/r/img/dotlab.png" style="height:56px" alt="dotLAB Brazil"><h2 style="margin-top:12px">Falta a chave da equipe</h2><p>Abra a mesa pelo endereço que o construtor mostra depois de publicar (termina em <b>#k=…</b>).</p></div></div></div>');
    return;
  }
  function cab() { return { 'X-Chave': CHAVE }; }

  U.catalogo().then(function () {
    app.innerHTML = __('<header class="mesa-topo"><a href="https://dotlabbrazil.com.br" target="_blank" rel="noopener"><img src="/r/img/dotlab-branco.png" alt="dotLAB Brazil"></a>') +
      '<div class="tit" id="m-tit">…<small id="m-etapa"></small></div><div class="crono" id="m-crono"></div>' + I18N.seletor('compacto escuro') + '</header>' +
      __('<div class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div><main id="m-corpo"></main>') +
      '<div class="controles" id="ctrl">' +
      __('<select id="m-ir" title="Ir para a etapa"></select>') +
      '<button data-c="voltar" title="Etapa anterior (←)">◀</button>' +
      __('<button class="pri" data-c="avancar" title="Próxima etapa (→ ou espaço)">Próxima ▶</button>') +
      '<button data-c="proximo_inject" id="b-inj" title="Mostrar o inject seguinte (I)">' + U.icone('sino', 16) + __(' Inject</button>') +
      __('<button data-c="tempo" id="b-tempo" title="Iniciar ou pausar o tempo (T)">⏵ Tempo</button>') +
      '<button data-c="mais_tempo" title="Mais 5 minutos">+5 min</button>' +
      __('<button data-c="suspender" id="b-susp" title="Suspender o exercício">⏸ Suspender</button>') +
      __('<button data-c="cheio" title="Tela cheia (F)">⛶</button></div><div id="susp"></div>');
    S.sondagem = U.sondar({
      url: function () { return API + '/equipe'; }, cabecalhos: cab, intervalo: 2000,
      aoMudar: desenhar,
      aoErro: function (e) { if (e.status === 403) { S.sondagem.parar(); app.innerHTML = __('<div class="pagina estreita"><div class="aviso vermelho">Chave da equipe inválida.</div></div>'); } }
    });
  });

  function desenhar(v) {
    S.v = v;
    if (v.modo === 'dias' && v.dias_mesa) return desenharDias(v);
    document.title = __('Mesa · ') + (v.titulo || '');
    $('#m-tit').firstChild.nodeValue = v.titulo || '';
    $('#m-etapa').textContent = v.etapa.titulo + ' · ' + (v.etapa.indice + 1) + __(' de ') + v.etapa.total;
    $('#m-ir').innerHTML = v.roteiro.map(function (r, i) { return '<option value="' + i + '"' + (i === v.etapa.indice ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(r.titulo) + '</option>'; }).join('');
    var c = v.cenario;
    var bi = $('#b-inj');
    bi.style.display = c && v.etapa.tipo === 'situacao' && c.injects_total ? '' : 'none';
    if (c) bi.innerHTML = U.icone('sino', 16) + __(' Inject ') + Math.min(c.injects.length + 1, c.injects_total) + '/' + c.injects_total + (c.injects.length >= c.injects_total ? ' ✓' : '');
    $('#b-susp').textContent = v.suspenso ? __('▶ Retomar') : __('⏸ Suspender');
    var a = ETAPA.assinatura(v) + '|' + (v.etapa.tipo === 'lobby' ? v.participantes.length : '');
    if (a !== S.assin) { S.assin = a; corpo(v); }
    else $$('[data-contribs]', app).forEach(function (el) { el.innerHTML = ETAPA.listaContrib(v, +el.dataset.contribs, null, true); });
    var cont = $$('.pergunta', app);
    cont.forEach(function (el, k) { var s = el.querySelector('.suave'); if (s) s.textContent = (v.contribuicoes || []).filter(function (x) { return x.pergunta === k; }).length + __(' contribuições'); });
    pessoasLobby(v, v.etapa.tipo !== 'lobby');
    var nn = $('#m-n'); if (nn) nn.textContent = __('Na sala · ') + v.participantes.length;
    cena(v);
    $('#susp').innerHTML = v.suspenso ? __('<div class="suspenso"><div><div class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div><h1>Exercício suspenso</h1><p style="font-size:22px">') + esc(v.suspenso.motivo) + __('</p><button class="bt pri grande" data-c="suspender">▶ Retomar o exercício</button></div></div>') : '';
    relogio();
  }

  function corpo(v) {
    var el = $('#m-corpo');
    if (v.etapa.tipo === 'lobby') {
      var L = v.links || {}, alvo = L.participante_rede || L.participante;
      el.className = 'mesa-corpo';
      el.innerHTML = '<div class="painel"><div class="mesa-lobby"><div class="qr-grande">' + U.qr(alvo, { margem: 1 }) + '</div><div>' +
        __('<div class="kicker" style="font-size:16px">Entrem na sala</div><h1 style="font-size:46px;margin:6px 0 10px">Leiam o QR code e criem o crachá</h1>') +
        __('<p style="font-size:20px;margin:0 0 6px">Ou abram <b>') + esc(alvo) + __('</b> e escrevam o código:</p><div class="cod">') + esc(v.meta.codigo) + '</div>' +
        '<p style="font-size:18px;color:var(--suave)">' + v.participantes.length + (v.participantes.length === 1 ? __(' participante na sala</p>') : __(' participantes na sala</p>')) +
        '</div></div><div class="crachas-mesa" id="m-pessoas" style="margin-top:18px"></div></div>' +
        '<div class="painel" style="padding:8px" id="m-cena"></div>';
      pessoasLobby(v);
      return;
    }
    el.className = 'mesa-corpo' + (v.etapa.tipo === 'abertura' || v.etapa.tipo === 'encerramento' ? ' solo' : '');
    var lado = el.className.indexOf('solo') < 0;
    el.innerHTML = '<div class="painel">' + ETAPA.conteudo(v, 'mesa') + '</div>' + (lado ? __('<div class="mesa-lado"><div class="painel" style="padding:8px" id="m-cena"></div><div class="painel" style="padding:16px 18px"><div class="rot" id="m-n">Na sala · ') + v.participantes.length + '</div><div class="crachas-mesa" id="m-pessoas"></div></div></div>' : '');
    if (lado) pessoasLobby(v, true);
    S.cenaAssin = '';
  }
  function pessoasLobby(v, mini) {
    var el = $('#m-pessoas'); if (!el) return;
    var lista = mini ? v.participantes.slice(-12) : v.participantes;
    el.innerHTML = lista.map(function (p) { return '<span class="pessoa">' + U.rosto(p, mini ? 30 : 42) + '<span>' + esc(U.nomeCurto(p.nome)) + '<small>' + esc(p.grupo || p.funcao || '') + '</small></span></span>'; }).join('') +
      (mini && v.participantes.length > 12 ? '<span class="chip">+' + (v.participantes.length - 12) + '</span>' : '');
  }
  function cena(v) {
    var el = $('#m-cena'); if (!el) return;
    var ativo = v.cenario ? v.cenario.local : '';
    var a = ativo + '|' + v.participantes.map(function (p) { return p.id + JSON.stringify(p.avatar || {}); }).join(',');
    if (a === S.cenaAssin && el.innerHTML) return;
    S.cenaAssin = a;
    el.innerHTML = CENAS.desenhar(U.ambiente(v.ambiente), { ativo: ativo, pessoas: v.participantes.slice(-10) });
  }
  /* ---------------- modo em dias: a corrida dos grupos ---------------- */
  function desenharDias(v) {
    var dm = v.dias_mesa;
    document.title = __('Mesa · ') + (v.titulo || '');
    $('#m-tit').firstChild.nodeValue = v.titulo || '';
    $('#m-etapa').textContent = !dm.aberto ? __('Modo em dias · calendário fechado') : __('Modo em dias · dia real ') + dm.dia_real + __(' · até ') + dm.por_dia + __(' dias por dia real') + (dm.pausado ? ' · em pausa' : '');
    $('#ctrl').innerHTML = (!dm.aberto ? '<button class="pri" data-c="abrir_calendario">' + U.icone('calendario', 16) + __(' Abrir o calendário</button>') :
      '<button data-c="' + (dm.pausado ? 'retomar_calendario' : 'pausar_calendario') + '">' + (dm.pausado ? __('▶ Retomar') : __('⏸ Pausar')) + __('</button><button data-c="liberar_dias" data-dias="1">+1 dia a todos</button>')) +
      '<button data-c="suspender" id="b-susp">' + (v.suspenso ? __('▶ Retomar') : __('⏸ Suspender')) + __('</button><button data-c="cheio" title="Tela cheia (F)">⛶</button>');
    $('#m-crono').innerHTML = '';
    var L = v.links || {}, alvo = L.participante_rede || L.participante;
    var a = 'dias|' + JSON.stringify(dm.grupos) + '|' + dm.aberto + dm.pausado + '|' + v.participantes.length + '|' + (dm.recentes[0] ? dm.recentes[0].id : '');
    if (a !== S.assin) {
      S.assin = a;
      var el = $('#m-corpo');
      el.className = 'mesa-corpo';
      var b = dm.serie.length ? DIA.boletim(Object.assign({ rotulo: dm.rotulo, populacao: (v.territorio || {}).populacao }, ultimoBoletim(dm)), null) + DIA.curva(dm.serie, dm.total, dm.max_dia, dm.cenarios) + __('<p class="suave" style="font-size:13px;margin:4px 0 0">A curva vai até o dia mais avançado entre os grupos (dia ') + dm.max_dia + ').</p>' : __('<p class="suave">Este modelo não tem curva de casos: os números estão no texto de cada cenário.</p>');
      el.innerHTML = '<div class="painel"><div class="lin" style="align-items:flex-start;gap:18px"><div class="qr-medio">' + U.qr(alvo, { margem: 1 }) + '<div class="cod" style="font-size:30px">' + esc(v.meta.codigo) + '</div></div>' +
        '<div class="mesa-dias-tit"><div class="kicker" style="font-size:15px">' + dm.total + __(' dias da história · ') + (dm.dias_reais_min || '') + __(' dias reais no mínimo</div><h1 style="font-size:34px;margin:4px 0 8px">A corrida dos grupos</h1>') + DIA.faixa(v.territorio) + '</div></div>' +
        DIA.corrida(dm) +
        __('<h3 style="margin:16px 0 6px">Últimas respostas</h3><div class="contribs">') + (dm.recentes.length ? dm.recentes.slice(0, 5).map(function (k) {
          var p = v.participantes.filter(function (x) { return x.id === k.participante; })[0] || { nome: k.nome };
          return '<div class="contrib">' + U.rosto(p, 36) + '<div class="bolha"><b>' + esc(U.nomeCurto(k.nome)) + ' <small>· ' + esc(k.grupo || '') + ' · dia ' + k.dia + '</small></b><br>' + esc(k.texto.length > 160 ? k.texto.slice(0, 158) + '…' : k.texto) + '</div></div>';
        }).join('') : __('<p class="suave">Ainda sem respostas.</p>')) + '</div></div>' +
        '<div class="mesa-lado"><div class="painel" style="padding:8px" id="m-cena-d">' + CENAS.desenhar(U.ambiente(v.ambiente), { rotulos: true, territorio: v.territorio && v.territorio.valores, pessoas: v.participantes.slice(-10), ativo: '' }) + '</div>' +
        '<div class="painel" style="padding:14px 16px">' + b + '</div></div>';
    }
    $('#susp').innerHTML = v.suspenso ? __('<div class="suspenso"><div><div class="faixa-ex">EXERCÍCIO — <b>NÃO É REAL</b></div><h1>Exercício suspenso</h1><p style="font-size:22px">') + esc(v.suspenso.motivo) + __('</p><button class="bt pri grande" data-c="suspender">▶ Retomar o exercício</button></div></div>') : '';
  }
  function ultimoBoletim(dm) {
    var x = dm.serie[dm.serie.length - 1] || { dia: 1, casos: 0, casos_novos: 0, internados: 0, obitos: 0, incidencia: 0 };
    return { dia: x.dia, data: x.data, casos: x.casos, casos_novos: x.casos_novos, internados: x.internados, obitos: x.obitos, incidencia: x.incidencia };
  }
  function relogio() {
    if (S.v && S.v.modo === 'dias') return;
    var el = $('#m-crono'); if (!el || !S.v) return;
    var c = U.crono(S.v.crono, S.sondagem ? S.sondagem.desvio : 0);
    var bt = $('#b-tempo');
    if (!c) { el.innerHTML = ''; if (bt) bt.style.display = 'none'; return; }
    if (bt) { bt.style.display = ''; bt.textContent = !S.v.crono.inicio ? __('⏵ Iniciar tempo') : S.v.crono.pausado_em ? __('⏵ Retomar') : __('⏸ Pausar'); }
    el.className = 'crono ' + c.classe;
    el.innerHTML = '<span class="tempo">' + (S.v.crono.inicio ? c.texto : U.mmss(c.total)) + '</span><span class="fase">' + esc(c.aviso) + '</span>';
  }
  setInterval(relogio, 1000);

  /* ---------------- controlos ---------------- */
  function controlar(acao, extra) {
    if (!S.v) return;
    if (acao === 'tempo') acao = !S.v.crono || !S.v.crono.inicio ? 'iniciar_tempo' : S.v.crono.pausado_em ? 'retomar_tempo' : 'pausar_tempo';
    if (acao === 'suspender' && S.v.suspenso) acao = 'retomar';
    else if (acao === 'suspender') {
      var m = prompt(__('Motivo da suspensão (aparece em todas as telas):'), __('Emergência real — «') + (S.v.palavra_codigo || __('Não é exercício')) + '»');
      if (m === null) return;
      extra = { motivo: m };
    }
    if (acao === 'cheio') { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {}); else document.exitFullscreen(); return; }
    if (acao === 'abrir_calendario' && !confirm(__('Abrir o calendário agora? O dia 1 abre para todos os grupos e o primeiro dia real começa hoje.'))) return;
    U.api('POST', API + '/controle', Object.assign({ acao: acao }, extra || {}), cab()).then(function () { S.sondagem.forcar(); }).catch(function (e) { U.toast(e.message, 'erro'); });
  }
  app.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-c]'); if (!b) return;
    var extra = {};
    if (b.dataset.dias) extra.dias = b.dataset.dias;
    if (b.dataset.grupo) extra.grupo = b.dataset.grupo;
    controlar(b.dataset.c, extra);
  });
  app.addEventListener('change', function (ev) { if (ev.target.id === 'm-ir') controlar('ir', { etapa: +ev.target.value }); });
  document.addEventListener('keydown', function (ev) {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (S.v && S.v.modo === 'dias') { if (ev.key === 'f' || ev.key === 'F') controlar('cheio'); return; }
    var k = ev.key;
    if (k === 'ArrowRight' || k === ' ' || k === 'PageDown') { ev.preventDefault(); controlar('avancar'); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { ev.preventDefault(); controlar('voltar'); }
    else if (k === 'i' || k === 'I') controlar('proximo_inject');
    else if (k === 't' || k === 'T') controlar('tempo');
    else if (k === 'f' || k === 'F') controlar('cheio');
  });
  // os controlos somem quando o rato fica parado (para não aparecerem na projeção)
  var tEsconder = null;
  function mostrarCtrl() { var c = $('#ctrl'); if (!c) return; c.classList.remove('escondido'); clearTimeout(tEsconder); tEsconder = setTimeout(function () { c.classList.add('escondido'); }, 4000); }
  document.addEventListener('mousemove', mostrarCtrl);
  document.addEventListener('keydown', mostrarCtrl);
})(window.U, window.ARTE, window.CENAS, window.ETAPA, window.DIA);
