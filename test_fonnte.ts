import { supabase } from './src/lib/supabase';

async function test() {
  console.log("Starting...");
  const { data, error } = await supabase.from('properties').select('fonnte_token');
  console.log("Data:", data);
  console.log("Error:", error);
}

test();
