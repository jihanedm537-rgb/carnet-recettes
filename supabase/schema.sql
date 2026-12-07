-- Carnet de recettes : à coller dans Supabase > SQL Editor > New query, puis "Run".

create table if not exists public.recipes (
  id           uuid primary key default gen_random_uuid(),
  slug         text unique not null,
  title        text not null,
  section      text not null default 'Ajoutées',
  tags         text[] not null default '{}',
  times        jsonb not null default '[]',      -- [{ "label": "Prépa", "value": "10 min" }]
  servings     text not null default '',
  level        int  not null default 1 check (level between 1 and 3),
  ingredients  text[] not null default '{}',
  steps        text[] not null default '{}',
  tip          text not null default '',
  photo_url    text,
  source_url   text,                             -- lien du site d'origine
  video_url    text,                             -- lien YouTube / Instagram / TikTok
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index if not exists recipes_section_idx on public.recipes (section);

alter table public.recipes enable row level security;

-- Droits d'accès à l'API (utile si "Grant API access to new tables automatically" est désactivé).
grant usage on schema public to anon, authenticated;
grant select on public.recipes to anon, authenticated;
grant insert, update, delete on public.recipes to authenticated;


-- Tout le monde (même sans compte) peut lire les recettes : le site est public.
drop policy if exists "lecture publique" on public.recipes;
create policy "lecture publique" on public.recipes
  for select using (true);

-- Toute personne avec un compte peut ajouter des recettes.
drop policy if exists "ajout membres" on public.recipes;
create policy "ajout membres" on public.recipes
  for insert to authenticated with check (created_by = auth.uid());

-- Modification / suppression : voir plus bas (rôle admin).

-- Espace de stockage pour les photos ajoutées depuis le site.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

drop policy if exists "photos lecture" on storage.objects;
create policy "photos lecture" on storage.objects
  for select using (bucket_id = 'photos');

drop policy if exists "photos envoi membres" on storage.objects;
create policy "photos envoi membres" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos');

create table if not exists public.shopping_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text          text not null,
  recipe_slug   text,
  recipe_title  text,
  checked       boolean not null default false,
  created_at    timestamptz not null default now()
);

create index if not exists shopping_items_user_idx on public.shopping_items (user_id);

alter table public.shopping_items enable row level security;

grant select, insert, update, delete on public.shopping_items to authenticated;

-- Chaque membre ne voit et ne modifie que sa propre liste.
drop policy if exists "ma liste" on public.shopping_items;
create policy "ma liste" on public.shopping_items
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());


-- Liste des adresses administratrices
create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;
insert into public.admins (email) values ('jihanedomti537@gmail.com') on conflict do nothing;

-- Vrai si la personne connectée est admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- Recettes : chacun modifie les siennes, l'admin modifie tout (y compris le carnet d'origine)
drop policy if exists "modif membres" on public.recipes;
create policy "modif membres" on public.recipes
  for update to authenticated using (created_by = auth.uid() or public.is_admin());

drop policy if exists "suppression membres" on public.recipes;
create policy "suppression membres" on public.recipes
  for delete to authenticated using (created_by = auth.uid() or public.is_admin());

-- Photos : chacun supprime ou remplace les siennes, l'admin tout
drop policy if exists "photos modif" on storage.objects;
create policy "photos modif" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and (owner = auth.uid() or public.is_admin()));
