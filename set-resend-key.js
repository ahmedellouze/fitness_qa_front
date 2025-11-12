#!/usr/bin/env node

/**
 * Script pour Supabase local - Configuration de RESEND_API_KEY
 * Usage: node set-resend-key.js
 */

console.log('🔧 Configuration pour Supabase LOCAL');
console.log('');
console.log('Puisque vous utilisez Supabase en local, exécutez cette commande dans votre terminal:');
console.log('');
console.log('supabase secrets set RESEND_API_KEY=re_TYFjYGBH_9B3VLkMQVBPRq2eu7vdfGSyE');
console.log('');
console.log('Puis déployez votre Edge Function:');
console.log('supabase functions deploy send-email');
console.log('');
console.log('Ou servez-la localement pour les tests:');
console.log('supabase functions serve send-email');
console.log('');
console.log('📧 Une fois configuré, les emails seront envoyés réellement via Resend!');
console.log('');
console.log('⚠️  Note: Pour la production, vous devrez configurer la clé dans Supabase Cloud');
