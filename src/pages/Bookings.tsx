import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Calendar as CalendarIcon, User, CreditCard, X, ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Loader2, ChevronDown, Send, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CapacitorHttp } from '@capacitor/core';
import { useLocation, useNavigate } from 'react-router-dom';
import NewBookingSheet from './NewBookingSheet';
import { registerBackHandler } from '../components/BackButtonHandler';
import { generateInvoiceBlob } from '../lib/pdf';

// Helper to format date
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.toDateString() === today.toDateString()) return 'Hari ini';
  if (date.toDateString() === yesterday.toDateString()) return 'Kemarin';
  if (date.toDateString() === tomorrow.toDateString()) return 'Besok';
  
  return date.toLocaleDateString('id-ID', { month: 'short', day: 'numeric' });
};

const formatDateShort = (dateString: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatDateTime = (dateString: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const datePart = date.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timePart = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} ${timePart}`;
};

const formatStatus = (status: string) => {
  if (!status) return 'Unknown';
  return status.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

const getMidnightUTCTimestamp = (dateInput: any) => {
  if (!dateInput) return NaN;
  let d: Date;
  if (typeof dateInput === 'string') {
    const parts = dateInput.split('T')[0].split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      return Date.UTC(year, month, day);
    }
    d = new Date(dateInput);
  } else {
    d = dateInput;
  }
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
};

const diffDays = (date1: any, date2: any) => {
  const t1 = getMidnightUTCTimestamp(date1);
  const t2 = getMidnightUTCTimestamp(date2);
  if (isNaN(t1) || isNaN(t2)) return 0;
  return (t1 - t2) / (1000 * 60 * 60 * 24);
};

const bookingColors = [
  'bg-emerald-600',
  'bg-amber-600',
  'bg-purple-600',
  'bg-rose-600',
  'bg-blue-600',
  'bg-indigo-600',
  'bg-teal-600',
];

const getBookingColor = (bookingId: string) => {
  let hash = 0;
  for (let i = 0; i < bookingId.length; i++) {
    hash = bookingId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return bookingColors[Math.abs(hash) % bookingColors.length];
};

export default function Bookings() {
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [bookings, setBookings] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // View states
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('calendar');
  const [calendarScope, setCalendarScope] = useState<'day' | 'week' | 'month'>('week');
  
  // Date state
  const [currentDate, setCurrentDate] = useState(new Date());

  // NewBookingSheet states
  const [showNewBooking, setShowNewBooking] = useState(false);
  const [editingBooking, setEditingBooking] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [sendingInvoice, setSendingInvoice] = useState(false);

  useEffect(() => {
    if (location.state?.action === 'new_booking') {
      setShowNewBooking(true);
      // Clean up the state so it doesn't reopen on reload
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  const handleSendInvoice = async () => {
    if (!selectedBooking) return;
    
    const phone = selectedBooking.guests?.phone;
    if (!phone) {
      alert("Tamu ini tidak memiliki nomor telepon (WhatsApp). Silakan edit booking untuk menambahkan nomor.");
      return;
    }

    setSendingInvoice(true);
    try {
      const { data: prop } = await supabase.from('properties').select('*').limit(1).single();
      const token = prop?.fonnte_token;
      if (!token) throw new Error("Fonnte token tidak ditemukan. Mohon setel di menu Pengaturan.");

      // 1. Generate PDF Blob locally
      const pdfBlob = await generateInvoiceBlob(selectedBooking, prop);

      // 2. Upload to Supabase Storage
      const storagePath = `invoices/${selectedBooking.id}.pdf`;
      const { error: uploadErr } = await supabase.storage
        .from('room-images')
        .upload(storagePath, pdfBlob, { contentType: 'application/pdf', upsert: true });

      if (uploadErr) {
        throw new Error("Gagal mengupload PDF ke server: " + uploadErr.message);
      }

      // 3. Get Public URL
      const { data: publicUrlData } = supabase.storage.from('room-images').getPublicUrl(storagePath);
      const pdfUrl = publicUrlData.publicUrl;

      // 4. Send via Fonnte with URL
      const isPaid = selectedBooking.payment_status === 'paid';
      const msgText = isPaid
        ? `Halo ${selectedBooking.guests?.full_name},\n\n` +
          `Berikut adalah Tanda Terima (Kwitansi) pelunasan untuk reservasi Anda di ${prop?.name || 'Pomah Guesthouse'}.\n\n` +
          `Terima kasih dan sampai jumpa!`
        : `Halo ${selectedBooking.guests?.full_name},\n\n` +
          `Berikut adalah Invoice tagihan untuk reservasi Anda di ${prop?.name || 'Pomah Guesthouse'}.\n\n` +
          `Silakan unduh dokumen yang terlampir untuk melihat detail rincian tagihan serta instruksi pembayaran.\n\nTerima kasih.`;

      const filenamePrefix = isPaid ? 'Kwitansi' : 'Invoice';

      const options = {
        url: 'https://api.fonnte.com/send',
        headers: { 'Authorization': token, 'Content-Type': 'application/json' },
        data: { 
          target: phone, 
          message: msgText, 
          url: pdfUrl,
          filename: `${filenamePrefix}-${selectedBooking.reference_code || selectedBooking.id.slice(0, 8)}.pdf`,
          countryCode: '62' 
        }
      };

      const fonnteRes = await CapacitorHttp.post(options);
      if (fonnteRes.status !== 200) {
        throw new Error('Gagal mengirim ke Fonnte: ' + JSON.stringify(fonnteRes.data));
      }

      // Rekam ke database chat whatsapp
      const { data: thread } = await supabase.from('whatsapp_threads').select('id').eq('phone', phone).maybeSingle();
      let threadId = thread?.id;

      if (!threadId) {
        const { data: newThread } = await supabase.from('whatsapp_threads').insert({
          phone: phone,
          display_name: selectedBooking.guests?.full_name || phone,
          status: 'open'
        }).select('id').single();
        if (newThread) threadId = newThread.id;
      }

      if (threadId) {
        const { error: rpcErr } = await supabase.rpc('save_outbound_whatsapp', {
          p_thread_id: threadId,
          p_body: msgText
        } as any);
        if (rpcErr) {
           await supabase.from('whatsapp_messages').insert({ thread_id: threadId, direction: 'out', body: msgText } as any);
        }
      }

      alert("Invoice berhasil dikirim via WhatsApp!");
    } catch (e: any) {
      console.error(e);
      alert("Gagal mengirim invoice: " + (e.message || JSON.stringify(e)));
    } finally {
      setSendingInvoice(false);
    }
  };

  const fetchData = async () => {
    try {
      const [bookingsRes, roomsRes] = await Promise.all([
        supabase.from('bookings').select(`
          id, reference_code, check_in, check_out, status, payment_status, adults, children, nightly_rate, nights, total_amount, paid_amount, source, special_requests, internal_notes, room_id, created_at,
          guests ( id, full_name, phone, email, country ),
          rooms ( id, number ),
          room_types ( id, name ),
          booking_rooms ( id, room_id, room_type_id, nightly_rate )
        `).order('created_at', { ascending: false }),
        supabase.from('rooms').select(`
          id, number, room_type_id, status,
          room_types ( id, name )
        `).order('number')
      ]);

      if (bookingsRes.error) throw bookingsRes.error;
      if (roomsRes.error) throw roomsRes.error;

      // Flatten bookings: resolve room_id from booking_rooms junction table
      // This is necessary because the new-pomah website stores room assignments
      // in the booking_rooms table, not in bookings.room_id
      const rawBookings = bookingsRes.data || [];
      const allRooms = roomsRes.data || [];
      const flattened: any[] = [];

      for (const b of rawBookings) {
        const bRooms = (b as any).booking_rooms ?? [];
        const roomAssignments = bRooms
          .map((br: any) => {
            const matchedRoom = allRooms.find((r: any) => r.id === br.room_id);
            return {
              ...br,
              room_number: matchedRoom?.number,
              room_type_name: matchedRoom?.room_types?.name,
            };
          });

        if (b.room_id) {
          // Legacy / manager-os style: room_id directly on booking
          flattened.push({
            ...b,
            booking_rooms: undefined,
            booking_room_count: 1,
            booking_room_numbers: b.rooms?.number ? [b.rooms.number] : [],
          });
        } else if (bRooms.length > 0) {
          // new-pomah style: room assignment in booking_rooms junction table
          for (const br of roomAssignments) {
            const matchedRoom = allRooms.find((r: any) => r.id === br.room_id);
            flattened.push({
              ...b,
              booking_rooms: undefined,
              booking_room_count: roomAssignments.length,
              booking_room_numbers: roomAssignments.map((room: any) => room.room_number).filter(Boolean),
              booking_room_id: br.id,
              room_id: br.room_id,
              room_type_id: br.room_type_id,
              nightly_rate: br.nightly_rate || b.nightly_rate,
              rooms: matchedRoom ? { id: matchedRoom.id, number: matchedRoom.number } : null,
              room_types: matchedRoom?.room_types ? matchedRoom.room_types : b.room_types,
            });
          }
        } else {
          // No room assigned at all
          flattened.push({
            ...b,
            booking_rooms: undefined,
            booking_room_count: 0,
            booking_room_numbers: [],
          });
        }
      }

      setBookings(flattened);
      setRooms(allRooms);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    const channel = supabase.channel('bookings_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => fetchData())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (!showNewBooking && !selectedBooking) return;

    return registerBackHandler(() => {
      if (showNewBooking) {
        setShowNewBooking(false);
        setEditingBooking(null);
        return true;
      }
      if (selectedBooking) {
        setSelectedBooking(null);
        return true;
      }
      return false;
    });
  }, [showNewBooking, selectedBooking]);

  const filteredBookings = bookings.filter((b) => {
    const term = search.toLowerCase();
    const guestName = (b.guests?.full_name || '').toLowerCase();
    const refCode = (b.reference_code || '').toLowerCase();
    return guestName.includes(term) || refCode.includes(term);
  });

  const listBookings = useMemo(() => {
    const byId = new Map<string, any>();

    for (const booking of filteredBookings) {
      if (!byId.has(booking.id)) {
        byId.set(booking.id, booking);
      }
    }

    return Array.from(byId.values());
  }, [filteredBookings]);

  const getRoomSummary = (booking: any) => {
    const roomCount = Number(booking.booking_room_count || 0);
    const roomNumbers = Array.isArray(booking.booking_room_numbers)
      ? booking.booking_room_numbers.filter(Boolean)
      : [];

    if (roomCount > 1) {
      return `${roomCount} kamar${roomNumbers.length ? `: ${roomNumbers.join(', ')}` : ''}`;
    }

    return `${booking.room_types?.name || 'Kamar'} : ${booking.rooms?.number || '-'}`;
  };

  // Calendar Helpers
  const nextPeriod = () => {
    const next = new Date(currentDate);
    if (calendarScope === 'week') next.setDate(next.getDate() + 7);
    else if (calendarScope === 'day') next.setDate(next.getDate() + 1);
    else next.setMonth(next.getMonth() + 1);
    setCurrentDate(next);
  };

  const prevPeriod = () => {
    const prev = new Date(currentDate);
    if (calendarScope === 'week') prev.setDate(prev.getDate() - 7);
    else if (calendarScope === 'day') prev.setDate(prev.getDate() - 1);
    else prev.setMonth(prev.getMonth() - 1);
    setCurrentDate(prev);
  };

  // Bulletproof short day formatter
  const getDayName = (date: Date) => {
    const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    return days[date.getDay()];
  };

  // Compute days range based on calendarScope
  const calendarDays = useMemo(() => {
    const days = [];
    const start = new Date(currentDate);
    
    if (calendarScope === 'day') {
      // 3 days: Yesterday, Today, Tomorrow
      start.setDate(start.getDate() - 1);
      for (let i = 0; i < 3; i++) {
        days.push(new Date(start));
        start.setDate(start.getDate() + 1);
      }
    } else if (calendarScope === 'week') {
      // 7 days starting from Monday of the week of currentDate
      const day = start.getDay() || 7;
      start.setDate(start.getDate() - day + 1);
      for (let i = 0; i < 7; i++) {
        days.push(new Date(start));
        start.setDate(start.getDate() + 1);
      }
    } else {
      // Month view: All days of the current month
      start.setDate(1);
      const year = start.getFullYear();
      const month = start.getMonth();
      const totalDays = new Date(year, month + 1, 0).getDate();
      for (let i = 0; i < totalDays; i++) {
        days.push(new Date(start));
        start.setDate(start.getDate() + 1);
      }
    }
    return days;
  }, [currentDate, calendarScope]);

  const viewStartDate = calendarDays[0];
  const colMinWidth = calendarScope === 'day' ? 120 : calendarScope === 'week' ? 80 : 50;
  const gridWidth = 100 + calendarDays.length * colMinWidth;

  const handleDelete = async () => {
    if (!selectedBooking || deleting) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('bookings').delete().eq('id', selectedBooking.id);
      if (error) throw error;
      setSelectedBooking(null);
      fetchData();
    } catch (e: any) {
      alert('Gagal menghapus booking: ' + (e.message || 'Unknown error'));
    } finally {
      setDeleting(false);
    }
  };

  const upcomingCheckins = useMemo(() => {
    const today = new Date();
    today.setHours(0,0,0,0);
    const uniqueBookings = Array.from(new Map(bookings.map(b => [b.id, b])).values());

    return uniqueBookings
      .filter(b => b.status !== 'cancelled' && new Date(b.check_in) >= today)
      .sort((a, b) => new Date(a.check_in).getTime() - new Date(b.check_in).getTime())
      .slice(0, 5);
  }, [bookings]);

  return (
    <div className="flex flex-col h-full bg-zinc-950 relative overflow-hidden">
      {/* Header & View Toggles */}
      <div className="p-4 space-y-4 shrink-0 bg-zinc-950 sticky top-0 z-20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button className="p-2 -ml-2 rounded-full hover:bg-zinc-800 transition-colors">
              <ChevronLeft className="w-5 h-5 text-zinc-100" />
            </button>
            <h2 className="text-lg font-bold text-zinc-50">Booking Calendar</h2>
          </div>
          <div className="flex items-center gap-3">
            <button className="p-2 bg-transparent hover:bg-zinc-900 rounded-full transition-colors">
              <Search className="w-5 h-5 text-zinc-400" />
            </button>
            <button className="p-2 bg-transparent hover:bg-zinc-900 rounded-full transition-colors" onClick={() => setViewMode(viewMode === 'list' ? 'calendar' : 'list')}>
              <CalendarIcon className="w-5 h-5 text-zinc-400" />
            </button>
            <button
              onClick={() => { setEditingBooking(null); setShowNewBooking(true); }}
              className="p-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded-lg transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>

        {viewMode === 'calendar' && (
          <>
            {/* Month & Year Title */}
            <div className="flex items-center gap-2">
              <button onClick={prevPeriod} className="p-1 hover:bg-zinc-800 rounded-md"><ChevronLeft className="w-4 h-4 text-zinc-400" /></button>
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1">
                {currentDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
                <ChevronDown className="w-3 h-3 text-zinc-400" />
              </h3>
              <button onClick={nextPeriod} className="p-1 hover:bg-zinc-800 rounded-md"><ChevronRight className="w-4 h-4 text-zinc-400" /></button>
            </div>

            {/* Day / Week / Month Scopes */}
            <div className="flex bg-zinc-900/80 p-1 rounded-xl border border-zinc-800/60">
              {(['day', 'week', 'month'] as const).map(scope => (
                <button 
                  key={scope}
                  onClick={() => setCalendarScope(scope)}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all capitalize ${
                    calendarScope === scope 
                      ? 'bg-emerald-600 text-zinc-50 shadow-md' 
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {scope}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex-1 overflow-y-auto pb-24 hide-scrollbar">
        {viewMode === 'list' ? (
          /* List View fallback */
          <div className="p-4 space-y-3">
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input type="text" placeholder="Search bookings..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl pl-10 pr-4 py-3 text-zinc-100 focus:ring-2 focus:ring-emerald-500/50" />
            </div>
            {loading ? <div className="text-zinc-500 text-center py-10">Loading...</div> : 
             listBookings.length === 0 ? <div className="text-zinc-500 text-center py-10">No bookings</div> : 
             listBookings.map(b => (
              <div key={b.id} onClick={() => setSelectedBooking(b)} className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 flex items-stretch gap-4 cursor-pointer active:scale-[0.98] transition-transform">
                {/* Left side: Guest & Room */}
                <div className="w-[30%] flex flex-col justify-center pr-2">
                  <h3 className="text-base font-bold text-zinc-100 leading-tight truncate">{b.guests?.full_name || 'No Name'}</h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    {getRoomSummary(b)}
                  </p>
                </div>

                {/* Vertical Divider */}
                <div className="w-px bg-zinc-700/50 my-1" />

                {/* Middle side: Dates & Duration */}
                <div className="flex-1 flex flex-col justify-center pl-2">
                  <p className="text-xs font-semibold text-zinc-300 uppercase tracking-wide">
                    {formatDateShort(b.check_in)} - {formatDateShort(b.check_out)}
                  </p>
                  <p className="text-sm font-bold text-zinc-100 mt-0.5">{b.nights || 1} Malam</p>
                  <p className="text-[10px] text-zinc-500 mt-3">
                    Dibuat : {formatDateTime(b.created_at)}
                  </p>
                </div>

                {/* Right side: Price & Status */}
                <div className="w-[30%] flex flex-col items-end justify-between">
                  <p className={`text-sm font-bold ${b.payment_status === 'paid' ? 'text-emerald-500' : 'text-red-500'}`}>
                    {new Intl.NumberFormat('id-ID').format(b.total_amount || 0)},-
                  </p>
                  <div className="mt-auto pt-2">
                    <StatusBadge status={b.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Gantt Calendar View */
          <div className="flex flex-col space-y-8">
            <div className="overflow-x-auto hide-scrollbar bg-zinc-950 border-y border-zinc-800/80">
              <div className="flex flex-col pb-4" style={{ minWidth: `${gridWidth}px` }}>
                
                {/* Timeline Header */}
                <div className="flex border-b border-zinc-800">
                  <div className="w-[100px] shrink-0 bg-zinc-950 sticky left-0 z-10 border-r border-zinc-800" />
                  {calendarDays.map(date => {
                    const isToday = date.toDateString() === new Date().toDateString();
                    return (
                      <div 
                        key={date.toISOString()} 
                        className="flex-1 flex flex-col items-center justify-center py-3 border-l border-zinc-800"
                        style={{ minWidth: `${colMinWidth}px` }}
                      >
                        <span className="text-[10px] text-zinc-400 font-bold uppercase">{getDayName(date)}</span>
                        <span className={`text-sm font-bold mt-1 ${isToday ? 'bg-emerald-500 text-zinc-950 w-6 h-6 rounded-full flex items-center justify-center' : 'text-zinc-200'}`}>
                          {date.getDate()}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Rooms Grid */}
                <div className="relative">
                  {rooms.map(room => {
                    const roomBookings = bookings.filter(b => b.room_id === room.id && b.status !== 'cancelled');

                    return (
                      <div key={room.id} className="flex border-b border-zinc-800/50 group">
                        {/* Sticky left column */}
                        <div className="w-[100px] shrink-0 bg-zinc-950 flex flex-col justify-center py-2 px-3 sticky left-0 z-10 border-r border-zinc-800">
                          <span className="text-sm font-bold text-zinc-100">{room.number}</span>
                          <span className="text-[10px] text-zinc-500 truncate">{room.room_types?.name}</span>
                        </div>

                        {/* Grid row */}
                        <div className="flex-1 relative flex" style={{ minHeight: '44px' }}>
                          {/* Vertical + horizontal grid lines */}
                          {calendarDays.map((_, i) => (
                            <div 
                              key={i} 
                              className="flex-1 border-l border-zinc-800/40 border-dashed flex items-center" 
                              style={{ minWidth: `${colMinWidth}px` }}
                            >
                              <div className="w-full border-b border-zinc-800/20" />
                            </div>
                          ))}

                          {/* Booking Bars */}
                          {roomBookings.map(b => {
                            const bStart = new Date(b.check_in);
                            const bEnd = new Date(b.check_out);
                            const totalDaysCount = calendarDays.length;
                            
                            // Check-in at 14:00 (approx +0.5 days), Check-out at 12:00 (+0.5 days)
                            const startUnit = diffDays(bStart, viewStartDate) + 0.5;
                            const endUnit = diffDays(bEnd, viewStartDate) + 0.5;

                            if (endUnit <= 0 || startUnit >= totalDaysCount) return null; // Out of view

                            const renderStart = Math.max(0, startUnit);
                            const renderEnd = Math.min(totalDaysCount, endUnit);
                            
                            const left = (renderStart / totalDaysCount) * 100;
                            const width = ((renderEnd - renderStart) / totalDaysCount) * 100;
                            
                            const isCutLeft = startUnit < 0;
                            const isCutRight = endUnit > totalDaysCount;

                            return (
                              <div
                                key={b.id}
                                onClick={() => setSelectedBooking(b)}
                                className={`absolute h-10 top-1/2 -translate-y-1/2 ${getBookingColor(b.id)} rounded-md shadow-sm border border-black/20 flex flex-col justify-center px-2 cursor-pointer active:scale-[0.98] transition-transform overflow-hidden ${isCutLeft ? 'rounded-l-none border-l-0' : ''} ${isCutRight ? 'rounded-r-none border-r-0' : ''}`}
                                style={{ left: `${left}%`, width: `${width}%`, zIndex: 5 }}
                              >
                                <div className="flex items-center gap-1.5 whitespace-nowrap">
                                  <User className="w-3 h-3 text-white/80 shrink-0" />
                                  <span className="text-xs font-bold text-white truncate">{b.guests?.full_name}</span>
                                  {!isCutRight && <span className="text-[10px] font-medium text-white/70 ml-auto pl-1">{b.nights}N</span>}
                                </div>
                                <span className="text-[10px] text-white/70 truncate pl-4">{b.adults} Adults</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Upcoming Check-in */}
            <div className="px-4">
              <h3 className="text-sm font-bold text-zinc-100 mb-3">Upcoming Check-in</h3>
              <div className="space-y-2">
                {upcomingCheckins.length === 0 ? (
                  <div className="text-zinc-500 text-xs text-center py-4 bg-zinc-900/50 rounded-xl border border-zinc-800/50">No upcoming check-ins</div>
                ) : (
                  upcomingCheckins.map(b => (
                    <div key={b.id} onClick={() => setSelectedBooking(b)} className="bg-zinc-900 rounded-xl p-3 border border-zinc-800/80 flex items-center justify-between cursor-pointer hover:bg-zinc-800/80 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${getBookingColor(b.id)}/20`}>
                          <CalendarIcon className={`w-5 h-5 ${getBookingColor(b.id).replace('bg-', 'text-')}`} />
                        </div>
                        <div>
                          <p className="font-semibold text-zinc-100 text-sm">{b.guests?.full_name}</p>
                          <p className="text-xs text-zinc-500">{formatStatus(b.source)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right hidden sm:block">
                          <p className="text-xs text-zinc-300">{getRoomSummary(b)}</p>
                          <p className="text-[10px] text-zinc-500">{formatDate(b.check_in)} • 14:00</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-zinc-600" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Booking Detail Bottom Sheet */}
      <AnimatePresence>
        {selectedBooking && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedBooking(null)} className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" />
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="fixed bottom-0 left-0 right-0 bg-zinc-950 border-t border-zinc-800 rounded-t-3xl z-50 p-6 shadow-2xl flex flex-col max-h-[85vh]">
              <div className="w-12 h-1.5 bg-zinc-800 rounded-full mx-auto mb-6"></div>
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-zinc-50">{selectedBooking.guests?.full_name || 'Unknown Guest'}</h3>
                  <p className="text-zinc-400 mt-1">{selectedBooking.reference_code} • {getRoomSummary(selectedBooking)}</p>
                </div>
                <button onClick={() => setSelectedBooking(null)} className="p-2 bg-zinc-900 rounded-full"><X className="w-5 h-5 text-zinc-400" /></button>
              </div>
              <div className="space-y-4 overflow-y-auto hide-scrollbar pb-8">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-zinc-900 rounded-xl p-3 border border-zinc-800">
                    <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">Status</p>
                    <StatusBadge status={selectedBooking.status} />
                  </div>
                  <div className="bg-zinc-900 rounded-xl p-3 border border-zinc-800">
                    <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">Payment</p>
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      <CreditCard className="w-4 h-4 text-zinc-400" />
                      <span className={selectedBooking.payment_status === 'paid' ? 'text-emerald-400' : 'text-orange-400'}>{formatStatus(selectedBooking.payment_status)}</span>
                    </div>
                  </div>
                </div>
                <div className="bg-zinc-900 rounded-xl p-3 border border-zinc-800">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2">Tanggal</p>
                  <div className="flex items-center gap-2 text-sm text-zinc-200">
                    <CalendarIcon className="w-4 h-4 text-zinc-400" />
                    <span>{formatDate(selectedBooking.check_in)}</span>
                    <span className="text-zinc-600">→</span>
                    <span>{formatDate(selectedBooking.check_out)}</span>
                    {selectedBooking.nights && <span className="text-xs text-zinc-500 ml-auto">{selectedBooking.nights} malam</span>}
                  </div>
                </div>
                <div className="space-y-2 mt-4">
                  <div className="flex gap-2">
                    <button onClick={handleSendInvoice} disabled={sendingInvoice} className="flex-1 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                      {sendingInvoice ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      {sendingInvoice ? 'Mengirim...' : 'Kirim Invoice via WA'}
                    </button>
                    <a 
                      href={`intent://send?phone=${selectedBooking?.guests?.phone?.replace(/\D/g, '').replace(/^0/, '62')}#Intent;package=com.whatsapp.w4b;scheme=whatsapp;end;`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      title="Chat WhatsApp Business"
                      className="shrink-0 flex items-center justify-center bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 px-5 rounded-xl transition-colors border border-emerald-500/20"
                    >
                      <MessageCircle className="w-5 h-5" />
                    </a>
                  </div>
                  <button onClick={() => { setEditingBooking(selectedBooking); setSelectedBooking(null); setShowNewBooking(true); }} className="w-full py-3.5 bg-zinc-800 hover:bg-zinc-700 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2">
                    <Pencil className="w-4 h-4" /> Edit Booking
                  </button>
                  <button onClick={handleDelete} disabled={deleting} className="w-full py-3.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-medium rounded-xl border border-red-500/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                    {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    {deleting ? 'Menghapus...' : 'Hapus Booking'}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <NewBookingSheet open={showNewBooking} onClose={() => { setShowNewBooking(false); setEditingBooking(null); }} onSaved={() => { fetchData(); setEditingBooking(null); }} editBooking={editingBooking} />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    'confirmed': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    'pending': 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    'checked_in': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    'checked_out': 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
    'cancelled': 'bg-red-500/10 text-red-400 border-red-500/20',
  };
  const normalizedStatus = (status || '').toLowerCase();
  const style = colors[normalizedStatus] || colors['pending'];
  return <span className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider rounded-md border ${style}`}>{formatStatus(normalizedStatus)}</span>;
}
