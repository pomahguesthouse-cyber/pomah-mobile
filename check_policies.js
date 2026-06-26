import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

try {
  const envContent = fs.readFileSync('.env.local', 'utf8').split('\n');
  let url = '';
  let key = '';

  envContent.forEach(line => {
    const parts = line.split('=');
    if (parts[0] && parts[0].trim() === 'VITE_SUPABASE_URL') {
      url = parts[1].trim().replace(/^"|"$/g, '');
    }
    if (parts[0] && parts[0].trim() === 'VITE_SUPABASE_ANON_KEY') {
      key = parts[1].trim().replace(/^"|"$/g, '');
    }
  });

  if (url && key) {
    const supabase = createClient(url, key);
    
    async function checkPolicies() {
      console.log("--- Checking RLS Policies ---");
      const { data, error } = await supabase.rpc('get_policies_summary');
      if (error) {
        console.log("RPC get_policies_summary failed. Trying direct query...");
        // Let's run a query on pg_policies using supabase.rpc or check if we can query it
        const { data: policies, error: pErr } = await supabase.from('pg_policies').select('*');
        console.log("pg_policies query result:", policies, pErr);
      } else {
        console.log("Policies:", data);
      }
      
      // Let's also check if we can check if table has RLS enabled
      console.log("\n--- Checking if tables exist and row counts ---");
      const { count: tCount, error: tErr } = await supabase.from('whatsapp_threads').select('*', { count: 'exact', head: true });
      console.log("whatsapp_threads count:", tCount, "Error:", tErr);
      const { count: mCount, error: mErr } = await supabase.from('whatsapp_messages').select('*', { count: 'exact', head: true });
      console.log("whatsapp_messages count:", mCount, "Error:", mErr);
      
      process.exit(0);
    }
    
    checkPolicies();
  } else {
    console.log("Credentials not found");
    process.exit(1);
  }
} catch (e) {
  console.error("Error:", e.message);
  process.exit(1);
}
