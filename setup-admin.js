const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://uggtzdoueogrciqckmjr.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVnZ3R6ZG91ZW9ncmNpcWNrbWpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3ODU1MDAsImV4cCI6MjA5NTM2MTUwMH0.IHAYQsav4-BWIYvlvGVgiCKmYePQG8Ghsf6_zujo0lw';

const supabase = createClient(supabaseUrl, supabaseKey);

async function setupAdmin() {
  console.log('Setting up default admin...');
  const { data, error } = await supabase.from('users').insert([{
    full_name: 'Super Admin',
    cnic: '1111111111111',
    password: 'admin',
    role: 'admin',
    is_active: true
  }]);
  
  if (error) {
    console.error('Failed to create admin:', error.message);
  } else {
    console.log('Admin user created successfully!');
    console.log('Login credentials:');
    console.log('CNIC: 11111-1111111-1 (enter as 1111111111111)');
    console.log('Password: admin');
  }
}

setupAdmin();
