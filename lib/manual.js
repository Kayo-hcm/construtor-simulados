/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — manual da ferramenta no papel timbrado.

   O texto fica em publico/manual/<idioma>.html (pt-BR, pt, en). A página usa
   o mesmo papel timbrado dos documentos (lib/imprimir.js) e ganha um sumário
   feito dos títulos. Os PDFs em vercel-estatico/manual/ saem desta página
   (abra /manual?lang=… e use Imprimir → Salvar como PDF, em A4).
   ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { __, comIdioma, I18N } = require('./idioma');
const IMP = require('./imprimir');

const PASTA = path.join(__dirname, '..', 'publico', 'manual');
const VERSAO = '22/12/2026';
const CSS = `
.manual h1 + .sub { color: #5c5657; }
.manual code { font-family: ui-monospace, Consolas, Menlo, monospace; font-size: 8.8pt; background: #F6F5F6; padding: 1px 4px; border-radius: 4px; overflow-wrap: anywhere; }
.manual table { font-size: 9.2pt; }
.manual td code { font-size: 8.4pt; }
.manual li { margin: 3px 0; }
.manual .sumario { background: #F6F5F6; border-radius: 14px; padding: 10px 16px; margin: 8px 0 18px; page-break-inside: avoid; }
.manual .sumario h3 { margin: 4px 0 6px; }
.manual .sumario ol { columns: 2; column-gap: 28px; margin: 0; padding-left: 20px; font-size: 10pt; }
.manual .sumario a { color: inherit; text-decoration: none; }
.manual .ciclo { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 12px 0 4px; page-break-inside: avoid; }
.manual .ciclo div { flex: 1 1 105px; border: 1.5px solid #E3E1E2; border-radius: 12px; padding: 8px 10px; font-size: 9.4pt; line-height: 1.3; }
.manual .ciclo b { display: block; color: #F72120; font-family: Fredoka, Nunito, sans-serif; font-size: 13pt; }
.manual .ciclo span { color: #F72120; font-weight: 800; }
.manual .legenda { font-size: 9pt; color: #8b8586; margin: 2px 0 12px; }
@media screen and (max-width: 820px) { .manual .sumario ol { columns: 1; } .manual .ciclo span { display: none; } }
`;

function corpo(lang) {
  const arq = path.join(PASTA, lang + '.html');
  let h = fs.readFileSync(fs.existsSync(arq) ? arq : path.join(PASTA, 'pt-BR.html'), 'utf8');
  const titulos = [];
  h = h.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, t) => { const id = 's' + (titulos.length + 1); titulos.push([id, t]); return '<h2 id="' + id + '">' + t + '</h2>'; });
  const sumario = '<div class="sumario"><h3>' + __('Sumário') + '</h3><ol>' + titulos.map(([id, t]) => '<li><a href="#' + id + '">' + t + '</a></li>').join('') + '</ol></div>';
  const i = h.indexOf('<h2');
  return h.slice(0, i) + sumario + h.slice(i);
}

/** A página do manual no idioma pedido. */
function pagina(lang) {
  lang = I18N.normal(lang);
  return comIdioma(lang, () => IMP.pagina(__('Manual da ferramenta'), { titulo: __('Construtor de Simulados — manual da ferramenta') }, { slug: VERSAO },
    '<style>' + CSS + '</style><div class="manual">' + corpo(lang) + '</div>'));
}

module.exports = { pagina, VERSAO };
