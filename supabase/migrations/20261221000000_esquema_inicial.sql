create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 120),
  email text not null,
  role text not null default 'musico' check (role in ('musico','admin')),
  status text not null default 'pendente' check (status in ('pendente','aprovado')),
  created_at timestamptz not null default now()
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null check (email = lower(email)),
  role text not null default 'musico' check (role in ('musico','admin')),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  expires_at timestamptz not null default now() + interval '14 days',
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  artist text not null default '',
  composer text not null default '',
  album text not null default '',
  version text not null default '',
  bpm int check (bpm between 1 and 400),
  time_signature text not null default '',
  category text not null default '',
  tags text[] not null default '{}',
  youtube_url text not null default '' check (youtube_url = '' or youtube_url ~* '^https?://'),
  spotify_url text not null default '' check (spotify_url = '' or spotify_url ~* '^https?://'),
  original_key text not null default 'C',
  current_key text,
  capo int not null default 0 check (capo between 0 and 11),
  content text not null default '',
  notes text not null default '',
  views int not null default 0,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.songs (created_by);

create table public.setlists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  date date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.setlist_items (
  id uuid primary key default gen_random_uuid(),
  setlist_id uuid not null references public.setlists on delete cascade,
  song_id uuid not null references public.songs on delete cascade,
  position int not null,
  key text,
  notes text not null default ''
);
create index on public.setlist_items (setlist_id);
create index on public.setlist_items (song_id);

create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  song_id uuid not null references public.songs on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);
create index on public.favorites (song_id);

create table public.settings (
  id int primary key default 1 check (id = 1),
  ministry_name text not null default 'Ministério de Louvor IEN' check (length(trim(ministry_name)) > 0)
);
insert into public.settings default values;

-- Quem é membro aprovado / administrador
create function private.is_member() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and status = 'aprovado') $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and status = 'aprovado' and role = 'admin') $$;
revoke all on function private.is_member(), private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_member(), private.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.songs enable row level security;
alter table public.setlists enable row level security;
alter table public.setlist_items enable row level security;
alter table public.favorites enable row level security;
alter table public.settings enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.settings to authenticated;
grant update (name) on public.profiles to authenticated;
grant update (ministry_name) on public.settings to authenticated;
grant select, insert, delete on public.invites, public.favorites to authenticated;
grant select, insert, update, delete on public.songs, public.setlists, public.setlist_items to authenticated;
grant all on all tables in schema public to service_role;

create policy "ver perfis" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select private.is_admin()));
create policy "editar proprio nome" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "admin ve convites" on public.invites for select to authenticated using ((select private.is_admin()));
create policy "admin cria convites" on public.invites for insert to authenticated with check ((select private.is_admin()));
create policy "admin apaga convites" on public.invites for delete to authenticated using ((select private.is_admin()));

create policy "membros veem" on public.songs for select to authenticated using ((select private.is_member()));
create policy "admin cria" on public.songs for insert to authenticated with check ((select private.is_admin()));
create policy "admin edita" on public.songs for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin apaga" on public.songs for delete to authenticated using ((select private.is_admin()));

create policy "membros veem" on public.setlists for select to authenticated using ((select private.is_member()));
create policy "admin cria" on public.setlists for insert to authenticated with check ((select private.is_admin()));
create policy "admin edita" on public.setlists for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin apaga" on public.setlists for delete to authenticated using ((select private.is_admin()));

create policy "membros veem" on public.setlist_items for select to authenticated using ((select private.is_member()));
create policy "admin cria" on public.setlist_items for insert to authenticated with check ((select private.is_admin()));
create policy "admin edita" on public.setlist_items for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin apaga" on public.setlist_items for delete to authenticated using ((select private.is_admin()));

create policy "ver proprios" on public.favorites for select to authenticated using (user_id = (select auth.uid()) and (select private.is_member()));
create policy "criar proprios" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()) and (select private.is_member()));
create policy "apagar proprios" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

create policy "membros veem" on public.settings for select to authenticated using ((select private.is_member()));
create policy "admin edita" on public.settings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create function private.touch() returns trigger language plpgsql set search_path = '' as
$$ begin
  if new.views is not distinct from old.views then new.updated_at = now(); end if;
  return new;
end $$;
create trigger songs_touch before update on public.songs for each row execute function private.touch();

-- Aprovar integrante / trocar perfil (só admin, nunca a si mesmo)
create function public.set_member(member uuid, new_role text, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Apenas administradores'; end if;
  if member = auth.uid() then raise exception 'Você não pode alterar o próprio perfil'; end if;
  update public.profiles set role = new_role, status = new_status where id = member;
end $$;

create function public.count_view(song uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_member() then update public.songs set views = views + 1 where id = song; end if;
end $$;

-- Salva o setlist e suas músicas de uma vez (respeita as regras de acesso de quem chama)
create function public.save_setlist(sid uuid, s_name text, s_date date, s_notes text, items jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare rid uuid;
begin
  if not private.is_admin() then raise exception 'Apenas administradores'; end if;
  if sid is null then
    insert into public.setlists (name, date, notes) values (s_name, s_date, coalesce(s_notes,'')) returning id into rid;
  else
    update public.setlists set name = s_name, date = s_date, notes = coalesce(s_notes,'') where id = sid returning id into rid;
    if rid is null then raise exception 'Setlist não encontrado'; end if;
    delete from public.setlist_items where setlist_id = rid;
  end if;
  insert into public.setlist_items (setlist_id, song_id, position, key, notes)
  select rid, (i.v->>'song_id')::uuid, i.n, i.v->>'key', coalesce(i.v->>'notes','')
  from jsonb_array_elements(items) with ordinality as i(v, n);
  return rid;
end $$;

revoke all on function public.set_member(uuid,text,text), public.count_view(uuid), public.save_setlist(uuid,text,date,text,jsonb) from public, anon;
grant execute on function public.set_member(uuid,text,text), public.count_view(uuid), public.save_setlist(uuid,text,date,text,jsonb) to authenticated;
