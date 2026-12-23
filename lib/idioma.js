/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — idioma de cada pedido no servidor.

   O app.js abre cada pedido com comIdioma(lang, fn); dentro dele, __('…')
   devolve o texto no idioma do pedido (o mesmo dicionário do navegador).
   Fora de um pedido (ao carregar os módulos), __ devolve o texto em PT-BR.
   ========================================================================== */
'use strict';
const { AsyncLocalStorage } = require('async_hooks');
const I18N = require('../publico/js/i18n.js');
require('../publico/js/i18n-en.js');
require('../publico/js/i18n-pt.js');

const als = new AsyncLocalStorage();

function idiomaAtual() { const s = als.getStore(); return (s && s.lang) || 'pt-BR'; }
function __(s, vars) { return I18N.t(s, vars, idiomaAtual()); }
function comIdioma(lang, fn) { return als.run({ lang: I18N.normal(lang) }, fn); }

/** Idioma pedido: ?lang= → cabeçalho X-Idioma → Accept-Language (só para escolher EN/PT) → PT-BR. */
function idiomaDoPedido(req, url) {
  const q = url && url.searchParams.get('lang');
  if (q) return I18N.normal(q);
  const h = req.headers['x-idioma'];
  if (h) return I18N.normal(h);
  return 'pt-BR';
}

/** Catálogo no idioma atual: troca nomes, descrições e rótulos que estão no dicionário. */
const CAMPOS = { nome: 1, curto: 1, descricao: 1, rotulo_regiao: 1, rotulo: 1 };
function traduzirCatalogo(o, lang) {
  lang = lang || idiomaAtual();
  if (lang === 'pt-BR') return o;
  const andar = (x, chave) => {
    if (Array.isArray(x)) return x.map(y => andar(y, chave));
    if (x && typeof x === 'object') {
      const r = {};
      for (const k in x) {
        if (k === 'glossario_padrao' || k === 'glossario_por_pais' || k === 'regioes') { r[k] = x[k]; continue; }
        r[k] = andar(x[k], k);
      }
      return r;
    }
    if (typeof x === 'string' && CAMPOS[chave]) return I18N.seg(x, lang);
    return x;
  };
  return andar(o, '');
}

module.exports = { __, comIdioma, idiomaAtual, idiomaDoPedido, traduzirCatalogo, I18N };
