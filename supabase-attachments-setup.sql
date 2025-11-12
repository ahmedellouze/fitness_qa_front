-- Script de configuration pour la gestion des pièces jointes
-- À exécuter dans Supabase SQL Editor

-- 1. Créer la table attachments
CREATE TABLE IF NOT EXISTS attachments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  size BIGINT NOT NULL,
  type TEXT NOT NULL,
  path TEXT NOT NULL,
  url TEXT NOT NULL,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
  answer_id UUID REFERENCES answers(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Créer les index pour de meilleures performances
CREATE INDEX IF NOT EXISTS idx_attachments_question_id ON attachments(question_id);
CREATE INDEX IF NOT EXISTS idx_attachments_answer_id ON attachments(answer_id);
CREATE INDEX IF NOT EXISTS idx_attachments_uploaded_by ON attachments(uploaded_by);

-- 3. Activer RLS (Row Level Security)
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;

-- 4. Politiques RLS pour la sécurité
-- Permettre aux utilisateurs de voir les fichiers de leurs questions/réponses
CREATE POLICY "Users can view attachments for their questions/answers" ON attachments
FOR SELECT USING (
  uploaded_by = auth.uid() OR
  question_id IN (SELECT id FROM questions WHERE user_id = auth.uid()) OR
  answer_id IN (SELECT id FROM answers WHERE expert_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Permettre aux utilisateurs d'uploader des fichiers
CREATE POLICY "Users can upload attachments" ON attachments
FOR INSERT WITH CHECK (uploaded_by = auth.uid());

-- Permettre aux propriétaires de supprimer leurs fichiers
CREATE POLICY "Users can delete their own attachments" ON attachments
FOR DELETE USING (
  uploaded_by = auth.uid() OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- 5. Configuration du bucket Supabase Storage
-- À faire dans l'interface Supabase :
-- 1. Aller dans Storage
-- 2. Créer un nouveau bucket nommé "attachments"
-- 3. Configurer les politiques du bucket :
--    - Permettre l'upload pour les utilisateurs authentifiés
--    - Permettre la lecture pour tous les utilisateurs authentifiés
--    - Configurer la suppression pour les propriétaires uniquement

-- Politiques de bucket Storage (à configurer dans l'interface Supabase Storage)
-- Ces politiques permettent aux utilisateurs authentifiés de :
-- - Uploader des fichiers dans leur dossier personnel
-- - Lire tous les fichiers des questions/réponses auxquelles ils participent
-- - Supprimer leurs propres fichiers

-- Exemple de politiques Storage (à créer dans l'interface) :
--
-- Politique "Upload files" :
--   SELECT * FROM storage.objects WHERE bucket_id = 'attachments' AND auth.uid()::text = (storage.foldername(name))[1]
--
-- Politique "Read files" :
--   SELECT * FROM storage.objects WHERE bucket_id = 'attachments' AND (
--     auth.uid()::text = (storage.foldername(name))[1] OR
--     EXISTS (SELECT 1 FROM questions WHERE user_id = auth.uid() AND id IN (
--       SELECT question_id FROM attachments WHERE path = name
--     )) OR
--     EXISTS (SELECT 1 FROM answers WHERE expert_id = auth.uid() AND id IN (
--       SELECT answer_id FROM attachments WHERE path = name
--     )) OR
--     EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
--   )
--
-- Politique "Delete files" :
--   SELECT * FROM storage.objects WHERE bucket_id = 'attachments' AND (
--     auth.uid()::text = (storage.foldername(name))[1] OR
--     EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
--   )
