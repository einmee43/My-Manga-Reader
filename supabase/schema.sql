-- ============================================================
-- KuroShelf Personal Manga Reader — Supabase Postgres Schema
-- Run this entire script in: Supabase Dashboard -> SQL Editor
-- ============================================================

create extension if not exists "pgcrypto";

-- Enums (idempotent)
do $$ begin
  create type series_status as enum ('ongoing', 'completed', 'hiatus');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type read_mode as enum ('vertical', 'paged_rtl', 'paged_ltr');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type glossary_category as enum ('character', 'term', 'pronoun', 'place');
exception when duplicate_object then null;
end $$;

-- Shared updated_at trigger
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Series table
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  title text not null,
  alt_title text not null default '',
  description text not null default '',
  tags text[] not null default '{}',
  status series_status not null default 'ongoing',
  default_read_mode read_mode not null default 'paged_rtl',
  drive_folder_id text not null unique,
  cover_drive_id text,
  cover_accent text not null default '#f05252',
  cover_kanji text not null default '漫画',
  cover_badge text not null default 'MANGA',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_series_updated_at on public.series;
create trigger trg_series_updated_at
  before update on public.series
  for each row execute function public.handle_updated_at();

create index if not exists idx_series_owner_id on public.series(owner_id);

-- 2. Chapters table
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  series_id uuid not null references public.series(id) on delete cascade,
  chapter_number numeric(10,2) not null,
  title text not null default '',
  drive_folder_id text not null unique,
  is_draft boolean not null default false,
  is_read boolean not null default false,
  page_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(series_id, chapter_number)
);

drop trigger if exists trg_chapters_updated_at on public.chapters;
create trigger trg_chapters_updated_at
  before update on public.chapters
  for each row execute function public.handle_updated_at();

create index if not exists idx_chapters_series_id on public.chapters(series_id);

-- 3. Pages table
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  page_order integer not null,
  file_name text not null,
  drive_file_id text not null unique,
  raw_drive_file_id text,
  mime_type text not null default 'image/webp',
  width integer,
  height integer,
  file_size_bytes bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_pages_updated_at on public.pages;
create trigger trg_pages_updated_at
  before update on public.pages
  for each row execute function public.handle_updated_at();

create index if not exists idx_pages_chapter_order on public.pages(chapter_id, page_order);

-- 4. Reading progress table (1 row per user per series)
create table if not exists public.reading_progress (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  series_id uuid not null references public.series(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  page_number integer not null default 1,
  scroll_ratio double precision not null default 0,
  updated_at timestamptz not null default now(),
  unique(owner_id, series_id)
);

drop trigger if exists trg_progress_updated_at on public.reading_progress;
create trigger trg_progress_updated_at
  before update on public.reading_progress
  for each row execute function public.handle_updated_at();

-- 5. Glossary terms table (for translators)
create table if not exists public.glossary_terms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  series_id uuid not null references public.series(id) on delete cascade,
  original text not null,
  thai text not null,
  category glossary_category not null default 'term',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_glossary_updated_at on public.glossary_terms;
create trigger trg_glossary_updated_at
  before update on public.glossary_terms
  for each row execute function public.handle_updated_at();

create index if not exists idx_glossary_series_id on public.glossary_terms(series_id);

-- ============================================================
-- Row Level Security (RLS) — Private Single-Owner Policies
-- ============================================================
alter table public.series enable row level security;
alter table public.chapters enable row level security;
alter table public.pages enable row level security;
alter table public.reading_progress enable row level security;
alter table public.glossary_terms enable row level security;

drop policy if exists "series_owner_all" on public.series;
create policy "series_owner_all" on public.series
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "chapters_owner_all" on public.chapters;
create policy "chapters_owner_all" on public.chapters
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "pages_owner_all" on public.pages;
create policy "pages_owner_all" on public.pages
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "progress_owner_all" on public.reading_progress;
create policy "progress_owner_all" on public.reading_progress
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "glossary_owner_all" on public.glossary_terms;
create policy "glossary_owner_all" on public.glossary_terms
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
