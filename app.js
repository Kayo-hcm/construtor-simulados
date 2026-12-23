/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — a aplicação (rotas, API, páginas).

   É a mesma para as duas formas de funcionar:
     • local  (node servidor.js): dados em planilhas na pasta «dados»;
     • online (Vercel, api/index.js): dados no PostgreSQL do Supabase,
       ligado quando existe a variável DATABASE_URL.

   Variáveis
     DATABASE_URL       liga o modo online (PostgreSQL / Supabase); na falta dela vale
                        POSTGRES_URL, a que a integração Supabase da Vercel cria sozinha
     CHAVE_CONSTRUTOR   senha da equipa para abrir o construtor fora deste computador
                        (no modo online é obrigatória: sem ela o construtor fica fechado)
     URL_PUBLICA        endereço público (ex.: https://simulados.dotlabbrazil.com.br);
                        na Vercel, sem ela, vale o domínio de produção do projeto
     URL_ONLINE         endereço da versão online mostrado no modo local
                        (padrão: https://simulados.dotlabbrazil.com.br)
     DOMINIO            local: localhost (subdomínios simuladoN.localhost);
                        online: só com um curinga *.DOMINIO e certificado próprio
                        (ex.: DOMINIO=exemplo.org → simuladoN.exemplo.org)
     DADOS              pasta das planilhas (modo local)
   ========================================================================== */
'use strict';
const { __, comIdioma, idiomaDoPedido, traduzirCatalogo, I18N } = require('./lib/idioma');
const I18N_NORMAL = I18N.normal;
const MANUAL = require('./lib/manual');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const M = require('./lib/modelos');
const V = require('./lib/validador');
const S = require('./lib/sala');
const { DOCS } = require('./lib/imprimir');

const RAIZ = __dirname;
const PUBLICO = path.join(RAIZ, 'publico');
const URL_BANCO = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const ONLINE = !!URL_BANCO;
const NA_VERCEL = !!process.env.VERCEL;
const FALTA_BANCO = NA_VERCEL && !ONLINE;   // publicado sem banco ligado: tudo fechado, com aviso
const DOMINIO = (process.env.DOMINIO || (ONLINE ? '' : 'localhost')).toLowerCase();
const CHAVE_CONSTRUTOR = process.env.CHAVE_CONSTRUTOR || '';
const URL_PUBLICA = (process.env.URL_PUBLICA ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '')).replace(/\/+$/, '');
const URL_ONLINE = (process.env.URL_ONLINE || 'https://simulados.dotlabbrazil.com.br').replace(/\/+$/, '');

let armazem;
if (ONLINE) {
  const { ArmazemPG } = require('./lib/armazenamento-pg');
  armazem = new ArmazemPG(URL_BANCO);
} else if (FALTA_BANCO) {
  armazem = null;
} else {
  const { Armazem } = require('./lib/armazenamento');
  armazem = new Armazem(process.env.DADOS ? path.resolve(process.env.DADOS) : path.join(RAIZ, 'dados'));
}
const config = { porta: 3000, online: ONLINE, dominio: DOMINIO };

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.pdf': 'application/pdf', '.vtt': 'text/vtt; charset=utf-8'
};
const CAB_BASE = Object.assign({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' }, ONLINE ? { 'X-Robots-Tag': 'noindex, nofollow' } : {});

/* ---------------- utilidades ---------------- */
function validarConteudo(c) {
  const e = M.emergencia(c && c.emergencia) || {};
  return V.validar(c, { ambientes: M.catalogo().ambientes, dias_minimos: e.dias_minimos || 0 });
}
function erro(status, msg, extra) { return Object.assign(new Error(msg), { status }, extra || {}); }
function enviarJSON(res, status, obj) {
  const corpo = JSON.stringify(obj);
  res.writeHead(status, Object.assign({ 'Content-Type': TIPOS['.json'], 'Cache-Control': 'no-store' }, CAB_BASE));
  res.end(corpo);
}
function enviarTexto(res, status, txt, tipo) {
  res.writeHead(status, Object.assign({ 'Content-Type': tipo || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, CAB_BASE));
  res.end(txt);
}
function lerCorpo(req) {
  // a Vercel pode já ter lido o corpo (req.body)
  if (req.body !== undefined && req.body !== null && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return Promise.resolve(req.body);
  if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
    const t = req.body.toString('utf8');
    try { return Promise.resolve(t ? JSON.parse(t) : {}); } catch (e) { return Promise.reject(erro(400, __('JSON inválido.'))); }
  }
  return new Promise((ok, falha) => {
    let tam = 0; const partes = [];
    req.on('data', d => { tam += d.length; if (tam > 2 * 1024 * 1024) { falha(erro(413, __('Pedido grande demais.'))); req.destroy(); } else partes.push(d); });
    req.on('end', () => {
      if (!partes.length) return ok({});
      try { ok(JSON.parse(Buffer.concat(partes).toString('utf8'))); } catch (e) { falha(erro(400, __('JSON inválido.'))); }
    });
    req.on('error', falha);
  });
}
/** Pedido feito neste mesmo computador? (nunca no modo online: atrás da Vercel tudo parece «local») */
function ehLocal(req) {
  if (ONLINE || NA_VERCEL) return false;
  const a = (req.socket && req.socket.remoteAddress || '').replace('::ffff:', '');
  return a === '127.0.0.1' || a === '::1';
}
function iguais(a, b) {
  a = Buffer.from(String(a || '')); b = Buffer.from(String(b || ''));
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}
function exigirConstrutor(req) {
  if (ehLocal(req)) return;
  if (CHAVE_CONSTRUTOR && iguais(req.headers['x-chave-construtor'], CHAVE_CONSTRUTOR)) return;
  if (CHAVE_CONSTRUTOR) throw erro(401, __('Escreva a senha do construtor.'), { precisa_chave: true });
  throw erro(403, ONLINE ? __('O construtor está fechado: falta definir CHAVE_CONSTRUTOR no servidor.') : __('O construtor só abre no computador onde o servidor está rodando.'));
}
function exigirChaveEquipe(req, chave, url) {
  const k = req.headers['x-chave'] || url.searchParams.get('k');
  if (!chave || !iguais(k, chave)) throw erro(403, __('Chave da equipe inválida.'));
}
function ipsDaRede() {
  if (ONLINE) return [];
  const out = [];
  Object.values(os.networkInterfaces()).forEach(l => (l || []).forEach(i => {
    if ((i.family === 'IPv4' || i.family === 4) && !i.internal) out.push(i.address);
  }));
  const pref = a => /^192\.168\./.test(a) ? 0 : /^10\./.test(a) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(a) ? 2 : 3;
  return out.sort((a, b) => pref(a) - pref(b));
}
/** Endereço público deste pedido (modo online). */
function origemDe(req) {
  if (URL_PUBLICA) return URL_PUBLICA;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  return proto + '://' + host;
}
function links(slug, meta, req) {
  const codigo = meta && meta.codigo ? '?c=' + meta.codigo : '';
  const k = meta && meta.chave ? meta.chave : '';
  if (ONLINE) {
    const origem = origemDe(req);
    const caminho = origem + '/s/' + slug;
    const sala = DOMINIO ? 'https://' + slug + '.' + DOMINIO : caminho;
    return {
      online: true, origem,
      participante: sala + '/' + codigo, participante_caminho: caminho + '/' + codigo, participante_rede: '',
      mesa: sala + '/mesa#k=' + k, mesa_rede: '', equipe: sala + '/equipe#k=' + k, equipe_rede: ''
    };
  }
  const ips = ipsDaRede();
  const porta = config.porta === 80 ? '' : ':' + config.porta;
  const sub = 'http://' + slug + '.' + DOMINIO + porta;
  const cam = 'http://localhost' + porta + '/s/' + slug;
  const rede = ips.length ? 'http://' + ips[0] + porta + '/s/' + slug : '';
  return {
    online: false,
    participante: sub + '/' + codigo, participante_caminho: cam + '/' + codigo, participante_rede: rede ? rede + '/' + codigo : '',
    mesa: sub + '/mesa#k=' + k, mesa_rede: rede ? rede + '/mesa#k=' + k : '',
    equipe: sub + '/equipe#k=' + k, equipe_rede: rede ? rede + '/equipe#k=' + k : '',
    producao: URL_ONLINE + '/'
  };
}
function infoRede(req) {
  return ONLINE ? { online: true, origem: origemDe(req), ips: [], porta: null, dominio: DOMINIO }
    : { online: false, ips: ipsDaRede(), porta: config.porta, dominio: DOMINIO };
}
function resumoSimulado(c, reg, req) {
  const e = reg ? reg.sala.estado : {};
  const etapa = reg ? S.etapaAtual(reg) : null;
  let situacao = c.status;
  if (c.status === 'publicado' && reg) situacao = e.encerrado_em ? 'encerrado' : (e.etapa > 0 ? 'em andamento' : 'publicado');
  return Object.assign({}, c, {
    situacao, participantes: reg ? reg.sala.participantes.length : 0, etapa: etapa ? etapa.etapa.titulo : '',
    cenarios: reg ? (reg.conteudo.cenarios || []).length : 0, links: links(c.slug, c, req),
    modo: reg && reg.conteudo.formato ? reg.conteudo.formato.modo : 'ao_vivo', dias_virtuais: reg && reg.conteudo.formato ? reg.conteudo.formato.dias_virtuais : 0,
    local: reg ? reg.conteudo.local || '' : ''
  });
}
/** Aplica uma mudança e devolve também a versão nova da sala. */
async function mudar(slug, fn, opcoes) {
  let alvo = null;
  const resultado = await armazem.mutar(slug, g => { alvo = g; return fn(g); }, opcoes);
  return { resultado, versao: alvo ? alvo.sala.estado.versao : 0 };
}
const vistoEm = new Map();
function marcarPresenca(slug, th) {
  const chave = slug + ':' + th;
  const ult = vistoEm.get(chave) || 0;
  if (Date.now() - ult < 30000) return Promise.resolve();
  vistoEm.set(chave, Date.now());
  if (vistoEm.size > 5000) vistoEm.clear();
  return Promise.resolve(armazem.presenca(slug, th)).catch(e => console.warn('[presença]', e.message));
}

/* ---------------- arquivos estáticos ---------------- */
function servirArquivo(res, arq, extra, recurso) {
  fs.readFile(arq, (err, dados) => {
    if (err) { enviarTexto(res, 404, __('Não encontrado.')); return; }
    let corpo = dados;
    if (extra && /\.html$/.test(arq)) corpo = Buffer.from(dados.toString('utf8').replace('<!--SIM-->', extra), 'utf8');
    const cache = recurso && ONLINE ? 'public, max-age=300, s-maxage=86400' : 'no-cache';
    res.writeHead(200, Object.assign({ 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': cache }, CAB_BASE));
    res.end(corpo);
  });
}
/* Vídeo, capa e manual da página inicial: na Vercel são estáticos (vercel-estatico/);
   aqui o servidor entrega os mesmos arquivos, com pedidos parciais (Range) para o vídeo. */
const ESTATICO = path.join(RAIZ, 'vercel-estatico');
function servirMidia(req, res, caminho) {
  const alvo = path.normalize(path.join(ESTATICO, decodeURIComponent(caminho)));
  if (!alvo.startsWith(path.join(ESTATICO, 'midia') + path.sep) && !alvo.startsWith(path.join(ESTATICO, 'manual') + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.stat(alvo, (err, st) => {
    if (err || !st.isFile()) { enviarTexto(res, 404, __('Não encontrado.')); return; }
    const tipo = TIPOS[path.extname(alvo)] || 'application/octet-stream';
    const cab = Object.assign({ 'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Cache-Control': ONLINE ? 'public, max-age=3600' : 'no-cache' }, CAB_BASE);
    const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (r && (r[1] || r[2])) {
      let ini = r[1] ? +r[1] : Math.max(0, st.size - +r[2]), fim = r[1] && r[2] ? Math.min(+r[2], st.size - 1) : st.size - 1;
      if (ini > fim || ini >= st.size) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); res.end(); return; }
      res.writeHead(206, Object.assign(cab, { 'Content-Range': 'bytes ' + ini + '-' + fim + '/' + st.size, 'Content-Length': fim - ini + 1 }));
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(alvo, { start: ini, end: fim }).pipe(res);
      return;
    }
    res.writeHead(200, Object.assign(cab, { 'Content-Length': st.size }));
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(alvo).pipe(res);
  });
}
function servirRecurso(res, rel) {
  if (rel === 'js/validador.js' || rel === 'js/territorio.js') return servirArquivo(res, path.join(RAIZ, 'lib', rel.slice(3)), null, true);
  const alvo = path.normalize(path.join(PUBLICO, rel));
  if (!alvo.startsWith(PUBLICO + path.sep)) { res.writeHead(403); res.end(); return; }
  servirArquivo(res, alvo, null, true);
}

/* ---------------- API do construtor ---------------- */
async function apiConstrutor(req, res, partes) {
  exigirConstrutor(req);
  const metodo = req.method;
  if (partes[0] === 'catalogo' && metodo === 'GET') {
    const itens = await armazem.listarComSala();
    return enviarJSON(res, 200, {
      catalogo: traduzirCatalogo(M.catalogo()), modelos: M.resumos(), regras: M.regras(), simulados: itens.map(x => resumoSimulado(x.c, x.reg, req)), rede: infoRede(req)
    });
  }
  if (partes[0] !== 'simulados') throw erro(404, __('Rota desconhecida.'));
  if (partes.length === 1 && metodo === 'POST') {
    const b = await lerCorpo(req);
    const conteudo = M.criar({ pais: b.pais, emergencia: b.emergencia, ambiente: b.ambiente, localidade: b.localidade, territorio: b.territorio, formato: b.formato, idioma: b.idioma });
    const reg = await armazem.criar(conteudo);
    return enviarJSON(res, 201, { slug: reg.meta.slug });
  }
  const slug = partes[1];
  const reg = await armazem.obter(slug);
  if (!reg) throw erro(404, __('Simulado não encontrado.'));
  const acao = partes[2] || '';
  if (!acao && metodo === 'GET') {
    return enviarJSON(res, 200, {
      meta: Object.assign({}, reg.meta), conteudo: reg.conteudo, links: reg.meta.chave ? links(slug, reg.meta, req) : null,
      validacao: validarConteudo(reg.conteudo), gravacao: armazem.estadoGravacao(slug),
      participantes: reg.sala.participantes.length, etapa: reg.sala.estado.etapa, online: ONLINE
    });
  }
  if (!acao && metodo === 'PUT') {
    const b = await lerCorpo(req);
    const conteudo = M.normalizar(b.conteudo);
    const novo = await armazem.salvarConteudo(slug, conteudo);
    return enviarJSON(res, 200, { ok: true, atualizado_em: novo.meta.atualizado_em, validacao: validarConteudo(conteudo), gravacao: armazem.estadoGravacao(slug) });
  }
  if (acao === 'publicar' && metodo === 'POST') {
    const val = validarConteudo(reg.conteudo);
    if (!val.publicavel) throw erro(422, __('Corrija os ') + val.erros + __(' erros antes de publicar.'));
    const novo = await armazem.publicar(slug);
    return enviarJSON(res, 200, { meta: novo.meta, links: links(slug, novo.meta, req) });
  }
  if (acao === 'territorio' && metodo === 'POST') {
    // reaplica as regras do território ao conteúdo que está no editor (não grava: o editor grava depois)
    const b = await lerCorpo(req);
    const c = M.normalizar(b.conteudo || reg.conteudo);
    M.aplicarTerritorio(c);
    const n = M.normalizar(c);
    return enviarJSON(res, 200, { conteudo: n, validacao: validarConteudo(n) });
  }
  if (acao === 'duplicar' && metodo === 'POST') {
    const copia = M.normalizar(JSON.parse(JSON.stringify(reg.conteudo)));
    copia.titulo = (copia.titulo || '') + __(' (cópia)');
    const novo = await armazem.criar(copia);
    return enviarJSON(res, 201, { slug: novo.meta.slug });
  }
  if (acao === 'nova-aplicacao' && metodo === 'POST') {
    const arquivo = await armazem.arquivarAplicacao(slug);
    return enviarJSON(res, 200, { ok: true, arquivo });
  }
  throw erro(404, __('Rota desconhecida.'));
}

/* ---------------- API da sala ---------------- */
async function apiSala(req, res, slug, partes, url) {
  const acao = partes[0] || '';
  const metodo = req.method;

  /* --- as consultas repetidas (a cada 1–2 s) só leem a versão --- */
  if (acao === 'estado' && metodo === 'GET') {
    const token = String(req.headers['x-token'] || '');
    const th = token ? S.hash(token) : '';
    const q = await armazem.versaoRapida(slug, th);
    if (!q) throw erro(404, __('Simulado não encontrado.'));
    if (q.status === 'rascunho') throw erro(409, __('Este simulado ainda não foi publicado.'));
    if (token && !q.token_ok) throw erro(401, __('Sessão expirada. Entre de novo.'));
    if (token) await marcarPresenca(slug, th);
    const v = +url.searchParams.get('v') || 0;
    if (v && v === q.versao) return enviarJSON(res, 200, { igual: true, versao: v, agora: Date.now() });
    const reg = await armazem.obter(slug);
    const p = token ? S.participantePorToken(reg, token) : null;
    return enviarJSON(res, 200, S.visaoPublica(reg, { participante: p ? p.id : null }));
  }
  if (acao === 'equipe' && metodo === 'GET') {
    const q = await armazem.versaoRapida(slug, '');
    if (!q) throw erro(404, __('Simulado não encontrado.'));
    if (q.status === 'rascunho') throw erro(409, __('Este simulado ainda não foi publicado.'));
    exigirChaveEquipe(req, q.chave, url);
    const v = +url.searchParams.get('v') || 0;
    if (v && v === q.versao) return enviarJSON(res, 200, { igual: true, versao: v, agora: Date.now(), gravacao: armazem.estadoGravacao(slug) });
    const reg = await armazem.obter(slug);
    return enviarJSON(res, 200, Object.assign(S.visaoEquipe(reg, armazem), { links: links(slug, reg.meta, req) }));
  }

  const reg = await armazem.obter(slug);
  if (!reg) throw erro(404, __('Simulado não encontrado.'));
  const publicado = reg.meta.status !== 'rascunho';

  if (acao === 'publico' && metodo === 'GET') {
    const c = reg.conteudo;
    return enviarJSON(res, 200, {
      slug, publicado, titulo: c.titulo, subtitulo: c.subtitulo, local: c.local, pais: c.pais, emergencia: c.emergencia, ambiente: c.ambiente,
      centro: c.centro, grupos: (c.grupos || []).map(g => g.nome).filter(Boolean), funcoes: (c.funcoes_sgi || []).map(f => f.funcao).filter(Boolean),
      encerrado: !!reg.sala.estado.encerrado_em
    });
  }
  if (!publicado) throw erro(409, __('Este simulado ainda não foi publicado.'));

  if (acao === 'entrar' && metodo === 'POST') {
    const b = await lerCorpo(req);
    if (!b.token && !iguais(String(b.codigo || '').trim().toUpperCase(), reg.meta.codigo)) throw erro(403, __('Código da sala incorreto.'));
    if (b.token && !S.participantePorToken(reg, b.token) && !iguais(String(b.codigo || '').trim().toUpperCase(), reg.meta.codigo)) throw erro(403, __('Código da sala incorreto.'));
    const { resultado } = await mudar(slug, g => S.entrar(g, b));
    return enviarJSON(res, 200, resultado);
  }
  if (acao === 'contribuir' && metodo === 'POST') {
    const b = await lerCorpo(req);
    const token = req.headers['x-token'];
    if (!S.participantePorToken(reg, token)) throw erro(401, __('Entre na sala para contribuir.'));
    const { resultado } = await mudar(slug, g => {
      const p = S.participantePorToken(g, token);
      if (!p) throw erro(401, __('Entre na sala para contribuir.'));
      return S.contribuir(g, p, b);
    });
    return enviarJSON(res, 200, { ok: true, contribuicao: resultado });
  }
  if (acao === 'concluir-dia' && metodo === 'POST') {
    const b = await lerCorpo(req);
    const token = req.headers['x-token'];
    if (!S.participantePorToken(reg, token)) throw erro(401, __('Entre na sala.'));
    const { resultado } = await mudar(slug, g => {
      const p = S.participantePorToken(g, token);
      if (!p) throw erro(401, __('Entre na sala.'));
      return S.concluirDia(g, p, b);
    });
    return enviarJSON(res, 200, { ok: true, resultado });
  }
  if (acao === 'apagar-contribuicao' && metodo === 'POST') {
    const b = await lerCorpo(req);
    const token = req.headers['x-token'];
    if (!S.participantePorToken(reg, token)) throw erro(401, __('Entre na sala.'));
    await mudar(slug, g => {
      const p = S.participantePorToken(g, token);
      if (!p) throw erro(401, __('Entre na sala.'));
      return S.apagarContribuicao(g, p, b.id);
    });
    return enviarJSON(res, 200, { ok: true });
  }

  /* --- equipa (exige a chave) --- */
  exigirChaveEquipe(req, reg.meta.chave, url);
  if (metodo === 'POST') {
    const b = await lerCorpo(req);
    let r;
    if (acao === 'controle') r = await mudar(slug, g => S.controlar(g, b));
    else if (acao === 'decisao') r = await mudar(slug, g => S.registrarDecisao(g, b));
    else if (acao === 'avaliar') r = await mudar(slug, g => S.avaliar(g, b));
    else if (acao === 'lacuna') r = await mudar(slug, g => S.registrarLacuna(g, b));
    else if (acao === 'melhoria') r = await mudar(slug, g => S.registrarMelhoria(g, b));
    else if (acao === 'apagar') r = await mudar(slug, g => S.apagarRegistro(g, b.lista, b.id));
    else if (acao === 'nova-aplicacao') {
      const arquivo = await armazem.arquivarAplicacao(slug);
      const q = await armazem.versaoRapida(slug, '');
      r = { resultado: { arquivo }, versao: q ? q.versao : 0 };
    } else throw erro(404, __('Rota desconhecida.'));
    return enviarJSON(res, 200, { ok: true, resultado: r.resultado || null, versao: r.versao });
  }
  throw erro(404, __('Rota desconhecida.'));
}

/* ---------------- páginas da sala ---------------- */
function naoEncontrado(res, slug) {
  res.writeHead(404, Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, CAB_BASE));
  res.end(__('<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><p style="font-family:sans-serif;padding:30px">Simulado <b>') +
    String(slug).replace(/[^a-z0-9]/gi, '') + __('</b> não encontrado.</p>'));
}
async function paginaSala(req, res, slug, resto, url, base) {
  const pagina = { '': 'sala.html', '/': 'sala.html', '/mesa': 'mesa.html', '/equipe': 'equipe.html' }[resto];
  const reg = await armazem.obter(slug);
  if (!reg) return naoEncontrado(res, slug);
  const idioma = I18N_NORMAL((reg.conteudo && reg.conteudo.idioma) || 'pt-BR');
  if (pagina) {
    const injetar = '<script>window.SIM=' + JSON.stringify({ slug, base, dominio: DOMINIO, online: ONLINE, idioma }).replace(/</g, '\\u003c') + ';</script>';
    return servirArquivo(res, path.join(PUBLICO, pagina), injetar);
  }
  if (resto.startsWith('/imprimir/')) {
    const doc = resto.slice('/imprimir/'.length);
    if (!Object.prototype.hasOwnProperty.call(DOCS, doc)) return enviarTexto(res, 404, __('Documento desconhecido.'));
    const k = url.searchParams.get('k');
    const codigo = url.searchParams.get('c');
    const autorizado = (reg.meta.chave && iguais(k, reg.meta.chave)) || ehLocal(req) ||
      (doc === 'participante' && reg.meta.codigo && iguais(String(codigo || '').toUpperCase(), reg.meta.codigo));
    if (!autorizado) return enviarTexto(res, 403, __('Acesso reservado à equipe de gestão.'));
    const lang = url.searchParams.get('lang') || idioma;
    return comIdioma(lang, () => enviarTexto(res, 200, DOCS[doc](Object.assign({}, reg, { conteudo: S.conteudoResolvido(reg.conteudo) })), TIPOS['.html']));
  }
  if (resto === '/excel') {
    const k = url.searchParams.get('k');
    if (!((reg.meta.chave && iguais(k, reg.meta.chave)) || ehLocal(req))) return enviarTexto(res, 403, __('Acesso reservado à equipe de gestão.'));
    const buf = await armazem.exportar(slug);
    const nome = slug + '-' + new Date().toISOString().slice(0, 10) + '.xlsx';
    res.writeHead(200, Object.assign({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="' + nome + '"', 'Cache-Control': 'no-store' }, CAB_BASE));
    res.end(buf);
    return;
  }
  enviarTexto(res, 404, __('Página não encontrada.'));
}

/* ---------------- roteamento ---------------- */
function slugDoHost(host) {
  if (!DOMINIO) return null;
  host = String(host || '').split(':')[0].toLowerCase();
  if (host.endsWith('.' + DOMINIO)) {
    const sub = host.slice(0, -(DOMINIO.length + 1));
    if (/^simulado\d+$/.test(sub)) return sub;
  }
  return null;
}

/** Cada pedido corre no idioma pedido (?lang= ou cabeçalho X-Idioma); documentos e salas usam o do simulado. */
function tratar(req, res) {
  let lang = 'pt-BR';
  try { lang = idiomaDoPedido(req, new URL(req.url, 'http://x')); } catch (e) { /* endereço inválido: o tratamento abaixo responde */ }
  return comIdioma(lang, () => tratarNoIdioma(req, res));
}
async function tratarNoIdioma(req, res) {
  let url, caminho;
  try {
    url = new URL(req.url, 'http://x');
    caminho = decodeURIComponent(url.pathname);
  } catch (e) { return enviarTexto(res, 400, __('Endereço inválido.')); }
  try {
    if (caminho.startsWith('/r/')) return servirRecurso(res, caminho.slice(3));
    if (FALTA_BANCO) {
      const msg = __('Falta ligar o banco de dados: defina DATABASE_URL (ou ligue o Supabase ao projeto na Vercel) e publique de novo.');
      if (caminho.startsWith('/api/')) return enviarJSON(res, 503, { erro: msg });
      return enviarTexto(res, 503, __('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Construtor de Simulados</title>') +
        __('<p style="font-family:sans-serif;max-width:560px;margin:60px auto;padding:0 20px;line-height:1.5"><b>Construtor de Simulados</b><br>') + msg + '</p>', TIPOS['.html']);
    }
    if (caminho === '/favicon.ico') return servirRecurso(res, 'img/favicon.png');
    if (caminho === '/robots.txt') return enviarTexto(res, 200, ONLINE ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nAllow: /\n');
    if (caminho.startsWith('/api/')) {
      await armazem.iniciar();
      const p = caminho.slice(5).split('/').filter(Boolean);
      if (p[0] === 's' && p[1]) return await apiSala(req, res, p[1], p.slice(2), url);
      if (p[0] === 'rede') return enviarJSON(res, 200, infoRede(req));
      if (p[0] === 'catalogo-publico') return enviarJSON(res, 200, traduzirCatalogo(M.catalogo()));
      if (p[0] === 'br' && p[1] === 'ufs') return enviarJSON(res, 200, { fonte: M.brasil().fonte, ufs: M.ufs() });
      if (p[0] === 'br' && p[1] === 'municipios' && p[2]) return enviarJSON(res, 200, { uf: p[2].toUpperCase(), municipios: M.municipios(p[2]) });
      if (p[0] === 'saude') { const t = Date.now(); await armazem.listar(); return enviarJSON(res, 200, { ok: true, online: ONLINE, banco_ms: Date.now() - t }); }
      return await apiConstrutor(req, res, p);
    }
    const slugHost = slugDoHost(req.headers['x-forwarded-host'] || req.headers.host);
    if (slugHost) { await armazem.iniciar(); return await paginaSala(req, res, slugHost, caminho.replace(/\/+$/, ''), url, ''); }
    const m = /^\/s\/(simulado\d+)(\/.*)?$/.exec(caminho);
    if (m) {
      if (!m[2]) { res.writeHead(302, { Location: '/s/' + m[1] + '/' + url.search }); res.end(); return; }
      await armazem.iniciar();
      return await paginaSala(req, res, m[1], m[2].replace(/\/+$/, ''), url, '/s/' + m[1]);
    }
    if (caminho.startsWith('/midia/') || caminho.startsWith('/manual/')) return servirMidia(req, res, caminho);
    if (caminho === '/' || caminho === '/index.html') return servirArquivo(res, path.join(PUBLICO, 'inicio.html'));
    if (caminho === '/manual') return enviarTexto(res, 200, MANUAL.pagina(url.searchParams.get('lang') || req.headers['x-idioma'] || 'pt-BR'), TIPOS['.html']);
    if (caminho === '/construtor' || caminho === '/construtor/') {
      if (!ehLocal(req) && !CHAVE_CONSTRUTOR) return servirArquivo(res, path.join(PUBLICO, 'fora.html'));
      return servirArquivo(res, path.join(PUBLICO, 'construtor.html'));
    }
    enviarTexto(res, 404, __('Página não encontrada.'));
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error('[erro]', e);
    const corpo = { erro: status === 500 ? __('Erro interno no servidor. Tente de novo.') : (e.message || __('Erro.')) };
    if (e.precisa_chave) corpo.precisa_chave = true;
    if (!res.headersSent) enviarJSON(res, status, corpo);
    else try { res.end(); } catch (x) { /* ignora */ }
  }
}

module.exports = { tratar, armazem, config, ipsDaRede, ONLINE, DOMINIO };
