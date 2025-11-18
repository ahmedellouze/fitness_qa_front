const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

// Use anon key which should work for basic operations
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

console.log('Connecting to Supabase at:', supabaseUrl);

const supabase = createClient(supabaseUrl, supabaseKey);

// Try to create the functions directly via SQL
async function createFunctions() {
  try {
    console.log('Attempting to create RPC functions...');

    // Read the SQL file
    const sqlContent = fs.readFileSync('scripts/trainee-questions-functions.sql', 'utf8');

    // Split into individual statements
    const statements = sqlContent.split(';').filter(stmt => stmt.trim().length > 0);

    for (const statement of statements) {
      if (statement.trim()) {
        console.log('Executing:', statement.substring(0, 100) + '...');

        try {
          const { data, error } = await supabase.rpc('exec_sql', { sql: statement });
          if (error) {
            console.error('Error executing statement:', error);
          } else {
            console.log('✅ Statement executed successfully');
          }
        } catch (err) {
          console.error('Exception executing statement:', err.message);
        }
      }
    }

  } catch (error) {
    console.error('Global error:', error);
  }
}

createFunctions();
