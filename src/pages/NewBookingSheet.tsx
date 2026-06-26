import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, User, Calendar, BedDouble, CreditCard, FileText, ChevronDown, Loader2, Plus, Minus } from 'lucide-react';
import { supabase } from '../lib/supabase';

const STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'checked_in', label: 'Checked In' },
  { value: 'checked_out', label: 'Checked Out' },
  { value: 'cancelled', label: 'Cancelled' },
];

const SOURCES = [
  { value: 'direct', label: 'Direct' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'walk_in', label: 'Walk-in' },
  { value: 'website', label: 'Website' },
];

const PAYMENT_STATUSES = [
  { value: 'unpaid', label: 'Belum Bayar' },
  { value: 'partial', label: 'Sebagian' },
  { value: 'paid', label: 'Lunas' },
];

function todayIso() {
  return new Date().toISOString().split('T')[0];
}

function plusDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function nights(ci: string, co: string) {
  const a = Date.parse(`${ci}T00:00:00Z`);
  const b = Date.parse(`${co}T00:00:00Z`);
  return Math.max(0, Math.round((b - a) / 86400000));
}

const formatIDR = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })
    .format(Math.round(n)).replace('IDR', 'Rp');

type Room = { id: string; number: string; room_types: { id: string; name: string; base_rate: number } | null };

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editBooking?: any; // if set, we're in edit mode
};

