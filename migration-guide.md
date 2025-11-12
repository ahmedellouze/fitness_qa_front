# 🚀 Guide de Migration Supabase Local → Cloud

## Méthode 1: Migration Complète avec Supabase CLI (Recommandée)

### Prérequis
```bash
# Installer Supabase CLI si pas déjà fait
npm install -g supabase

# Se connecter à votre compte Supabase
supabase login
```

### Étape 1: Exporter depuis l'instance locale
```bash
# Aller dans le dossier du projet
cd /projet/fitness_qa_front

# Initialiser Supabase (si pas déjà fait)
supabase init

# Lier au projet local
supabase start

# Exporter le schéma et les données
supabase db dump --db-url "postgresql://postgres:postgres@localhost:54322/postgres" --file schema.sql
supabase db dump --db-url "postgresql://postgres:postgres@localhost:54322/postgres" --data-only --file data.sql
```

### Étape 2: Créer un projet Supabase Cloud
```bash
# Créer un nouveau projet
supabase projects create "fitness-qa-prod"

# Ou lier à un projet existant
supabase link --project-ref VOTRE_PROJECT_REF
```

### Étape 3: Importer dans Supabase Cloud
```bash
# Appliquer le schéma
supabase db push

# Importer les données (attention à l'ordre des contraintes)
psql "VOTRE_DATABASE_URL" < data.sql
```

## Méthode 2: Migration Manuelle (Alternative)

### Étape 1: Créer la structure dans Supabase Cloud
1. **Aller dans** [Supabase Dashboard](https://supabase.com/dashboard)
2. **Créer un nouveau projet** ou utiliser un existant
3. **Aller dans** SQL Editor
4. **Copier-coller** le contenu du fichier `export-supabase-data.sql`

### Étape 2: Migrer les données (si nécessaire)
```sql
-- Dans Supabase Cloud SQL Editor, exécuter pour chaque table :

-- Exemple pour profiles :
INSERT INTO profiles (id, name, role, verified, avatar_url, proof_path, created_at, updated_at)
SELECT id, name, role, verified, avatar_url, proof_path, created_at, updated_at
FROM /* données exportées de votre base locale */;

-- Répéter pour questions, answers, conversations, messages, attachments
```

## Méthode 3: Export/Import avec pg_dump (Expert)

### Exporter depuis la base locale
```bash
# Se connecter au container Docker
docker exec -it fitness_qa_front-supabase-db-1 bash

# Exporter le schéma complet
pg_dump -U postgres -h localhost -d postgres --schema-only > schema.sql

# Exporter les données (sans schéma)
pg_dump -U postgres -h localhost -d postgres --data-only > data.sql

# Ou exporter tout en une fois
pg_dump -U postgres -h localhost -d postgres > full_backup.sql
```

### Importer dans Supabase Cloud
```bash
# Via psql
psql "postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres" < schema.sql
psql "postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres" < data.sql

# Ou via Supabase CLI
supabase db restore < full_backup.sql
```

## ⚠️ Points Importants

### 1. **Variables d'environnement**
Modifier `.env.local` :
```env
NEXT_PUBLIC_SUPABASE_URL=https://votre-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre-anon-key
SUPABASE_SERVICE_ROLE_KEY=votre-service-role-key
DATABASE_URL=postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres
```

### 2. **Storage (Fichiers)**
- **Les fichiers uploadés** devront être **re-uploadés** dans Supabase Cloud
- Créer un bucket `attachments` dans Storage
- Configurer les politiques d'accès

### 3. **Authentification**
- **Les utilisateurs existants** devront se **réinscrire** (ou migrer manuellement depuis auth.users)
- Supabase Auth ne peut pas être migré facilement

### 4. **URLs des fichiers**
- Mettre à jour les `url` dans la table `attachments` pour pointer vers Supabase Cloud
- Format : `https://votre-project.supabase.co/storage/v1/object/public/attachments/...`

## 🔧 Configuration Post-Migration

### 1. **Activer les extensions nécessaires**
```sql
-- Dans Supabase Cloud SQL Editor
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

### 2. **Vérifier les politiques RLS**
```sql
-- S'assurer que toutes les politiques sont actives
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
```

### 3. **Tester l'application**
```bash
# Modifier les variables d'environnement
# Redémarrer l'application
npm run dev

# Tester toutes les fonctionnalités :
# - Inscription/Connexion
# - Création de questions
# - Upload de fichiers
# - Réponses d'experts
# - Messages de suivi
```

## 📋 Checklist de Migration

- [ ] Créer projet Supabase Cloud
- [ ] Exporter schéma et données locales
- [ ] Importer schéma dans le cloud
- [ ] Importer données (si souhaité)
- [ ] Configurer Storage bucket
- [ ] Mettre à jour variables d'environnement
- [ ] Tester toutes les fonctionnalités
- [ ] Migrer les fichiers uploadés (si nécessaire)

## 🎯 Recommandation

Pour une **migration propre**, je recommande la **Méthode 1 (Supabase CLI)** car elle préserve automatiquement toutes les configurations, politiques RLS, et triggers.

Si vous avez beaucoup de données utilisateur, commencez par la structure seule et laissez les nouveaux utilisateurs s'inscrire dans le cloud.
