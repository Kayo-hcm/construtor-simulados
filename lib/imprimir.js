/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — documentos para imprimir.

   Saem todos do mesmo conteúdo, por isso nota, guia e ecrã nunca divergem.
   nota · guia · participante · ficha · relatorio
   ========================================================================== */
'use strict';
const { __, idiomaAtual } = require('./idioma');
const LOCAL = { 'pt-BR': 'pt-BR', pt: 'pt-PT', en: 'en-GB' };
function local() { return LOCAL[idiomaAtual()] || 'pt-BR'; }
const V = require('./validador');
const M = require('./modelos');

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function par(s) { return String(s || '').split(/\n{2,}/).filter(x => x.trim()).map(x => '<p>' + esc(x).replace(/\n/g, '<br>') + '</p>').join(''); }
function lista(l, tag) { l = (l || []).filter(x => String(x || '').trim()); return l.length ? '<' + (tag || 'ul') + '>' + l.map(x => '<li>' + esc(x) + '</li>').join('') + '</' + (tag || 'ul') + '>' : '<p class="vazio">—</p>'; }
function tabela(cab, linhas, cls) {
  return '<table class="' + (cls || '') + '"><thead><tr>' + cab.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    linhas.map(l => '<tr>' + l.map(c => '<td>' + (c && c.html != null ? c.html : esc(c)) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
}
function nomeLocal(c, id) {
  const a = M.ambiente(c.ambiente);
  const l = a && a.locais.find(x => x.id === id);
  return l ? __(l.nome) : '';
}
function dataPt(iso) { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? iso : d.toLocaleDateString(local()) + ' ' + d.toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' }); }

const CSS = `
@page { size: A4; margin: 18mm 16mm 20mm; }
* { box-sizing: border-box; }
body { font-family: Nunito, 'Segoe UI', Arial, sans-serif; color: #282425; font-size: 11pt; line-height: 1.45; margin: 0; background: #F2F2F4; }
.folha { max-width: 210mm; margin: 16px auto; background: #fff; padding: 18mm 16mm; box-shadow: 0 4px 24px rgba(0,0,0,.08); }
header.doc { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #F72120; padding-bottom: 10px; margin-bottom: 18px; }
header.doc img { height: 46px; }
header.doc .tipo { font-family: Fredoka, Nunito, sans-serif; font-size: 10pt; letter-spacing: 2px; text-transform: uppercase; color: #F72120; font-weight: 600; text-align: right; }
.faixa { background: repeating-linear-gradient(135deg, #282425 0 14px, #3a3536 14px 28px); color: #fff; font-weight: 800; letter-spacing: 3px; text-align: center; font-size: 9pt; padding: 4px; margin-bottom: 14px; }
h1 { font-family: Fredoka, Nunito, sans-serif; font-weight: 600; font-size: 22pt; margin: 0 0 4px; line-height: 1.15; }
h1 + .sub { color: #5c5657; margin: 0 0 14px; font-size: 12pt; }
h2 { font-family: Fredoka, Nunito, sans-serif; font-weight: 600; font-size: 14pt; margin: 22px 0 8px; padding-left: 10px; border-left: 5px solid #F72120; page-break-after: avoid; }
h3 { font-family: Fredoka, Nunito, sans-serif; font-weight: 600; font-size: 12pt; margin: 14px 0 6px; page-break-after: avoid; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.6pt; page-break-inside: auto; }
th { background: #282425; color: #fff; text-align: left; padding: 6px 8px; font-weight: 700; }
td { border-bottom: 1px solid #E3E1E2; padding: 6px 8px; vertical-align: top; }
tr { page-break-inside: avoid; }
.meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 10px 0 16px; }
.meta div { background: #F6F5F6; border-radius: 10px; padding: 8px 10px; font-size: 9.5pt; }
.meta b { display: block; font-size: 8pt; letter-spacing: 1.2px; text-transform: uppercase; color: #8b8586; }
.cen { border: 1.5px solid #E3E1E2; border-radius: 14px; padding: 10px 14px; margin: 12px 0; page-break-inside: avoid; }
.cen .cab { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; }
.cen .cab span { color: #8b8586; font-size: 9.5pt; }
.rot { font-size: 8pt; letter-spacing: 1.3px; text-transform: uppercase; font-weight: 800; color: #8b8586; margin-top: 8px; }
.secreto { background: #FFF4F3; border-left: 4px solid #F72120; padding: 6px 10px; border-radius: 6px; margin-top: 6px; }
.inj { background: #F6F5F6; border-radius: 8px; padding: 6px 10px; margin: 4px 0; }
.inj b { color: #F72120; }
.caixas td:nth-child(3) { white-space: nowrap; width: 150px; }
.vazio { color: #b0aaab; }
footer.doc { margin-top: 26px; padding-top: 10px; border-top: 1px solid #E3E1E2; display: flex; justify-content: space-between; align-items: center; font-size: 8.5pt; color: #8b8586; }
footer.doc img { height: 26px; vertical-align: middle; margin-left: 8px; }
.barra { position: sticky; top: 0; background: #282425; color: #fff; padding: 8px 14px; display: flex; gap: 10px; align-items: center; font-family: Nunito, sans-serif; z-index: 2; }
.barra .idiomas { display: inline-flex; gap: 4px; }
.barra button.lg { background: transparent; border: 1px solid rgba(255,255,255,.35); padding: 6px 10px; }
.barra button.lg.sel { background: #fff; color: #282425; }
.barra button { background: #F72120; color: #fff; border: 0; border-radius: 99px; padding: 8px 16px; font-weight: 800; cursor: pointer; }
.linhas-em-branco td { height: 34px; }
@media screen and (max-width: 820px) {
  .folha { margin: 0; padding: 18px 16px 28px; box-shadow: none; }
  header.doc img { height: 34px; }
  h1 { font-size: 19pt; }
  .meta { grid-template-columns: 1fr 1fr; }
  table { display: block; overflow-x: auto; }
  .barra { font-size: 12.5px; }
  .caixas td:nth-child(3) { width: auto; }
}
@media print { body { background: #fff; } .folha { box-shadow: none; margin: 0; padding: 0; max-width: none; } .barra { display: none; } }
`;

function pagina(tipo, c, meta, corpo) {
  const lg = idiomaAtual();
  const idiomas = [['pt-BR', 'PT-BR'], ['pt', 'PT'], ['en', 'EN']].map(([id, r]) =>
    '<button type="button" class="lg' + (id === lg ? ' sel' : '') + '" onclick="var u=new URL(location.href);u.searchParams.set(\'lang\',\'' + id + '\');location.href=u">' + r + '</button>').join('');
  return '<!doctype html><html lang="' + (lg === 'pt' ? 'pt-PT' : lg) + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(tipo + ' · ' + (c.titulo || meta.slug)) + '</title>' +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Nunito:wght@400;700;800&display=swap" rel="stylesheet">' +
    '<style>' + CSS + '</style></head><body>' +
    '<div class="barra"><span>' + esc(tipo) + __(' — use «Imprimir» e escolha «Salvar como PDF» para gerar o arquivo.</span><span style="flex:1"></span>') + '<span class="idiomas">' + idiomas + '</span>' + __('<button onclick="window.print()">Imprimir</button></div>') +
    __('<div class="folha"><header class="doc"><a href="https://dotlabbrazil.com.br" target="_blank" rel="noopener"><img src="/r/img/dotlab.png" alt="dotLAB Brazil"></a><div class="tipo">') + esc(tipo) + '<br><span style="color:#8b8586;letter-spacing:1px">' + esc(meta.slug || '') + '</span></div></header>' +
    corpo +
    __('<footer class="doc"><span>Gerado pelo Construtor de Simulados · ') + esc(new Date().toLocaleDateString(local())) + __('</span><span>Parceria com o ProEpi<a href="https://proepi.org.br" target="_blank" rel="noopener"><img src="/r/img/proepi.png" alt="ProEpi"></a></span></footer>') +
    '</div></body></html>';
}

function cabecalho(c, meta) {
  const p = M.pais(c.pais), e = M.emergencia(c.emergencia), a = M.ambiente(c.ambiente);
  const cr = V.cronograma(c);
  return __('<div class="faixa">EXERCÍCIO — NÃO É REAL</div><h1>') + esc(c.titulo || __('Simulado sem título')) + '</h1><p class="sub">' + esc(c.subtitulo || '') + '</p>' +
    __('<div class="meta"><div><b>País</b>') + esc(p ? __(p.nome) : c.pais) + __('</div><div><b>Emergência</b>') + esc(e ? __(e.nome) : c.emergencia) + __('</div><div><b>Ambiente</b>') + esc(a ? __(a.nome) : '') + '</div>' +
    __('<div><b>Local</b>') + esc(c.local) + __('</div><div><b>Formato</b>') + esc(c.tipo_exercicio) + ' · ' + (c.cenarios || []).length + __(' cenários</div><div><b>Duração total</b>') + esc(cr.totalTexto) + '</div></div>';
}

function cenarioBloco(c, x, i, completo) {
  let s = __('<div class="cen"><div class="cab"><h3>Cenário ') + (i + 1) + ' · ' + esc(x.titulo) + '</h3><span>' + esc(x.tempo_simulado) + ' · ' + x.duracao + ' min' + (nomeLocal(c, x.local) ? ' · ' + esc(nomeLocal(c, x.local)) : '') + '</span></div>';
  if (x.ponto_situacao) s += __('<div class="rot">O que aconteceu até agora (o controlador lê primeiro)</div>') + par(x.ponto_situacao);
  s += __('<div class="rot">Situação</div>') + lista(x.situacao);
  (x.injects || []).forEach(j => { s += '<div class="inj"><b>' + esc(j.rotulo || __('Inject')) + '</b>' + (j.origem ? ' · ' + esc(j.origem) : '') + '<br>' + esc(j.texto) + '</div>'; });
  if (x.funcoes_acionadas) s += __('<div class="rot">Funções acionadas</div><p>') + esc(x.funcoes_acionadas) + '</p>';
  s += __('<div class="rot">Perguntas norteadoras</div>') + lista(x.perguntas, 'ol');
  if (completo) {
    s += __('<div class="rot">Perguntas de reserva</div>') + lista(x.reserva);
    s += __('<div class="secreto"><div class="rot" style="margin-top:0;color:#F72120">Ações esperadas — guia do facilitador e do avaliador, não ler ao grupo</div>') + lista(x.acoes_esperadas) + '</div>';
    if (x.observar) s += __('<div class="rot">O que observar</div><p>') + esc(x.observar) + '</p>';
    if ((x.capacidades || []).length) s += __('<div class="rot">Capacidades avaliadas</div><p>') + esc(x.capacidades.join(' · ')) + '</p>';
    if (x.fecho) s += __('<div class="secreto"><div class="rot" style="margin-top:0;color:#F72120">Fechamento (ler depois da discussão)</div>') + par(x.fecho) + '</div>';
  }
  return s + '</div>';
}

const Tt = require('./territorio');
const Mo = require('./modelos');
/** Território, condições e formato (nota conceitual e guia). */
function territorioBloco(c, titulo) {
  const cat = Mo.catalogo(), r = Tt.resumoTerritorio(c, cat), f = c.formato || {};
  let s = '<h3>' + titulo + '</h3>';
  s += tabela(['', ''], [
    [__('Local'), c.local || '—'],
    [__('Abrangência e população'), (r.abrangencia || '—') + (r.populacao ? ' · ' + r.populacao_txt : '') + (c.pais === 'BR' && c.localidade && c.localidade.codigo_ibge && (c.territorio || {}).abrangencia === 'municipio' ? __(' (Censo 2022, IBGE)') : '')],
    [__('Zona'), r.zona || '—'],
    [__('Condições'), r.condicoes.map(x => x.nome + ': ' + x.texto).join(' · ')],
    [__('Formato'), f.modo === 'dias' ? __('Em dias: ') + f.dias_virtuais + __(' dias virtuais em pelo menos ') + f.dias_reais_min + __(' dias reais (até ') + Math.ceil(f.dias_virtuais / Math.max(1, f.dias_reais_min)) + __(' por dia real, por grupo)') : __('Sessão ao vivo')]
  ]);
  if (f.modo === 'dias') {
    const ser = Tt.serie(c);
    const linhas = [];
    for (let d = 1; d <= Tt.diasTotal(c); d++) {
      const ci = (c.cenarios || []).findIndex(x => +x.dia === d);
      const notas = (c.notas_dias || []).filter(x => +x.dia === d).map(x => x.texto).join(' ');
      const b = ser[d - 1];
      linhas.push([d + (b && b.data ? ' · ' + b.data : ''), ci >= 0 ? __('Cenário ') + (ci + 1) + ' · ' + c.cenarios[ci].titulo : d === Tt.diasTotal(c) ? __('Hotwash do grupo') : __('Boletim e tarefa do dia (') + __(Tt.NOME_FASE[Tt.fase(c, d)]) + ')', b ? Tt.num(b.casos) + ' (' + Tt.num(b.casos_novos) + __(' novos)') : '—', notas]);
    }
    s += __('<h3>Calendário da história</h3>') + tabela([__('Dia'), __('O que acontece'), (c.curva && c.curva.rotulo) || __('Casos'), __('Notas do boletim')], linhas);
  }
  return s;
}

function nota(reg) {
  const c = reg.conteudo, meta = reg.meta, cr = V.cronograma(c);
  let s = cabecalho(c, meta);
  s += __('<h2>1. Introdução</h2>') + par(c.introducao);
  s += __('<h3>Finalidade</h3><p>') + esc(c.finalidade) + '</p>';
  s += __('<h3>Escopo</h3>') + lista(c.escopo_inclui) + ((c.escopo_exclui || []).filter(Boolean).length ? __('<p><b>Fica fora do exercício:</b></p>') + lista(c.escopo_exclui) : '');
  s += __('<h3>Objetivos específicos</h3>') + lista(c.objetivos, 'ol');
  s += __('<h2>2. Cenário</h2>');
  s += territorioBloco(c, __('Território e formato'));
  const ci = c.cenario_inicial || {};
  s += __('<h3>Cenário inicial</h3><p><b>') + esc(ci.data_local) + '</b></p><p>' + esc(ci.situacao_pais) + '</p>' + par(ci.contexto) + '<p><b>' + esc(ci.estado_centro) + '</b></p>';
  s += __('<h3>Sequência dos cenários</h3>') + tabela(['N.º', __('Tempo simulado'), __('Cenário'), __('Capacidades avaliadas')],
    (c.cenarios || []).map((x, i) => [i + 1, x.tempo_simulado, x.titulo, (x.capacidades || []).join(' · ')]));
  s += __('<h2>3. Funções testadas</h2>') + tabela([__('Cronograma'), __('Função'), __('Elementos que podem ser testados')],
    (c.cenarios || []).map((x, i) => { const l = cr.linhas.find(k => k.id === x.id) || {}; return [l.inicio + '–' + l.fim + __(' · Cenário ') + (i + 1), x.titulo, { html: lista(x.capacidades) }]; }));
  s += __('<h2>4. Documentos de referência</h2>') + lista(c.referencias);
  s += __('<h2>5. Metodologia e equipe de gestão do exercício</h2><p>') + esc(c.tipo_exercicio) + __(' com cenário inicial e ') + (c.cenarios || []).length + __(' cenários escalonados. Em cada cenário: apresentação da situação pelo controlador, discussão conduzida pelo facilitador com até 4 perguntas norteadoras e fechamento em que o relator resume as decisões.</p>');
  s += __('<h3>Cronograma</h3>') + tabela([__('Hora'), __('Atividade'), __('Duração')], cr.linhas.map(l => [l.inicio + ' – ' + l.fim, l.atividade, l.duracao + ' min']));
  s += __('<h3>Equipe de gestão do exercício</h3>') + tabela([__('Papel'), __('O que faz durante o simulado'), __('Responsável')], (c.papeis_aplicacao || []).map(p => [p.papel, p.descricao, p.responsavel || '—']));
  s += __('<h3>Regras do exercício</h3>') + lista((c.regras || []).map(r => r.titulo + ': ' + r.texto), 'ol');
  s += __('<h2>6. Aspectos operacionais</h2><h3>Requisitos e premissas</h3>') + lista(c.requisitos) + __('<h3>Monitoramento, avaliação e relatórios</h3>') + lista(c.monitoramento);
  s += __('<h2>7. Participantes</h2>') + tabela([__('Grupo'), __('Instituições')], (c.grupos || []).map(g => [g.nome, g.instituicoes]));
  s += __('<h3>Papéis dentro do cenário (funções do centro de operações / SGI)</h3>') + tabela([__('Função'), __('Instituição'), __('Responsabilidade no cenário')], (c.funcoes_sgi || []).map(f => [f.funcao, f.instituicao, f.responsabilidade]));
  s += __('<h2>Anexo 1 — MSEL: cenários, perguntas e ações esperadas</h2><p>A MSEL (Lista Mestra de Eventos do Cenário) reúne, por cenário, a situação, os injects, as perguntas e o que se espera da discussão.</p>');
  (c.cenarios || []).forEach((x, i) => { s += cenarioBloco(c, x, i, true); });
  if ((c.definicoes || []).length) s += __('<h2>Anexo 2 — Definições</h2>') + tabela([__('Termo'), __('Definição')], c.definicoes.map(d => [d.termo, d.definicao]));
  s += __('<h2>Anexo 3 — Lista de verificação do avaliador</h2>') + fichaTabela(c);
  if (c.fonte && (c.fonte.correcoes || []).length) {
    s += __('<h2>Anexo 4 — Origem e revisão</h2><p>Modelo construído a partir do simulado do grupo: ') + esc(c.fonte.grupo) + '. Revisão por pares: ' + esc(c.fonte.revisao) + '. Correções aplicadas:</p>' + lista(c.fonte.correcoes);
  } else if (c.fonte && c.fonte.rascunho) {
    s += __('<h2>Anexo 4 — Origem</h2><p>Modelo genérico (rascunho do dotLAB Brazil), escrito para qualquer município e adaptado pelas condições do território. <b>Ainda sem revisão por pares:</b> revise as definições, as ações esperadas e as referências com a equipe técnica antes de aplicar.</p>');
  }
  return pagina(__('Nota conceitual'), c, meta, s);
}

function fichaTabela(c, avaliacao) {
  const nomeC = id => { if (id === 'T') return __('Transversal'); const i = (c.cenarios || []).findIndex(x => x.id === id); return i >= 0 ? __('Cenário ') + (i + 1) : id; };
  return tabela([__('Cenário'), __('Evidência observada'), '0 · 1 · 2 · N/A', __('Notas')], (c.checklist || []).map((x, i) => {
    const a = avaliacao && avaliacao.find(k => k.item === i);
    var vazio = avaliacao ? '<span class="vazio">—</span>' : '☐&nbsp;0 &nbsp;☐&nbsp;1 &nbsp;☐&nbsp;2 &nbsp;☐&nbsp;N/A';
    return [nomeC(x.cenario), x.item, { html: a && a.nota ? '<b>' + esc(a.nota === 'NA' ? 'N/A' : a.nota) + '</b>' : vazio }, a ? a.observacao : ''];
  }), 'caixas');
}

function guia(reg) {
  const c = reg.conteudo, meta = reg.meta, cr = V.cronograma(c);
  let s = cabecalho(c, meta);
  s += __('<p class="secreto">Documento da equipe de gestão: contém as respostas esperadas. Não distribuir aos participantes nem projetar.</p>');
  s += __('<h2>Antes de começar</h2><p><b>Finalidade.</b> ') + esc(c.finalidade) + '</p>' + lista(c.objetivos, 'ol');
  s += __('<h3>Cronograma</h3>') + tabela([__('Hora'), __('Atividade'), __('Duração')], cr.linhas.map(l => [l.inicio + ' – ' + l.fim, l.atividade, l.duracao + ' min']));
  s += __('<h3>Equipe</h3>') + tabela([__('Papel'), __('Responsável')], (c.papeis_aplicacao || []).map(p => [p.papel, p.responsavel || '—']));
  s += __('<h3>Regras (ler em voz alta antes do Cenário 1)</h3>') + lista((c.regras || []).map(r => r.titulo + ': ' + r.texto), 'ol');
  if (c.palavra_codigo) s += __('<p><b>Palavra-código para suspender o exercício em caso de emergência real:</b> «') + esc(c.palavra_codigo) + '».</p>';
  const ci = c.cenario_inicial || {};
  s += __('<h2>Cenário inicial</h2><p><b>') + esc(ci.data_local) + '</b> · ' + esc(ci.estado_centro) + '</p><p>' + esc(ci.situacao_pais) + '</p>' + par(ci.contexto);
  s += __('<h2>Território e formato</h2>') + territorioBloco(c, __('O território'));
  s += __('<h2>Cenários</h2>');
  (c.cenarios || []).forEach((x, i) => { s += cenarioBloco(c, x, i, true); });
  s += __('<h2>Debriefing (hotwash)</h2>') + lista(c.hotwash, 'ol');
  return pagina(__('Guia do facilitador'), c, meta, s);
}

function participante(reg) {
  const c = reg.conteudo, meta = reg.meta;
  let s = cabecalho(c, meta);
  s += __('<h2>Para que serve este exercício</h2><p>') + esc(c.finalidade) + '</p>' + lista(c.objetivos, 'ol');
  s += __('<h2>Regras do exercício</h2>') + lista((c.regras || []).map(r => r.titulo + ': ' + r.texto), 'ol');
  const ci = c.cenario_inicial || {};
  s += __('<h2>Cenário inicial</h2><p><b>') + esc(ci.data_local) + '</b></p><p>' + esc(ci.situacao_pais) + '</p>' + par(ci.contexto) + '<p><b>' + esc(ci.estado_centro) + '</b></p>';
  s += __('<h2>Quem faz o quê na resposta simulada</h2>') + tabela([__('Função'), __('Instituição'), __('Responsabilidade')], (c.funcoes_sgi || []).map(f => [f.funcao, f.instituicao, f.responsabilidade]));
  s += __('<h2>Grupos</h2>') + tabela([__('Grupo'), __('Instituições')], (c.grupos || []).map(g => [g.nome, g.instituicoes]));
  if ((c.definicoes || []).length) s += __('<h2>Definições</h2>') + tabela([__('Termo'), __('Definição')], c.definicoes.map(d => [d.termo, d.definicao]));
  s += __('<h2>Debriefing</h2><p>No fim, todos respondem:</p>') + lista(c.hotwash, 'ol');
  return pagina(__('Material do participante'), c, meta, s);
}

function ficha(reg) {
  const c = reg.conteudo, meta = reg.meta;
  let s = cabecalho(c, meta);
  s += __('<p>Escala: <b>0</b> não demonstrado · <b>1</b> parcialmente · <b>2</b> totalmente · <b>N/A</b> não se aplica. O avaliador observa e não intervém.</p>');
  s += fichaTabela(c);
  s += __('<h2>Registro de lacunas</h2><p>Sempre que a mesa disser «não temos isso», «não sei quem faz» ou «não está escrito», registre a lacuna.</p>');
  s += tabela([__('Cenário'), __('Função'), __('Seção do plano'), __('Lacuna')], Array.from({ length: 8 }, () => ['', '', '', '']), 'linhas-em-branco');
  return pagina(__('Ficha do avaliador'), c, meta, s);
}

function relatorio(reg) {
  const c = reg.conteudo, meta = reg.meta, sala = reg.sala;
  const nomeC = id => { if (id === 'hotwash') return __('Hotwash'); if (id === 'T') return __('Transversal'); const i = (c.cenarios || []).findIndex(x => x.id === id); return i >= 0 ? __('Cenário ') + (i + 1) : (id || '—'); };
  let s = cabecalho(c, meta);
  const e = sala.estado || {};
  s += __('<div class="meta"><div><b>Aplicado em</b>') + esc(dataPt(e.iniciado_em) || '—') + __('</div><div><b>Encerrado em</b>') + esc(dataPt(e.encerrado_em) || __('em andamento')) + __('</div><div><b>Participantes</b>') + sala.participantes.length + '</div></div>';
  s += __('<h2>1. Participantes</h2>') + tabela([__('Nome'), __('Instituição'), __('Grupo'), __('Função')], sala.participantes.map(p => [p.nome, p.instituicao, p.grupo, p.funcao]));
  s += __('<h2>2. Decisões e discussão por cenário</h2>');
  (c.cenarios || []).forEach((x, i) => {
    s += __('<h3>Cenário ') + (i + 1) + ' · ' + esc(x.titulo) + '</h3>';
    const ds = sala.decisoes.filter(d => d.cenario === x.id);
    s += __('<div class="rot">Decisões registradas pelo relator</div>') + (ds.length ? lista(ds.map(d => (d.pergunta !== '' && d.pergunta != null ? 'P' + (+d.pergunta + 1) + ' — ' : '') + d.texto)) : __('<p class="vazio">Sem decisões registradas.</p>'));
    const ks = sala.contribuicoes.filter(k => k.cenario === x.id);
    if (ks.length) s += __('<div class="rot">Contribuições dos participantes (') + ks.length + ')</div>' + tabela([__('Pergunta'), __('Quem'), __('Contribuição')], ks.map(k => ['P' + (k.pergunta + 1), k.nome + (k.grupo ? ' (' + k.grupo + ')' : ''), k.texto]));
  });
  const grupos = [...new Set(sala.avaliacao.map(a => a.grupo || ''))];
  if (grupos.length > 1 || (grupos[0] || '')) {
    s += __('<h2>3. Avaliação (por grupo)</h2>') + grupos.map(g => '<h3>' + esc(g || __('Sem grupo')) + '</h3>' + fichaTabela(c, sala.avaliacao.filter(a => (a.grupo || '') === g))).join('');
  } else s += __('<h2>3. Avaliação</h2>') + fichaTabela(c, sala.avaliacao);
  const gd = (e.dias && e.dias.grupos) || {};
  if (Object.keys(gd).length) {
    s += __('<h3>Calendário dos grupos</h3>') + tabela([__('Grupo'), __('Dias concluídos'), __('Último dia'), __('Concluído em')], Object.keys(gd).map(g => {
      const ds = Object.keys(gd[g].concluidos || {}).map(Number).sort((a, b) => a - b);
      const ult = ds[ds.length - 1];
      return [g, ds.length + __(' de ') + Tt.diasTotal(c), ult || '—', ult ? dataPt(gd[g].concluidos[ult].em) : '—'];
    }));
    const tk = sala.contribuicoes.filter(k => k.tipo === 'tarefa');
    if (tk.length) s += __('<h3>Tarefas do dia</h3>') + tabela([__('Dia'), __('Grupo'), __('Quem'), __('Registro')], tk.map(k => [k.dia, k.grupo, k.nome, k.texto]));
  }
  const notas = sala.avaliacao.filter(a => /^[012]$/.test(a.nota));
  if (notas.length) {
    const soma = notas.reduce((t, a) => t + +a.nota, 0);
    s += __('<p><b>Desempenho observado:</b> ') + soma + __(' de ') + notas.length * 2 + __(' pontos possíveis nos ') + notas.length + __(' itens avaliados (') + Math.round(100 * soma / (notas.length * 2)) + '%). A pontuação orienta; é o registo de lacunas que alimenta o plano de melhoria.</p>';
  }
  s += __('<h2>4. Lacunas identificadas</h2>') + (sala.lacunas.length ? tabela([__('Cenário'), __('Função'), __('Seção do plano'), __('Lacuna')], sala.lacunas.map(l => [nomeC(l.cenario), l.funcao, l.secao_plano, l.texto])) : __('<p class="vazio">Sem lacunas registradas.</p>'));
  s += __('<h2>5. Debriefing (hotwash)</h2>');
  (c.hotwash || []).forEach((q, i) => {
    const ks = sala.contribuicoes.filter(k => k.cenario === 'hotwash' && k.pergunta === i);
    s += '<h3>' + (i + 1) + '. ' + esc(q) + '</h3>' + (ks.length ? lista(ks.map(k => k.texto + ' — ' + k.nome)) : __('<p class="vazio">Sem respostas.</p>'));
  });
  s += __('<h2>6. Plano de melhoria</h2>') + (sala.melhoria.length ? tabela([__('Ação'), __('Responsável'), __('Prazo'), __('Origem')], sala.melhoria.map(x => [x.acao, x.responsavel, x.prazo, x.origem])) : __('<p class="vazio">Sem ações registradas.</p>'));
  return pagina(__('Relatório pós-exercício'), c, meta, s);
}

const DOCS = { nota, guia, participante, ficha, relatorio };
module.exports = { DOCS, esc, pagina, CSS };
