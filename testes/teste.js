/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — testes do servidor (sem dependências).
   node testes/teste.js
   Sobe o servidor numa pasta de dados temporária, percorre o fluxo inteiro,
   reinicia o servidor e confere que tudo voltou das planilhas.

   TESTE_PG=postgresql://utilizador@servidor:porta/postgres node testes/teste.js
   Faz o mesmo no modo online (PostgreSQL): cria um banco temporário, exige a
   senha do construtor e sobe DOIS servidores ligados ao mesmo banco, como
   várias instâncias da Vercel a atender a mesma sala.
   ========================================================================== */
'use strict';
const { spawn } = require('child_process');
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const os = require('os');
const X = require('../lib/xlsx');

const RAIZ = path.join(__dirname, '..');
const DADOS = fs.mkdtempSync(path.join(os.tmpdir(), 'simulados-teste-'));
const PORTA = 3950 + Math.floor(Math.random() * 40);
const B = 'http://127.0.0.1:' + PORTA;
const B2 = 'http://127.0.0.1:' + (PORTA + 50);
const PG = process.env.TESTE_PG || '';
const BANCO = 'teste_construtor_' + Date.now().toString(36);
const URL_BANCO = PG ? PG.replace(/\/[^/?]*(\?|$)/, '/' + BANCO + '$1') : '';
const CHAVE_C = 'senha-de-teste-do-construtor-123';
let srv = null, srv2 = null, ok = 0, falhas = 0;

