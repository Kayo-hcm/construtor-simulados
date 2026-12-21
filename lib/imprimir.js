/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — documentos para imprimir.

   Saem todos do mesmo conteúdo, por isso nota, guia e ecrã nunca divergem.
   nota · guia · participante · ficha · relatorio
   ========================================================================== */
'use strict';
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
  return l ? l.nome : '';
}
function dataPt(iso) { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? iso : d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }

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
.barra button { background: #F72120; color: #fff; border: 0; border-radius: 99px; padding: 8px 16px; font-weight: 800; cursor: pointer; }
.linhas-em-branco td { height: 34px; }
@media print { body { background: #fff; } .folha { box-shadow: none; margin: 0; padding: 0; max-width: none; } .barra { display: none; } }
`;

function pagina(tipo, c, meta, corpo) {
  return '<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>' + esc(tipo + ' · ' + (c.titulo || meta.slug)) + '</title>' +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Nunito:wght@400;700;800&display=swap" rel="stylesheet">' +
    '<style>' + CSS + '</style></head><body>' +
    '<div class="barra"><span>' + esc(tipo) + ' — use «Imprimir» e escolha «Guardar como PDF» para gerar o arquivo.</span><span style="flex:1"></span><button onclick="window.print()">Imprimir</button></div>' +
    '<div class="folha"><header class="doc"><a href="https://dotlabbrazil.com.br" target="_blank" rel="noopener"><img src="/r/img/dotlab.png" alt="dotLAB Brazil"></a><div class="tipo">' + esc(tipo) + '<br><span style="color:#8b8586;letter-spacing:1px">' + esc(meta.slug || '') + '</span></div></header>' +
    corpo +
    '<footer class="doc"><span>Gerado pelo Construtor de Simulados · ' + esc(new Date().toLocaleDateString('pt-BR')) + '</span><span>Parceria com o ProEpi<a href="https://proepi.org.br" target="_blank" rel="noopener"><img src="/r/img/proepi.png" alt="ProEpi"></a></span></footer>' +
    '</div></body></html>';
}

function cabecalho(c, meta) {
  const p = M.pais(c.pais), e = M.emergencia(c.emergencia), a = M.ambiente(c.ambiente);
  const cr = V.cronograma(c);
  return '<div class="faixa">EXERCÍCIO — NÃO É REAL</div><h1>' + esc(c.titulo || 'Simulado sem título') + '</h1><p class="sub">' + esc(c.subtitulo || '') + '</p>' +
    '<div class="meta"><div><b>País</b>' + esc(p ? p.nome : c.pais) + '</div><div><b>Emergência</b>' + esc(e ? e.nome : c.emergencia) + '</div><div><b>Ambiente</b>' + esc(a ? a.nome : '') + '</div>' +
    '<div><b>Local</b>' + esc(c.local) + '</div><div><b>Formato</b>' + esc(c.tipo_exercicio) + ' · ' + (c.cenarios || []).length + ' cenários</div><div><b>Duração total</b>' + esc(cr.totalTexto) + '</div></div>';
}

function cenarioBloco(c, x, i, completo) {
  let s = '<div class="cen"><div class="cab"><h3>Cenário ' + (i + 1) + ' · ' + esc(x.titulo) + '</h3><span>' + esc(x.tempo_simulado) + ' · ' + x.duracao + ' min' + (nomeLocal(c, x.local) ? ' · ' + esc(nomeLocal(c, x.local)) : '') + '</span></div>';
  if (x.ponto_situacao) s += '<div class="rot">O que aconteceu até agora (o controlador lê primeiro)</div>' + par(x.ponto_situacao);
  s += '<div class="rot">Situação</div>' + lista(x.situacao);
  (x.injects || []).forEach(j => { s += '<div class="inj"><b>' + esc(j.rotulo || 'Inject') + '</b>' + (j.origem ? ' · ' + esc(j.origem) : '') + '<br>' + esc(j.texto) + '</div>'; });
  if (x.funcoes_acionadas) s += '<div class="rot">Funções acionadas</div><p>' + esc(x.funcoes_acionadas) + '</p>';
  s += '<div class="rot">Perguntas norteadoras</div>' + lista(x.perguntas, 'ol');
  if (completo) {
    s += '<div class="rot">Perguntas de reserva</div>' + lista(x.reserva);
    s += '<div class="secreto"><div class="rot" style="margin-top:0;color:#F72120">Ações esperadas — guia do facilitador e do avaliador, não ler ao grupo</div>' + lista(x.acoes_esperadas) + '</div>';
    if (x.observar) s += '<div class="rot">O que observar</div><p>' + esc(x.observar) + '</p>';
    if ((x.capacidades || []).length) s += '<div class="rot">Capacidades avaliadas</div><p>' + esc(x.capacidades.join(' · ')) + '</p>';
    if (x.fecho) s += '<div class="secreto"><div class="rot" style="margin-top:0;color:#F72120">Fecho (ler depois da discussão)</div>' + par(x.fecho) + '</div>';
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
    ['Local', c.local || '—'],
    ['Abrangência e população', (r.abrangencia || '—') + (r.populacao ? ' · ' + r.populacao_txt : '') + (c.pais === 'BR' && c.localidade && c.localidade.codigo_ibge && (c.territorio || {}).abrangencia === 'municipio' ? ' (Censo 2022, IBGE)' : '')],
    ['Zona', r.zona || '—'],
    ['Condições', r.condicoes.map(x => x.nome + ': ' + x.texto).join(' · ')],
    ['Formato', f.modo === 'dias' ? 'Em dias: ' + f.dias_virtuais + ' dias virtuais em pelo menos ' + f.dias_reais_min + ' dias reais (até ' + Math.ceil(f.dias_virtuais / Math.max(1, f.dias_reais_min)) + ' por dia real, por grupo)' : 'Sessão ao vivo']
  ]);
  if (f.modo === 'dias') {
    const ser = Tt.serie(c);
    const linhas = [];
    for (let d = 1; d <= Tt.diasTotal(c); d++) {
      const ci = (c.cenarios || []).findIndex(x => +x.dia === d);
      const notas = (c.notas_dias || []).filter(x => +x.dia === d).map(x => x.texto).join(' ');
      const b = ser[d - 1];
      linhas.push([d + (b && b.data ? ' · ' + b.data : ''), ci >= 0 ? 'Cenário ' + (ci + 1) + ' · ' + c.cenarios[ci].titulo : d === Tt.diasTotal(c) ? 'Hotwash do grupo' : 'Boletim e tarefa do dia (' + Tt.NOME_FASE[Tt.fase(c, d)] + ')', b ? Tt.num(b.casos) + ' (' + Tt.num(b.casos_novos) + ' novos)' : '—', notas]);
    }
    s += '<h3>Calendário da história</h3>' + tabela(['Dia', 'O que acontece', (c.curva && c.curva.rotulo) || 'Casos', 'Notas do boletim'], linhas);
  }
  return s;
}

function nota(reg) {
  const c = reg.conteudo, meta = reg.meta, cr = V.cronograma(c);
  let s = cabecalho(c, meta);
  s += '<h2>1. Introdução</h2>' + par(c.introducao);
  s += '<h3>Finalidade</h3><p>' + esc(c.finalidade) + '</p>';
  s += '<h3>Escopo</h3>' + lista(c.escopo_inclui) + ((c.escopo_exclui || []).filter(Boolean).length ? '<p><b>Fica fora do exercício:</b></p>' + lista(c.escopo_exclui) : '');
  s += '<h3>Objetivos específicos</h3>' + lista(c.objetivos, 'ol');
  s += '<h2>2. Cenário</h2>';
  s += territorioBloco(c, 'Território e formato');
  const ci = c.cenario_inicial || {};
  s += '<h3>Cenário inicial</h3><p><b>' + esc(ci.data_local) + '</b></p><p>' + esc(ci.situacao_pais) + '</p>' + par(ci.contexto) + '<p><b>' + esc(ci.estado_centro) + '</b></p>';
  s += '<h3>Sequência dos cenários</h3>' + tabela(['N.º', 'Tempo simulado', 'Cenário', 'Capacidades avaliadas'],
    (c.cenarios || []).map((x, i) => [i + 1, x.tempo_simulado, x.titulo, (x.capacidades || []).join(' · ')]));
  s += '<h2>3. Funções testadas</h2>' + tabela(['Cronograma', 'Função', 'Elementos que podem ser testados'],
    (c.cenarios || []).map((x, i) => { const l = cr.linhas.find(k => k.id === x.id) || {}; return [l.inicio + '–' + l.fim + ' · Cenário ' + (i + 1), x.titulo, { html: lista(x.capacidades) }]; }));
  s += '<h2>4. Documentos de referência</h2>' + lista(c.referencias);
  s += '<h2>5. Metodologia e equipa de gestão do exercício</h2><p>' + esc(c.tipo_exercicio) + ' com cenário inicial e ' + (c.cenarios || []).length + ' cenários escalonados. Em cada cenário: apresentação da situação pelo controlador, discussão conduzida pelo facilitador com até 4 perguntas norteadoras e fecho em que o relator resume as decisões.</p>';
  s += '<h3>Cronograma</h3>' + tabela(['Hora', 'Atividade', 'Duração'], cr.linhas.map(l => [l.inicio + ' – ' + l.fim, l.atividade, l.duracao + ' min']));
  s += '<h3>Equipa de gestão do exercício</h3>' + tabela(['Papel', 'O que faz durante o simulado', 'Responsável'], (c.papeis_aplicacao || []).map(p => [p.papel, p.descricao, p.responsavel || '—']));
  s += '<h3>Regras do exercício</h3>' + lista((c.regras || []).map(r => r.titulo + ': ' + r.texto), 'ol');
  s += '<h2>6. Aspetos operacionais</h2><h3>Requisitos e premissas</h3>' + lista(c.requisitos) + '<h3>Monitoramento, avaliação e relatórios</h3>' + lista(c.monitoramento);
  s += '<h2>7. Participantes</h2>' + tabela(['Grupo', 'Instituições'], (c.grupos || []).map(g => [g.nome, g.instituicoes]));
  s += '<h3>Papéis dentro do cenário (funções do centro de operações / SGI)</h3>' + tabela(['Função', 'Instituição', 'Responsabilidade no cenário'], (c.funcoes_sgi || []).map(f => [f.funcao, f.instituicao, f.responsabilidade]));
  s += '<h2>Anexo 1 — MSEL: cenários, perguntas e ações esperadas</h2><p>A MSEL (Lista Mestra de Eventos do Cenário) reúne, por cenário, a situação, os injects, as perguntas e o que se espera da discussão.</p>';
  (c.cenarios || []).forEach((x, i) => { s += cenarioBloco(c, x, i, true); });
  if ((c.definicoes || []).length) s += '<h2>Anexo 2 — Definições</h2>' + tabela(['Termo', 'Definição'], c.definicoes.map(d => [d.termo, d.definicao]));
  s += '<h2>Anexo 3 — Lista de verificação do avaliador</h2>' + fichaTabela(c);
  if (c.fonte && (c.fonte.correcoes || []).length) {
    s += '<h2>Anexo 4 — Origem e revisão</h2><p>Modelo construído a partir do simulado do grupo: ' + esc(c.fonte.grupo) + '. Revisão por pares: ' + esc(c.fonte.revisao) + '. Correções aplicadas:</p>' + lista(c.fonte.correcoes);
  } else if (c.fonte && c.fonte.rascunho) {
    s += '<h2>Anexo 4 — Origem</h2><p>Modelo genérico (rascunho do dotLAB Brazil), escrito para qualquer município e adaptado pelas condições do território. <b>Ainda sem revisão por pares:</b> revise as definições, as ações esperadas e as referências com a equipa técnica antes de aplicar.</p>';
  }
  return pagina('Nota conceitual', c, meta, s);
}

function fichaTabela(c, avaliacao) {
  const nomeC = id => { if (id === 'T') return 'Transversal'; const i = (c.cenarios || []).findIndex(x => x.id === id); return i >= 0 ? 'Cenário ' + (i + 1) : id; };
  return tabela(['Cenário', 'Evidência observada', '0 · 1 · 2 · N/A', 'Notas'], (c.checklist || []).map((x, i) => {
    const a = avaliacao && avaliacao.find(k => k.item === i);
    var vazio = avaliacao ? '<span class="vazio">—</span>' : '☐&nbsp;0 &nbsp;☐&nbsp;1 &nbsp;☐&nbsp;2 &nbsp;☐&nbsp;N/A';
    return [nomeC(x.cenario), x.item, { html: a && a.nota ? '<b>' + esc(a.nota === 'NA' ? 'N/A' : a.nota) + '</b>' : vazio }, a ? a.observacao : ''];
  }), 'caixas');
}

function guia(reg) {
  const c = reg.conteudo, meta = reg.meta, cr = V.cronograma(c);
  let s = cabecalho(c, meta);
  s += '<p class="secreto">Documento da equipa de gestão: contém as respostas esperadas. Não distribuir aos participantes nem projetar.</p>';
  s += '<h2>Antes de começar</h2><p><b>Finalidade.</b> ' + esc(c.finalidade) + '</p>' + lista(c.objetivos, 'ol');
  s += '<h3>Cronograma</h3>' + tabela(['Hora', 'Atividade', 'Duração'], cr.linhas.map(l => [l.inicio + ' – ' + l.fim, l.atividade, l.duracao + ' min']));
  s += '<h3>Equipa</h3>' + tabela(['Papel', 'Responsável'], (c.papeis_aplicacao || []).map(p => [p.papel, p.responsavel || '—']));
  s += '<h3>Regras (ler em voz alta antes do Cenário 1)</h3>' + lista((c.regras || []).map(r => r.titulo + ': ' + r.texto), 'ol');
  if (c.palavra_codigo) s += '<p><b>Palavra-código para suspender o exercício em caso de emergência real:</b> «' + esc(c.palavra_codigo) + '».</p>';
  const ci = c.cenario_inicial || {};
  s += '<h2>Cenário inicial</h2><p><b>' + esc(ci.data_local) + '</b> · ' + esc(ci.estado_centro) + '</p><p>' + esc(ci.situacao_pais) + '</p>' + par(ci.contexto);
  s += '<h2>Território e formato</h2>' + territorioBloco(c, 'O território');
  s += '<h2>Cenários</h2>';
  (c.cenarios || []).forEach((x, i) => { s += cenarioBloco(c, x, i, true); });
  s += '<h2>Debriefing (hotwash)</h2>' + lista(c.hotwash, 'ol');
  return pagina('Guia do facilitador', c, meta, s);
}

function participante(reg) {
  const c = reg.conteudo, meta = reg.meta;
  let s = cabecalho(c, meta);
  s += '<h2>Para que serve este exercício</h2><p>' + esc(c.finalidade) + '</p>' + lista(c.objetivos, 'ol');
  s += '<h2>Regras do exercício</h2>' + lista((c.regras || []).map(r => r.titulo + ': ' + r.texto), 'ol');
  const ci = c.cenario_inicial || {};
  s += '<h2>Cenário inicial</h2><p><b>' + esc(ci.data_local) + '</b></p><p>' + esc(ci.situacao_pais) + '</p>' + par(ci.contexto) + '<p><b>' + esc(ci.estado_centro) + '</b></p>';
  s += '<h2>Quem faz o quê na resposta simulada</h2>' + tabela(['Função', 'Instituição', 'Responsabilidade'], (c.funcoes_sgi || []).map(f => [f.funcao, f.instituicao, f.responsabilidade]));
  s += '<h2>Grupos</h2>' + tabela(['Grupo', 'Instituições'], (c.grupos || []).map(g => [g.nome, g.instituicoes]));
  if ((c.definicoes || []).length) s += '<h2>Definições</h2>' + tabela(['Termo', 'Definição'], c.definicoes.map(d => [d.termo, d.definicao]));
  s += '<h2>Debriefing</h2><p>No fim, todos respondem:</p>' + lista(c.hotwash, 'ol');
  return pagina('Material do participante', c, meta, s);
}

function ficha(reg) {
  const c = reg.conteudo, meta = reg.meta;
  let s = cabecalho(c, meta);
  s += '<p>Escala: <b>0</b> não demonstrado · <b>1</b> parcialmente · <b>2</b> totalmente · <b>N/A</b> não se aplica. O avaliador observa e não intervém.</p>';
  s += fichaTabela(c);
  s += '<h2>Registo de lacunas</h2><p>Sempre que a mesa disser «não temos isso», «não sei quem faz» ou «não está escrito», registe a lacuna.</p>';
  s += tabela(['Cenário', 'Função', 'Secção do plano', 'Lacuna'], Array.from({ length: 8 }, () => ['', '', '', '']), 'linhas-em-branco');
  return pagina('Ficha do avaliador', c, meta, s);
}

function relatorio(reg) {
  const c = reg.conteudo, meta = reg.meta, sala = reg.sala;
  const nomeC = id => { if (id === 'hotwash') return 'Hotwash'; if (id === 'T') return 'Transversal'; const i = (c.cenarios || []).findIndex(x => x.id === id); return i >= 0 ? 'Cenário ' + (i + 1) : (id || '—'); };
  let s = cabecalho(c, meta);
  const e = sala.estado || {};
  s += '<div class="meta"><div><b>Aplicado em</b>' + esc(dataPt(e.iniciado_em) || '—') + '</div><div><b>Encerrado em</b>' + esc(dataPt(e.encerrado_em) || 'em andamento') + '</div><div><b>Participantes</b>' + sala.participantes.length + '</div></div>';
  s += '<h2>1. Participantes</h2>' + tabela(['Nome', 'Instituição', 'Grupo', 'Função'], sala.participantes.map(p => [p.nome, p.instituicao, p.grupo, p.funcao]));
  s += '<h2>2. Decisões e discussão por cenário</h2>';
  (c.cenarios || []).forEach((x, i) => {
    s += '<h3>Cenário ' + (i + 1) + ' · ' + esc(x.titulo) + '</h3>';
    const ds = sala.decisoes.filter(d => d.cenario === x.id);
    s += '<div class="rot">Decisões registadas pelo relator</div>' + (ds.length ? lista(ds.map(d => (d.pergunta !== '' && d.pergunta != null ? 'P' + (+d.pergunta + 1) + ' — ' : '') + d.texto)) : '<p class="vazio">Sem decisões registadas.</p>');
    const ks = sala.contribuicoes.filter(k => k.cenario === x.id);
    if (ks.length) s += '<div class="rot">Contribuições dos participantes (' + ks.length + ')</div>' + tabela(['Pergunta', 'Quem', 'Contribuição'], ks.map(k => ['P' + (k.pergunta + 1), k.nome + (k.grupo ? ' (' + k.grupo + ')' : ''), k.texto]));
  });
  const grupos = [...new Set(sala.avaliacao.map(a => a.grupo || ''))];
  if (grupos.length > 1 || (grupos[0] || '')) {
    s += '<h2>3. Avaliação (por grupo)</h2>' + grupos.map(g => '<h3>' + esc(g || 'Sem grupo') + '</h3>' + fichaTabela(c, sala.avaliacao.filter(a => (a.grupo || '') === g))).join('');
  } else s += '<h2>3. Avaliação</h2>' + fichaTabela(c, sala.avaliacao);
  const gd = (e.dias && e.dias.grupos) || {};
  if (Object.keys(gd).length) {
    s += '<h3>Calendário dos grupos</h3>' + tabela(['Grupo', 'Dias concluídos', 'Último dia', 'Concluído em'], Object.keys(gd).map(g => {
      const ds = Object.keys(gd[g].concluidos || {}).map(Number).sort((a, b) => a - b);
      const ult = ds[ds.length - 1];
      return [g, ds.length + ' de ' + Tt.diasTotal(c), ult || '—', ult ? dataPt(gd[g].concluidos[ult].em) : '—'];
    }));
    const tk = sala.contribuicoes.filter(k => k.tipo === 'tarefa');
    if (tk.length) s += '<h3>Tarefas do dia</h3>' + tabela(['Dia', 'Grupo', 'Quem', 'Registo'], tk.map(k => [k.dia, k.grupo, k.nome, k.texto]));
  }
  const notas = sala.avaliacao.filter(a => /^[012]$/.test(a.nota));
  if (notas.length) {
    const soma = notas.reduce((t, a) => t + +a.nota, 0);
    s += '<p><b>Desempenho observado:</b> ' + soma + ' de ' + notas.length * 2 + ' pontos possíveis nos ' + notas.length + ' itens avaliados (' + Math.round(100 * soma / (notas.length * 2)) + '%). A pontuação orienta; é o registo de lacunas que alimenta o plano de melhoria.</p>';
  }
  s += '<h2>4. Lacunas identificadas</h2>' + (sala.lacunas.length ? tabela(['Cenário', 'Função', 'Secção do plano', 'Lacuna'], sala.lacunas.map(l => [nomeC(l.cenario), l.funcao, l.secao_plano, l.texto])) : '<p class="vazio">Sem lacunas registadas.</p>');
  s += '<h2>5. Debriefing (hotwash)</h2>';
  (c.hotwash || []).forEach((q, i) => {
    const ks = sala.contribuicoes.filter(k => k.cenario === 'hotwash' && k.pergunta === i);
    s += '<h3>' + (i + 1) + '. ' + esc(q) + '</h3>' + (ks.length ? lista(ks.map(k => k.texto + ' — ' + k.nome)) : '<p class="vazio">Sem respostas.</p>');
  });
  s += '<h2>6. Plano de melhoria</h2>' + (sala.melhoria.length ? tabela(['Ação', 'Responsável', 'Prazo', 'Origem'], sala.melhoria.map(x => [x.acao, x.responsavel, x.prazo, x.origem])) : '<p class="vazio">Sem ações registadas.</p>');
  return pagina('Relatório pós-exercício', c, meta, s);
}

const DOCS = { nota, guia, participante, ficha, relatorio };
module.exports = { DOCS, esc };
