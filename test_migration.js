import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://gofvxeiulaljwyfyhnww.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdvZnZ4ZWl1bGFsand5Znlobnd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTYxMzQsImV4cCI6MjA5NDMzMjEzNH0.hYJqRzZa5l2lW1ttLSc1VRbW-NgayPvUY-Be7QLLxtU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  const { data, error } = await supabase.from('whatsapp_messages').select('fonnte_id').limit(1);
  if (error) {
    console.log('Error:', error.message);
  } else {
    console.log('Success! fonnte_id column exists.');
  }
}

test();
