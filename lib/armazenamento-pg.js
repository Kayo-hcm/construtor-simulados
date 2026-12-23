/* ==========================================================================
   CONSTRUTOR DE SIMULADOS — armazenamento em PostgreSQL (Supabase).

   Usado quando existe a variável DATABASE_URL (versão online, na Vercel).
   Tem as mesmas funções do armazenamento em planilhas, mas todas devolvem
   promessas, e cada mudança é uma transação com a linha do simulado
   bloqueada (SELECT … FOR UPDATE): vários servidores podem atender a mesma
   sala ao mesmo tempo sem perder contribuições.

   Esquema «construtor» (criado sozinho no primeiro acesso; ver supabase/esquema.sql):
     construtor.simulados   uma linha por simulado; «registro» guarda o banco
                            do simulado inteiro (as mesmas abas da planilha)
     construtor.presenca    quem está com a sala aberta (não mexe na versão)
     construtor.aplicacoes  aplicações anteriores guardadas por «nova aplicação»
   O esquema não fica exposto na API pública do Supabase e tem RLS ligado.
   ========================================================================== */
'use strict';
const { __ } = require('./idioma');
const X = require('./xlsx');
const E = require('./esquema');
const { agoraISO, aleatorio, completar, salaVazia, ALFABETO_CODIGO } = require('./armazenamento');

const SLUG = /^simulado\d+$/;

const ESQUEMA = `
create schema if not exists construtor;
create table if not exists construtor.simulados (
  slug          text primary key,
  n             integer not null unique,
  status        text not null default 'rascunho',
  titulo        text not null default '',
  pais          text not null default '',
  emergencia    text not null default '',
  ambiente      text not null default '',
  codigo        text not null default '',
  chave         text not null default '',
  versao        integer not null default 1,
  registro      jsonb not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create table if not exists construtor.presenca (
  slug       text not null references construtor.simulados(slug) on delete cascade,
  token_hash text not null,
  visto_em   timestamptz not null default now(),
  primary key (slug, token_hash)
);
create table if not exists construtor.aplicacoes (
  id        bigserial primary key,
  slug      text not null references construtor.simulados(slug) on delete cascade,
  arquivo   text not null,
  registro  jsonb not null,
  criado_em timestamptz not null default now()
);
alter table construtor.simulados  enable row level security;
alter table construtor.presenca   enable row level security;
alter table construtor.aplicacoes enable row level security;

-- vistas para consultar no painel do Supabase (filtrar por slug = 'simuladoN')
create or replace view construtor.v_participantes as
  select s.slug, p->>'nome' as nome, p->>'instituicao' as instituicao, p->>'grupo' as grupo, p->>'funcao' as funcao,
         (p->>'entrou_em')::timestamptz as entrou_em
  from construtor.simulados s, jsonb_array_elements(s.registro->'sala'->'participantes') p;
create or replace view construtor.v_contribuicoes as
  select s.slug, k->>'cenario' as cenario, (k->>'pergunta')::int as pergunta, k->>'nome' as nome, k->>'grupo' as grupo,
         k->>'texto' as texto, (k->>'criado_em')::timestamptz as criado_em
  from construtor.simulados s, jsonb_array_elements(s.registro->'sala'->'contribuicoes') k;
create or replace view construtor.v_avaliacao as
  select s.slug, a->>'cenario' as cenario, (a->>'item')::int as item, a->>'descricao' as descricao, a->>'nota' as nota, a->>'observacao' as observacao
  from construtor.simulados s, jsonb_array_elements(s.registro->'sala'->'avaliacao') a;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema construtor from anon, authenticated;
    revoke usage on schema construtor from anon, authenticated;
  end if;
end $$;
`;

function erro(status, msg) { return Object.assign(new Error(msg), { status }); }

/** Tira sslmode/ssl da URL: a configuração de TLS fica no objeto «ssl» (o Supabase usa certificado próprio). */
function prepararConexao(url) {
  const u = new URL(url);
  const modo = (u.searchParams.get('sslmode') || '').toLowerCase();
  ['sslmode', 'ssl', 'supa', 'pgbouncer'].forEach(k => u.searchParams.delete(k));
  const local = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/.test(u.hostname);
  let ssl = false;
  if (modo !== 'disable' && !(local && !modo)) {
    ssl = process.env.PG_CA ? { ca: process.env.PG_CA.replace(/\\n/g, '\n'), rejectUnauthorized: true } : { rejectUnauthorized: false };
  }
  return { connectionString: u.toString(), ssl };
}

/** Colunas que acompanham o registro (para listar e responder depressa). */
function colunas(reg) {
  const c = reg.conteudo || {}, m = reg.meta;
  return [m.status || 'rascunho', c.titulo || '', c.pais || '', c.emergencia || '', c.ambiente || '', m.codigo || '', m.chave || '', reg.sala.estado.versao || 1];
}

