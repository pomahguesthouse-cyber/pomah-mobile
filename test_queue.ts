import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Read .env.local or similar if available to get supabase credentials
// Alternatively, search for the supabase url and key in the project
const envContent = fs.readFileSync('.env', 'utf8').split('\n');
let url = '';
let key = '';

envContent.forEach(line => {
  if (line.startsWith('VITE_SUPABASE_URL=')) url = line.split('=')[1].trim();
  if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) key = line.split('=')[1].trim();
});

if (url && key) {
  const supabase = createClient(url, key);
  
  async function test() {
    const { data: qData, error: qErr } = await supabase.from('wa_message_queue').select('*').order('created_at', { ascending: false }).limit(5);
    console.log("Queue Error:", qErr);
    console.log("Queue Data:", qData);
    
    const { data: pData, error: pErr } = await supabase.from('properties').select('fonnte_token');
    console.log("Props:", pData, pErr);
  }
  
  test();
} else {
  console.log("Supabase credentials not found in .env");
}
