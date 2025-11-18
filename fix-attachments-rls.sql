-- DÉPANNAGE : Correction des politiques RLS pour les pièces jointes
-- Date: 18 novembre 2025
-- Description: Permettre aux deux parties d'une conversation de voir toutes les pièces jointes

-- ===================================================
-- SUPPRESSION DES POLITIQUES EXISTANTES PROBLÉMATIQUES
-- ===================================================

-- Supprimer toutes les politiques existantes sur attachments pour éviter les conflits
DROP POLICY IF EXISTS "Users can view attachments they uploaded" ON attachments;
DROP POLICY IF EXISTS "Users can view attachments in their conversations" ON attachments;
DROP POLICY IF EXISTS "Users can view attachments in their questions/answers" ON attachments;
DROP POLICY IF EXISTS "Users can view attachments for their questions/answers" ON attachments;
DROP POLICY IF EXISTS "Users can upload attachments" ON attachments;
DROP POLICY IF EXISTS "Users can delete their own attachments" ON attachments;
DROP POLICY IF EXISTS "Admins can manage all attachments" ON attachments;
DROP POLICY IF EXISTS "Users can view attachments in questions/answers of conversations they participate in" ON attachments;

-- Supprimer aussi la politique qui pourrait exister avec un nom légèrement différent
DROP POLICY IF EXISTS "Users can view attachments in questions/answers of their conversations" ON attachments;

-- ===================================================
-- CRÉATION DES NOUVELLES POLITIQUES RLS CORRECTED
-- ===================================================

-- 1. Les utilisateurs peuvent voir leurs propres fichiers uploadés
CREATE POLICY "Users can view attachments they uploaded" ON attachments
    FOR SELECT TO authenticated
    USING (auth.uid() = uploaded_by);

-- 2. Les utilisateurs peuvent voir les pièces jointes dans les messages de leurs conversations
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

-- 3. NOUVELLE POLITIQUE CORRIGÉE: Les utilisateurs peuvent voir les pièces jointes dans les questions/réponses de leurs conversations
CREATE POLICY "Users can view attachments in questions/answers of their conversations" ON attachments
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM questions q
            LEFT JOIN answers a ON a.question_id = q.id
            LEFT JOIN conversations conv ON conv.question_id = q.id
            WHERE (
                -- Cas 1: Fichier attaché à ma propre question (toujours visible)
                (attachments.question_id = q.id AND q.user_id = auth.uid()) OR
                -- Cas 2: Fichier attaché à une réponse où je suis l'expert qui a répondu (toujours visible)
                (attachments.answer_id = a.id AND a.expert_id = auth.uid()) OR
                -- Cas 3: Fichier attaché à UNE QUESTION dans une conversation où je participe (demandeur ou expert)
                (attachments.question_id = q.id AND conv.question_id = q.id AND (
                    conv.requester_id = auth.uid() OR conv.expert_id = auth.uid()
                )) OR
                -- Cas 4: Fichier attaché à UNE RÉPONSE dans une conversation où je participe (demandeur ou expert)
                (attachments.answer_id = a.id AND a.question_id = q.id AND conv.question_id = q.id AND (
                    conv.requester_id = auth.uid() OR conv.expert_id = auth.uid()
                ))
            )
        )
    );

-- 4. Les utilisateurs peuvent uploader leurs propres fichiers
CREATE POLICY "Users can upload attachments" ON attachments
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = uploaded_by);

-- 5. Les utilisateurs peuvent supprimer leurs propres fichiers
CREATE POLICY "Users can delete their own attachments" ON attachments
    FOR DELETE TO authenticated
    USING (auth.uid() = uploaded_by);

-- 6. Les admins peuvent tout gérer
CREATE POLICY "Admins can manage all attachments" ON attachments
    FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- ===================================================
-- VÉRIFICATION ET LOG
-- ===================================================

-- Afficher les politiques actives
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename = 'attachments'
ORDER BY policyname;

-- Compter le nombre de pièces jointes visibles par utilisateur auth actuel (pour test)
-- Cette requête ne s'exécutera que si un utilisateur est connecté dans le contexte
DO $$
BEGIN
    -- Log pour vérifier que le script s'exécute
    RAISE NOTICE 'Politiques RLS pour attachments mises à jour avec succès!';
    RAISE NOTICE 'Les utilisateurs peuvent maintenant voir les pièces jointes dans leurs conversations.';
END $$;
