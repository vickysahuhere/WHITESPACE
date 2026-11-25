-- ============================================================================
-- White Collars (WHITESPACE) // Supabase Free-Tier Schema
-- Paste and run this once in your Supabase Dashboard -> SQL Editor -> New Query
-- Works 100% inside Supabase Free Tier (500 MB DB + 200 Realtime peers)
-- ============================================================================

-- 1. Instant Workspace Snapshot Table (Used by Cloud Sync Push/Pull)
create table if not exists public.whitespace_workspaces (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Optional Normalized Tables (If scaling individual row sync)
create table if not exists public.wc_spaces (
  id text primary key,
  workspace_id text not null default 'white-collars-main',
  name text not null,
  slug text not null,
  badge text not null,
  description text default '',
  soul_md text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.wc_documents (
  id text primary key,
  space_id text not null references public.wc_spaces(id) on delete cascade,
  title text not null,
  format text not null default 'txt',
  content text not null default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.wc_tasks (
  id text primary key,
  space_id text not null references public.wc_spaces(id) on delete cascade,
  title text not null,
  spec text default '',
  column_status text not null default 'queued',
  priority text not null default 'P1',
  assigned_to text,
  due_date text,
  due_time text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.wc_bookmarks (
  id text primary key,
  workspace_id text not null default 'white-collars-main',
  name text not null,
  url text not null,
  created_at timestamptz default now()
);

-- 3. Enable Row Level Security (RLS)
alter table public.whitespace_workspaces enable row level security;
alter table public.wc_spaces enable row level security;
alter table public.wc_documents enable row level security;
alter table public.wc_tasks enable row level security;
alter table public.wc_bookmarks enable row level security;

-- Team Anon Key Policy (Replace with auth.uid() checks if enabling Supabase Auth login)
drop policy if exists "Allow workspace sync" on public.whitespace_workspaces;
create policy "Allow workspace sync"
  on public.whitespace_workspaces
  for all
  using (true)
  with check (true);

drop policy if exists "Allow wc_spaces" on public.wc_spaces;
create policy "Allow wc_spaces" on public.wc_spaces for all using (true) with check (true);

drop policy if exists "Allow wc_documents" on public.wc_documents;
create policy "Allow wc_documents" on public.wc_documents for all using (true) with check (true);

drop policy if exists "Allow wc_tasks" on public.wc_tasks;
create policy "Allow wc_tasks" on public.wc_tasks for all using (true) with check (true);

drop policy if exists "Allow wc_bookmarks" on public.wc_bookmarks;
create policy "Allow wc_bookmarks" on public.wc_bookmarks for all using (true) with check (true);

-- 4. Enable Realtime Publication for live cross-device updates
alter publication supabase_realtime add table public.whitespace_workspaces;
