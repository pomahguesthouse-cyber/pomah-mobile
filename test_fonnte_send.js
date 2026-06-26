import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://gofvxeiulaljwyfyhnww.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdvZnZ4ZWl1bGFsand5Znlobnd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTYxMzQsImV4cCI6MjA5NDMzMjEzNH0.hYJqRzZa5l2lW1ttLSc1VRbW-NgayPvUY-Be7QLLxtU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testFonnteSend() {
  const { data: prop } = await supabase.from('properties').select('fonnte_token').limit(1).single();
  const token = prop?.fonnte_token;
  
  if (!token) {
    console.error("No Fonnte token");
    return;
  }

  try {
    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        'Authorization': token,
      },
      body: new URLSearchParams({
        target: '6281234567890', // Dummy number
        message: 'Test message for Fonnte API response format',
        countryCode: '62'
      })
    });

    const json = await res.json();
    console.log("Fonnte Response Status:", res.status);
    console.log("Fonnte Response JSON:");
    console.log(JSON.stringify(json, null, 2));
  } catch (e) {
    console.error("Error:", e);
  }
}

testFonnteSend();
