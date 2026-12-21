/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — página inicial (apresentação do MVP).
   • a cena isométrica real alterna entre dois territórios;
   • o vídeo mostra a capa e um aviso enquanto o MP4 não estiver publicado.
   ========================================================================== */
(function () {
  'use strict';
  var U = window.U;
  var $ = function (s) { return document.querySelector(s); };

  $('#rodape').innerHTML = U.rodape();

  var CENARIOS = [
    { amb: 'atencao_basica', legenda: 'Município urbano · água encanada · estrada pavimentada',
      t: { abrangencia: 'municipio', zona: 'urbana', agua: 'rede', esgoto: 'rede', energia: 'estavel', sinal: 'internet', acesso: 'pavimentada', populacao: 378048 } },
    { amb: 'acomodacao', legenda: 'Bairro ribeirinho · sem rede de água · esgoto a céu aberto · acesso por barco',
      t: { abrangencia: 'bairro', zona: 'ribeirinha', agua: 'sem', esgoto: 'ceu_aberto', energia: 'instavel', sinal: 'fraco', acesso: 'fluvial', populacao: 5000 } },
    { amb: 'uma_so_saude', legenda: 'Zona rural · água com falta · estrada de terra · sem rede elétrica',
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

  /* vídeo: enquanto o MP4 não estiver publicado, fica a capa com um aviso */
  var moldura = $('#moldura'), video = $('#video-el'), fonte = video && video.querySelector('source');
  function falta() { moldura.classList.add('sem-video'); }
  if (fonte) fonte.addEventListener('error', falta);
  fetch('/midia/apresentacao.mp4', { method: 'HEAD' }).then(function (r) { if (!r.ok) falta(); }).catch(function () { /* deixa o navegador tentar */ });
})();
