-- Comptes ouverts à tous + rôle admin. À lancer dans Supabase > SQL Editor (déjà inclus dans schema.sql).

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
