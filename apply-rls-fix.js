#!/usr/bin/env node

/**
 * Script pour appliquer la correction RLS des pièces jointes de messages
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('🔧 Correction RLS pour les pièces jointes de messages');
console.log(`Connexion à: ${supabaseUrl}`);

const supabase = createClient(supabaseUrl, supabaseKey);

async function applyRLSFix() {
  try {
    console.log('');
    console.log('📝 Suppression de l\'ancienne politique...');

    // Supprimer l'ancienne politique
    const { error: dropError } = await supabase.rpc('exec_sql', {
      sql: 'DROP POLICY IF EXISTS "Users can view attachments for their questions/answers" ON attachments;'
    });

    if (dropError) {
      console.error('⚠️ Erreur suppression ancienne politique:', dropError);
      // Ne pas s'arrêter, continuer
    } else {
      console.log('✅ Ancienne politique supprimée');
    }

    console.log('');
    console.log('📝 Création de la nouvelle politique...');

    // Créer la nouvelle politique
    const newPolicySQL = `
      CREATE POLICY "Users can view attachments for their content" ON attachments
      FOR SELECT USING (
        uploaded_by = auth.uid()
        OR question_id IN (SELECT id FROM questions WHERE user_id = auth.uid())
        OR answer_id IN (SELECT id FROM answers WHERE expert_id = auth.uid())
        OR message_id IN (SELECT id FROM messages WHERE sender_id = auth.uid())
        OR message_id IN (
          SELECT m.id FROM messages m
          JOIN conversations c ON c.id = m.chat_id
          WHERE c.requester_id = auth.uid() OR c.expert_id = auth.uid()
        )
        OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
      );
    `;

    const { error: createError } = await supabase.rpc('exec_sql', { sql: newPolicySQL });

    if (createError) {
      console.error('❌ Erreur création nouvelle politique:', createError);
      console.error('❌ Détails:', JSON.stringify(createError, null, 2));
    } else {
      console.log('✅ Nouvelle politique RLS créée avec succès !');
    }

    console.log('');
    console.log('🔍 Vérification des politiques actuelles...');

    // Vérifier les politiques actuelles (approximatif)
    const { data: policiesCheck, error: policiesError } = await supabase
      .from('pg_policies')
      .select('policyname')
      .eq('tablename', 'attachments')
      .eq('cmd', 'SELECT');

    if (!policiesError && policiesCheck) {
      console.log('📋 Politiques SELECT actuelles:');
      policiesCheck.forEach(policy => {
        console.log(`   - ${policy.policyname}`);
      });
    }

    console.log('');
    console.log('🎉 Correction RLS terminée !');
    console.log('   Les trainees pourront maintenant voir les pièces jointes des messages');

  } catch (error) {
    console.error('💥 Erreur générale:', error);
  }
}

applyRLSFix();