export default function NewBookingSheet({ open, onClose, onSaved, editBooking }: Props) {
  const isEdit = !!editBooking;

  const [rooms, setRooms] = useState<Room[]>([]);
  const [propertyId, setPropertyId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookedRoomIds, setBookedRoomIds] = useState<Set<string>>(new Set());

  // Form state
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestCountry, setGuestCountry] = useState('');
  const [checkIn, setCheckIn] = useState(todayIso());
  const [checkOut, setCheckOut] = useState(plusDays(todayIso(), 1));
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [selectedNightlyRate, setSelectedNightlyRate] = useState(0);
  const [status, setStatus] = useState('confirmed');
  const [source, setSource] = useState('direct');
  const [paymentStatus, setPaymentStatus] = useState('unpaid');
  const [paidAmount, setPaidAmount] = useState(0);
  const [specialRequests, setSpecialRequests] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    fetchData();
    if (isEdit) prefillEdit();
    else resetForm();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    
    const fetchBookedRooms = async () => {
      try {
        const { data, error } = await supabase
          .from('bookings')
          .select('id, room_id, check_in, check_out, booking_rooms(room_id)')
          .neq('status', 'cancelled');
          
        if (error) {
          console.error("Fetch bookings error:", error);
          return;
        }
          
        const ids = new Set<string>();
        data?.forEach(b => {
          if (isEdit && editBooking && b.id === editBooking.id) return;
          if (!b.check_in || !b.check_out) return;
          
          // Strict overlap check using YYYY-MM-DD strings
          const bCheckIn = b.check_in.split('T')[0];
          const bCheckOut = b.check_out.split('T')[0];
          
          if (checkIn < bCheckOut && checkOut > bCheckIn) {
            if (b.room_id) ids.add(b.room_id);
            if (b.booking_rooms && Array.isArray(b.booking_rooms)) {
              b.booking_rooms.forEach((br: any) => { if (br.room_id) ids.add(br.room_id); });
            }
          }
        });
        
        setBookedRoomIds(ids);
        
        // If currently selected room becomes unavailable, clear selection
        if (selectedRoomId && ids.has(selectedRoomId)) {
          setSelectedRoomId('');
          setSelectedNightlyRate(0);
        }
      } catch (err) {
        console.error("Failed to fetch booked rooms", err);
      }
    };
    
    fetchBookedRooms();
  }, [checkIn, checkOut, open, isEdit, editBooking, selectedRoomId]);

  const fetchData = async () => {
    const { data: propData } = await supabase.from('properties').select('id').limit(1).single();
    if (propData) setPropertyId(propData.id);

    const { data: roomData } = await supabase
      .from('rooms')
      .select('id, number, room_types(id, name, base_rate)')
      .order('number');
    if (roomData) setRooms(roomData as any);
  };

  const prefillEdit = () => {
    setGuestName(editBooking.guests?.full_name || '');
    setGuestPhone(editBooking.guests?.phone || '');
    setGuestEmail(editBooking.guests?.email || '');
    setGuestCountry(editBooking.guests?.country || '');
    setCheckIn(editBooking.check_in || todayIso());
    setCheckOut(editBooking.check_out || plusDays(todayIso(), 1));
    setAdults(editBooking.adults || 2);
    setChildren(editBooking.children || 0);
    setSelectedRoomId(editBooking.rooms?.id || editBooking.room_id || '');
    setSelectedNightlyRate(editBooking.nightly_rate || 0);
    setStatus(editBooking.status || 'confirmed');
    setSource(editBooking.source || 'direct');
    setPaymentStatus(editBooking.payment_status || 'unpaid');
    setPaidAmount(editBooking.paid_amount || 0);
    setSpecialRequests(editBooking.special_requests || '');
    setInternalNotes(editBooking.internal_notes || '');
  };

  const resetForm = () => {
    setGuestName(''); setGuestPhone(''); setGuestEmail(''); setGuestCountry('');
    setCheckIn(todayIso()); setCheckOut(plusDays(todayIso(), 1));
    setAdults(2); setChildren(0);
    setSelectedRoomId(''); setSelectedNightlyRate(0);
    setStatus('confirmed'); setSource('direct');
    setPaymentStatus('unpaid'); setPaidAmount(0);
    setSpecialRequests(''); setInternalNotes('');
  };

  const nightCount = nights(checkIn, checkOut);
  const totalAmount = selectedNightlyRate * Math.max(nightCount, 1);

  const handleRoomChange = (roomId: string) => {
    setSelectedRoomId(roomId);
    const room = rooms.find(r => r.id === roomId);
    setSelectedNightlyRate(Number(room?.room_types?.base_rate || 0));
  };

  const handleSubmit = async () => {
    if (!guestName.trim()) { setError('Nama tamu wajib diisi'); return; }
    if (nightCount < 1) { setError('Tanggal check-out harus setelah check-in'); return; }
    if (!selectedRoomId && !isEdit) { setError('Pilih kamar terlebih dahulu'); return; }
    if (!propertyId) { setError('Tidak dapat menemukan property'); return; }

    setLoading(true);
    setError(null);

    try {
      if (isEdit) {
        // Update existing booking
        const room = rooms.find(r => r.id === selectedRoomId);
        const { error: err } = await supabase
          .from('bookings')
          .update({
            room_id: selectedRoomId || null,
            room_type_id: room?.room_types?.id || null,
            check_in: checkIn,
            check_out: checkOut,
            adults,
            children,
            status: status as any,
            source: source as any,
            payment_status: paymentStatus as any,
            paid_amount: paidAmount,
            total_amount: totalAmount || editBooking.total_amount,
            nightly_rate: selectedNightlyRate || editBooking.nightly_rate,
            nights: nightCount,
            special_requests: specialRequests || null,
            internal_notes: internalNotes || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editBooking.id);
        if (err) throw err;
      } else {
        // Upsert guest
        let guestId: string;
        const { data: existingGuest } = await supabase
          .from('guests')
          .select('id')
          .eq('full_name', guestName.trim())
          .maybeSingle();

        if (existingGuest) {
          guestId = existingGuest.id;
          await supabase.from('guests').update({ phone: guestPhone || null, email: guestEmail || null, country: guestCountry || null }).eq('id', guestId);
        } else {
          const { data: newGuest, error: guestErr } = await supabase
            .from('guests')
            .insert({ full_name: guestName.trim(), phone: guestPhone || null, email: guestEmail || null, country: guestCountry || null })
            .select('id').single();
          if (guestErr) throw guestErr;
          guestId = newGuest.id;
        }

        // Create booking
        const room = rooms.find(r => r.id === selectedRoomId);
        const { error: bookErr } = await supabase.from('bookings').insert({
          guest_id: guestId,
          property_id: propertyId,
          room_id: selectedRoomId,
          room_type_id: room?.room_types?.id || null,
          check_in: checkIn,
          check_out: checkOut,
          adults,
          children,
          status: status as any,
          source: source as any,
          payment_status: paymentStatus as any,
          paid_amount: paidAmount,
          total_amount: totalAmount,
          nightly_rate: selectedNightlyRate,
          nights: nightCount,
          special_requests: specialRequests || null,
          internal_notes: internalNotes || null,
        });
        if (bookErr) throw bookErr;
      }

      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message || 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 220 }}
            className="fixed bottom-0 left-0 right-0 bg-zinc-950 border-t border-zinc-800 rounded-t-3xl z-50 flex flex-col max-h-[95vh]"
          >
            {/* Handle */}
            <div className="w-12 h-1.5 bg-zinc-800 rounded-full mx-auto mt-3 mb-2 shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between px-5 pb-3 shrink-0 border-b border-zinc-800/50">
              <div>
                <h2 className="text-lg font-bold text-zinc-50">{isEdit ? 'Edit Booking' : 'Booking Baru'}</h2>
                <p className="text-xs text-zinc-500">{isEdit ? 'Perbarui informasi booking' : '1 tamu • 1 kamar'}</p>
              </div>
              <button onClick={onClose} className="p-2 bg-zinc-900 rounded-full">
                <X className="w-5 h-5 text-zinc-400" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl text-sm">{error}</div>
              )}

              {/* Guest info — hide in edit mode (guest linked) */}
              {!isEdit && (
                <Section icon={<User className="w-4 h-4" />} title="Informasi Tamu">
                  <FieldInput label="Nama Lengkap *" value={guestName} onChange={setGuestName} placeholder="Nama tamu..." />
                  <FieldInput label="Nomor HP / WhatsApp" value={guestPhone} onChange={setGuestPhone} placeholder="+62..." type="tel" />
                  <FieldInput label="Email" value={guestEmail} onChange={setGuestEmail} placeholder="email@..." type="email" />
                  <FieldInput label="Negara Asal" value={guestCountry} onChange={setGuestCountry} placeholder="mis. Indonesia" />
                </Section>
              )}

              {/* Dates */}
              <Section icon={<Calendar className="w-4 h-4" />} title="Tanggal Menginap">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-500">Check-In *</label>
                    <input type="date" value={checkIn} onChange={e => { setCheckIn(e.target.value); if (e.target.value >= checkOut) setCheckOut(plusDays(e.target.value, 1)); }}
                      className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-500">Check-Out *</label>
                    <input type="date" value={checkOut} min={plusDays(checkIn, 1)} onChange={e => setCheckOut(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50" />
                  </div>
                </div>
                {nightCount >= 1 && (
                  <p className="text-xs text-emerald-400 font-medium mt-2">{nightCount} malam</p>
                )}
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <CounterField label="Dewasa" value={adults} min={1} max={20} onChange={setAdults} />
                  <CounterField label="Anak-anak" value={children} min={0} max={20} onChange={setChildren} />
                </div>
              </Section>

              {/* Room */}
              <Section icon={<BedDouble className="w-4 h-4" />} title="Pilihan Kamar *">
                <div className="relative">
                  <select
                    value={selectedRoomId}
                    onChange={e => handleRoomChange(e.target.value)}
                    className="w-full appearance-none bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-3 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
                  >
                    <option value="">-- Pilih Kamar (Terisi: {bookedRoomIds.size}) --</option>
                    {rooms.filter(r => !bookedRoomIds.has(r.id)).map(r => (
                      <option key={r.id} value={r.id}>
                        Kamar {r.number} - {r.room_types?.name || 'Tanpa Tipe'} • {formatIDR(Number(r.room_types?.base_rate || 0))}/mlm
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                </div>
                {selectedNightlyRate > 0 && nightCount >= 1 && (
                  <p className="text-xs text-zinc-400 mt-2">
                    {formatIDR(selectedNightlyRate)} × {nightCount} malam = <span className="text-emerald-400 font-semibold">{formatIDR(totalAmount)}</span>
                  </p>
                )}
              </Section>

              {/* Status */}
              <Section icon={<FileText className="w-4 h-4" />} title="Status Booking">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-500">Status</label>
                    <div className="relative">
                      <select value={status} onChange={e => setStatus(e.target.value)}
                        className="w-full appearance-none bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50">
                        {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-zinc-500">Sumber</label>
                    <div className="relative">
                      <select value={source} onChange={e => setSource(e.target.value)}
                        className="w-full appearance-none bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50">
                        {SOURCES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </Section>

              {/* Payment */}
              <Section icon={<CreditCard className="w-4 h-4" />} title="Pembayaran">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-500">Status Pembayaran</label>
                  <div className="flex gap-2">
                    {PAYMENT_STATUSES.map(p => (
                      <button key={p.value} onClick={() => {
                        setPaymentStatus(p.value);
                        if (p.value === 'paid') setPaidAmount(totalAmount);
                        if (p.value === 'unpaid') setPaidAmount(0);
                      }}
                        className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition-colors ${paymentStatus === p.value
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-500'}`}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1 mt-3">
                  <label className="text-xs text-zinc-500">Jumlah Dibayar (Rp)</label>
                  <input type="number" min={0} step={10000} value={paidAmount}
                    onChange={e => setPaidAmount(Number(e.target.value) || 0)}
                    className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50" />
                </div>
                {totalAmount > 0 && (
                  <div className="mt-3 p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-xs space-y-1">
                    <div className="flex justify-between text-zinc-400"><span>Total</span><span className="font-semibold text-zinc-200">{formatIDR(totalAmount)}</span></div>
                    <div className="flex justify-between text-zinc-400"><span>Dibayar</span><span>{formatIDR(paidAmount)}</span></div>
                    <div className="flex justify-between border-t border-zinc-800 pt-1 mt-1">
                      <span className="text-zinc-400">Sisa</span>
                      <span className={`font-bold ${Math.max(0, totalAmount - paidAmount) > 0 ? 'text-orange-400' : 'text-emerald-400'}`}>
                        {formatIDR(Math.max(0, totalAmount - paidAmount))}
                      </span>
                    </div>
                  </div>
                )}
              </Section>

              {/* Notes */}
              <Section icon={<FileText className="w-4 h-4" />} title="Catatan">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-500">Permintaan Khusus (dari tamu)</label>
                  <textarea value={specialRequests} onChange={e => setSpecialRequests(e.target.value)} rows={2}
                    placeholder="mis. early check-in, extra bed..."
                    className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 resize-none" />
                </div>
                <div className="space-y-1 mt-3">
                  <label className="text-xs text-zinc-500">Catatan Internal (staff only)</label>
                  <textarea value={internalNotes} onChange={e => setInternalNotes(e.target.value)} rows={2}
                    placeholder="Catatan internal..."
                    className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 resize-none" />
                </div>
              </Section>

              {/* Bottom spacer */}
              <div className="h-4" />
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-zinc-800/50 shrink-0 space-y-2">
              <button onClick={handleSubmit} disabled={loading}
                className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                {loading ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Booking'}
              </button>
              <button onClick={onClose} className="w-full py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-medium rounded-xl border border-zinc-800 transition-colors">
                Batal
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <div className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-400">{icon}</div>
        <h3 className="text-sm font-semibold text-zinc-200">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function FieldInput({ label, value, onChange, placeholder, type = 'text' }: any) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-zinc-500">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl px-3 py-2.5 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500/50" />
    </div>
  );
}

function CounterField({ label, value, min, max, onChange }: any) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-zinc-500">{label}</label>
      <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        <button onClick={() => onChange(Math.max(min, value - 1))} className="px-3 py-2.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors">
          <Minus className="w-4 h-4" />
        </button>
        <span className="flex-1 text-center text-sm font-semibold text-zinc-100">{value}</span>
        <button onClick={() => onChange(Math.min(max, value + 1))} className="px-3 py-2.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors">
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
