-- Migration pour implémenter le système de conversations privées
-- Phase 2: Modifications du schéma de base de données

-- =====================================================
-- MODIFICATIONS DE LA TABLE QUESTIONS
-- =====================================================

-- Supprimer la contrainte CHECK existante si elle existe
ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_status_check;

-- Ajouter les nouvelles colonnes à la table questions (sans contrainte CHECK pour l'instant)
ALTER TABLE questions
ADD COLUMN IF NOT EXISTS assigned_expert_id UUID REFERENCES profiles(id),
ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'open';

-- Ajouter la colonne requester_id à la table answers
ALTER TABLE answers
ADD COLUMN IF NOT EXISTS requester_id UUID REFERENCES profiles(id);

-- Créer un index pour les performances
CREATE INDEX IF NOT EXISTS idx_questions_is_private_status ON questions(is_private, status);
CREATE INDEX IF NOT EXISTS idx_questions_assigned_expert ON questions(assigned_expert_id);

-- =====================================================
-- CORRECTION DES DONNÉES AVANT AJOUT DES CONTRAINTES
-- =====================================================

-- Corriger d'abord les statuts invalides (remplacer les valeurs avec accents)
UPDATE questions
SET status = 'assigned'
WHERE status = 'assigné';

UPDATE questions
SET status = 'open'
WHERE status NOT IN ('open', 'assigned', 'private', 'resolved');

-- =====================================================
-- MODIFICATIONS DE LA TABLE CONVERSATIONS
-- =====================================================

-- Nettoyer les doublons avant d'ajouter la contrainte d'unicité
-- Garder seulement la conversation la plus récente pour chaque triplet (question_id, requester_id, expert_id)
DELETE FROM conversations
WHERE id NOT IN (
    SELECT DISTINCT ON (question_id, requester_id, expert_id) id
    FROM conversations
    ORDER BY question_id, requester_id, expert_id, created_at DESC
);

-- Ajouter une contrainte d'unicité pour éviter les doublons
-- Une conversation = une relation unique demandeur-expert par question
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'unique_conversation_per_question_expert'
    ) THEN
        ALTER TABLE conversations
        ADD CONSTRAINT unique_conversation_per_question_expert
        UNIQUE(question_id, requester_id, expert_id);
    END IF;
END $$;

-- =====================================================
-- FONCTIONS UTILITAIRES
-- =====================================================

-- Fonction pour vérifier si un expert peut répondre à une question
CREATE OR REPLACE FUNCTION can_expert_answer_question(expert_uuid UUID, question_uuid UUID)
RETURNS BOOLEAN AS $$
DECLARE
    question_status TEXT;
    assigned_expert UUID;
BEGIN
    -- Récupérer le statut et l'expert assigné de la question
    SELECT status, assigned_expert_id INTO question_status, assigned_expert
    FROM questions
    WHERE id = question_uuid;

    -- Si la question n'existe pas
    IF question_status IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Si la question est ouverte, n'importe quel expert peut répondre
    IF question_status = 'open' THEN
        RETURN TRUE;
    END IF;

    -- Si la question est assignée à cet expert, il peut continuer
    IF question_status = 'assigned' AND assigned_expert = expert_uuid THEN
        RETURN TRUE;
    END IF;

    -- Si la question est privée ou résolue, personne ne peut répondre
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Fonction pour créer une conversation privée
CREATE OR REPLACE FUNCTION create_private_conversation(question_uuid UUID, expert_uuid UUID)
RETURNS UUID AS $$
DECLARE
    conversation_id UUID;
    requester_uuid UUID;
BEGIN
    -- Récupérer l'ID du demandeur
    SELECT user_id INTO requester_uuid
    FROM questions
    WHERE id = question_uuid;

    -- Vérifier si une conversation existe déjà
    SELECT id INTO conversation_id
    FROM conversations
    WHERE question_id = question_uuid
      AND requester_id = requester_uuid
      AND expert_id = expert_uuid;

    -- Si la conversation n'existe pas, la créer
    IF conversation_id IS NULL THEN
        INSERT INTO conversations (question_id, requester_id, expert_id, status)
        VALUES (question_uuid, requester_uuid, expert_uuid, 'ACTIVE')
        RETURNING id INTO conversation_id;
    END IF;

    -- Marquer la question comme assignée à cet expert
    UPDATE questions
    SET status = 'assigned', assigned_expert_id = expert_uuid
    WHERE id = question_uuid;

    RETURN conversation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Fonction pour obtenir les questions disponibles pour un expert
