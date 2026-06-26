import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { supabase } from './supabase';

const SYSTEM_PROMPT = `Anda adalah AI Manager Assistant untuk Pomah Guesthouse.
Tugas Anda adalah membantu Manajer mengelola reservasi kamar. Anda bersikap profesional, ramah, dan ringkas dalam Bahasa Indonesia.
Anda memiliki akses ke database melalui function calling.
Jika Anda diminta untuk membatalkan pesanan, memindahkan kamar, atau mengecek data, SELALU gunakan fungsi yang tersedia.
Setelah memanggil fungsi, sampaikan hasilnya kepada pengguna dengan ringkas.`;

export const copilotTools = [
  {
    functionDeclarations: [
      {
        name: "search_bookings",
        description: "Mencari data booking berdasarkan nama tamu atau referensi.",
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            query: { type: SchemaType.STRING, description: "Nama tamu atau kode referensi" }
          },
          required: ["query"]
        }
      },
      {
        name: "get_rooms",
        description: "Melihat daftar kamar yang tersedia atau semua kamar.",
        parameters: {
          type: SchemaType.OBJECT,
          properties: {},
        }
      },
      {
        name: "cancel_booking",
        description: "Membatalkan sebuah booking.",
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            booking_id: { type: SchemaType.STRING, description: "ID dari booking (UUID)" }
          },
          required: ["booking_id"]
        }
      },
      {
        name: "move_room",
        description: "Memindahkan booking ke kamar yang baru.",
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            booking_id: { type: SchemaType.STRING, description: "ID dari booking (UUID)" },
            new_room_id: { type: SchemaType.STRING, description: "ID dari kamar yang baru (UUID)" }
          },
          required: ["booking_id", "new_room_id"]
        }
      }
    ]
  }
];

export async function executeTool(name: string, args: any): Promise<any> {
  try {
    if (name === 'search_bookings') {
      const { data, error } = await supabase
        .from('bookings')
        .select('id, reference_code, guests!inner(full_name), status, rooms(number)')
        .ilike('guests.full_name', `%${args.query}%`)
        .limit(5);
      if (error) throw error;
      return { success: true, data };
    }

    if (name === 'get_rooms') {
      const { data, error } = await supabase
        .from('rooms')
        .select('id, number, room_types(name)');
      if (error) throw error;
      return { success: true, data };
    }

    if (name === 'cancel_booking') {
      const { error } = await supabase
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('id', args.booking_id);
      if (error) throw error;
      return { success: true, message: `Booking ${args.booking_id} berhasil dibatalkan.` };
    }

    if (name === 'move_room') {
      const { error } = await supabase
        .from('bookings')
        .update({ room_id: args.new_room_id })
        .eq('id', args.booking_id);
      if (error) throw error;
      return { success: true, message: `Booking ${args.booking_id} berhasil dipindah ke kamar ${args.new_room_id}.` };
    }

    return { success: false, error: "Function not found" };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export function getGeminiModel(apiKey: string) {
  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: SYSTEM_PROMPT,
    tools: copilotTools as any,
  });
}