class ArmazemPG {
  constructor(url) {
    this.url = url;
    this.pasta = 'PostgreSQL (' + new URL(url).hostname + ')';
    this.pool = null;
    this.pronto = null;
  }

  iniciar() {
    if (!this.pronto) this.pronto = this._iniciar().catch(e => { this.pronto = null; throw e; });
    return this.pronto;
  }
  async _iniciar() {
    const { Pool } = require('pg');
    this.pool = new Pool(Object.assign(prepararConexao(this.url), {
      max: +process.env.PG_MAX || 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000, application_name: 'construtor-simulados'
    }));
    this.pool.on('error', e => console.warn('[pg] ligação perdida:', e.message));
    const r = await this.pool.query("select to_regclass('construtor.simulados') is not null as existe, to_regclass('construtor.v_avaliacao') is not null as vistas");
    if (r.rows[0].existe && r.rows[0].vistas) return;
    const cli = await this.pool.connect();
    try {
      await cli.query('begin');
      await cli.query("select pg_advisory_xact_lock(hashtext('construtor-simulados-esquema'))");
      await cli.query(ESQUEMA);
      await cli.query('commit');
    } catch (e) { await cli.query('rollback').catch(() => {}); throw e; } finally { cli.release(); }
  }
  async fechar() { if (this.pool) await this.pool.end(); }

  /* ---------------- leitura ---------------- */
  async listar() {
    const r = await this.pool.query('select n, slug, titulo, pais, emergencia, ambiente, status, codigo, chave, registro->\'meta\' as meta from construtor.simulados order by n');
    return r.rows.map(l => ({
      n: l.n, slug: l.slug, titulo: l.titulo, pais: l.pais, emergencia: l.emergencia, ambiente: l.ambiente, status: l.status,
      codigo: l.codigo, chave: l.chave, criado_em: (l.meta || {}).criado_em || '', atualizado_em: (l.meta || {}).atualizado_em || '',
      publicado_em: (l.meta || {}).publicado_em || '', arquivo: 'construtor.simulados · ' + l.slug
    }));
  }
  /** Catálogo + um registro «leve» de cada simulado (conteúdo, estado da sala e nº de participantes). */
  async listarComSala() {
    const r = await this.pool.query(`select n, slug, titulo, pais, emergencia, ambiente, status, codigo, chave,
      registro->'meta' as meta, registro->'conteudo' as conteudo, registro->'sala'->'estado' as estado,
      coalesce(jsonb_array_length(registro->'sala'->'participantes'), 0) as np
      from construtor.simulados order by n`);
    return r.rows.map(l => {
      const meta = l.meta || {};
      const c = {
        n: l.n, slug: l.slug, titulo: l.titulo, pais: l.pais, emergencia: l.emergencia, ambiente: l.ambiente, status: l.status,
        codigo: l.codigo, chave: l.chave, criado_em: meta.criado_em || '', atualizado_em: meta.atualizado_em || '', publicado_em: meta.publicado_em || '',
        arquivo: 'construtor.simulados · ' + l.slug
      };
      const reg = completar({ meta, conteudo: l.conteudo || {}, sala: { estado: l.estado || {}, participantes: new Array(l.np).fill(null) } }, l.slug);
      return { c, reg };
    });
  }

  async obter(slug) {
    if (!SLUG.test(slug || '')) return null;
    const r = await this.pool.query(`select registro,
      (select coalesce(jsonb_object_agg(token_hash, visto_em), '{}'::jsonb) from construtor.presenca where slug = $1) as presenca
      from construtor.simulados where slug = $1`, [slug]);
    if (!r.rows.length) return null;
    const reg = completar(r.rows[0].registro, slug);
    const pres = r.rows[0].presenca || {};
    reg.sala.participantes.forEach(p => {
      const v = pres[p.token_hash];
      if (v && (!p.ultimo_acesso || new Date(v) > new Date(p.ultimo_acesso))) p.ultimo_acesso = new Date(v).toISOString();
    });
    return reg;
  }

  async versaoRapida(slug, tokenHash) {
    if (!SLUG.test(slug || '')) return null;
    const r = await this.pool.query(`select versao, status, chave, codigo,
      ($2::text <> '' and registro->'sala'->'participantes' @> jsonb_build_array(jsonb_build_object('token_hash', $2::text))) as token_ok
      from construtor.simulados where slug = $1`, [slug, tokenHash || '']);
    return r.rows[0] || null;
  }

  async presenca(slug, tokenHash) {
    await this.pool.query(`insert into construtor.presenca (slug, token_hash, visto_em) values ($1, $2, now())
      on conflict (slug, token_hash) do update set visto_em = excluded.visto_em`, [slug, tokenHash]);
  }

