import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://gofvxeiulaljwyfyhnww.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdvZnZ4ZWl1bGFsand5Znlobnd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTYxMzQsImV4cCI6MjA5NDMzMjEzNH0.hYJqRzZa5l2lW1ttLSc1VRbW-NgayPvUY-Be7QLLxtU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testFonnteDeleteJson() {
  const { data: prop } = await supabase.from('properties').select('fonnte_token').limit(1).single();
  const token = prop?.fonnte_token;
  
  try {
    const res = await fetch('https://api.fonnte.com/delete-message', {
      method: 'POST',
      headers: {
        'Authorization': token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        id: '158037176'
      })
    });

    const json = await res.json();
    console.log("Delete JSON Response JSON:");
    console.log(JSON.stringify(json, null, 2));
  } catch (e) {
    console.error("Error:", e);
  }
}

testFonnteDeleteJson();
