-- ========================================
-- Trigger pour auto-créer utilisateurs après auth.users
-- ========================================
-- Ce script crée automatiquement une ligne dans fitness_qa.utilisateurs
-- dès qu'un nouvel utilisateur est créé dans auth.users (via signUp)

-- 1) Créer le schéma fitness_qa s'il n'existe pas
create schema if not exists fitness_qa;

-- 2) Créer la table fitness_qa.utilisateurs si elle n'existe pas
-- (Ajustez les colonnes selon votre schéma exact - adaptez les noms de colonnes si nécessaire)
create table if not exists fitness_qa.utilisateurs (
  id uuid primary key references auth.users(id) on delete cascade,
  nom_complet text,
  role text check (role in ('administrateur','expert','demandeur')) default 'demandeur',
  bio text,
  avatar_url text,
  is_verified boolean default false,
  created_at timestamptz default now()
);

-- 3) Activer RLS
alter table fitness_qa.utilisateurs enable row level security;

-- 4) Fonction trigger qui crée la ligne dans fitness_qa.utilisateurs
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public, fitness_qa
as $$
begin
  insert into fitness_qa.utilisateurs (id, nom_complet, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'role', 'demandeur')
  );
  return new;
end;
$$;

-- 5) Supprimer l'ancien trigger s'il existe et créer le nouveau
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 6) Policies RLS de base (ajustez selon vos besoins)
-- L'utilisateur peut lire son propre profil
drop policy if exists utilisateurs_select_self on fitness_qa.utilisateurs;
create policy utilisateurs_select_self
on fitness_qa.utilisateurs
for select
to authenticated
using ( id = auth.uid() );

-- L'utilisateur peut mettre à jour son propre profil
drop policy if exists utilisateurs_update_self on fitness_qa.utilisateurs;
create policy utilisateurs_update_self
on fitness_qa.utilisateurs
for update
to authenticated
using ( id = auth.uid() )
with check ( id = auth.uid() );

-- Note: Pour les admins qui doivent voir/modifier tous les profils,
-- créez une policy supplémentaire basée sur le rôle 'administrateur'
-- ou utilisez une fonction RPC sécurisée côté serveur.

