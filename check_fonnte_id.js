import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://gofvxeiulaljwyfyhnww.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdvZnZ4ZWl1bGFsand5Znlobnd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTYxMzQsImV4cCI6MjA5NDMzMjEzNH0.hYJqRzZa5l2lW1ttLSc1VRbW-NgayPvUY-Be7QLLxtU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkFonnteId() {
  const { data, error } = await supabase
    .from('whatsapp_messages')
    .select('body, fonnte_id, sent_at')
    .order('sent_at', { ascending: false })
    .limit(5);

  if (error) {
    console.error('Error fetching messages:', error);
  } else {
    console.log('Recent messages:');
    console.table(data);
  }
}

checkFonnteId();
