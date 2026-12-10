-- Les carnets de Souad : schéma initial
-- À exécuter dans Supabase > SQL Editor.
-- Les recettes publiées sont visibles par tous ; les écritures sont réservées à l'admin.
-- Le rôle admin est attribué manuellement par la propriétaire via SQL.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  country text not null check (country in ('Maroc','Italie','France','Espagne','Algérie','Tunisie','Turquie','Autre pays')),
  category text not null check (category in ('Sucrée','Salée')),
  description text not null,
  preparation_time text,
  image_url text,
  ingredients jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.recipes enable row level security;

-- Un membre peut lire son profil. Les utilisateurs ne peuvent pas s'auto-attribuer admin.
create policy "profile_read_own"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "profile_update_own_name"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()) and is_admin = false);

-- Catalogue public en lecture seule.
create policy "published_recipes_public_read"
on public.recipes for select
to anon, authenticated
using (is_published = true);

-- Seuls les comptes marqués administrateurs peuvent créer, modifier ou supprimer.
create policy "admin_insert_recipes"
on public.recipes for insert
to authenticated
with check (
  exists (select 1 from public.profiles p
          where p.id = (select auth.uid()) and p.is_admin = true)
);

create policy "admin_update_recipes"
on public.recipes for update
to authenticated
using (exists (select 1 from public.profiles p
               where p.id = (select auth.uid()) and p.is_admin = true))
with check (exists (select 1 from public.profiles p
                    where p.id = (select auth.uid()) and p.is_admin = true));

create policy "admin_delete_recipes"
on public.recipes for delete
to authenticated
using (exists (select 1 from public.profiles p
               where p.id = (select auth.uid()) and p.is_admin = true));

-- Création automatique d'un profil à l'inscription.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Après ta première inscription, retrouve ton UUID dans Authentication > Users,
-- puis exécute : update public.profiles set is_admin = true where id = 'TON-UUID';
