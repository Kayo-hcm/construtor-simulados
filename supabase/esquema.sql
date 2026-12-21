-- Construtor de Simulados · esquema do banco (Supabase / PostgreSQL)
-- O servidor cria isto sozinho no primeiro acesso; este arquivo serve para conferir ou criar à mão
-- (Supabase → SQL Editor → colar → Run).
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
