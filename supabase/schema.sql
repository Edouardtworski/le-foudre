-- Le Foudre : la cave, les alertes et les relevés en magasin de chaque compte.
-- À coller une fois dans Supabase > SQL Editor > Run.
-- Installé le 01/01/2027 sur le projet « le-foudre » (organisation gratuite « Le Foudre », serveurs en Irlande).

create table if not exists public.cave_items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  col        text        not null check (col in ('cave', 'envies', 'magasin')),
  id         text        not null check (char_length(id) between 1 and 120),
  body       jsonb       not null check (pg_column_size(body) < 300000),
  updated_at timestamptz not null default now(),
  primary key (user_id, col, id)
);

alter table public.cave_items enable row level security;

-- chacun ne voit et ne change que ses propres lignes
drop policy if exists "lire ses lignes"      on public.cave_items;
drop policy if exists "ajouter ses lignes"   on public.cave_items;
drop policy if exists "modifier ses lignes"  on public.cave_items;
drop policy if exists "supprimer ses lignes" on public.cave_items;
create policy "lire ses lignes"      on public.cave_items for select to authenticated using (auth.uid() = user_id);
create policy "ajouter ses lignes"   on public.cave_items for insert to authenticated with check (auth.uid() = user_id);
create policy "modifier ses lignes"  on public.cave_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supprimer ses lignes" on public.cave_items for delete to authenticated using (auth.uid() = user_id);

revoke all on public.cave_items from anon, authenticated;
grant select, insert, update, delete on public.cave_items to authenticated;

-- garde-fou : 5 000 lignes au plus par compte
create or replace function public.cave_items_plafond() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.cave_items where user_id = new.user_id) >= 5000 then
    raise exception 'Trop de lignes pour ce compte';
  end if;
  return new;
end $$;
drop trigger if exists cave_items_plafond on public.cave_items;
create trigger cave_items_plafond before insert on public.cave_items for each row execute function public.cave_items_plafond();

-- « Supprimer mon compte et mes données » : efface le compte de la personne connectée (ses lignes partent avec lui)
create or replace function public.supprimer_mon_compte() returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Personne n''est connecté'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
