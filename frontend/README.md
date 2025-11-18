This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Authentification Supabase

- Client initialisé dans `lib/supabaseClient.ts` (utilise `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- Pages:
  - `/auth` (magic link + OAuth)
  - `/login` (email/mot de passe)

### Activer Email/Password

Dans Supabase Studio > Auth > Providers > Email:
- Activer "Email" et l’option "Enable email logins (password)".
- Configurer Site URL: `http://localhost:8044` et ajouter `http://localhost:8044/auth` dans Redirect URLs.

Ensuite, testez:
- Magic link: `http://localhost:8044/auth`
- Email/mot de passe: `http://localhost:8044/login`

## Rôles, justificatif expert et validation admin

- Inscription: `http://localhost:8044/signup` permet de choisir un rôle (administrateur/expert/demandeur). Si "expert" est choisi, un justificatif (image/PDF) est requis.
- Le fichier est envoyé vers le bucket Storage `expert_proofs` (à créer dans Supabase), et une ligne est insérée dans `public.experts` avec `status='pending'`.
- Page admin: `http://localhost:8044/admin/experts` pour approuver/rejeter (met à jour `experts.status`).

### Auto-insertion dans `auth.users` et `fitness_qa.utilisateurs`

**Important**: Lors d'un `signUp`, Supabase crée automatiquement la ligne dans `auth.users`. Pour créer automatiquement la ligne correspondante dans `fitness_qa.utilisateurs`, exécutez le trigger SQL fourni :

1. Ouvrez Supabase Studio > Éditeur SQL
2. Copiez-collez le contenu de `supabase-trigger-utilisateurs.sql` (à la racine du projet)
3. Exécutez le script

Ce trigger :
- Crée le schéma `fitness_qa` s'il n'existe pas
- Crée la table `fitness_qa.utilisateurs` si elle n'existe pas
- Crée automatiquement une ligne dans `fitness_qa.utilisateurs` dès qu'un utilisateur est créé dans `auth.users`
- Récupère `full_name` et `role` depuis les métadonnées envoyées lors du `signUp`
- Active RLS et crée les policies de base (lecture/mise à jour de son propre profil)

**Résultat** : Lors d'une inscription, l'utilisateur est automatiquement créé dans :
- `auth.users` (géré par Supabase Auth) - visible dans Supabase Studio > Auth > Users
- `fitness_qa.utilisateurs` (géré par le trigger PostgreSQL) - visible dans Supabase Studio > Table Editor > schéma `fitness_qa`

**Utilisation dans le code frontend** :
Pour interroger la table `fitness_qa.utilisateurs`, utilisez le schéma complet :
```typescript
const { data } = await supabase
  .from('fitness_qa.utilisateurs')
  .select('*')
  .eq('id', userId);
```

### Pré-requis côté base (à adapter à votre schéma)

1) Créer le bucket public (ou privé):
```
-- Dans Supabase Storage: bucket "expert_proofs" (public si vous souhaitez des liens publics).
```

2) Table `experts` (exemple minimal):
```
create table if not exists public.experts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  proof_path text,
  status text not null default 'pending',
  created_at timestamp with time zone default now()
);
alter table public.experts enable row level security;
```

3) Policies RLS (exemple):
```
-- L'expert peut voir SA ligne
create policy "experts_select_own" on public.experts
for select to authenticated using ( user_id = auth.uid() );

-- L'expert peut créer sa ligne (si besoin)
create policy "experts_insert_own" on public.experts
for insert to authenticated with check ( user_id = auth.uid() );

-- Admin: remplacez par votre logique (ex: role dans user_metadata) ou utilisez un RPC sécurisé
-- Pour simplifier en dev: autoriser un rôle "service_role" via API (backend) ou créer une policy pour un rôle "admin".
```

4) Si le bucket est privé, servez les fichiers via des URLs signées ou un proxy côté serveur.

### Variables d’environnement

Assurez-vous d’avoir (déjà présent dans `start.sh` côté Docker) :

```
NEXT_PUBLIC_SUPABASE_URL=http://host.docker.internal:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=...anon_key...
```

Pour OAuth, configurez les providers dans Supabase et définissez les Redirect URLs vers l’origine de votre app (ex: `http://localhost:8044`).

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
