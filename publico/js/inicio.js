/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — página inicial (apresentação do MVP).
   • a cena isométrica real alterna entre dois territórios;
   • o vídeo vem no idioma da página, com botões PT-BR · PT · EN para trocar;
   • sem o MP4 publicado, fica a capa com um aviso.
   ========================================================================== */
(function () {
  'use strict';
  var U = window.U;
  var $ = function (s) { return document.querySelector(s); };

  $('#rodape').innerHTML = U.rodape();

  var CENARIOS = [
    { amb: 'atencao_basica', legenda: __('Município urbano · água encanada · estrada pavimentada'),
      t: { abrangencia: 'municipio', zona: 'urbana', agua: 'rede', esgoto: 'rede', energia: 'estavel', sinal: 'internet', acesso: 'pavimentada', populacao: 378048 } },
    { amb: 'acomodacao', legenda: __('Bairro ribeirinho · sem rede de água · esgoto a céu aberto · acesso por barco'),
      t: { abrangencia: 'bairro', zona: 'ribeirinha', agua: 'sem', esgoto: 'ceu_aberto', energia: 'instavel', sinal: 'fraco', acesso: 'fluvial', populacao: 5000 } },
    { amb: 'uma_so_saude', legenda: __('Zona rural · água com falta · estrada de terra · sem rede elétrica'),
      t: { abrangencia: 'distrito', zona: 'rural', agua: 'intermitente', esgoto: 'fossa', energia: 'sem', sinal: 'fraco', acesso: 'terra', populacao: 25000 } }
  ];
  var cena = $('#cena'), legenda = $('#legenda'), i = 0;
  function desenhar(k, suave) {
    var c = CENARIOS[k], am = U.ambiente(c.amb);
    if (!am) return;
    var pintar = function () {
      cena.innerHTML = CENAS.desenhar(am, { rotulos: false, territorio: c.t });
      legenda.textContent = c.legenda;
      cena.classList.remove('troca');
    };
    if (!suave) return pintar();
    cena.classList.add('troca');
    setTimeout(pintar, 260);
  }
  U.catalogo().then(function () {
    desenhar(0, false);
    var calmo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!calmo) setInterval(function () { if (document.hidden) return; i = (i + 1) % CENARIOS.length; desenhar(i, true); }, 4200);
  }).catch(function () { cena.style.display = 'none'; legenda.textContent = ''; });

  /* manual no idioma escolhido */
  var MANUAL = { 'pt-BR': '/manual/manual-pt-BR.pdf', pt: '/manual/manual-pt.pdf', en: '/manual/manual-en.pdf' };
  document.querySelectorAll('a[href^="/manual/"]').forEach(function (a) { a.href = MANUAL[I18N.lang] || MANUAL['pt-BR']; });

  /* vídeo: um MP4 por idioma, com as legendas gravadas na imagem (apresentacao.mp4 = PT-BR,
     apresentacao-pt.mp4, apresentacao-en.mp4). Os botões PT-BR · PT · EN trocam o vídeo sem recarregar a página;
     o primeiro é o do idioma da página. Se o MP4 de PT ou EN faltar, fica o de PT-BR com a legenda do idioma
     (arquivo .vtt) no alto da tela, para não sobrepor a legenda gravada. */
  var moldura = $('#moldura'), video = $('#video-el'), fonte = video && video.querySelector('source');
  var FONTES = { 'pt-BR': '/midia/apresentacao.mp4', pt: '/midia/apresentacao-pt.mp4', en: '/midia/apresentacao-en.mp4' };
  var LINGUA = { 'pt-BR': 'pt-BR', pt: 'pt-PT', en: 'en' };
  var lingua = null, pedido = 0;
  function legendas() {
    if (!video || !video.textTracks) return;
    for (var j = 0; j < video.textTracks.length; j++) {
      var tt = video.textTracks[j];
      tt.mode = lingua && tt.language === lingua ? 'showing' : 'disabled';
      if (tt.mode === 'showing' && tt.cues) for (var k = 0; k < tt.cues.length; k++) { tt.cues[k].snapToLines = false; tt.cues[k].line = 6; }
    }
  }
  if (video) video.querySelectorAll('track').forEach(function (el) { el.addEventListener('load', legendas); });
  function usar(src, faixa) {
    lingua = faixa;
    if (fonte.getAttribute('src') !== src) {
      var t = video.currentTime || 0, tocando = !video.paused && !video.ended;
      fonte.setAttribute('src', src); video.load();
      if (t > 0) video.addEventListener('loadedmetadata', function volta() {
        video.removeEventListener('loadedmetadata', volta);
        try { video.currentTime = t; } catch (e) { /* segue do início */ }
        if (tocando) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      });
    }
    legendas();
  }
  function trocarVideo(lg) {
    var n = ++pedido;
    document.querySelectorAll('[data-video]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-video') === lg ? 'true' : 'false'); });
    if (!video || !fonte) return;
    if (lg === 'pt-BR') return usar(FONTES['pt-BR'], null);
    fetch(FONTES[lg], { method: 'HEAD' }).then(function (r) {
      if (n !== pedido) return;
      if (r.ok) usar(FONTES[lg], null); else usar(FONTES['pt-BR'], LINGUA[lg]);
    }).catch(function () { if (n === pedido) usar(FONTES['pt-BR'], LINGUA[lg]); });
  }
  document.querySelectorAll('[data-video]').forEach(function (b) { b.addEventListener('click', function () { trocarVideo(b.getAttribute('data-video')); }); });
  trocarVideo(FONTES[I18N.lang] ? I18N.lang : 'pt-BR');

  /* enquanto o MP4 não estiver publicado, fica a capa com um aviso */
  function falta() { moldura.classList.add('sem-video'); }
  if (fonte) fonte.addEventListener('error', falta);
  fetch('/midia/apresentacao.mp4', { method: 'HEAD' }).then(function (r) { if (!r.ok) falta(); }).catch(function () { /* deixa o navegador tentar */ });
})();