CREATE OR REPLACE FUNCTION get_available_questions_for_expert(expert_uuid UUID)
RETURNS TABLE (
    id UUID,
    title TEXT,
    content TEXT,
    user_id UUID,
    created_at TIMESTAMPTZ,
    status TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT q.id, q.title, q.content, q.user_id, q.created_at, q.status
    FROM questions q
    WHERE q.is_private = FALSE
      AND (q.status = 'open' OR (q.status = 'assigned' AND q.assigned_expert_id = expert_uuid))
    ORDER BY q.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- TRIGGERS POUR LA LOGIQUE MÉTIER
-- =====================================================

-- Trigger pour marquer une question comme privée quand elle reçoit sa première réponse
CREATE OR REPLACE FUNCTION mark_question_private_on_first_answer()
RETURNS TRIGGER AS $$
DECLARE
    question_requester_id UUID;
BEGIN
    -- Récupérer l'ID du demandeur depuis la question
    SELECT user_id INTO question_requester_id
    FROM questions
    WHERE id = NEW.question_id;

    -- Définir automatiquement requester_id si pas fourni
    IF NEW.requester_id IS NULL THEN
        NEW.requester_id := question_requester_id;
    END IF;

    -- Marquer la question comme privée si c'est la première réponse
    UPDATE questions
    SET is_private = TRUE
    WHERE id = NEW.question_id
      AND is_private = FALSE;

    -- Créer ou mettre à jour la conversation
    PERFORM create_private_conversation(NEW.question_id, NEW.expert_id);

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Créer le trigger sur la table answers
DROP TRIGGER IF EXISTS trigger_mark_question_private ON answers;
CREATE TRIGGER trigger_mark_question_private
    AFTER INSERT ON answers
    FOR EACH ROW
    EXECUTE FUNCTION mark_question_private_on_first_answer();

-- =====================================================
-- MISE À JOUR DES POLITIQUES RLS
-- =====================================================

-- Politiques pour questions (mises à jour)
DROP POLICY IF EXISTS "Anyone can view questions" ON questions;
DROP POLICY IF EXISTS "Public questions are visible to all authenticated users" ON questions;
DROP POLICY IF EXISTS "Users can view their own questions" ON questions;
DROP POLICY IF EXISTS "Experts can view all private questions" ON questions;
DROP POLICY IF EXISTS "Assigned experts can view their assigned questions" ON questions;

CREATE POLICY "Public questions are visible to all authenticated users" ON questions
    FOR SELECT TO authenticated
    USING (is_private = FALSE);

CREATE POLICY "Users can view their own questions" ON questions
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

DROP POLICY IF EXISTS "All authenticated users can view all questions" ON questions;
CREATE POLICY "All authenticated users can view all questions" ON questions
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY "Assigned experts can view their assigned questions" ON questions
    FOR SELECT TO authenticated
    USING (assigned_expert_id = auth.uid());

-- Politique pour créer des questions (demandeurs)
DROP POLICY IF EXISTS "Authenticated users can create questions" ON questions;
CREATE POLICY "Authenticated users can create questions" ON questions
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- Politiques pour conversations (mises à jour)
DROP POLICY IF EXISTS "Users can view conversations they participate in" ON conversations;
CREATE POLICY "Users can view conversations they participate in" ON conversations
    FOR SELECT TO authenticated
    USING (requester_id = auth.uid() OR expert_id = auth.uid());

-- Politiques pour answers (mises à jour)
DROP POLICY IF EXISTS "Anyone can view answers" ON answers;
DROP POLICY IF EXISTS "Anyone can view answers to public questions" ON answers;
DROP POLICY IF EXISTS "Participants can view answers in their private conversations" ON answers;

CREATE POLICY "Anyone can view answers to public questions" ON answers
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM questions
            WHERE questions.id = answers.question_id
            AND questions.is_private = FALSE
        )
    );

CREATE POLICY "Participants can view answers in their private conversations" ON answers
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.question_id = answers.question_id
            AND conversations.expert_id = answers.expert_id
            AND (conversations.requester_id = auth.uid() OR conversations.expert_id = auth.uid())
        )
    );

DROP POLICY IF EXISTS "Experts can view all answers to private questions" ON answers;
CREATE POLICY "Experts can view all answers to private questions" ON answers
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM questions
            WHERE questions.id = answers.question_id
            AND questions.is_private = TRUE
        ) AND
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'expert')
    );

-- Politiques pour answers - INSERT et UPDATE
DROP POLICY IF EXISTS "Experts can create answers" ON answers;
CREATE POLICY "Experts can create answers" ON answers
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'expert' AND verified = true)
    );

DROP POLICY IF EXISTS "Experts can update their own answers" ON answers;
CREATE POLICY "Experts can update their own answers" ON answers
    FOR UPDATE TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'expert')
    );

