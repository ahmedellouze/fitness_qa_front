-- Script pour nettoyer les tables avant la migration des conversations privées
-- À exécuter AVANT la migration principale

-- =====================================================
-- SUPPRESSION DES POLITIQUES RLS EXISTANTES
-- =====================================================

-- Supprimer les politiques existantes qui entrent en conflit
DROP POLICY IF EXISTS "Anyone can view questions" ON questions;
DROP POLICY IF EXISTS "Authenticated users can create questions" ON questions;
DROP POLICY IF EXISTS "Users can update their own questions" ON questions;
DROP POLICY IF EXISTS "Admins can manage all questions" ON questions;

DROP POLICY IF EXISTS "Anyone can view answers" ON answers;
DROP POLICY IF EXISTS "Experts can create answers" ON answers;
DROP POLICY IF EXISTS "Experts can update their own answers" ON answers;
DROP POLICY IF EXISTS "Admins can manage all answers" ON answers;

DROP POLICY IF EXISTS "Users can view conversations they participate in" ON conversations;
DROP POLICY IF EXISTS "System can create conversations" ON conversations;
DROP POLICY IF EXISTS "Admins can manage all conversations" ON conversations;

DROP POLICY IF EXISTS "Users can view messages in their conversations" ON messages;
DROP POLICY IF EXISTS "Users can send messages in their conversations" ON messages;
DROP POLICY IF EXISTS "Admins can manage all messages" ON messages;

DROP POLICY IF EXISTS "Users can view attachments they uploaded" ON attachments;
DROP POLICY IF EXISTS "Users can view attachments in their conversations" ON attachments;
DROP POLICY IF EXISTS "Users can upload attachments" ON attachments;
DROP POLICY IF EXISTS "Users can delete their own attachments" ON attachments;
DROP POLICY IF EXISTS "Admins can manage all attachments" ON attachments;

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