async function sqlAdmin(q, url) {
  const { Client } = require('pg');
  const c = new Client({ connectionString: url || PG });
  await c.connect();
  try { return await c.query(q); } finally { await c.end(); }
}
function subirEm(porta) {
  return new Promise((res, rej) => {
    const env = Object.assign({}, process.env, { DADOS, PORTA: String(porta), ABRIR: '0' });
    if (PG) Object.assign(env, { DATABASE_URL: URL_BANCO, CHAVE_CONSTRUTOR: CHAVE_C, DOMINIO: 'localhost', URL_PUBLICA: 'http://127.0.0.1:' + porta });
    const s = spawn(process.execPath, [path.join(RAIZ, 'servidor.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    s.stdout.on('data', d => { saida += d; if (saida.includes('Para parar')) res(s); });
    s.stderr.on('data', d => { saida += d; });
    s.on('exit', c => { if (c) rej(new Error('servidor saiu: ' + saida)); });
    setTimeout(() => rej(new Error('servidor não subiu: ' + saida)), 10000);
  });
}
async function subir() {
  srv = await subirEm(PORTA);
  if (PG) srv2 = await subirEm(PORTA + 50);
}
function parar(s) { return s ? new Promise(res => { s.on('exit', () => res()); s.kill('SIGTERM'); }) : Promise.resolve(); }
async function descer() { await parar(srv); await parar(srv2); srv = srv2 = null; }
async function req(metodo, url, corpo, cab, base) {
  const h = Object.assign({ 'Content-Type': 'application/json' }, PG ? { 'X-Chave-Construtor': CHAVE_C } : {}, cab || {});
  const r = await fetch((base || B) + url, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch (e) { d = t; }
  return { status: r.status, d, cab: r.headers };
}
async function teste(nome, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { falhas++; console.log('  ✗ ' + nome + '\n    ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n    ')); }
}
const espera = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  if (PG) await sqlAdmin('create database ' + BANCO);
  console.log('Construtor de Simulados — testes (' + (PG ? 'PostgreSQL, banco ' + BANCO + ', dois servidores' : 'dados em ' + DADOS) + ')\n');
  await subir();
  const sims = {};
  let CH, CO, tokens = [];

  await teste('catálogo: 9 países, 15 situações, 7 ambientes, território e formato', async () => {
    const r = await req('GET', '/api/catalogo');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.d.catalogo.paises.length, 9);
    assert.strictEqual(r.d.catalogo.emergencias.length, 15);
    assert.strictEqual(r.d.catalogo.ambientes.length, 7);
    assert.strictEqual(r.d.catalogo.territorio.condicoes.length, 5);
    assert.strictEqual(r.d.modelos.length, 17);
    assert.strictEqual(r.d.modelos.filter(m => m.rascunho).length, 11);
  });
  await teste('cria os 5 modelos, um adaptado e um em branco', async () => {
    for (const [p, e] of [['AO', 'ebola'], ['CV', 'dengue'], ['GW', 'mpox'], ['MZ', 'colera'], ['ST', 'influenza'], ['AO', 'colera'], ['TL', 'branco']]) {
      const r = await req('POST', '/api/simulados', { pais: p, emergencia: e, ambiente: '' });
      assert.strictEqual(r.status, 201, JSON.stringify(r.d));
      sims[p + e] = r.d.slug;
    }
    assert.deepStrictEqual(Object.values(sims), ['simulado1', 'simulado2', 'simulado3', 'simulado4', 'simulado5', 'simulado6', 'simulado7']);
  });
  await teste('os 5 modelos revistos não têm erros; o em branco tem', async () => {
    for (const k of ['AOebola', 'CVdengue', 'GWmpox', 'MZcolera', 'STinfluenza']) {
      const r = await req('GET', '/api/simulados/' + sims[k]);
      assert.strictEqual(r.d.validacao.erros, 0, k + ': ' + JSON.stringify(r.d.validacao.itens.filter(i => i.nivel === 'erro')));
    }
    const b = await req('GET', '/api/simulados/' + sims.TLbranco);
    assert.ok(b.d.validacao.erros > 0);
    const p = await req('POST', '/api/simulados/' + sims.TLbranco + '/publicar');
    assert.strictEqual(p.status, 422);
  });
  await teste('o adaptado avisa os nomes do país de origem', async () => {
    const r = await req('GET', '/api/simulados/' + sims.AOcolera);
    assert.ok(r.d.conteudo.adaptado_de && r.d.conteudo.adaptado_de.pais === 'MZ');
    assert.ok(r.d.validacao.itens.some(i => i.caminho === 'adaptado_de' && /Globalland|MISAU|INGD/.test(i.msg)));
  });
  await teste('guardar conteúdo e ler de volta', async () => {
    const s = sims.CVdengue;
    const r = await req('GET', '/api/simulados/' + s);
    const c = r.d.conteudo;
    c.papeis_aplicacao.forEach((p, i) => { p.responsavel = 'Pessoa ' + (i + 1); });
    c.data_aplicacao = '14/11/2026';
    c.cenarios[0].perguntas.push('Quinta pergunta de teste?');
    const g = await req('PUT', '/api/simulados/' + s, { conteudo: c });
    assert.strictEqual(g.status, 200);
    assert.ok(g.d.validacao.itens.some(i => /5 perguntas/.test(i.msg)));
    c.cenarios[0].perguntas.pop();
    await req('PUT', '/api/simulados/' + s, { conteudo: c });
    const r2 = await req('GET', '/api/simulados/' + s);
    assert.strictEqual(r2.d.conteudo.data_aplicacao, '14/11/2026');
    assert.strictEqual(r2.d.conteudo.papeis_aplicacao[3].responsavel, 'Pessoa 4');
    assert.strictEqual(r2.d.validacao.avisos, 0);
  });
  await teste('publicar gera código, chave e endereços', async () => {
    const r = await req('POST', '/api/simulados/' + sims.CVdengue + '/publicar');
    assert.strictEqual(r.status, 200);
    CH = r.d.meta.chave; CO = r.d.meta.codigo;
    assert.ok(/^[A-Z2-9]{5}$/.test(CO) && CH.length === 20);
    assert.ok(r.d.links.participante.startsWith(PG ? 'https://simulado2.localhost/' : 'http://simulado2.localhost:' + PORTA));
    if (PG) assert.ok(r.d.links.participante_caminho.startsWith('http://127.0.0.1:' + PORTA + '/s/simulado2/?c=' + CO));
    assert.ok(r.d.links.mesa.endsWith('#k=' + CH));
  });
  const S = '/api/s/simulado2';
  await teste('entrar: código errado é recusado; certo dá token', async () => {
    const e = await req('POST', S + '/entrar', { codigo: 'AAAAA', nome: 'Fulano de Tal' });
    assert.strictEqual(e.status, 403);
    for (const [n, g, f] of [['Ana Mendes', 'Mesa 1 — Direção', 'Gestor(a) do incidente'], ['João Lopes', 'Mesa 2 — Operações', 'Operações'], ['Fátima Semedo', 'Mesa 5 — Comunicação', 'Comunicação de risco (CREC)']]) {
      const r = await req('POST', S + '/entrar', { codigo: CO.toLowerCase(), nome: n, instituicao: 'INSP', grupo: g, funcao: f, avatar: { cabelo: 'afro', roupa: 'colete' } });
      assert.strictEqual(r.status, 200, JSON.stringify(r.d));
      tokens.push(r.d.token);
    }
    const de_novo = await req('POST', S + '/entrar', { token: tokens[0], nome: 'Ana Mendes Tavares', grupo: 'Mesa 1 — Direção', funcao: 'Gestor(a) do incidente' });
    assert.strictEqual(de_novo.status, 200);
    const est = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    assert.strictEqual(est.d.participantes.length, 3);
    assert.strictEqual(est.d.eu.nome, 'Ana Mendes Tavares');
  });
  await teste('sem chave não há controlo nem painel da equipa', async () => {
    assert.strictEqual((await req('POST', S + '/controle', { acao: 'avancar' })).status, 403);
    assert.strictEqual((await req('GET', S + '/equipe', null, { 'X-Chave': (CH[0] === 'a' ? 'b' : 'a') + CH.slice(1) })).status, 403);
    assert.strictEqual((await req('GET', S + '/equipe', null, { 'X-Chave': CH })).status, 200);
  });
  await teste('os segredos nunca saem para o participante (percorre todas as etapas)', async () => {
    const eq = await req('GET', S + '/equipe', null, { 'X-Chave': CH });
    const c = eq.d.conteudo, total = eq.d.etapa.total;
    const reservas = c.cenarios.flatMap(x => x.reserva), observar = c.cenarios.map(x => x.observar).filter(Boolean), itens = c.checklist.map(x => x.item);
    for (let i = 0; i < total; i++) {
      await req('POST', S + '/controle', { acao: 'ir', etapa: i }, { 'X-Chave': CH });
      await req('POST', S + '/controle', { acao: 'proximo_inject' }, { 'X-Chave': CH }).catch(() => {});
      const r = await req('GET', S + '/estado', null, { 'X-Token': tokens[1] });
      const txt = JSON.stringify(r.d);
      assert.ok(!txt.includes(CH), 'a chave apareceu');
      assert.ok(!/"(reserva|observar|checklist|acoes_esperadas_todas|chave|token_hash)"/.test(txt.replace(/"acoes_esperadas"/g, '')), 'campo secreto na etapa ' + i);
      reservas.concat(observar, itens).forEach(seg => assert.ok(!txt.includes(seg), 'segredo na etapa ' + i + ': ' + seg.slice(0, 40)));
      const tipo = r.d.etapa.tipo;
      if (tipo !== 'respostas') c.cenarios.forEach(x => x.acoes_esperadas.forEach(a => assert.ok(!txt.includes(a), 'ação esperada antes da hora na etapa ' + i)));
      else assert.ok(r.d.cenario.acoes_esperadas.length > 0);
    }
    await req('POST', S + '/controle', { acao: 'ir', etapa: 0 }, { 'X-Chave': CH });
  });
  await teste('contribuir fora de uma pergunta aberta é recusado', async () => {
    const r = await req('POST', S + '/contribuir', { texto: 'cedo demais', pergunta: 0 }, { 'X-Token': tokens[0] });
    assert.strictEqual(r.status, 409);
  });
  await teste('injects saem um a um; o tempo corre, pausa e retoma', async () => {
    await req('POST', S + '/controle', { acao: 'ir', etapa: 3 }, { 'X-Chave': CH });
    let r = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    assert.strictEqual(r.d.etapa.tipo, 'situacao');
    assert.strictEqual(r.d.cenario.injects.length, 3, 'os injects mostrados no teste anterior ficaram (no máximo 3)');
    await req('POST', S + '/controle', { acao: 'inject_anterior' }, { 'X-Chave': CH });
    await req('POST', S + '/controle', { acao: 'inject_anterior' }, { 'X-Chave': CH });
    r = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    assert.strictEqual(r.d.cenario.injects.length, 1);
    await req('POST', S + '/controle', { acao: 'proximo_inject' }, { 'X-Chave': CH });
    r = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    assert.strictEqual(r.d.cenario.injects.length, 2);
    assert.strictEqual(r.d.crono.inicio, null);
    await req('POST', S + '/controle', { acao: 'iniciar_tempo' }, { 'X-Chave': CH });
    await espera(150);
    await req('POST', S + '/controle', { acao: 'pausar_tempo' }, { 'X-Chave': CH });
    r = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    assert.ok(r.d.crono.inicio && r.d.crono.pausado_em >= r.d.crono.inicio);
    assert.strictEqual(r.d.crono.duracao, 20);
    await req('POST', S + '/controle', { acao: 'mais_tempo' }, { 'X-Chave': CH });
    r = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    assert.strictEqual(r.d.crono.duracao, 25);
  });
  await teste('60 contribuições ao mesmo tempo ficam todas gravadas', async () => {
    await req('POST', S + '/controle', { acao: 'avancar' }, { 'X-Chave': CH }); // perguntas do cenário 1
    const envios = [];
    for (let i = 0; i < 60; i++) envios.push(req('POST', S + '/contribuir', { texto: 'Contribuição número ' + i, pergunta: i % 4, cenario: 'c1' }, { 'X-Token': tokens[i % 3] }, PG && i % 2 ? B2 : B));
    const rs = await Promise.all(envios);
    assert.ok(rs.every(r => r.status === 200), JSON.stringify(rs.find(r => r.status !== 200)));
    const r = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    assert.strictEqual(r.d.contribuicoes.length, 60);
  });
  await teste('relatoria, avaliação, lacunas e plano de melhoria', async () => {
    const h = { 'X-Chave': CH };
    assert.strictEqual((await req('POST', S + '/decisao', { cenario: 'c1', pergunta: 0, texto: 'Delegacia regista e verifica em 24 h.', autor: 'Relatora' }, h)).status, 200);
    assert.strictEqual((await req('POST', S + '/avaliar', { item: 0, nota: '2', observacao: 'Fluxo claro' }, h)).status, 200);
    assert.strictEqual((await req('POST', S + '/avaliar', { item: 1, nota: 'NA' }, h)).status, 200);
    assert.strictEqual((await req('POST', S + '/avaliar', { item: 999, nota: '2' }, h)).status, 400);
    assert.strictEqual((await req('POST', S + '/lacuna', { cenario: 'c1', funcao: 'Operações', secao_plano: 'Circuito de alerta', texto: 'Não está escrito quem verifica redes sociais.' }, h)).status, 200);
    const m = await req('POST', S + '/melhoria', { acao: 'Escrever o circuito de alerta das redes sociais', responsavel: 'INSP', prazo: '30 dias', origem: 'Hotwash' }, h);
    assert.strictEqual(m.status, 200);
    const eq = await req('GET', S + '/equipe', null, h);
    assert.strictEqual(eq.d.decisoes.length, 1); assert.strictEqual(eq.d.avaliacao.length, 2); assert.strictEqual(eq.d.lacunas.length, 1); assert.strictEqual(eq.d.melhoria.length, 1);
  });
  await teste('suspender aparece para todos e bloqueia contribuições', async () => {
    await req('POST', S + '/controle', { acao: 'suspender', motivo: 'Emergência real' }, { 'X-Chave': CH });
    const r = await req('GET', S + '/estado', null, { 'X-Token': tokens[2] });
    assert.strictEqual(r.d.suspenso.motivo, 'Emergência real');
    assert.strictEqual((await req('POST', S + '/contribuir', { texto: 'x', pergunta: 0 }, { 'X-Token': tokens[2] })).status, 409);
    await req('POST', S + '/controle', { acao: 'retomar' }, { 'X-Chave': CH });
  });
  await teste('sondagem: sem mudanças a resposta é mínima', async () => {
    const r = await req('GET', S + '/estado', null, { 'X-Token': tokens[0] });
    const r2 = await req('GET', S + '/estado?v=' + r.d.versao, null, { 'X-Token': tokens[0] });
    assert.strictEqual(r2.d.igual, true);
  });
  await teste('rotas: subdomínio e caminho servem a mesma sala', async () => {
    const a = await new Promise((ok, falha) => {
      require('http').get({ host: '127.0.0.1', port: PORTA, path: '/', headers: { Host: 'simulado2.localhost:' + PORTA } }, r => { let t = ''; r.on('data', d => { t += d; }); r.on('end', () => ok(t)); }).on('error', falha);
    });
    assert.ok(a.includes('"slug":"simulado2"') && a.includes('"base":""') && a.includes('sala.js'));
    const b = await fetch(B + '/s/simulado2/mesa').then(r => r.text());
    assert.ok(b.includes('"base":"/s/simulado2"') && b.includes('mesa.js'));
    const c = await fetch(B + '/s/simulado99/').then(r => r.status);
    assert.strictEqual(c, 404);
  });
  await teste('página inicial, construtor em /construtor, manual e mídia (com Range)', async () => {
    const a = await fetch(B + '/').then(r => r.text());
    assert.ok(a.includes('Simulados de mesa sobre surtos') && a.includes('/manual/manual-construtor-de-simulados.pdf') && a.includes('apresentacao.mp4'));
    const c = await fetch(B + '/construtor').then(r => r.text());
    assert.ok(c.includes('construtor.js'));
    const m = await fetch(B + '/manual/manual-construtor-de-simulados.pdf');
    assert.strictEqual(m.status, 200); assert.strictEqual(m.headers.get('content-type'), 'application/pdf');
    const p = await fetch(B + '/midia/capa.webp', { headers: { Range: 'bytes=0-99' } });
    assert.strictEqual(p.status, 206); assert.strictEqual((await p.arrayBuffer()).byteLength, 100);
    assert.strictEqual((await fetch(B + '/midia/../app.js')).status !== 200, true);
    assert.strictEqual((await fetch(B + '/manual/nao-existe.pdf')).status, 404);
  });
  await teste('idiomas: catálogo, mensagens, documento e manual em PT-BR, PT e EN', async () => {
    const cat = l => fetch(B + '/api/catalogo-publico', { headers: { 'X-Idioma': l } }).then(r => r.json());
    const nome = (c, id) => c.emergencias.find(e => e.id === id).nome;
    assert.strictEqual(nome(await cat('pt-BR'), 'sarampo'), 'Sarampo reintroduzido');
    assert.strictEqual(nome(await cat('en'), 'sarampo'), 'Reintroduced measles');
    const erro = await fetch(B + '/api/s/simulado2/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Idioma': 'en' }, body: JSON.stringify({ codigo: 'ZZZZZ', nome: 'Teste Silva' }) }).then(r => r.json());
    assert.strictEqual(erro.erro, 'Wrong room code.');
    const doc = l => fetch(B + '/s/simulado2/imprimir/nota?k=' + CH + '&lang=' + l).then(r => r.text());
    assert.ok((await doc('en')).includes('CONCEPT NOTE') || (await doc('en')).includes('Concept note'));
    assert.ok((await doc('pt-BR')).includes('Nota conceitual'));
    for (const [l, t] of [['pt-BR', 'Idiomas'], ['pt', 'telemóvel'], ['en', 'Simulation Builder — tool manual']]) {
      const m = await fetch(B + '/manual?lang=' + l).then(r => r.text());
      assert.ok(m.includes(t), 'manual ' + l);
    }
    for (const l of ['pt-BR', 'pt', 'en']) assert.strictEqual((await fetch(B + '/manual/manual-' + l + '.pdf')).status, 200);
    const pag = await fetch(B + '/').then(r => r.text());
    assert.ok(pag.includes('/r/js/i18n.js') && pag.includes('data-seletor-idioma'));
  });
  await teste('documentos e Excel (a cópia não leva a chave nem os códigos)', async () => {
    for (const d of ['nota', 'guia', 'participante', 'ficha', 'relatorio']) {
      const r = await fetch(B + '/s/simulado2/imprimir/' + d + '?k=' + CH);
      assert.strictEqual(r.status, 200);
      const t = await r.text();
      assert.ok(t.includes('dotlab.png') && t.includes('proepi.png') && t.includes('proepi.org.br'));
    }
    const rel = await fetch(B + '/s/simulado2/imprimir/relatorio?k=' + CH).then(r => r.text());
    assert.ok(rel.includes('Delegacia regista e verifica em 24 h.') && rel.includes('Não está escrito quem verifica redes sociais.'));
    const buf = Buffer.from(await fetch(B + '/s/simulado2/excel?k=' + CH).then(r => r.arrayBuffer()));
    const wb = X.ler(buf);
    assert.ok(wb.ordem.includes('Contribuições') && wb.ordem.includes('Cenários') && wb.ordem.includes('Avaliação'));
    assert.strictEqual(wb.abas['Contribuições'].length, 61);
    const t = JSON.stringify(wb.abas);
    assert.ok(!t.includes(CH), 'a chave foi para a cópia');
    assert.ok(!wb.abas['Participantes'].slice(1).some(l => l[6]), 'códigos dos participantes foram para a cópia');
  });
  if (PG) await teste('online: o construtor exige a senha (nem «localhost» passa sem ela)', async () => {
    const sem = await fetch(B + '/api/catalogo');
    assert.strictEqual(sem.status, 401);
    assert.strictEqual((await sem.json()).precisa_chave, true);
    const errada = await fetch(B + '/api/catalogo', { headers: { 'X-Chave-Construtor': CHAVE_C + 'x' } });
    assert.strictEqual(errada.status, 401);
    assert.strictEqual((await fetch(B + '/s/simulado2/excel')).status, 403, 'Excel sem a chave da equipa');
    assert.strictEqual((await fetch(B + '/s/simulado2/imprimir/guia')).status, 403, 'guia sem a chave da equipa');
    const rob = await fetch(B + '/robots.txt').then(r => r.text());
    assert.ok(rob.includes('Disallow: /'));
  });
  if (PG) await teste('online: presença dos participantes sem mexer na versão', async () => {
    const a = await req('GET', S + '/estado', null, { 'X-Token': tokens[2] }, B2);
    const n = await sqlAdmin("select count(*)::int as n from construtor.presenca where slug = 'simulado2'", URL_BANCO);
    assert.ok(n.rows[0].n >= 1);
    const b = await req('GET', S + '/estado?v=' + a.d.versao, null, { 'X-Token': tokens[2] });
    assert.strictEqual(b.d.igual, true);
    const eq = await req('GET', S + '/equipe', null, { 'X-Chave': CH }, B2);
    assert.ok(eq.d.participantes.filter(p => p.online).length >= 1);
    assert.strictEqual((await req('GET', S + '/estado?v=' + a.d.versao, null, { 'X-Token': 'falso' })).status, 401);
  });
  if (!PG) await teste('o construtor recusa pedidos de fora deste computador', async () => {
    const ip = Object.values(os.networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal);
    if (!ip) { console.log('    (sem interface de rede: teste ignorado)'); return; }
    const r = await fetch('http://' + ip.address + ':' + PORTA + '/api/catalogo');
    assert.strictEqual(r.status, 403);
    const sala = await fetch('http://' + ip.address + ':' + PORTA + '/api/s/simulado2/publico');
    assert.strictEqual(sala.status, 200);
  });

  /* ---------------- v2: Brasil, território, marcadores e modo em dias ---------------- */
  await teste('Brasil: estados e municípios do IBGE com a população do Censo 2022', async () => {
    const u = await req('GET', '/api/br/ufs');
    assert.strictEqual(u.d.ufs.length, 27);
    const m = await req('GET', '/api/br/municipios/pa');
    const breves = m.d.municipios.find(x => x.codigo === '1501808');
    assert.ok(breves && breves.nome === 'Breves' && breves.populacao > 100000);
  });
  let SD = '', CHD = '', COD = '';
  await teste('situação genérica no Brasil: município, território, regras e marcadores', async () => {
    const r = await req('POST', '/api/simulados', {
      pais: 'BR', emergencia: 'leptospirose', localidade: { uf: 'PA', codigo_ibge: '1501808', lugar: 'Bairro Aeroporto' },
      territorio: { abrangencia: 'bairro', agua: 'sem', esgoto: 'ceu_aberto', energia: 'instavel', sinal: 'fraco', acesso: 'fluvial', zona: 'ribeirinha' },
      formato: { modo: 'dias', dias_virtuais: 21, dias_reais_min: 3 }
    });
    assert.strictEqual(r.status, 201, JSON.stringify(r.d));
    SD = r.d.slug;
    const g = await req('GET', '/api/simulados/' + SD);
    const c = g.d.conteudo;
    assert.ok(/Breves \(PA\)/.test(c.local), c.local);
    assert.ok(c.territorio.populacao > 0 && c.territorio.auto.length > 5);
    assert.ok(c.fonte.rascunho);
    const sobras = (JSON.stringify(c).match(/\{[a-z_]+\}/g) || []).filter(t => ['{casos}', '{casos_novos}', '{internados}', '{obitos}', '{incidencia}', '{populacao}', '{data}', '{dia}', '{dias_total}'].indexOf(t) < 0);
    assert.deepStrictEqual(sobras, []);
    assert.ok(/LACEN/.test(JSON.stringify(c)) && /Defesa Civil/.test(JSON.stringify(c)));
    assert.strictEqual(g.d.validacao.erros, 0, JSON.stringify(g.d.validacao.itens.filter(i => i.nivel === 'erro')));
    const dias = c.cenarios.map(x => x.dia);
    assert.ok(dias.every((d, i) => d >= 1 && d < 21 && (!i || d > dias[i - 1])), dias.join(','));
    assert.ok(c.cenarios.some(x => x.acoes_esperadas.some(a => /hipoclorito/.test(a))));
    // reaplicar com água encanada: as regras da água saem, as outras ficam
    c.territorio.agua = 'rede';
    const t = await req('POST', '/api/simulados/' + SD + '/territorio', { conteudo: c });
    assert.strictEqual(t.status, 200);
    assert.ok(!t.d.conteudo.territorio.auto.some(a => /^agua-/.test(a.regra)));
    assert.ok(t.d.conteudo.territorio.auto.some(a => /^acesso-fluvial/.test(a.regra)));
    assert.ok(!t.d.conteudo.cenarios.some(x => x.acoes_esperadas.some(a => /hipoclorito de sódio com orientação/.test(a))));
    c.territorio.agua = 'sem';
    c.papeis_aplicacao.forEach((p, i) => { p.responsavel = 'Pessoa ' + (i + 1); });
    c.grupos = c.grupos.slice(0, 2);
    assert.strictEqual((await req('PUT', '/api/simulados/' + SD, { conteudo: c })).status, 200);
    const p = await req('POST', '/api/simulados/' + SD + '/publicar');
    assert.strictEqual(p.status, 200, JSON.stringify(p.d));
    CHD = p.d.meta.chave; COD = p.d.meta.codigo;
  });
  await teste('modo em dias: abrir, limite diário, concluir, ações depois, liberar, devolver', async () => {
    const SS = '/api/s/' + SD;
    const eq0 = await req('GET', SS + '/equipe', null, { 'X-Chave': CHD });
    const [GA, GB] = eq0.d.grupos;
    const segredos = eq0.d.conteudo.cenarios.flatMap(x => x.reserva.concat([x.observar])).concat(eq0.d.conteudo.checklist.map(x => x.item)).filter(Boolean);
    const tk = {};
    for (const [n, g] of [['Ana Pereira', GA], ['Bruno Lima', GA], ['Carla Souza', GB]]) {
      const r = await req('POST', SS + '/entrar', { codigo: COD, nome: n, grupo: g, funcao: 'Operações' });
      assert.strictEqual(r.status, 200);
      tk[n] = r.d.token;
    }
    const H = n => ({ 'X-Token': tk[n] });
    let a = await req('GET', SS + '/estado', null, H('Ana Pereira'));
    assert.strictEqual(a.d.modo, 'dias');
    assert.strictEqual(a.d.dias.aberto, false);
    assert.strictEqual((await req('POST', SS + '/contribuir', { dia: 1, pergunta: 0, texto: 'x' }, H('Ana Pereira'))).status, 409);
    assert.strictEqual((await req('POST', SS + '/controle', { acao: 'abrir_calendario' }, { 'X-Chave': CHD })).status, 200);
    a = await req('GET', SS + '/estado', null, H('Ana Pereira'));
    assert.strictEqual(a.d.dias.dia_atual, 1);
    assert.strictEqual(a.d.dias.limite, 7);
    const d1 = a.d.dias.dias[0];
    assert.ok(d1.cenario && d1.cenario.perguntas.length >= 1);
    assert.ok(!d1.cenario.acoes_esperadas, 'ações esperadas antes de concluir');
    assert.ok(d1.boletim && typeof d1.boletim.casos === 'number');
    assert.ok(!/\{[a-z_]+\}/.test(JSON.stringify(a.d)), 'marcador sem resolver');
    assert.strictEqual((await req('POST', SS + '/concluir-dia', { dia: 1 }, H('Ana Pereira'))).status, 409);
    for (let i = 0; i < d1.cenario.perguntas.length; i++) {
      const r = await req('POST', SS + '/contribuir', { dia: 1, pergunta: i, texto: 'Resposta do grupo A ' + i }, H(i % 2 ? 'Bruno Lima' : 'Ana Pereira'));
      assert.strictEqual(r.status, 200, JSON.stringify(r.d));
    }
    const c1 = await req('POST', SS + '/concluir-dia', { dia: 1 }, H('Bruno Lima'));
    assert.strictEqual(c1.status, 200, JSON.stringify(c1.d));
    a = await req('GET', SS + '/estado', null, H('Ana Pereira'));
    assert.strictEqual(a.d.dias.dia_atual, 2);
    assert.ok(a.d.dias.dias[0].cenario.acoes_esperadas.length > 0, 'ações esperadas depois de concluir');
    assert.ok(a.d.dias.dias[1].tarefa && a.d.dias.dias[1].tarefa.texto);
    const apagar = a.d.dias.contribuicoes.find(k => k.dia === 1 && k.participante === a.d.eu.id);
    assert.strictEqual((await req('POST', SS + '/apagar-contribuicao', { id: apagar.id }, H('Ana Pereira'))).status, 409);
    // o grupo B continua no dia 1 e não vê as respostas do A
    const c = await req('GET', SS + '/estado', null, H('Carla Souza'));
    assert.strictEqual(c.d.dias.dia_atual, 1);
    assert.strictEqual(c.d.dias.contribuicoes.length, 0);
    assert.ok(!JSON.stringify(c.d).includes('Resposta do grupo A'));
    // dias 2 a 7 (dias de tarefa ou de cenário) até bater no limite
    for (let d = 2; d <= 7; d++) {
      a = await req('GET', SS + '/estado', null, H('Ana Pereira'));
      const dia = a.d.dias.dias[d - 1];
      const n = dia.cenario ? dia.cenario.perguntas.length : 1;
      for (let i = 0; i < n; i++) assert.strictEqual((await req('POST', SS + '/contribuir', { dia: d, pergunta: i, texto: 'Dia ' + d + ' · ' + i }, H('Ana Pereira'))).status, 200);
      assert.strictEqual((await req('POST', SS + '/concluir-dia', { dia: d }, H('Ana Pereira'))).status, 200);
    }
    a = await req('GET', SS + '/estado', null, H('Ana Pereira'));
    assert.strictEqual(a.d.dias.dia_atual, null, 'o dia 8 não abre no primeiro dia real');
    assert.ok(a.d.dias.proxima_abertura > Date.now());
    assert.strictEqual((await req('POST', SS + '/contribuir', { dia: 8, texto: 'cedo demais' }, H('Ana Pereira'))).status, 409);
    for (const t of [a, c]) segredos.forEach(x => assert.ok(!JSON.stringify(t.d).includes(x), 'segredo no celular: ' + x.slice(0, 40)));
    // acelerar só o grupo A
    assert.strictEqual((await req('POST', SS + '/controle', { acao: 'liberar_dias', grupo: GA, dias: 3 }, { 'X-Chave': CHD })).status, 200);
    a = await req('GET', SS + '/estado', null, H('Ana Pereira'));
    assert.strictEqual(a.d.dias.dia_atual, 8);
    assert.strictEqual(a.d.dias.limite, 10);
    const cb = await req('GET', SS + '/estado', null, H('Carla Souza'));
    assert.strictEqual(cb.d.dias.limite, 7);
    // devolver o grupo A ao dia 7
    assert.strictEqual((await req('POST', SS + '/controle', { acao: 'devolver_dia', grupo: GA }, { 'X-Chave': CHD })).status, 200);
    a = await req('GET', SS + '/estado', null, H('Ana Pereira'));
    assert.strictEqual(a.d.dias.dia_atual, 7);
    assert.strictEqual((await req('POST', SS + '/concluir-dia', { dia: 7 }, H('Ana Pereira'))).status, 200);
    // pausa e retoma; a mesa vê a corrida
    assert.strictEqual((await req('POST', SS + '/controle', { acao: 'pausar_calendario' }, { 'X-Chave': CHD })).status, 200);
    let eq = await req('GET', SS + '/equipe', null, { 'X-Chave': CHD });
    assert.ok(eq.d.dias_mesa.pausado);
    assert.strictEqual((await req('POST', SS + '/controle', { acao: 'retomar_calendario' }, { 'X-Chave': CHD })).status, 200);
    eq = await req('GET', SS + '/equipe', null, { 'X-Chave': CHD });
    const ga = eq.d.dias_mesa.grupos.find(x => x.nome === GA), gb = eq.d.dias_mesa.grupos.find(x => x.nome === GB);
    assert.strictEqual(ga.ultimo, 7);
    assert.strictEqual(gb.ultimo, 0);
    assert.ok(eq.d.dias_mesa.serie.length >= 8);
  });
  await teste('sessão ao vivo: marcadores resolvidos e faixa do território', async () => {
    const r = await req('POST', '/api/simulados', { pais: 'BR', emergencia: 'covid', localidade: { uf: 'PE', codigo_ibge: '2604106' }, territorio: { abrangencia: 'municipio', energia: 'instavel' } });
    assert.strictEqual(r.status, 201);
    const g = await req('GET', '/api/simulados/' + r.d.slug);
    assert.strictEqual(g.d.conteudo.territorio.populacao, 378048);
    assert.strictEqual(g.d.conteudo.formato.modo, 'ao_vivo');
    const p = await req('POST', '/api/simulados/' + r.d.slug + '/publicar');
    const SS = '/api/s/' + r.d.slug;
    const e = await req('POST', SS + '/entrar', { codigo: p.d.meta.codigo, nome: 'Dora Alves', grupo: '', funcao: 'Operações' });
    for (let i = 0; i < 4; i++) await req('POST', SS + '/controle', { acao: 'avancar' }, { 'X-Chave': p.d.meta.chave });
    const est = await req('GET', SS + '/estado', null, { 'X-Token': e.d.token });
    assert.strictEqual(est.d.etapa.tipo, 'perguntas');
    assert.ok(est.d.cenario && est.d.cenario.situacao.length);
    assert.ok(!/\{[a-z_]+\}/.test(JSON.stringify(est.d)), 'marcador sem resolver');
    assert.strictEqual(est.d.territorio.populacao, 378048);
    assert.ok(est.d.territorio.condicoes.some(c => c.id === 'energia' && c.critico));
    const doc = await fetch(B + '/s/' + r.d.slug + '/imprimir/nota?k=' + p.d.meta.chave).then(x => x.text());
    assert.ok(!/\{(casos|internados|obitos|data)\}/.test(doc), 'marcador no documento');
  });

  // --- reinício: tudo volta das planilhas ---
  await espera(600);
  await descer();
  fs.rmSync(path.join(DADOS, '.copias'), { recursive: true, force: true }); // força a leitura só das planilhas
  await subir();
  await teste(PG ? 'depois de reiniciar, tudo volta do banco' : 'depois de reiniciar, tudo volta das planilhas', async () => {
    const eq = await req('GET', S + '/equipe', null, { 'X-Chave': CH });
    assert.strictEqual(eq.status, 200);
    assert.strictEqual(eq.d.participantes.length, 3);
    assert.strictEqual(eq.d.contribuicoes_todas.length, 60);
    assert.strictEqual(eq.d.decisoes[0].texto, 'Delegacia regista e verifica em 24 h.');
    assert.strictEqual(eq.d.avaliacao.find(a => a.item === 1).nota, 'NA');
    assert.strictEqual(eq.d.etapa.tipo, 'perguntas');
    assert.strictEqual(eq.d.conteudo.cenarios[0].injects.length, 3);
    assert.strictEqual(eq.d.conteudo.data_aplicacao, '14/11/2026');
    const r = await req('GET', S + '/estado', null, { 'X-Token': tokens[1] });
    assert.strictEqual(r.status, 200, 'o token do participante continua a valer');
    const lista = await req('GET', '/api/catalogo');
    assert.strictEqual(lista.d.simulados.length, 9);
    const SS = '/api/s/' + SD;
    const eqd = await req('GET', SS + '/equipe', null, { 'X-Chave': CHD });
    assert.ok(eqd.d.dias_mesa.aberto && eqd.d.dias_mesa.grupos.some(g => g.ultimo === 7), 'o calendário volta do armazenamento');
  });
  await teste('nova aplicação guarda a anterior e limpa a sala', async () => {
    const r = await req('POST', S + '/nova-aplicacao', {}, { 'X-Chave': CH });
    assert.strictEqual(r.status, 200);
    if (PG) {
      const q = await sqlAdmin('select registro from construtor.aplicacoes where arquivo = $1'.replace('$1', "'" + r.d.resultado.arquivo + "'"), URL_BANCO);
      assert.strictEqual(q.rows.length, 1);
      const reg = q.rows[0].registro;
      assert.strictEqual(reg.sala.contribuicoes.length, 60);
      assert.ok(!JSON.stringify(reg).includes(CH) && !JSON.stringify(reg).includes('token_hash'), 'a cópia guardada leva segredos');
    } else assert.ok(fs.existsSync(path.join(DADOS, 'aplicacoes-anteriores', r.d.resultado.arquivo)));
    const eq = await req('GET', S + '/equipe', null, { 'X-Chave': CH });
    assert.strictEqual(eq.d.participantes.length, 0);
    assert.strictEqual(eq.d.etapa.indice, 0);
  });
  await teste('a planilha do simulado abre no formato do Excel', async () => {
    let buf;
    if (PG) {
      const p = await req('POST', '/api/simulados/simulado1/publicar');
      buf = Buffer.from(await fetch(B2 + '/s/simulado1/excel?k=' + p.d.meta.chave).then(r => r.arrayBuffer()));
    } else buf = fs.readFileSync(path.join(DADOS, 'simulados', 'simulado1.xlsx'));
    const wb = X.ler(buf);
    assert.strictEqual(wb.abas['Cenários'].length, 5);
    assert.ok(wb.abas['Perguntas'].length > 16);
  });

  await descer();
  fs.rmSync(DADOS, { recursive: true, force: true });
  if (PG && !process.env.MANTER_BANCO) await sqlAdmin('drop database ' + BANCO + ' with (force)');
  console.log('\n' + ok + ' testes passaram' + (falhas ? ', ' + falhas + ' falharam' : '') + '.');
  process.exit(falhas ? 1 : 0);
})().catch(async e => { console.error(e); if (srv) srv.kill(); if (srv2) srv2.kill(); process.exit(1); });
