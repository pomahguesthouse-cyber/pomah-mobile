import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Search, MessageSquare, Phone, Send, ChevronLeft, RefreshCw, Loader2, CheckCheck, Trash2, MoreVertical, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CapacitorHttp } from '@capacitor/core';
import { registerBackHandler } from '../components/BackButtonHandler';

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}j`;
  return `${Math.floor(h / 24)}h`;
}

function initials(name?: string | null, phone?: string) {
  const src = name ?? phone ?? '?';
  return src.split(' ').filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join('');
}

const INTENT_STYLES: Record<string, { label: string; color: string }> = {
  booking_inquiry: { label: 'Booking', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  service_request: { label: 'Service', color: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
  complaint: { label: 'Komplain', color: 'bg-red-500/10 text-red-400 border-red-500/20' },
  feedback: { label: 'Feedback', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  other: { label: 'Lainnya', color: 'bg-zinc-700/50 text-zinc-400 border-zinc-700' },
};

export default function WhatsApp() {
  const [threads, setThreads] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [activeThread, setActiveThread] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Deletion UI states
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showDeleteThreadConfirm, setShowDeleteThreadConfirm] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [showDeleteMsgConfirm, setShowDeleteMsgConfirm] = useState(false);
  const [deletingThread, setDeletingThread] = useState(false);
  const [deletingMsg, setDeletingMsg] = useState(false);

  const fetchThreads = async () => {
    try {
      const { data } = await supabase
        .from('whatsapp_threads')
        .select('*')
        .order('last_message_at', { ascending: false });
      setThreads(data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingThreads(false);
    }
  };

  const fetchMessages = async (threadId: string) => {
    setLoadingMessages(true);
    try {
      const { data } = await supabase
        .from('whatsapp_messages')
        .select('*')
        .eq('thread_id', threadId)
        .order('sent_at', { ascending: true });
      setMessages(data || []);

      // Mark as read
      await supabase
        .from('whatsapp_threads')
        .update({ unread_count: 0 })
        .eq('id', threadId);

      setThreads(prev => prev.map(t => t.id === threadId ? { ...t, unread_count: 0 } : t));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    fetchThreads();

    // Realtime subscriptions
    const threadSub = supabase
      .channel('wa-threads')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'whatsapp_threads' }, () => fetchThreads())
      .subscribe();

    return () => { supabase.removeChannel(threadSub); };
  }, []);

  useEffect(() => {
    if (!activeThread) return;
    fetchMessages(activeThread.id);
    setSelectedMessageIds([]);

    const msgSub = supabase
      .channel(`wa-msgs-${activeThread.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'whatsapp_messages', filter: `thread_id=eq.${activeThread.id}` }, payload => {
        setMessages(prev => [...prev, payload.new]);
      })
      .subscribe();

    const unregister = registerBackHandler(() => {
      setActiveThread(null);
      setMessages([]);
      setSelectedMessageIds([]);
      return true;
    });

    return () => {
      supabase.removeChannel(msgSub);
      unregister();
    };
  }, [activeThread]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!draft.trim() || !activeThread || sending) return;
    setSending(true);
    const body = draft.trim();
    setDraft('');

    try {
      let fonnteMsgId: string | null = null;
      // Fetch Fonnte token
      const { data: prop, error: propErr } = await supabase.from('properties').select('fonnte_token').limit(1).single();
      const token = prop?.fonnte_token;

      if (token) {
        try {
          const options = {
            url: 'https://api.fonnte.com/send',
            headers: {
              'Authorization': token,
              'Content-Type': 'application/json'
            },
            data: {
              target: activeThread.phone,
              message: body,
              countryCode: '62'
            }
          };

          const fonnteRes = await CapacitorHttp.post(options);
          
          if (fonnteRes.status !== 200) {
            console.error('Fonnte API error:', fonnteRes.data);
            alert('Gagal mengirim ke Fonnte: ' + JSON.stringify(fonnteRes.data));
          } else {
            console.log('Fonnte sent successfully', fonnteRes.data);
            if (fonnteRes.data && Array.isArray(fonnteRes.data.id) && fonnteRes.data.id.length > 0) {
              fonnteMsgId = fonnteRes.data.id[0];
            } else if (fonnteRes.data && typeof fonnteRes.data.id === 'string') {
              fonnteMsgId = fonnteRes.data.id;
            }
          }
        } catch (fetchErr: any) {
          console.error('Failed to contact Fonnte:', fetchErr);
          alert('Error koneksi ke Fonnte: ' + fetchErr?.message);
        }
      } else {
        console.warn('Fonnte token not found in properties');
        alert('Fonnte token tidak ditemukan di database. Pastikan token sudah diisi atau periksa akses RLS! Error: ' + propErr?.message);
      }

      // Use RPC to insert outbound message
      const { error } = await supabase.rpc('save_outbound_whatsapp', {
        p_thread_id: activeThread.id,
        p_body: body,
        p_fonnte_id: fonnteMsgId,
      } as any);

      if (error) {
        // If RPC fails, fallback to direct insert
        const { error: insertErr } = await supabase.from('whatsapp_messages').insert({
          thread_id: activeThread.id,
          direction: 'out',
          body,
          fonnte_id: fonnteMsgId,
        } as any);
        if (insertErr) throw insertErr;
      }

      // Update thread preview
      await supabase.from('whatsapp_threads').update({
        last_message_preview: body,
        last_message_at: new Date().toISOString(),
      }).eq('id', activeThread.id);

      fetchThreads();
    } catch (e: any) {
      console.error(e);
      setDraft(body); // restore on fail
    } finally {
      setSending(false);
    }
  };

  const handleDeleteThread = async () => {
    if (!activeThread || deletingThread) return;
    setDeletingThread(true);
    try {
      // Delete the thread itself. The database has ON DELETE CASCADE which will automatically
      // delete all messages and clean up the queues.
      const { data, error: threadErr } = await supabase
        .from('whatsapp_threads')
        .delete()
        .eq('id', activeThread.id)
        .select();
      if (threadErr) throw threadErr;
      if (!data || data.length === 0) {
        throw new Error("Gagal menghapus: Akses ditolak oleh sistem (RLS) atau percakapan tidak ditemukan.");
      }

      // Reset conversation pane
      setActiveThread(null);
      setMessages([]);
      setSelectedMessageIds([]);
      setShowDeleteThreadConfirm(false);
      
      // Refresh threads
      await fetchThreads();
    } catch (e: any) {
      console.error('Error deleting thread:', e);
      alert('Gagal menghapus percakapan: ' + (e.message || JSON.stringify(e)));
    } finally {
      setDeletingThread(false);
    }
  };

  const handleToggleSelectMessage = (msgId: string) => {
    setSelectedMessageIds(prev => {
      if (prev.includes(msgId)) {
        return prev.filter(id => id !== msgId);
      } else {
        return [...prev, msgId];
      }
    });
  };

  const handleDeleteMessages = async () => {
    if (selectedMessageIds.length === 0 || deletingMsg) return;
    setDeletingMsg(true);
    try {
      const { data: deletedMsgs, error } = await supabase
        .from('whatsapp_messages')
        .delete()
        .in('id', selectedMessageIds)
        .select();
      if (error) throw error;
      if (!deletedMsgs || deletedMsgs.length === 0) {
        throw new Error("Gagal menghapus: Akses ditolak oleh sistem (RLS) atau pesan tidak ditemukan.");
      }

      // Update state local messages
      const newMsgs = messages.filter(m => !selectedMessageIds.includes(m.id));
      setMessages(newMsgs);

      // Determine new preview and date for the thread
      let lastPreview = '';
      let lastAt = activeThread.created_at;
      if (newMsgs.length > 0) {
        const lastMsg = newMsgs[newMsgs.length - 1];
        lastPreview = lastMsg.body;
        lastAt = lastMsg.sent_at;
      }

      // Update thread last preview
      const { error: threadUpdateErr } = await supabase
        .from('whatsapp_threads')
        .update({
          last_message_preview: lastPreview || null,
          last_message_at: lastAt,
        })
        .eq('id', activeThread.id);

      if (threadUpdateErr) {
        console.error('Error updating thread preview:', threadUpdateErr);
      }

      // Update activeThread locally so state changes are reflected
      setActiveThread((prev: any) => ({
        ...prev,
        last_message_preview: lastPreview || null,
        last_message_at: lastAt,
      }));

      setShowDeleteMsgConfirm(false);
      setSelectedMessageIds([]);

      // Refresh threads to update sidebar listing
      await fetchThreads();
    } catch (e: any) {
      console.error('Error deleting messages:', e);
      alert('Gagal menghapus pesan: ' + (e.message || JSON.stringify(e)));
    } finally {
      setDeletingMsg(false);
    }
  };

  const filteredThreads = threads.filter(t => {
    const term = search.toLowerCase();
    return (t.display_name ?? '').toLowerCase().includes(term) ||
      (t.phone ?? '').includes(term) ||
      (t.last_message_preview ?? '').toLowerCase().includes(term);
  });

  const totalUnread = threads.reduce((s, t) => s + (t.unread_count ?? 0), 0);

  // Detail view
  if (activeThread) {
    const isSelectionMode = selectedMessageIds.length > 0;

    return (
      <div className="flex flex-col h-full bg-zinc-950 overflow-hidden">
        {/* Header */}
        {isSelectionMode ? (
          <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-850 bg-emerald-950/40 backdrop-blur-md shrink-0 animate-in fade-in slide-in-from-top-1 duration-200">
            <button
              onClick={() => setSelectedMessageIds([])}
              className="p-2 hover:bg-zinc-800/40 rounded-xl transition-colors"
            >
              <X className="w-5 h-5 text-zinc-300" />
            </button>
            <div className="flex-1">
              <p className="font-semibold text-zinc-100">{selectedMessageIds.length} terpilih</p>
            </div>
            <button
              onClick={() => setShowDeleteMsgConfirm(true)}
              className="p-2 hover:bg-zinc-800/40 text-red-400 hover:text-red-300 rounded-xl transition-all active:scale-95 flex items-center justify-center shrink-0"
              title="Hapus pesan terpilih"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md shrink-0">
            <button onClick={() => { setActiveThread(null); setMessages([]); }} className="p-2 hover:bg-zinc-800 rounded-xl transition-colors">
              <ChevronLeft className="w-5 h-5 text-zinc-300" />
            </button>
            <div className="w-9 h-9 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold text-sm shrink-0">
              {initials(activeThread.display_name, activeThread.phone)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-zinc-100 truncate">{activeThread.display_name ?? activeThread.phone}</p>
              <p className="text-xs text-zinc-500 truncate font-mono">{activeThread.phone}</p>
            </div>
            {/* AI / Human Toggle */}
            <button
              onClick={async () => {
                const newVal = !(activeThread.ai_auto ?? true);
                const { data, error } = await supabase.from('whatsapp_threads').update({ ai_auto: newVal }).eq('id', activeThread.id).select();
                if (error) {
                  alert('Gagal mengubah mode: ' + error.message);
                  return;
                }
                if (!data || data.length === 0) {
                  alert('Gagal mengubah mode: Akses ditolak (RLS).');
                  return;
                }
                setActiveThread((prev: any) => ({ ...prev, ai_auto: newVal }));
                setThreads(prev => prev.map(t => t.id === activeThread.id ? { ...t, ai_auto: newVal } : t));
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all active:scale-95 shrink-0 ${
                (activeThread.ai_auto ?? true)
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              <div className={`w-2 h-2 rounded-full ${(activeThread.ai_auto ?? true) ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              {(activeThread.ai_auto ?? true) ? 'AI Aktif' : 'Manual'}
            </button>

            {/* More Menu (Three Dot) */}
            <div className="relative shrink-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHeaderMenu(prev => !prev);
                }}
                className="p-2 hover:bg-zinc-800 rounded-xl transition-colors"
              >
                <MoreVertical className="w-5 h-5 text-zinc-300" />
              </button>
              
              {showHeaderMenu && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl bg-zinc-900 border border-zinc-800 shadow-xl py-1 z-50">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowHeaderMenu(false);
                      setShowDeleteThreadConfirm(true);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-zinc-800 flex items-center gap-2 transition-colors font-medium"
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus Percakapan
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Messages */}
        <div
          ref={scrollRef}
          onClick={() => {
            setSelectedMessageIds([]);
            setShowHeaderMenu(false);
          }}
          className="flex-1 overflow-y-auto py-4 space-y-1"
          style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60'%3E%3Ccircle cx='30' cy='30' r='1' fill='%23ffffff06'/%3E%3C/svg%3E\")" }}
        >
          {loadingMessages ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center text-zinc-500 text-sm py-12">Belum ada pesan</div>
          ) : (
            messages.map((msg, idx) => {
              const isOut = msg.direction === 'out';
              const isSelected = selectedMessageIds.includes(msg.id);
              const showDate = idx === 0 || new Date(messages[idx - 1].sent_at).toDateString() !== new Date(msg.sent_at).toDateString();
              
              return (
                <div
                  key={msg.id}
                  className={`transition-colors duration-150 ${
                    isSelected ? 'bg-emerald-500/10' : ''
                  }`}
                >
                  {showDate && (
                    <div className="flex justify-center py-3">
                      <span className="text-[10px] text-zinc-500 bg-zinc-800/80 px-3 py-1 rounded-full">
                        {new Date(msg.sent_at).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
                      </span>
                    </div>
                  )}
                  <div className={`flex ${isOut ? 'justify-end' : 'justify-start'} px-4 py-1`}>
                    <div className="relative max-w-[78%]">
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSelectMessage(msg.id);
                          setShowHeaderMenu(false);
                        }}
                        className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm cursor-pointer select-none active:opacity-90 transition-all duration-150 ${
                          isSelected
                            ? isOut
                              ? 'bg-emerald-400 text-zinc-950 ring-2 ring-emerald-300 scale-[0.98] rounded-tr-sm'
                              : 'bg-zinc-700 text-zinc-100 ring-2 ring-emerald-500/50 scale-[0.98] rounded-tl-sm'
                            : isOut
                              ? 'bg-emerald-500 text-zinc-950 rounded-tr-sm'
                              : 'bg-zinc-800 text-zinc-100 rounded-tl-sm'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                        <div className={`flex items-center gap-1 mt-1 ${isOut ? 'justify-end' : 'justify-start'}`}>
                          <span className={`text-[10px] ${isOut ? 'text-zinc-950/60' : 'text-zinc-500'}`}>
                            {new Date(msg.sent_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {isOut && <CheckCheck className="w-3 h-3 text-zinc-950/60" />}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Input */}
        <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-950 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder="Ketik pesan..."
              rows={1}
              className="flex-1 bg-zinc-900 border border-zinc-800 text-sm rounded-2xl px-4 py-3 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 resize-none min-h-[44px] max-h-[120px] overflow-y-auto"
              style={{ fieldSizing: 'content' } as any}
            />
            <button
              onClick={handleSend}
              disabled={!draft.trim() || sending}
              className="w-11 h-11 bg-emerald-500 hover:bg-emerald-400 rounded-full flex items-center justify-center transition-colors disabled:opacity-40 shrink-0"
            >
              {sending ? <Loader2 className="w-5 h-5 text-zinc-950 animate-spin" /> : <Send className="w-5 h-5 text-zinc-950" />}
            </button>
          </div>
        </div>

        {/* Delete Conversation Confirmation Modal */}
        {showDeleteThreadConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-zinc-100">Hapus seluruh percakapan?</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Tindakan ini akan menghapus seluruh percakapan dan semua pesan di dalamnya secara permanen dari database Anda.
                </p>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  onClick={() => setShowDeleteThreadConfirm(false)}
                  disabled={deletingThread}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-400 hover:bg-zinc-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={handleDeleteThread}
                  disabled={deletingThread}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-500 hover:bg-red-600 active:scale-95 text-white flex items-center gap-1.5 transition-all"
                >
                  {deletingThread ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Message Confirmation Modal */}
        {showDeleteMsgConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-zinc-100">Hapus {selectedMessageIds.length} pesan?</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Apakah Anda yakin ingin menghapus {selectedMessageIds.length} pesan terpilih dari database CRM?
                </p>
                <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 p-2 rounded-lg leading-relaxed">
                  *Pesan hanya terhapus dari database CRM ini, tidak terhapus dari HP pelanggan.
                </p>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  onClick={() => setShowDeleteMsgConfirm(false)}
                  disabled={deletingMsg}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-400 hover:bg-zinc-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={handleDeleteMessages}
                  disabled={deletingMsg}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-500 hover:bg-red-600 active:scale-95 text-white flex items-center gap-1.5 transition-all"
                >
                  {deletingMsg ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Thread list view
  return (
    <div className="flex flex-col h-full bg-zinc-950">
      {/* Header */}
      <div className="px-4 py-4 space-y-3 shrink-0 bg-zinc-950/90 backdrop-blur-md sticky top-0 z-10 border-b border-zinc-800/50">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-50">WhatsApp</h2>
            {totalUnread > 0 && (
              <p className="text-xs text-emerald-400 font-medium">{totalUnread} pesan belum dibaca</p>
            )}
          </div>
          <button onClick={fetchThreads} className="p-2 bg-zinc-900 border border-zinc-800 rounded-full hover:bg-zinc-800 transition-colors">
            <RefreshCw className="w-4 h-4 text-zinc-400" />
          </button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            type="text"
            placeholder="Cari nama, nomor, atau pesan..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 text-sm rounded-xl pl-10 pr-4 py-3 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
          />
        </div>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto pb-24">
        {loadingThreads ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
          </div>
        ) : filteredThreads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <MessageSquare className="w-10 h-10 text-zinc-700" />
            <p className="text-sm text-zinc-500">Belum ada percakapan WhatsApp</p>
          </div>
        ) : (
          filteredThreads.map((thread, idx) => {
            const intent = INTENT_STYLES[thread.intent ?? 'other'] ?? INTENT_STYLES.other;
            const unread = thread.unread_count ?? 0;
            return (
              <motion.button
                key={thread.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                onClick={() => setActiveThread(thread)}
                className="w-full flex items-center gap-3 px-4 py-4 border-b border-zinc-800/50 hover:bg-zinc-900/50 active:bg-zinc-800/50 transition-colors text-left"
              >
                {/* Avatar */}
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold shrink-0 relative ${unread > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}>
                  {initials(thread.display_name, thread.phone)}
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-emerald-500 text-zinc-950 text-[9px] font-bold rounded-full flex items-center justify-center">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`font-semibold truncate ${unread > 0 ? 'text-zinc-50' : 'text-zinc-200'}`}>
                      {thread.display_name ?? thread.phone}
                    </p>
                    <span className="text-[10px] text-zinc-500 shrink-0 font-mono">
                      {timeAgo(thread.last_message_at)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Phone className="w-3 h-3 text-zinc-600 shrink-0" />
                    <p className="text-xs text-zinc-500 font-mono truncate">{thread.phone}</p>
                  </div>
                  <p className={`text-xs truncate mt-0.5 ${unread > 0 ? 'text-zinc-300 font-medium' : 'text-zinc-500'}`}>
                    {thread.last_message_preview || 'Tidak ada pesan'}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border ${intent.color}`}>
                      {intent.label}
                    </span>
                    {thread.status === 'closed' && (
                      <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded border bg-zinc-800 text-zinc-500 border-zinc-700">
                        Closed
                      </span>
                    )}
                    {(thread as any).ai_auto === false && (
                      <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded border bg-amber-500/10 text-amber-400 border-amber-500/20">
                        Human
                      </span>
                    )}
                  </div>
                </div>
              </motion.button>
            );
          })
        )}
      </div>
    </div>
  );
}
