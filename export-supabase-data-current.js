#!/usr/bin/env node

/**
 * Script pour exporter les données actuelles de Supabase
 * Usage: node export-supabase-data-current.js
 */

const fs = require('fs');
const path = require('path');

// Configuration Supabase
const SUPABASE_URL = 'http://localhost:54321';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

const tables = [
  'profiles',
  'questions',
  'answers',
  'conversations',
  'messages',
  'attachments'
];

async function exportTableData(tableName) {
  console.log(`📊 Exportation de la table: ${tableName}`);

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${tableName}?select=*`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      }
    });

    if (!response.ok) {
      console.error(`❌ Erreur HTTP ${response.status} pour ${tableName}:`, response.statusText);
      return [];
    }

    const data = await response.json();
    console.log(`✅ ${data.length} enregistrements exportés depuis ${tableName}`);
    return data;

  } catch (error) {
    console.error(`❌ Erreur lors de l'export de ${tableName}:`, error.message);
    return [];
  }
}

async function exportAllData() {
  console.log('🚀 Début de l\'exportation des données Supabase...\n');

  const exportData = {
    export_timestamp: new Date().toISOString(),
    database_url: SUPABASE_URL,
    tables: {}
  };

  for (const table of tables) {
    const data = await exportTableData(table);
    exportData.tables[table] = data;

    // Petite pause pour éviter de surcharger
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Créer le fichier d'export
  const exportFileName = `supabase-data-export-${new Date().toISOString().split('T')[0]}.json`;
  const exportPath = path.join(__dirname, exportFileName);

  fs.writeFileSync(exportPath, JSON.stringify(exportData, null, 2));

  console.log(`\n✅ Export terminé!`);
  console.log(`📁 Fichier créé: ${exportFileName}`);
  console.log(`📊 Statistiques:`);

  Object.entries(exportData.tables).forEach(([table, data]) => {
    console.log(`   - ${table}: ${data.length} enregistrements`);
  });

  console.log(`\n💡 Le fichier peut être utilisé pour restaurer les données ou analyser l'état actuel.`);
}

// Exécuter l'export
exportAllData().catch(error => {
  console.error('❌ Erreur lors de l\'export:', error);
  process.exit(1);
});
