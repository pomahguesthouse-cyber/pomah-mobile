import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

try {
  const envContent = fs.readFileSync('.env.local', 'utf8').split('\n');
  let url = '';
  let key = '';

  envContent.forEach(line => {
    const parts = line.split('=');
    if (parts[0].trim() === 'VITE_SUPABASE_URL') {
      url = parts[1].trim().replace(/^"|"$/g, '');
    }
    if (parts[0].trim() === 'VITE_SUPABASE_ANON_KEY') {
      key = parts[1].trim().replace(/^"|"$/g, '');
    }
  });

  console.log("Credentials URL:", url);

  if (url && key) {
    const supabase = createClient(url, key);
    
    async function test() {
      const { data: bookings, error: bErr } = await supabase.from('bookings').select('id, reference_code, check_in, check_out, room_id, status');
      console.log("Bookings count:", bookings?.length, "Error:", bErr);
      if (bookings) {
        const assigned = bookings.filter(b => b.room_id !== null);
        console.log("Assigned bookings count:", assigned.length);
        console.log("Assigned bookings sample:", assigned.slice(0, 5));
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
