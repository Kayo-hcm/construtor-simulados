/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — idiomas (PT-BR, PT e EN).

   O texto do código é escrito em português do Brasil, que é o padrão. Cada
   texto visível passa por __('…'): no idioma escolhido, os trechos de texto
   (fora das marcas HTML) são trocados pelo dicionário (i18n-en.js, i18n-pt.js);
   o que não estiver no dicionário fica como está.

   Corre no navegador (window.I18N e window.__) e no servidor (require).
   No navegador, o idioma vem de: ?lang= na URL → escolha guardada neste
   navegador → idioma do simulado (salas) → PT-BR.
   ========================================================================== */
(function (raiz, fabrica) {
  var m = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else { raiz.I18N = m; raiz.__ = function (s, v) { return m.t(s, v); }; }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var IDIOMAS = [
    { id: 'pt-BR', curto: 'PT-BR', nome: 'Português (Brasil)' },
    { id: 'pt', curto: 'PT', nome: 'Português (Portugal e África)' },
    { id: 'en', curto: 'EN', nome: 'English' }
  ];
  var DIC = {};
  var atual = 'pt-BR';

  function normal(l) {
    l = String(l || '').trim().toLowerCase().replace('_', '-');
    if (!l) return 'pt-BR';
    if (l === 'en' || l.indexOf('en-') === 0) return 'en';
    if (l === 'pt' || l === 'pt-pt' || l === 'pt-ao' || l === 'pt-mz' || l === 'pt-cv' || l === 'pt-gw' || l === 'pt-st' || l === 'pt-tl') return 'pt';
    return 'pt-BR';
  }
  function registrar(l, d) { l = normal(l); DIC[l] = DIC[l] || {}; for (var k in d) DIC[l][k] = d[k]; }

  /** Troca um trecho de texto, guardando os espaços das pontas. */
  function seg(s, l) {
    var d = DIC[l];
    if (!d || !s) return s;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    if (!m[2]) return s;
    var v = d[m[2]];
    return v == null ? s : m[1] + v + m[3];
  }
  function attrs(tag, l) {
    return tag.replace(/\b(placeholder|title|alt|aria-label)="([^"]*)"/g, function (x, a, v) { return a + '="' + seg(v, l) + '"'; });
  }
  /** Separa marcas HTML (também restos de marca nas pontas) do texto. */
  var ATR_ABERTO = /^([\s\S]*\b(?:title|placeholder|alt|aria-label)=")([^"]*)$/;
  function partes(s) {
    var out = [], i = 0, gt = s.indexOf('>'), lt = s.indexOf('<');
    if (gt >= 0 && (lt < 0 || gt < lt)) {
      var pre = s.slice(0, gt + 1), mc = /^([^"<>]*)("[\s\S]*)$/.exec(pre);
      if (mc && /[A-Za-zÀ-ú]/.test(mc[1])) { out.push([0, mc[1]]); out.push([1, mc[2]]); } else out.push([1, pre]);
      i = gt + 1;
    }
    var re = /<[^<>]*>/g, m; re.lastIndex = i;
    while ((m = re.exec(s))) { if (m.index > i) out.push([0, s.slice(i, m.index)]); out.push([1, m[0]]); i = re.lastIndex; }
    var resto = s.slice(i), k = resto.lastIndexOf('<');
    if (k >= 0) { if (k > 0) out.push([0, resto.slice(0, k)]); out.push([1, resto.slice(k)]); }
    else if (resto) out.push([0, resto]);
    // texto que termina dentro de um atributo aberto: 'title="Dia ' + n
    var u = out[out.length - 1], ma = u && !u[0] ? null : (u ? ATR_ABERTO.exec(u[1]) : null);
    if (u && u[0] && ma) { out.pop(); out.push([1, ma[1]]); if (ma[2]) out.push([0, ma[2]]); }
    else if (u && !u[0]) { var mb = ATR_ABERTO.exec(u[1]); if (mb) { out.pop(); out.push([1, mb[1]]); if (mb[2]) out.push([0, mb[2]]); } }
    return out;
  }
  function traduzir(s, l) {
    l = normal(l || atual);
    if (l === 'pt-BR' || s == null) return s;
    s = String(s);
    if (s.indexOf('<') < 0 && s.indexOf('>') < 0 && s.indexOf('="') < 0) return seg(s, l);
    return partes(s).map(function (p) { return p[0] ? attrs(p[1], l) : seg(p[1], l); }).join('');
  }
  /** __('Texto {n}', { n: 3 }) — traduz e preenche as marcas {chave}. */
  function t(s, vars, l) {
    var r = traduzir(s, l);
    if (vars && typeof r === 'string') r = r.replace(/\{(\w+)\}/g, function (x, k) { return vars[k] != null ? vars[k] : x; });
    return r;
  }
  function usar(l) { atual = normal(l); return atual; }

  var api = {
    IDIOMAS: IDIOMAS, DIC: DIC, normal: normal, registrar: registrar, t: t, traduzir: traduzir, seg: seg, usar: usar,
    get lang() { return atual; }
  };

  /* ---------------- navegador ---------------- */
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    var CHAVE = 'cs.idioma';
    var guardado = null;
    try { guardado = localStorage.getItem(CHAVE); } catch (e) { /* sem armazenamento */ }
    var daUrl = null;
    try { daUrl = new URLSearchParams(location.search).get('lang'); } catch (e) { /* ignora */ }
    if (daUrl) { try { localStorage.setItem(CHAVE, normal(daUrl)); } catch (e) { /* ignora */ } }
    var doSimulado = window.SIM && window.SIM.idioma;
    usar(daUrl || guardado || doSimulado || 'pt-BR');
    api.escolhido = !!(daUrl || guardado);
    document.documentElement.lang = atual === 'pt' ? 'pt-PT' : atual;

    api.trocar = function (l) {
      try { localStorage.setItem(CHAVE, normal(l)); } catch (e) { /* ignora */ }
      var u = new URL(location.href); u.searchParams.delete('lang');
      location.replace(u.toString());
    };
    /** Seletor de idioma (HTML). */
    api.seletor = function (classe) {
      var compacto = /compacto/.test(classe || '');
      return '<label class="seletor-idioma' + (classe ? ' ' + classe : '') + '" title="Idioma · Language"><span aria-hidden="true">🌐</span>' +
        '<select data-idioma aria-label="Idioma · Language">' + IDIOMAS.map(function (x) {
          return '<option value="' + x.id + '"' + (x.id === atual ? ' selected' : '') + ' title="' + x.nome + '">' + (compacto ? x.curto : x.nome) + '</option>';
        }).join('') + '</select></label>';
    };
    document.addEventListener('change', function (ev) {
      var s = ev.target;
      if (s && s.matches && s.matches('select[data-idioma]')) api.trocar(s.value);
    });

    /** Traduz o texto já presente na página (páginas estáticas e o que escapar do código). */
    var SALTAR = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, NOSCRIPT: 1 };
    function noTexto(n) {
      var p = n.parentNode;
      if (!p || SALTAR[p.nodeName] || (p.closest && p.closest('[data-sem-traducao],[contenteditable]'))) return;
      var v = seg(n.nodeValue, atual);
      if (v !== n.nodeValue) n.nodeValue = v;
    }
    function noElemento(el) {
      ['placeholder', 'title', 'alt', 'aria-label'].forEach(function (a) {
        var v = el.getAttribute && el.getAttribute(a);
        if (v) { var w = seg(v, atual); if (w !== v) el.setAttribute(a, w); }
      });
    }
    api.traduzirDOM = function (raiz) {
      if (atual === 'pt-BR' || !raiz) return;
      if (raiz.nodeType === 3) return noTexto(raiz);
      if (raiz.nodeType !== 1 && raiz.nodeType !== 9) return;
      var w = document.createTreeWalker(raiz, 5 /* elementos e texto */), n = raiz.nodeType === 1 ? raiz : w.nextNode();
      while (n) { if (n.nodeType === 3) noTexto(n); else noElemento(n); n = w.nextNode(); }
    };
    function iniciar() {
      document.querySelectorAll('[data-seletor-idioma]').forEach(function (el) { el.innerHTML = api.seletor(el.getAttribute('data-seletor-idioma')); });
      if (atual === 'pt-BR') return;
      document.title = seg(document.title, atual);
      var md = document.querySelector('meta[name="description"]');
      if (md) md.setAttribute('content', seg(md.getAttribute('content'), atual));
      api.traduzirDOM(document.body);
      new MutationObserver(function (lista) {
        lista.forEach(function (m) {
          if (m.type === 'characterData') noTexto(m.target);
          else for (var i = 0; i < m.addedNodes.length; i++) api.traduzirDOM(m.addedNodes[i]);
        });
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
  }
  return api;
});