DROP POLICY IF EXISTS "Admins can manage all answers" ON answers;
CREATE POLICY "Admins can manage all answers" ON answers
    FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Politiques pour messages (mises à jour)
DROP POLICY IF EXISTS "Users can view messages in their conversations" ON messages;
DROP POLICY IF EXISTS "Users can send messages in their conversations" ON messages;
DROP POLICY IF EXISTS "Admins can manage all messages" ON messages;

CREATE POLICY "Users can view messages in their conversations" ON messages
    FOR SELECT TO authenticated
    USING (
        EXISTS (SELECT 1 FROM conversations WHERE id = messages.chat_id
                AND (requester_id = auth.uid() OR expert_id = auth.uid()))
    );

-- Supprimé : Les messages doivent rester privés par conversation

CREATE POLICY "Users can send messages in their conversations" ON messages
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (SELECT 1 FROM conversations WHERE id = messages.chat_id
                AND (requester_id = auth.uid() OR expert_id = auth.uid()))
    );

CREATE POLICY "Admins can manage all messages" ON messages
    FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Politiques pour attachments (recreation complète)
DROP POLICY IF EXISTS "Users can view attachments they uploaded" ON attachments;
CREATE POLICY "Users can view attachments they uploaded" ON attachments
    FOR SELECT TO authenticated
    USING (uploaded_by = auth.uid());

DROP POLICY IF EXISTS "Users can view attachments in their conversations" ON attachments;
CREATE POLICY "Users can view attachments in their conversations" ON attachments
    FOR SELECT TO authenticated
    USING (
        message_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM messages m
            JOIN conversations c ON m.chat_id = c.id
            WHERE m.id = attachments.message_id
            AND (c.requester_id = auth.uid() OR c.expert_id = auth.uid())
        )
    );

DROP POLICY IF EXISTS "Users can view attachments in their questions/answers" ON attachments;
CREATE POLICY "Users can view attachments in their questions/answers" ON attachments
    FOR SELECT TO authenticated
    USING (
        (question_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM questions WHERE id = attachments.question_id AND user_id = auth.uid()
        )) OR
        (answer_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM answers WHERE id = attachments.answer_id AND expert_id = auth.uid()
        ))
    );

DROP POLICY IF EXISTS "Users can upload attachments" ON attachments;
CREATE POLICY "Users can upload attachments" ON attachments
    FOR INSERT TO authenticated
    WITH CHECK (uploaded_by = auth.uid());

DROP POLICY IF EXISTS "Users can delete their own attachments" ON attachments;
CREATE POLICY "Users can delete their own attachments" ON attachments
    FOR DELETE TO authenticated
    USING (uploaded_by = auth.uid());

DROP POLICY IF EXISTS "Admins can manage all attachments" ON attachments;
CREATE POLICY "Admins can manage all attachments" ON attachments
    FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- =====================================================
-- MIGRATION DES DONNÉES EXISTANTES
-- =====================================================

-- Remplir requester_id pour les réponses existantes
UPDATE answers
SET requester_id = questions.user_id
FROM questions
WHERE answers.question_id = questions.id
  AND answers.requester_id IS NULL;

-- Marquer les questions qui ont déjà des réponses comme privées
UPDATE questions
SET is_private = TRUE
WHERE id IN (
    SELECT DISTINCT question_id
    FROM answers
);

-- Assigner les experts aux questions qui ont des conversations
UPDATE questions
SET assigned_expert_id = conversations.expert_id,
    status = 'assigned'
FROM conversations
WHERE questions.id = conversations.question_id
  AND questions.assigned_expert_id IS NULL;

-- =====================================================
-- VÉRIFICATIONS
-- =====================================================

-- Vérifier que les fonctions existent
SELECT 'can_expert_answer_question' as function_name,
       CASE WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'can_expert_answer_question')
            THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT 'create_private_conversation' as function_name,
       CASE WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_private_conversation')
            THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT 'get_available_questions_for_expert' as function_name,
       CASE WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_available_questions_for_expert')
            THEN 'EXISTS' ELSE 'MISSING' END as status;

-- Ajouter la contrainte CHECK maintenant que les données sont corrigées
ALTER TABLE questions
ADD CONSTRAINT questions_status_check
CHECK (status IN ('open', 'assigned', 'private', 'resolved'));

-- Statistiques après migration
SELECT
    COUNT(*) as total_questions,
    COUNT(CASE WHEN is_private = TRUE THEN 1 END) as private_questions,
    COUNT(CASE WHEN status = 'assigned' THEN 1 END) as assigned_questions,
    COUNT(CASE WHEN status = 'open' THEN 1 END) as open_questions
FROM questions;
