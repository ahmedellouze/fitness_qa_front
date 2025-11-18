-- Script pour nettoyer les tables avant la migration des conversations privées
-- À exécuter AVANT la migration principale

-- =====================================================
-- SUPPRESSION DES POLITIQUES RLS EXISTANTES
-- =====================================================

-- Supprimer TOUTES les politiques existantes pour éviter les conflits
-- Questions
DO $$
DECLARE
    policy_name TEXT;
BEGIN
    FOR policy_name IN
        SELECT policyname FROM pg_policies WHERE tablename = 'questions'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON questions', policy_name);
    END LOOP;
END $$;

-- Answers
DO $$
DECLARE
    policy_name TEXT;
BEGIN
    FOR policy_name IN
        SELECT policyname FROM pg_policies WHERE tablename = 'answers'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON answers', policy_name);
    END LOOP;
END $$;

-- Conversations
DO $$
DECLARE
    policy_name TEXT;
BEGIN
    FOR policy_name IN
        SELECT policyname FROM pg_policies WHERE tablename = 'conversations'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON conversations', policy_name);
    END LOOP;
END $$;

-- Messages
DO $$
DECLARE
    policy_name TEXT;
BEGIN
    FOR policy_name IN
        SELECT policyname FROM pg_policies WHERE tablename = 'messages'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON messages', policy_name);
    END LOOP;
END $$;

-- Attachments
DO $$
DECLARE
    policy_name TEXT;
BEGIN
    FOR policy_name IN
        SELECT policyname FROM pg_policies WHERE tablename = 'attachments'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON attachments', policy_name);
    END LOOP;
END $$;

-- =====================================================
-- VIDAGE DES TABLES (dans l'ordre pour respecter les contraintes)
-- =====================================================

-- Supprimer les données dans l'ordre inverse des dépendances
DELETE FROM attachments;
DELETE FROM messages;
DELETE FROM conversations;
DELETE FROM answers;
DELETE FROM questions;

-- =====================================================
-- RÉINITIALISER LES SÉQUENCES D'AUTO-INCRÉMENTATION
-- =====================================================

-- Remettre les séquences à zéro si nécessaire
-- ALTER SEQUENCE IF EXISTS questions_id_seq RESTART WITH 1;
-- ALTER SEQUENCE IF EXISTS answers_id_seq RESTART WITH 1;
-- ALTER SEQUENCE IF EXISTS conversations_id_seq RESTART WITH 1;
-- ALTER SEQUENCE IF EXISTS messages_id_seq RESTART WITH 1;
-- ALTER SEQUENCE IF EXISTS attachments_id_seq RESTART WITH 1;

-- =====================================================
-- VÉRIFICATION
-- =====================================================

-- Compter les enregistrements restants
SELECT
    'questions' as table_name, COUNT(*) as count FROM questions
UNION ALL
SELECT 'answers' as table_name, COUNT(*) as count FROM answers
UNION ALL
SELECT 'conversations' as table_name, COUNT(*) as count FROM conversations
UNION ALL
SELECT 'messages' as table_name, COUNT(*) as count FROM messages
UNION ALL
SELECT 'attachments' as table_name, COUNT(*) as count FROM attachments;

-- =====================================================
-- MESSAGE DE CONFIRMATION
-- =====================================================

-- Ce script a nettoyé toutes les données existantes.
-- Vous pouvez maintenant exécuter la migration principale :
-- migration-private-conversations.sql
