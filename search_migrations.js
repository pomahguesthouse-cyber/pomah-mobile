import fs from 'fs';
import path from 'path';

const dir = 'c:/Users/LENOVO/Documents/GitHub/new-pomah/supabase/migrations';
const files = fs.readdirSync(dir);

files.forEach(file => {
  if (file.endsWith('.sql')) {
    const filePath = path.join(dir, file);
    const content = fs.readFileSync(filePath, 'utf8');
    if (content.includes('whatsapp_threads') || content.includes('whatsapp_messages')) {
      console.log(`=== File: ${file} ===`);
      const lines = content.split('\n');
      lines.forEach((line, idx) => {
        if (line.toLowerCase().includes('policy') || line.toLowerCase().includes('enable row level security')) {
          console.log(`  Line ${idx + 1}: ${line}`);
        }
      });
    }
  }
});
