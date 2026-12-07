-- Liste de courses : à lancer une fois dans Supabase > SQL Editor (déjà inclus dans schema.sql).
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
