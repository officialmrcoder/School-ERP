const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://uggtzdoueogrciqckmjr.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnZ3R6ZG91ZW9ncmNpcWNrbWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3ODU1MDAsImV4cCI6MjA5NTM2MTUwMH0.IHAYQsav4-BWIYvlvGVgiCKmYePQG8Ghsf6_zujo0lw';

const supabase = createClient(supabaseUrl, supabaseKey);

async function reset() {
  const tables = [
    'fee_collection',
    'attendance',
    'test_marks',
    'tests',
    'students',
    'sessions',
    'users',
    'schools'
  ];

  for (const table of tables) {
    console.log('Deleting data from ' + table + '...');
    const { data, error } = await supabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) {
      console.log('Failed to delete ' + table + ': ' + error.message);
    } else {
      console.log('Successfully cleared ' + table);
    }
  }
}

reset();
