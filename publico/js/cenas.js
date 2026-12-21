/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — os ambientes isométricos.

   O controlador escolhe onde a história acontece (hospital, atenção básica,
   comunidade, COESP, zona rural Uma Só Saúde, centro de acomodação). Cada
   ambiente tem quatro locais; cada cenário acende um deles e a equipa que
   entrou na sala aparece ali. Tudo é SVG desenhado sobre as primitivas do
   arte.js (herdadas do Plantão IA e do Hospital ML).
   ========================================================================== */
window.CENAS = (function (A) {
  'use strict';
  var P = A.P, cl = A.clarear, es = A.escurecer;
  var L = 4.8, ALT = 52;
  var ORIGENS = [[0, 0], [5.6, 0], [0, 5.6], [5.6, 5.6]];

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* kit com a origem do local já aplicada */
  function kit(i0, j0) {
    return {
      box: function (i, j, z, w, d, h, cor, o) { return A.caixa(i0 + i, j0 + j, z, w, d, h, cor, o); },
      cil: function (i, j, z, r, h, cor, o) { return A.cilindro(i0 + i, j0 + j, z, r, h, cor, o); },
      esf: function (i, j, z, r, cor) { return A.esfera(i0 + i, j0 + j, z, r, cor); },
      som: function (i, j, w, d, f) { return A.sombra(i0 + i, j0 + j, 0, w, d, f); },
      piso: function (i, j, w, d, z, cor, ex) { return A.piso(i0 + i, j0 + j, w, d, z, cor, ex); },
      paredeJ: function (i0b, i1, z0, z1, cor, ex) { return A.naParedeJ(j0, i0 + i0b, i0 + i1, z0, z1, cor, ex); },
      paredeI: function (j0b, j1, z0, z1, cor, ex) { return A.naParedeI(i0, j0 + j0b, j0 + j1, z0, z1, cor, ex); },
      P: function (i, j, z) { return P(i0 + i, j0 + j, z); },
      telhado: function (i, j, z, w, d, hr, cor) { return telhado(i0 + i, j0 + j, z, w, d, hr, cor); },
      tenda: function (i, j, w, d, h, cor) { return tenda(i0 + i, j0 + j, w, d, h, cor); },
      i0: i0, j0: j0
    };
  }
  function poly(pts, cor, ex) { return A.poly(pts, cor, ex); }

  /* telhado de duas águas, cumeeira ao longo de i */
  function telhado(i, j, z, w, d, hr, cor) {
    var s = '', m = j + d / 2, beiral = 0.12;
    s += poly([P(i - beiral, j - beiral, z), P(i + w + beiral, j - beiral, z), P(i + w + beiral, m, z + hr), P(i - beiral, m, z + hr)], es(cor, .25));
    s += poly([P(i + w, j, z), P(i + w, j + d, z), P(i + w, m, z + hr)], cl(cor, .55));
    s += poly([P(i - beiral, j + d + beiral, z), P(i + w + beiral, j + d + beiral, z), P(i + w + beiral, m, z + hr), P(i - beiral, m, z + hr)], cor);
    s += '<polyline points="' + A.pts([P(i - beiral, m, z + hr), P(i + w + beiral, m, z + hr)]) + '" stroke="' + es(cor, .35) + '" stroke-width="1.6" fill="none"/>';
    return s;
  }
  /* tenda: prisma triangular com a porta na face da frente */
  function tenda(i, j, w, d, h, cor) {
    var s = '', m = j + d / 2;
    s += A.sombra(i, j, 0, w, d, 1);
    s += poly([P(i, j, 0), P(i + w, j, 0), P(i + w, m, h), P(i, m, h)], es(cor, .2));
    s += poly([P(i + w, j, 0), P(i + w, j + d, 0), P(i + w, m, h)], cl(cor, .35));
    s += poly([P(i + w, m - d * .16, 0), P(i + w, m + d * .16, 0), P(i + w, m, h * .55)], '#4A4F5C');
    s += poly([P(i, j + d, 0), P(i + w, j + d, 0), P(i + w, m, h), P(i, m, h)], cor);
    s += '<polyline points="' + A.pts([P(i, m, h), P(i + w, m, h)]) + '" stroke="' + es(cor, .3) + '" stroke-width="1.4" fill="none"/>';
    return s;
  }

  /* ---------------- mobiliário e objetos ---------------- */
  function cama(k, i, j, cob) {
    return k.som(i, j, 2.1, 1, .9) + k.box(i, j, 0, 2.1, 1, 9, '#E9EEF5') + k.box(i, j, 9, 2.1, 1, 3, cob || '#BFD6E8') + k.box(i - .05, j, 12, .45, 1, 5, '#F7F9FC');
  }
  function monitor(k, i, j) { return k.box(i, j, 0, .35, .35, 24, '#D8E2EE') + k.box(i, j + .02, 24, .35, .3, 10, '#3B4A63') + k.box(i + .02, j + .03, 26, .3, .02, 6, '#5BE39B', { aresta: false }); }
  function cadeira(k, i, j, cor) { return k.box(i, j, 0, .45, .45, 8, es(cor, .2)) + k.box(i, j, 8, .45, .45, 2, cor) + k.box(i, j, 10, .1, .45, 8, cor); }
  function mesa(k, i, j, w, d, cor) { return k.som(i, j, w, d, .9) + k.box(i, j, 0, w, d, 14, cor || '#C9A879'); }
  function arvore(k, i, j, r) {
    r = r || 15;
    return k.som(i - .3, j - .3, .8, .8, 1.2) + k.cil(i, j, 0, .1, 16, '#7A5A3A') + k.esf(i, j, 12, r, '#5BAF6A') + k.esf(i + .25, j - .15, 22, r * .7, '#6EC27C');
  }
  function casa(k, i, j, w, d, cor, telh) {
    var s = k.som(i, j, w, d, 1) + k.box(i, j, 0, w, d, 26, cor || '#F1E4CF');
    var pt = k.P;
    // porta e janela na face da frente (j + d)
    s += A.naParedeJ(k.j0 + j + d, k.i0 + i + w * .55, k.i0 + i + w * .8, 0, 16, '#7A5A3A', '');
    s += A.naParedeJ(k.j0 + j + d, k.i0 + i + w * .15, k.i0 + i + w * .4, 10, 19, '#9CD3E8', ' stroke="#fff" stroke-width="1"');
    s += k.telhado(i, j, 26, w, d, 16, telh || '#C8553D');
    return s;
  }
  function bidao(k, i, j, cor) { return k.cil(i, j, 0, .22, 12, cor || '#2E6FB5'); }
  function barraca(k, i, j, cor) {
    var s = k.som(i, j, 1.6, 1, 1);
    s += k.box(i, j, 0, 1.6, 1, 11, '#C9A879');
    [[.05, .05], [1.45, .05], [.05, .85], [1.45, .85]].forEach(function (p) { s += k.box(i + p[0], j + p[1], 11, .1, .1, 16, '#7A5A3A'); });
    s += k.box(i - .1, j - .1, 27, 1.8, 1.2, 3, cor || '#E05A4F');
    s += k.esf(i + .5, j + .6, 11, 3.2, '#F2B53C') + k.esf(i + .9, j + .5, 11, 3.2, '#5BAF6A') + k.esf(i + 1.2, j + .7, 11, 3.2, '#E05A4F');
    return s;
  }
  function galinha(k, i, j) { return k.esf(i, j, 0, 4, '#F7F4EE') + k.esf(i + .08, j - .05, 6, 1.6, '#E05A4F'); }
  function caixote(k, i, j, z, cor) { return k.box(i, j, z, .7, .7, 12, cor || '#C9A06A'); }
  function latrina(k, i, j) { return k.som(i, j, .7, .7, 1) + k.box(i, j, 0, .7, .7, 26, '#9DB7C9') + k.box(i - .05, j - .05, 26, .8, .8, 2, '#6F8EA3'); }
  function posteBandeira(k, i, j, cor) {
    var p = k.P(i, j, 40);
    return k.cil(i, j, 0, .05, 40, '#8A93A3') + '<path d="M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'l18 4-18 8z" fill="' + (cor || '#F72120') + '"/>';
  }
  function placaMais(k, i, j, z, cor) {
    var c = k.P(i, j, z);
    return '<g transform="translate(' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + ')"><circle r="9" fill="#fff" stroke="' + cor + '" stroke-width="2"/><path d="M0 -5v10M-5 0h10" stroke="' + cor + '" stroke-width="3.4" stroke-linecap="round"/></g>';
  }

  /* cada local desenha os seus objetos (de trás para a frente) */
  var MOVEIS = {
    /* hospital */
    urgencia: function (k) { return cama(k, .6, .7, '#F2C9C0') + monitor(k, 2.9, .8) + cadeira(k, 1, 3.4, '#5779AA') + cadeira(k, 1.7, 3.4, '#5779AA') + cadeira(k, 2.4, 3.4, '#5779AA') + k.box(3.4, 2.8, 0, .9, 1.4, 14, '#E8EDF4'); },
    enfermaria: function (k) { return cama(k, .6, .5) + cama(k, .6, 1.9) + cama(k, .6, 3.3) + monitor(k, 3.1, .7) + monitor(k, 3.1, 2.1); },
    isolamento: function (k) {
      return k.piso(.3, .3, 4.2, 4.2, .3, 'none', ' stroke="#F2B53C" stroke-width="3" stroke-dasharray="8 6"') + cama(k, 1.2, 1.4, '#F2C9C0') + monitor(k, 3.4, 1.5) +
        k.box(.9, 1.1, 0, 2.8, .05, 36, 'rgba(180,220,240,.35)', { topo: 'rgba(180,220,240,.5)', esq: 'rgba(180,220,240,.35)', dir: 'rgba(160,200,225,.4)', aresta: false }) +
        k.box(3.6, 3.4, 0, .5, .6, 28, '#F2B53C') + k.box(3.65, 3.45, 28, .4, .5, 3, '#fff');
    },
    laboratorio: function (k) { return k.box(.6, .6, 0, 3.4, 1.1, 14, '#EDE3D4') + k.cil(1.4, 1.1, 14, .22, 10, '#8FC4D4') + k.box(2.4, .8, 14, .7, .5, 8, '#3B4A63') + k.box(3.6, 2.6, 0, .9, .9, 34, '#F2F5F9') + k.box(3.62, 2.62, 24, .86, .02, 6, '#7FC3CE', { aresta: false }) + cadeira(k, 1.6, 2.4, '#3F8F9E'); },
    /* atenção básica */
    acolhimento: function (k) { return k.box(.6, .7, 0, 2.8, .7, 15, '#D9C3A0') + k.box(.6, .7, 15, 2.8, .7, 2, '#F2F5F9') + cadeira(k, .9, 3, '#5779AA') + cadeira(k, 1.6, 3, '#5779AA') + cadeira(k, 2.3, 3, '#5779AA') + cadeira(k, 3, 3, '#5779AA') + arvore(k, 4.1, .6, 9); },
    consultorio: function (k) { return mesa(k, .7, .8, 1.6, .9, '#C9A879') + k.box(1.2, .9, 14, .6, .1, 10, '#3B4A63') + cadeira(k, 1.2, 2, '#3F8F9E') + cama(k, 2.8, 2.6, '#BFE3DA'); },
    vacinas: function (k) { return k.box(.6, .6, 0, .9, .9, 32, '#F2F5F9') + k.box(.62, .62, 18, .86, .02, 10, '#9EE6E0', { aresta: false }) + mesa(k, 2, 1.2, 1.6, .9, '#E3ECF6') + k.cil(2.5, 1.6, 14, .12, 5, '#2FA866') + k.cil(2.9, 1.6, 14, .12, 5, '#2FA866') + cadeira(k, 2.4, 2.8, '#2FA866') + cadeira(k, 3.3, 2.8, '#2FA866'); },
    vigilancia: function (k) {
      return k.paredeJ(1, 3.6, 18, 40, '#FFFFFF', ' stroke="#C58A3A" stroke-width="1.4"') + k.paredeJ(1.3, 2.2, 22, 34, '#F2B53C', '') + k.paredeJ(2.5, 3.3, 22, 30, '#7FC3CE', '') +
        mesa(k, 1, 1.4, 2, 1, '#C9A879') + k.box(1.6, 1.5, 14, .7, .1, 10, '#3B4A63') + cadeira(k, 1.9, 2.7, '#C58A3A') + k.box(3.7, 2.6, 0, .7, .8, 22, '#8A93A3');
    },
    /* comunidade */
    bairro: function (k) { return casa(k, .5, .5, 1.6, 1.4, '#F1E4CF', '#C8553D') + casa(k, 2.7, 1.8, 1.5, 1.3, '#E3EEF6', '#5779AA') + bidao(k, 1.1, 2.6) + bidao(k, 1.5, 2.8, '#4A4F5C') + arvore(k, 3.9, .5); },
    mercado: function (k) { return barraca(k, .6, .6, '#E05A4F') + barraca(k, 2.7, .6, '#F2B53C') + barraca(k, .6, 2.7, '#3F8F9E') + caixote(k, 3, 2.9, 0) + caixote(k, 3.1, 3, 12, '#B98A55'); },
    culto: function (k) { return k.som(.5, .5, 3, 2, 1) + k.box(.5, .5, 0, 3, 2, 30, '#F4EFE6') + A.naParedeJ(k.j0 + 2.5, k.i0 + 1.6, k.i0 + 2.4, 0, 20, '#7A5A3A', '') + k.telhado(.5, .5, 30, 3, 2, 18, '#7A5CA8') + k.box(1, 3.4, 0, 2.2, .35, 6, '#9A7A52') + arvore(k, 4.1, 3.7, 12); },
    agua: function (k) { return k.som(1.4, 1.4, 1.2, 1.2, 1) + k.cil(2, 2, 0, .55, 12, '#9AA3B0') + '<ellipse cx="' + k.P(2, 2, 12)[0].toFixed(1) + '" cy="' + k.P(2, 2, 12)[1].toFixed(1) + '" rx="22" ry="11" fill="#2E6FB5"/>' + k.box(1.4, 1.4, 12, .1, .1, 22, '#7A5A3A') + k.box(2.5, 2.5, 12, .1, .1, 22, '#7A5A3A') + bidao(k, 3.4, 1.2, '#F2B53C') + bidao(k, 3.8, 1.5, '#5BAF6A') + bidao(k, 3.5, 3.4) + arvore(k, .6, 3.8, 11); },
    /* COESP */
    situacao: function (k) {
      var s = k.paredeJ(.6, 4.2, 20, 46, '#1E2A3B', '') + k.paredeJ(.9, 2.3, 24, 42, '#24467A', '') + k.paredeJ(2.5, 3.9, 24, 42, '#24467A', '');
      s += '<polyline points="' + A.pts([k.P(1, 0, 28), k.P(1.4, 0, 34), k.P(1.8, 0, 31), k.P(2.2, 0, 39)]) + '" stroke="#5BE39B" stroke-width="2" fill="none"/>';
      s += mesa(k, 1, 1.6, 2.8, 1.4, '#9A7A52') + cadeira(k, 1.2, 3.2, '#282425') + cadeira(k, 2, 3.2, '#282425') + cadeira(k, 2.8, 3.2, '#282425') + cadeira(k, 3.6, 2, '#282425');
      return s;
    },
    comunicacao: function (k) { return k.paredeJ(.8, 3.8, 0, 40, '#F72120', '') + k.paredeJ(1.1, 3.5, 6, 36, '#FFFFFF', ' opacity=".18"') + k.box(1.8, 1.2, 0, .9, .6, 18, '#282425') + k.cil(2.25, 1.4, 18, .04, 10, '#8A93A3') + cadeira(k, 1.2, 3.2, '#5779AA') + cadeira(k, 2, 3.2, '#5779AA') + k.cil(3.6, 3, 0, .05, 26, '#4A4F5C') + k.box(3.45, 2.85, 26, .4, .3, 8, '#282425'); },
    logistica: function (k) {
      var s = k.box(.5, .5, 0, 3.8, .7, 40, '#C9D6E4');
      [[.7, 1.6], [1.5, 1.6], [.7, 2.4], [2.6, 2.8], [3.4, 2.8]].forEach(function (p) { s += caixote(k, p[0], p[1], 0); });
      s += caixote(k, .75, 1.65, 12, '#B98A55') + caixote(k, 2.65, 2.85, 12, '#B98A55') + k.box(1.5, 3.4, 0, 1.2, .9, 4, '#9A7A52');
      return s;
    },
    referencia: function (k) { return k.box(.6, .6, 0, 1.4, .9, 34, '#E8EDF4') + k.box(.62, .62, 14, 1.36, .02, 14, '#9EE6E0', { aresta: false }) + k.box(2.4, .7, 0, 2, 1, 14, '#EDE3D4') + k.cil(3, 1.2, 14, .25, 9, '#8FC4D4') + k.box(3.6, .9, 14, .5, .5, 7, '#3B4A63') + cadeira(k, 2.8, 2.4, '#3F8F9E'); },
    /* Uma Só Saúde */
    aves: function (k) {
      var s = k.som(.5, .5, 1.8, 1.4, 1) + k.box(.5, .5, 0, 1.8, 1.4, 18, '#C9A06A') + k.telhado(.5, .5, 18, 1.8, 1.4, 12, '#8A5A3A');
      s += '<polyline points="' + A.pts([k.P(.4, 2.6, 0), k.P(4.4, 2.6, 0), k.P(4.4, 4.4, 0)]) + '" stroke="#9A7A52" stroke-width="2" fill="none"/>';
      [[1.2, 3.2], [1.9, 3.6], [2.6, 3.1], [3.2, 3.8], [3.8, 3.3], [2.4, 4.1]].forEach(function (p) { s += galinha(k, p[0], p[1]); });
      s += arvore(k, 3.9, .7, 12);
      return s;
    },
    mercado_animais: function (k) {
      var s = barraca(k, .6, .6, '#2FA866') + barraca(k, 2.7, .7, '#C8553D');
      s += k.box(1, 2.8, 0, 1.4, .8, 10, '#9A7A52') + '<g opacity=".9">' + k.box(1, 2.8, 10, 1.4, .8, 10, 'rgba(255,255,255,.15)', { topo: 'rgba(255,255,255,.2)', esq: 'rgba(200,200,200,.25)', dir: 'rgba(170,170,170,.25)', aresta: false }) + '</g>';
      s += galinha(k, 1.4, 3.2) + galinha(k, 1.9, 3.1) + galinha(k, 3.4, 3.3);
      return s;
    },
    veterinario: function (k) { return casa(k, .7, .7, 2.6, 1.8, '#E6F2EA', '#2FA866') + placaMais(k, 2, 2.5, 44, '#2FA866') + k.box(3.6, 3, 0, .8, .5, 8, '#8A93A3') + arvore(k, .8, 3.6, 11); },
    centro_saude: function (k) { return casa(k, .6, .6, 2.8, 1.8, '#EEF3FA', '#5779AA') + placaMais(k, 2, 2.4, 44, '#3F8F9E') + cadeira(k, 1.4, 3.3, '#5779AA') + cadeira(k, 2.1, 3.3, '#5779AA') + posteBandeira(k, 4, 3.6, '#3F8F9E'); },
    /* acomodação */
    tendas: function (k) { return k.tenda(.5, .5, 1.6, 1.4, 26, '#E8E0D0') + k.tenda(2.7, .6, 1.6, 1.4, 26, '#DCE8F2') + k.tenda(.6, 2.8, 1.6, 1.4, 26, '#E8E0D0') + bidao(k, 3.4, 3.2, '#2E6FB5'); },
    agua_saneamento: function (k) {
      var s = k.som(.6, .6, 2, 1.2, 1) + k.cil(1.6, 1.2, 0, .9, 7, '#2E6FB5');
      s += k.box(3, .7, 0, .2, .2, 16, '#8A93A3') + k.box(2.9, .6, 16, .4, .4, 3, '#4A4F5C');
      s += latrina(k, .7, 3) + latrina(k, 1.6, 3) + latrina(k, 2.5, 3) + bidao(k, 3.8, 2.2, '#F2B53C');
      return s;
    },
    tratamento: function (k) { return k.tenda(.6, .6, 3.4, 2.2, 34, '#F4F4F2') + placaMais(k, 2.2, 3, 30, '#2FA866') + cama(k, 1.2, 3.3, '#BFD6E8') + bidao(k, 3.9, 3.8, '#2E6FB5'); },
    posto: function (k) { return k.tenda(.7, .6, 2, 1.6, 28, '#DCEFE3') + mesa(k, 1.2, 2.8, 1.4, .8, '#E3ECF6') + cadeira(k, 1.4, 3.8, '#2FA866') + cadeira(k, 2.1, 3.8, '#2FA866') + posteBandeira(k, 3.8, 1, '#2FA866'); },
    /* comunidade ribeirinha */
    porto: function (k) {
      var s = k.piso(.2, 2.2, 4.4, 2.4, .5, '#5B9BD5', ' opacity=".9"') + k.piso(.2, 2.2, 4.4, .25, .6, '#8FC1E8', '');
      s += k.box(1.6, .5, 0, .5, 2.6, 6, '#9A7A52') + k.box(1.2, 2.9, 0, 1.3, .8, 6, '#9A7A52');
      s += barco(k, 2.6, 3.1, '#E05A4F') + barco(k, .5, 3.6, '#5779AA');
      s += caixote(k, 1.7, .7, 6) + arvore(k, 3.9, .6, 12);
      return s;
    },
    palafitas: function (k) {
      var s = k.piso(.2, 3.3, 4.4, 1.3, .5, '#5B9BD5', ' opacity=".85"');
      [[.6, .6], [2.7, 1.5]].forEach(function (p) {
        [[.05, .05], [1.35, .05], [.05, 1.05], [1.35, 1.05]].forEach(function (q) { s += k.box(p[0] + q[0], p[1] + q[1], 0, .1, .1, 12, '#7A5A3A'); });
        s += casaAlta(k, p[0], p[1], 1.5, 1.2, p[0] > 1 ? '#E3EEF6' : '#F1E4CF', p[0] > 1 ? '#5779AA' : '#C8553D');
      });
      s += k.box(1.9, 1.2, 10, .9, .25, 2, '#9A7A52') + arvore(k, 4.1, .5, 11);
      return s;
    },
    acai: function (k) {
      var s = k.som(.6, .6, 2.2, 1.6, 1) + k.box(.6, .6, 0, 2.2, 1.6, 22, '#E8DCC8');
      s += A.naParedeJ(k.j0 + 2.2, k.i0 + 1.1, k.i0 + 2.4, 8, 18, '#6A1B9A', '') + k.telhado(.6, .6, 22, 2.2, 1.6, 12, '#7A5A3A');
      s += k.cil(3.4, 1.2, 0, .28, 14, '#B0B7C3') + k.cil(3.4, 1.2, 14, .2, 3, '#6A1B9A');
      [[.9, 3.1], [1.5, 3.4], [2.1, 3.1]].forEach(function (p) { s += k.cil(p[0], p[1], 0, .26, 7, '#C9A06A') + k.esf(p[0], p[1], 6, 5, '#4A148C'); });
      s += palmeira(k, 3.8, 3.4);
      return s;
    },
    posto_rio: function (k) { return casa(k, .6, .6, 2.6, 1.7, '#EEF3FA', '#2FA866') + placaMais(k, 1.9, 2.3, 44, '#2FA866') + k.piso(.3, 3.4, 4.2, 1.2, .5, '#5B9BD5', ' opacity=".85"') + barco(k, 2.4, 3.7, '#2FA866') + cadeira(k, 1.3, 2.9, '#5779AA'); }
  };
  function barco(k, i, j, cor) {
    var s = k.box(i, j, 0, 1.4, .5, 5, cor || '#E05A4F', { topo: '#7A5A3A' });
    s += k.box(i + .4, j + .08, 5, .5, .34, 6, '#F4EFE6');
    return s;
  }
  function casaAlta(k, i, j, w, d, cor, telh) {
    var s = k.box(i, j, 12, w, d, 18, cor);
    s += A.naParedeJ(k.j0 + j + d, k.i0 + i + w * .55, k.i0 + i + w * .8, 12, 26, '#7A5A3A', '');
    s += k.telhado(i, j, 30, w, d, 12, telh);
    return s;
  }
  function palmeira(k, i, j) {
    var s = k.cil(i, j, 0, .07, 30, '#8A6A4A');
    var c = k.P(i, j, 30);
    [-60, -20, 20, 60, 160, 200].forEach(function (g) {
      var r = g * Math.PI / 180;
      s += '<path d="M' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + 'q' + (Math.cos(r) * 10).toFixed(1) + ' ' + (-8 + Math.sin(r) * 4).toFixed(1) + ' ' + (Math.cos(r) * 20).toFixed(1) + ' ' + (4 + Math.sin(r) * 8).toFixed(1) + '" stroke="#3E8E4E" stroke-width="4" fill="none" stroke-linecap="round"/>';
    });
    [[-3, 2], [3, 3], [0, 5]].forEach(function (d) { s += '<circle cx="' + (c[0] + d[0]).toFixed(1) + '" cy="' + (c[1] + d[1]).toFixed(1) + '" r="2.2" fill="#4A148C"/>'; });
    return s;
  }

  /* ---------------- o território à volta do ambiente ---------------- */
  // fora do chão: atrás à esquerda (fundo da paisagem), atrás à direita (água, energia, sinal),
  // à frente à direita (estrada) e à frente à esquerda (rio ou vala)
  function predio(i, j, w, d, h, cor) {
    var s = A.caixa(i, j, 0, w, d, h, cor);
    for (var z = 10; z < h - 6; z += 12) s += A.naParedeJ(j + d, i + w * .2, i + w * .45, z, z + 6, '#9CD3E8', '') + A.naParedeJ(j + d, i + w * .58, i + w * .83, z, z + 6, '#9CD3E8', '');
    return s;
  }
  function arvoreSolta(i, j, r) { return A.cilindro(i, j, 0, .08, 12, '#7A5A3A') + A.esfera(i, j, 10, r || 12, '#4F9F5E'); }
  function casinha(i, j, cor, telh) {
    var s = A.caixa(i, j, 0, .9, .8, 14, cor || '#F1E4CF');
    var m = j + .4, p = P;
    s += A.poly([p(i - .05, j - .05, 14), p(i + .95, j - .05, 14), p(i + .95, m, 22), p(i - .05, m, 22)], es(telh || '#C8553D', .2));
    s += A.poly([p(i - .05, j + .85, 14), p(i + .95, j + .85, 14), p(i + .95, m, 22), p(i - .05, m, 22)], telh || '#C8553D');
    return s;
  }
  function fundo(t) {
    var s = '', i0 = -1.9;
    var abr = { bairro: 1, distrito: 2, municipio: 3, estado: 4, nacional: 4 }[t.abrangencia] || 3;
    var zona = t.zona || 'urbana';
    for (var j = -0.4; j < 11.2; j += 1.25) {
      var n = Math.round((j + 1) * 7) % 5;
      if (zona === 'urbana' || (zona === 'periurbana' && n % 2 === 0)) {
        var h = 18 + ((n * 13) % 5) * (6 + abr * 4) + abr * 6;
        s += predio(i0 - (n % 2) * .7, j, .95, .95, h, ['#D9DEE6', '#E6E1D8', '#CFD7E3', '#E2DDE8', '#DDE6DA'][n]);
      } else if (zona === 'rural' || zona === 'ribeirinha' || zona === 'indigena') {
        s += arvoreSolta(i0 + (n % 2) * .5, j + .3, 11 + n) + (n % 3 === 0 ? arvoreSolta(i0 - .8, j + .8, 13) : '');
      } else {
        s += casinha(i0 - (n % 2) * .6, j, ['#F1E4CF', '#E3EEF6', '#F4EFE6'][n % 3], ['#C8553D', '#5779AA', '#7A5A3A'][n % 3]);
      }
    }
    return s;
  }
  function infra(t) {
    var s = '', j0 = -1.9;
    // água
    if (t.agua === 'rede' || t.agua === 'intermitente') {
      s += A.caixa(1, j0 - .1, 0, .12, .12, 34, '#8A93A3') + A.caixa(1.7, j0 - .1, 0, .12, .12, 34, '#8A93A3') + A.caixa(1, j0 + .5, 0, .12, .12, 34, '#8A93A3');
      s += A.cilindro(1.42, j0 + .2, 34, .5, 16, '#2E6FB5');
      if (t.agua === 'intermitente') s += A.cilindro(2.6, j0 + .5, 0, .22, 12, '#F2B53C') + A.cilindro(2.9, j0 + .2, 0, .22, 12, '#2E6FB5');
    } else {
      s += A.cilindro(1.4, j0 + .2, 0, .4, 7, '#9AA3B0') + A.caixa(1.1, j0 + .1, 7, .1, .1, 16, '#7A5A3A') + A.caixa(1.6, j0 + .1, 7, .1, .1, 16, '#7A5A3A') + A.caixa(1.05, j0 + .05, 23, .7, .2, 2, '#7A5A3A');
      s += A.cilindro(2.4, j0 + .4, 0, .22, 12, '#F2B53C') + A.cilindro(2.8, j0 + .1, 0, .22, 12, '#5BAF6A') + A.cilindro(3.1, j0 + .5, 0, .22, 12, '#2E6FB5');
      s += A.caixa(3.6, j0 - .2, 0, 1.8, .7, 12, '#E8EDF4') + A.cilindro(4.7, j0 + .15, 12, .32, 10, '#2E6FB5') + A.caixa(5.4, j0 - .2, 0, .5, .7, 12, '#F72120');
    }
    // energia
    var postes = [6.2, 8, 9.8];
    if (t.energia === 'sem') {
      s += A.caixa(6.4, j0, 0, .9, .6, 12, '#F2B53C') + A.caixa(6.55, j0 + .1, 12, .3, .2, 6, '#4A4F5C');
      s += A.poly([P(7.9, j0 - .4, 14), P(9.4, j0 - .4, 14), P(9.4, j0 + .4, 6), P(7.9, j0 + .4, 6)], '#24467A', ' stroke="#9CC3E8" stroke-width="1"') + A.caixa(8.6, j0, 0, .1, .1, 8, '#8A93A3');
    } else {
      postes.forEach(function (i) { s += A.caixa(i, j0, 0, .1, .1, 44, '#7A6A5A') + A.caixa(i - .2, j0 + .02, 40, .5, .06, 2, '#7A6A5A'); });
      var a = P(postes[0] + .05, j0 + .05, 42), b = P(postes[1] + .05, j0 + .05, 42), c = P(postes[2] + .05, j0 + .05, 42);
      s += '<path d="M' + a[0] + ' ' + a[1] + 'Q' + ((a[0] + b[0]) / 2) + ' ' + ((a[1] + b[1]) / 2 + 8) + ' ' + b[0] + ' ' + b[1] + '" stroke="#3B3F4A" stroke-width="1.2" fill="none"/>';
      if (t.energia === 'estavel') s += '<path d="M' + b[0] + ' ' + b[1] + 'Q' + ((b[0] + c[0]) / 2) + ' ' + ((b[1] + c[1]) / 2 + 8) + ' ' + c[0] + ' ' + c[1] + '" stroke="#3B3F4A" stroke-width="1.2" fill="none"/>';
      else {
        s += '<path d="M' + b[0] + ' ' + b[1] + 'q8 14 2 30" stroke="#3B3F4A" stroke-width="1.2" fill="none"/>';
        var r = P(postes[2], j0, 60);
        s += '<g transform="translate(' + (r[0] - 10).toFixed(1) + ' ' + (r[1] - 6).toFixed(1) + ') scale(.9)">' + A.icone('raio', 24).replace(/<svg[^>]*>|<\/svg>/g, '') + '</g>';
      }
    }
    // sinal
    if (t.sinal === 'internet' || t.sinal === 'fraco') {
      var alt = t.sinal === 'internet' ? 78 : 46, base = t.sinal === 'internet' ? 10.6 : 11.2;
      var pa = P(base, j0 - .3, 0), pt = P(base, j0 - .3, alt);
      s += '<path d="M' + (pa[0] - 7) + ' ' + pa[1] + 'L' + pt[0] + ' ' + pt[1] + 'L' + (pa[0] + 7) + ' ' + pa[1] + 'M' + (pa[0] - 4) + ' ' + (pa[1] - alt * .4) + 'h8M' + (pa[0] - 2.5) + ' ' + (pa[1] - alt * .7) + 'h5" stroke="#8A93A3" stroke-width="1.6" fill="none"/>';
      s += '<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="2.6" fill="#F72120"/>';
      if (t.sinal === 'internet') s += '<path d="M' + (pt[0] - 9) + ' ' + (pt[1] - 6) + 'a11 11 0 0 1 18 0M' + (pt[0] - 14) + ' ' + (pt[1] - 11) + 'a18 18 0 0 1 28 0" stroke="#2D93CA" stroke-width="1.6" fill="none"/>';
    } else {
      s += A.caixa(10.6, j0, 0, .5, .4, 8, '#4A4F5C') + A.caixa(10.82, j0 + .15, 8, .04, .04, 22, '#8A93A3');
    }
    return s;
  }
  function frente(t, fora) {
    var s = '', iF = 11.6, jF = 11.6;
    // acesso: estrada à direita (ou cais, se for fluvial)
    if (t.acesso === 'pavimentada') {
      s += A.piso(iF, -0.6, 1.1, 11.8, -2, '#6B7280', '');
      for (var j = 0; j < 11; j += 1.4) s += A.piso(iF + .5, j, .1, .6, -1.8, '#F2D35B', '');
    } else if (t.acesso === 'terra') {
      s += A.piso(iF, -0.6, 1.1, 11.8, -2, '#C9A877', '');
      [[iF + .3, 2.2], [iF + .6, 6.4], [iF + .2, 9.1]].forEach(function (p) { s += A.piso(p[0], p[1], .5, .7, -1.8, '#9C8A6A', ' opacity=".8"'); });
    }
    // rio à esquerda (acesso fluvial ou zona ribeirinha)
    if (t.acesso === 'fluvial' || t.zona === 'ribeirinha') {
      s += A.piso(-0.6, jF, 11.8, 1.6, -2.5, '#5B9BD5', '') + A.piso(-0.6, jF, 11.8, .2, -2.3, '#8FC1E8', '');
      s += A.caixa(4, jF + .45, -2, 1.3, .45, 4, '#E05A4F', { topo: '#7A5A3A' }) + A.caixa(4.35, jF + .5, 2, .45, .3, 5, '#F4EFE6');
    }
    // esgoto
    if (t.esgoto === 'ceu_aberto') {
      var jv = (t.acesso === 'fluvial' || t.zona === 'ribeirinha') ? jF - .25 : jF + .05;
      s += A.piso(-0.6, jv, 11.8, .35, -2.2, '#6B6A3A', '') + A.piso(-0.6, jv + .08, 11.8, .12, -2.1, '#8A8A4A', ' opacity=".8"');
    } else if (t.esgoto === 'rede' && fora) {
      [[5.2, 2.2], [5.2, 8.4], [2.2, 5.2], [8.6, 5.2]].forEach(function (p) { s += A.piso(p[0] - .15, p[1] - .15, .3, .3, -1.6, '#6B7280', ' stroke="#4A4F5C" stroke-width=".8"'); });
    } else if (t.esgoto === 'fossa') {
      [[iF - 12.2, 3], [iF - 12.2, 8]].forEach(function (p) { s += A.cilindro(p[0], p[1], 0, .2, 2, '#8A7A5C'); });
    }
    return s;
  }

  function gente(k, pessoas) {
    if (!pessoas || !pessoas.length) return '';
    var postos = [[2.9, 3.6], [3.7, 2.7], [2.1, 3.9], [4.1, 4.0], [1.3, 4.1], [3.3, 1.9], [1.2, 2.4], [4.2, 1.6], [2.6, 2.6], [3.6, 4.3]];
    var s = '';
    pessoas.slice(0, postos.length).forEach(function (p, n) {
      var q = postos[n], pt = k.P(q[0], q[1], 0);
      var av = A.normalizar(p.avatar, A.padrao(p.nome || '', ''));
      s += '<g class="cn-gente" style="animation-delay:' + (n * 0.12).toFixed(2) + 's" transform="translate(' + pt[0].toFixed(1) + ',' + pt[1].toFixed(1) + ') scale(.32)"><g transform="translate(-50,-140)">' + A.corpo(av, { sombra: true }) + '</g></g>';
    });
    return s;
  }

  function etiqueta(loc, k, ativo, escala) {
    escala = escala || 1;
    var pt = k.P(L / 2, L / 2, ALT + 22);
    var largura = Math.max(112, loc.nome.length * 7.2 + 44);
    var cor = ativo ? loc.cor : '#8A8486';
    var s = '<g class="cn-tag' + (ativo ? ' cn-tag-ativa' : '') + '" transform="translate(' + (pt[0] - largura * escala / 2).toFixed(1) + ',' + (pt[1] - 15 * escala).toFixed(1) + ') scale(' + escala + ')">';
    s += '<rect width="' + largura + '" height="30" rx="15" fill="' + (ativo ? cor : '#fff') + '" stroke="' + cor + '" stroke-width="2"/>';
    s += '<circle cx="17" cy="15" r="10" fill="' + (ativo ? '#fff' : cor) + '"/>';
    s += '<g transform="translate(9,7) scale(.66)">' + A.icone(loc.icone, 24).replace(/<svg[^>]*>|<\/svg>/g, '') + '</g>';
    s += '<text x="' + (largura / 2 + 9) + '" y="20" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="13.5" font-weight="500" fill="' + (ativo ? '#fff' : '#282425') + '">' + esc(loc.nome) + '</text></g>';
    return s;
  }

  /**
   * amb: objeto do catálogo ({ id, ar_livre, locais: [{id, nome, cor, icone}] })
   * estado: { ativo: id do local, pessoas: [{nome, avatar}], rotulos: true, mini: false }
   */
  function desenhar(amb, estado) {
    estado = estado || {};
    if (!amb) return '';
    A.limparDefs();
    var corpo = '';
    var fora = !!amb.ar_livre;
    var t = estado.territorio;
    if (t) {
      corpo += A.piso(-2.9, -2.9, 16.3, 16.3, -4, '#DCEBCF', '');
      corpo += fundo(t) + infra(t);
    }
    corpo += A.piso(-0.7, -0.7, 11.8, 11.8, -3, fora ? '#CFE3C0' : '#E4E1DE');
    if (fora) {
      // caminhos de terra entre os locais
      corpo += A.piso(4.85, -0.5, .7, 11.4, -2, '#E2CFA8', '') + A.piso(-0.5, 4.85, 11.4, .7, -2, '#E2CFA8', '');
    }
    amb.locais.slice(0, 4).forEach(function (loc, n) {
      var o = ORIGENS[n], k = kit(o[0], o[1]);
      var ativo = estado.ativo === loc.id;
      var corPiso = fora ? (ativo ? cl(loc.cor, .62) : '#DCEBCF') : (ativo ? cl(loc.cor, .74) : '#F4F2F0');
      corpo += '<g class="cn-local' + (ativo ? ' cn-ativo' : '') + '" data-local="' + loc.id + '">';
      if (!fora) {
        var cp = cl(loc.cor, .5);
        corpo += k.paredeJ(0, L, 0, ALT, cp, ' stroke="' + es(cp, .12) + '" stroke-width=".6"');
        corpo += k.paredeI(0, L, 0, ALT, es(cp, .14), ' stroke="' + es(cp, .22) + '" stroke-width=".6"');
        corpo += k.paredeJ(0, L, 0, 9, cl(cp, .55), '') + k.paredeI(0, L, 0, 9, cl(es(cp, .14), .5), '');
      }
      corpo += k.piso(0, 0, L, L, 0, corPiso, ' stroke="' + es(corPiso, .08) + '" stroke-width=".5"');
      if (ativo) corpo += k.piso(.15, .15, L - .3, L - .3, .5, 'none', ' class="cn-pulso" stroke="' + loc.cor + '" stroke-width="3"');
      corpo += (MOVEIS[loc.id] || function () { return ''; })(k);
      if (ativo) corpo += gente(k, estado.pessoas);
      corpo += '</g>';
    });
    if (t) corpo += frente(t, fora);
    if (estado.rotulos !== false) {
      var ordem = amb.locais.slice(0, 4).map(function (l, n) { return n; });
      ordem.sort(function (a, b) { return (amb.locais[a].id === estado.ativo) - (amb.locais[b].id === estado.ativo); });
      ordem.forEach(function (n) { var o = ORIGENS[n]; corpo += etiqueta(amb.locais[n], kit(o[0], o[1]), amb.locais[n].id === estado.ativo, t ? 1.3 : 1); });
    }
    var vb = t ? (estado.rotulos === false ? '-470 -150 940 600' : '-470 -160 940 610') : (estado.rotulos === false ? '-360 -90 720 440' : '-360 -112 720 462');
    return '<svg class="cn-mapa" viewBox="' + vb + '" role="img" aria-label="' + esc(amb.nome) + '">' + A.defsSVG() + corpo + '</svg>';
  }

  return { desenhar: desenhar, MOVEIS: MOVEIS };
})(window.ARTE);
