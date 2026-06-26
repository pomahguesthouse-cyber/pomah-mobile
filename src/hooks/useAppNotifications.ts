import { useEffect } from 'react';
import { LocalNotifications } from '@capacitor/local-notifications';
import { supabase } from '../lib/supabase';

export function useAppNotifications() {
  useEffect(() => {
    let mounted = true;

    const setupNotifications = async () => {
      // Minta izin (hanya muncul di Android 13+)
      const permStatus = await LocalNotifications.requestPermissions();
      if (permStatus.display !== 'granted') {
        console.log('User denied notification permissions');
        return;
      }

      // Berlangganan Booking Baru
      supabase.channel('bookings_notif')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'bookings' },
          async (payload) => {
            if (!mounted) return;
            const b = payload.new;
            await LocalNotifications.schedule({
              notifications: [
                {
                  title: 'Booking Baru!',
                  body: `Ada pesanan kamar baru (Ref: ${b.reference_code || b.id.slice(0, 8)})`,
                  id: new Date().getTime(),
                  schedule: { at: new Date(Date.now() + 1000) },
                  sound: undefined,
                  attachments: undefined,
                  actionTypeId: '',
                  extra: null
                }
              ]
            });
          }
        )
        .subscribe();

      // Berlangganan WhatsApp Baru Masuk
      supabase.channel('wa_notif')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'whatsapp_messages' },
          async (payload) => {
            if (!mounted) return;
            const msg = payload.new;
            
            // Kita hanya notifikasi pesan MASUK
            if (msg.direction === 'in') {
              // Ambil nama dari thread
              const { data: thread } = await supabase
                .from('whatsapp_threads')
                .select('display_name, phone')
                .eq('id', msg.thread_id)
                .single();
              
              const sender = thread?.display_name || thread?.phone || 'Pelanggan';

              await LocalNotifications.schedule({
                notifications: [
                  {
                    title: `Pesan WA dari ${sender}`,
                    body: msg.body?.slice(0, 100) || 'Mengirim media/file',
                    id: new Date().getTime() + 1,
                    schedule: { at: new Date(Date.now() + 1000) },
                  }
                ]
              });
            }
          }
        )
        .subscribe();
    };

    setupNotifications();

    return () => {
      mounted = false;
      supabase.removeChannel(supabase.channel('bookings_notif'));
      supabase.removeChannel(supabase.channel('wa_notif'));
    };
  }, []);
}
