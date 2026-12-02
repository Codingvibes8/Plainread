-- Plainread schema for Neon Postgres.
-- Stores display-independent content only: imported article text and AI rewrites.
-- No diagnosis, health data or reading analytics are stored.

create extension if not exists pgcrypto;

create table if not exists documents (
  id          uuid primary key default gen_random_uuid(),
  owner       text not null,           -- 'anon:<id>' today, 'user:<id>' later
  title       text not null,
  source_url  text,
  blocks      jsonb not null,          -- [{ type: 'h'|'p'|'li', text, level? }]
  word_count  integer not null check (word_count between 1 and 6000),
  created_at  timestamptz not null default now()
);
create index if not exists documents_owner_idx on documents (owner, created_at desc);

create table if not exists simplifications (
  document_id uuid not null references documents (id) on delete cascade,
  level       text not null check (level in ('lighter', 'simpler', 'summary')),
  parts       jsonb not null,          -- string[]; index-aligned with source blocks, or bullet list for summary
  created_at  timestamptz not null default now(),
  primary key (document_id, level)
);

create table if not exists simplify_usage (
  owner       text not null,
  day         date not null,
  document_id uuid not null references documents (id) on delete cascade,
  primary key (owner, day, document_id)
);