  /* ---------------- escrita ---------------- */
  /** Abre uma transação com o simulado bloqueado, aplica fn(reg) e grava. */
  async _transacao(slug, fn) {
    if (!SLUG.test(slug || '')) throw erro(404, __('Simulado não encontrado.'));
    const cli = await this.pool.connect();
    try {
      // o slug já foi validado (simuladoN), por isso pode ir no texto e poupar uma ida ao banco
      const res = await cli.query("begin; select registro from construtor.simulados where slug = '" + slug + "' for update");
      const linhas = res[1].rows;
      if (!linhas.length) throw erro(404, __('Simulado não encontrado.'));
      const reg = completar(linhas[0].registro, slug);
      const out = await fn(reg, cli);
      await cli.query(`update construtor.simulados set registro = $2, status = $3, titulo = $4, pais = $5, emergencia = $6, ambiente = $7,
        codigo = $8, chave = $9, versao = $10, atualizado_em = now() where slug = $1`, [slug, JSON.stringify(reg)].concat(colunas(reg)));
      await cli.query('commit');
      return { reg, out };
    } catch (e) {
      await cli.query('rollback').catch(() => {});
      throw e;
    } finally { cli.release(); }
  }

  async criar(conteudo) {
    const agora = agoraISO();
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const r = await this.pool.query('select coalesce(max(n), 0) + 1 as n from construtor.simulados');
      const n = r.rows[0].n, slug = 'simulado' + n;
      const reg = {
        meta: { slug, n, status: 'rascunho', codigo: '', chave: '', criado_em: agora, atualizado_em: agora, publicado_em: '' },
        conteudo, sala: salaVazia(1)
      };
      reg.sala.eventos.push({ quando: agora, quem: 'construtor', evento: 'criado', detalhe: (conteudo.modelo || '') + ' · ' + (conteudo.pais || '') });
      try {
        await this.pool.query(`insert into construtor.simulados (slug, n, registro, status, titulo, pais, emergencia, ambiente, codigo, chave, versao)
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`, [slug, n, JSON.stringify(reg)].concat(colunas(reg)));
        return reg;
      } catch (e) { if (e.code !== '23505') throw e; /* outro simulado ficou com o número: tenta o seguinte */ }
    }
    throw erro(503, __('Não foi possível numerar o novo simulado. Tente de novo.'));
  }

  async salvarConteudo(slug, conteudo) {
    const { reg } = await this._transacao(slug, g => {
      g.conteudo = conteudo;
      g.meta.atualizado_em = agoraISO();
      g.sala.estado.versao = (g.sala.estado.versao || 1) + 1;
    });
    return reg;
  }

  async publicar(slug) {
    const { reg } = await this._transacao(slug, g => {
      const m = g.meta;
      if (!m.codigo) m.codigo = aleatorio(5, ALFABETO_CODIGO);
      if (!m.chave) m.chave = aleatorio(20, ALFABETO_CODIGO.toLowerCase());
      if (m.status === 'rascunho') { m.status = 'publicado'; m.publicado_em = agoraISO(); }
      m.atualizado_em = agoraISO();
      g.sala.estado.versao = (g.sala.estado.versao || 1) + 1;
      g.sala.eventos.push({ quando: agoraISO(), quem: 'construtor', evento: 'publicado', detalhe: 'código ' + m.codigo });
    });
    return reg;
  }

  /** Igual ao das planilhas: fn(reg) devolve o resultado; a versão sobe. */
  async mutar(slug, fn, opcoes) {
    const { reg, out } = await this._transacao(slug, g => {
      const r = fn(g);
      if (!(opcoes && opcoes.semVersao)) g.sala.estado.versao = (g.sala.estado.versao || 1) + 1;
      g.meta.atualizado_em = agoraISO();
      return r;
    });
    return out;
  }

  async arquivarAplicacao(slug) {
    const carimbo = agoraISO().slice(0, 16).replace(/[-:T]/g, '');
    const nome = slug + '-aplicacao-' + carimbo;
    await this._transacao(slug, async (g, cli) => {
      const copia = JSON.parse(JSON.stringify(g));
      delete copia.meta.chave;
      copia.sala.participantes.forEach(p => { delete p.token_hash; });
      await cli.query('insert into construtor.aplicacoes (slug, arquivo, registro) values ($1, $2, $3)', [slug, nome, JSON.stringify(copia)]);
      await cli.query('delete from construtor.presenca where slug = $1', [slug]);
      const versao = (g.sala.estado.versao || 1) + 1;
      g.sala = salaVazia(versao);
      g.sala.eventos.push({ quando: agoraISO(), quem: 'equipa', evento: 'nova aplicação', detalhe: 'anterior guardada em construtor.aplicacoes (' + nome + ')' });
      g.meta.atualizado_em = agoraISO();
    });
    return nome;
  }

  async exportar(slug) {
    const reg = await this.obter(slug);
    return X.escrever(E.paraAbas(reg, { copia: true }));
  }

  estadoGravacao() { return { pendente: false, erro: '' }; }
  descarregar() { /* nada pendente: cada mudança já foi gravada */ }
}

module.exports = { ArmazemPG, ESQUEMA, prepararConexao };
