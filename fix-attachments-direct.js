#!/usr/bin/env node

/**
 * Script simple pour corriger les pièces jointes de messages
 * Utilise une approche directe avec les IDs que vous avez mentionnés
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('🔧 Correction des pièces jointes de messages');
console.log(`Connexion à: ${supabaseUrl}`);

const supabase = createClient(supabaseUrl, supabaseKey);

async function fixAttachments() {
  try {
    console.log('');
    console.log('📋 Diagnostic : pièces jointes avec message_id invalide');

    // Trouver TOUTES les pièces jointes
    const { data: allAttachments, error: diagError } = await supabase
      .from('attachments')
      .select('id, name, message_id, created_at')
      .order('created_at', { ascending: false });

    console.log(`${allAttachments?.length || 0} pièces jointes trouvées au total`);

    // Trouver celles qui sont censées être liées à des messages (créées récemment)
    const recentAttachments = (allAttachments || []).filter(att =>
      new Date(att.created_at) > new Date(Date.now() - 24 * 60 * 60 * 1000) // Dernières 24h
    );

    console.log(`${recentAttachments.length} pièces jointes créées récemment (dernières 24h)`);

    // Vérifier lesquels sont liés à des messages
    const attachmentsWithMessages = [];
    const attachmentsWithoutMessages = [];

    for (const att of recentAttachments) {
      if (att.message_id) {
        // Vérifier si le message existe
        const { data: message } = await supabase
          .from('messages')
          .select('id, content')
          .eq('id', att.message_id)
          .single();

        if (message) {
          attachmentsWithMessages.push({ ...att, message: message });
        } else {
          attachmentsWithoutMessages.push(att);
        }
      } else {
        attachmentsWithoutMessages.push(att);
      }
    }

    console.log(`✅ ${attachmentsWithMessages.length} pièces jointes correctement liées à des messages`);
    console.log(`❌ ${attachmentsWithoutMessages.length} pièces jointes sans lien valide avec des messages`);

    // Lister les pièces jointes problématiques
    if (attachmentsWithoutMessages.length > 0) {
      console.log(`📋 PIÈCES JOINTES PROBLÉMATIQUES:`);
      attachmentsWithoutMessages.forEach(att => {
        console.log(`   - ID: ${att.id}, Name: ${att.name}, message_id: ${att.message_id || 'NULL'}, Created: ${att.created_at}`);
      });
    }

    // Correction basée sur vos données spécifiques
    // Message ID: b8f4b3dd-aba9-43d5-9e16-3a9091f6d9f7
    // Pièce jointe ID: b6f4e416-8d7b-458c-abf5-7605bb9df1e3

    if (attachmentsWithoutMessages.length > 0) {
      console.log('');
      console.log('🔧 Correction : mise à jour des message_id manquants');

      // Chercher s'il y a une pièce jointe spécifique à corriger
      const specificAttachment = attachmentsWithoutMessages.find(att =>
        att.id === 'b6f4e416-8d7b-458c-abf5-7605bb9df1e3'
      );

      if (specificAttachment) {
        console.log(`🔧 Correction de la pièce jointe ${specificAttachment.id} (${specificAttachment.name})`);

        const { error: updateError } = await supabase
          .from('attachments')
          .update({ message_id: 'b8f4b3dd-aba9-43d5-9e16-3a9091f6d9f7' })
          .eq('id', 'b6f4e416-8d7b-458c-abf5-7605bb9df1e3');

        if (updateError) {
          console.error('❌ Erreur lors de la correction:', updateError);
        } else {
          console.log('✅ Pièce jointe corrigée avec succès !');
        }
      } else {
        console.log('ℹ️ La pièce jointe spécifique mentionnée n\'est pas trouvée dans les données récentes');
        console.log('💡 Essayez de trouver et corriger manuellement les pièces jointes problématiques');
      }
    }

    // Vérification finale
    console.log('');
    console.log('📊 Vérification finale');

    const { data: finalCheck } = await supabase
      .from('attachments')
      .select(`
        id,
        name,
        message_id,
        messages(content)
      `)
      .eq('id', 'b6f4e416-8d7b-458c-abf5-7605bb9df1e3')
      .single();

    if (finalCheck) {
      console.log('✅ Résultat : pièce jointe liée au message', finalCheck.message_id);
      console.log('📝 Contenu du message:', finalCheck.messages?.content?.substring(0, 50) + '...');
    }

  } catch (error) {
    console.error('💥 Erreur générale:', error);
  }
}

fixAttachments();
