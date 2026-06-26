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
    
    async function test() {
      console.log("--- Fetching a thread to test ---");
      const { data: threads, error: tErr } = await supabase.from('whatsapp_threads').select('*').limit(1);
      console.log("Threads fetch result:", threads, tErr);
      
      if (threads && threads.length > 0) {
        const thread = threads[0];
        console.log(`\n--- Testing delete message dry run for thread: ${thread.id} ---`);
        
        // Fetch messages
        const { data: messages, error: mErr } = await supabase
          .from('whatsapp_messages')
          .select('id, body')
          .eq('thread_id', thread.id)
          .limit(1);
        console.log("Messages fetch result:", messages, mErr);
        
        if (messages && messages.length > 0) {
          const msg = messages[0];
          console.log(`Trying to delete message: ${msg.id} ("${msg.body}")`);
          const { error: delMsgErr } = await supabase.from('whatsapp_messages').delete().eq('id', msg.id);
          console.log("Delete message result error:", delMsgErr);
        }
        
        console.log(`\nTrying to delete thread: ${thread.id}`);
        const { error: delThreadErr } = await supabase.from('whatsapp_threads').delete().eq('id', thread.id);
        console.log("Delete thread result error:", delThreadErr);
      } else {
        console.log("No threads found in database.");
      }
      process.exit(0);
    }
    
    test();
  } else {
    console.log("Credentials not found");
    process.exit(1);
  }
} catch (e) {
  console.error("Error:", e.message);
  process.exit(1);
}
