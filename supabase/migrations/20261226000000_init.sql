-- Ael (RingkasAI): skema awal, aturan akses (RLS), kuota, dan penyimpanan file.
-- Jalankan sekali di Supabase: Dashboard > SQL Editor, atau `supabase db push`.

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Tamu' check (char_length(display_name) between 1 and 80),
  plan text not null default 'free' check (plan in ('free', 'pro')),
  output_language text not null default 'id' check (output_language in ('id', 'en', 'source')),
  created_at timestamptz not null default now()
);

create table public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index folders_user_name_key on public.folders (user_id, lower(name));

create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  folder_id uuid,
  title text not null default 'Ringkasan baru' check (char_length(title) between 1 and 160),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  starred boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- Kunci gabungan: folder yang dirujuk pasti milik pengguna yang sama.
  foreign key (folder_id, user_id) references public.folders (id, user_id) on delete set null (folder_id)
);
create index chat_sessions_user_updated_idx on public.chat_sessions (user_id, updated_at desc);
create index chat_sessions_folder_idx on public.chat_sessions (folder_id);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Kosong selama sumber masih berupa lampiran yang belum dikirim.
  session_id uuid,
  kind text not null check (kind in ('text', 'file', 'link', 'youtube', 'audio')),
  name text not null check (char_length(name) between 1 and 255),
  url text,
  mime text,
  size_bytes bigint,
  storage_path text,
  truncated boolean not null default false,
  content text not null,
  char_count integer generated always as (char_length(content)) stored,
  excerpt text generated always as (left(content, 280)) stored,
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.chat_sessions (id, user_id) on delete cascade
);
create index sources_session_idx on public.sources (session_id);
create index sources_user_created_idx on public.sources (user_id, created_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  mode text not null check (mode in ('bullets', 'tldr', 'actions', 'eli5', 'chat')),
  content text not null default '',
  source_ids uuid[] not null default '{}',
  status text not null default 'done' check (status in ('done', 'stopped')),
  created_at timestamptz not null default clock_timestamp(),
  unique (id, user_id),
  foreign key (session_id, user_id) references public.chat_sessions (id, user_id) on delete cascade
);
create index messages_session_created_idx on public.messages (session_id, created_at);

create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  message_id uuid,
  content text not null check (char_length(content) between 1 and 500),
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.chat_sessions (id, user_id) on delete cascade,
  foreign key (message_id, user_id) references public.messages (id, user_id) on delete set null (message_id)
);
create index action_items_user_idx on public.action_items (user_id, done, created_at desc);
create index action_items_session_idx on public.action_items (session_id);
create index action_items_message_idx on public.action_items (message_id);

create table public.summary_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index summary_usage_user_created_idx on public.summary_usage (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Hak akses dan RLS
-- ---------------------------------------------------------------------------

revoke all on
  public.profiles, public.folders, public.chat_sessions, public.sources,
  public.messages, public.action_items, public.summary_usage
from anon, authenticated;

grant usage on schema public to authenticated;
grant select on public.profiles, public.summary_usage to authenticated;
-- Kolom `plan` sengaja tidak diberikan: pengguna tidak boleh menaikkan paketnya sendiri.
grant update (display_name, output_language) on public.profiles to authenticated;
grant select, insert, update, delete on
  public.folders, public.chat_sessions, public.sources, public.messages, public.action_items
to authenticated;

alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.sources enable row level security;
alter table public.messages enable row level security;
alter table public.action_items enable row level security;
alter table public.summary_usage enable row level security;

create policy "profil sendiri: baca" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profil sendiri: ubah" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "pemakaian sendiri: baca" on public.summary_usage
  for select to authenticated using (user_id = (select auth.uid()));

create policy "folder sendiri" on public.folders
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "sesi sendiri" on public.chat_sessions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "sumber sendiri" on public.sources
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "pesan sendiri" on public.messages
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "tugas sendiri" on public.action_items
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Trigger
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      'Tamu'
    ), 80)
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Akun yang sudah ada sebelum migrasi ini dijalankan tidak melewati trigger di atas.
insert into public.profiles (id, display_name)
select id, left(coalesce(
  nullif(trim(raw_user_meta_data ->> 'full_name'), ''),
  nullif(trim(raw_user_meta_data ->> 'name'), ''),
  'Tamu'
), 80)
from auth.users
on conflict (id) do nothing;

create function public.touch_chat_session()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.chat_sessions set updated_at = now() where id = new.session_id;
  return new;
end;
$$;

create trigger on_message_created
  after insert on public.messages
  for each row execute function public.touch_chat_session();

-- ---------------------------------------------------------------------------
-- Kuota: paket free 5 ringkasan per hari (hari dihitung menurut WIB)
-- ---------------------------------------------------------------------------

create function public.summary_quota()
returns json
language sql
stable
set search_path = ''
as $$
  select json_build_object(
    'plan', p.plan,
    'used', (
      select count(*) from public.summary_usage u
      where u.user_id = p.id
        and u.created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
    ),
    'limit', case when p.plan = 'pro' then null else 5 end,
    'max_bytes', case when p.plan = 'pro' then 52428800 else 5242880 end
  )
  from public.profiles p
  where p.id = (select auth.uid());
$$;

-- Mencatat satu ringkasan. Baris profil dikunci supaya dua permintaan yang
-- datang bersamaan tidak bisa sama-sama memakai jatah terakhir.
create function public.consume_summary_quota()
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_plan text;
  v_used integer;
begin
  select plan into v_plan from public.profiles where id = v_user for update;
  if v_plan is null then
    return json_build_object('allowed', false, 'used', 0, 'limit', 0);
  end if;

  select count(*) into v_used from public.summary_usage
  where user_id = v_user
    and created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';

  if v_plan = 'free' and v_used >= 5 then
    return json_build_object('allowed', false, 'used', v_used, 'limit', 5);
  end if;

  insert into public.summary_usage (user_id) values (v_user);
  return json_build_object(
    'allowed', true,
    'used', v_used + 1,
    'limit', case when v_plan = 'pro' then null else 5 end
  );
end;
$$;

revoke execute on function public.summary_quota() from public, anon;
revoke execute on function public.consume_summary_quota() from public, anon;
grant execute on function public.summary_quota() to authenticated;
grant execute on function public.consume_summary_quota() to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: bucket privat, setiap pengguna hanya di folder dengan id-nya sendiri
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sources', 'sources', false, 52428800,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'audio/*'
  ]
)
on conflict (id) do nothing;

create policy "sources: baca milik sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'sources' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "sources: unggah milik sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'sources' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "sources: hapus milik sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'sources' and (storage.foldername(name))[1] = (select auth.uid())::text);
