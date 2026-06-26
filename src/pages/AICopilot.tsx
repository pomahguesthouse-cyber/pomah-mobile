import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send, Sparkles, User, Bot, Loader2 } from 'lucide-react';
import { getGeminiModel, executeTool } from '../lib/ai';

export default function AICopilot() {
  const [messages, setMessages] = useState([
    { id: 1, role: 'ai', content: 'Halo! Saya AI Manager Assistant Pomah Guesthouse. Ada yang bisa saya bantu terkait operasional hari ini?' }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const suggestions = [
    "Occupancy hari ini?",
    "Ada tamu VIP minggu ini?",
    "Review task housekeeping",
    "Berapa revenue bulan lalu?"
  ];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Simpan instance chat agar history (turn) terjaga
  const chatSessionRef = useRef<any>(null);

  const handleSend = async (text: string) => {
    if (!text.trim()) return;
    
    const apiKey = localStorage.getItem('gemini_api_key');
    if (!apiKey) {
      setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: text }, { id: Date.now()+1, role: 'ai', content: 'Silakan masukkan Gemini API Key di menu Settings terlebih dahulu untuk menggunakan AI Copilot.' }]);
      return;
    }

    // Add user message
    const userMsg = { id: Date.now(), role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      if (!chatSessionRef.current) {
        const model = getGeminiModel(apiKey);
        chatSessionRef.current = model.startChat();
      }

      const chat = chatSessionRef.current;
      let result = await chat.sendMessage(text);
      
      // Jika AI merespons dengan panggilan fungsi (tool call)
      const functionCalls = result.response.functionCalls();
      if (functionCalls && functionCalls.length > 0) {
        const call = functionCalls[0];
        
        // Kasih info sementara ke user bahwa sistem sedang bekerja
        setMessages(prev => [...prev, { id: Date.now(), role: 'ai', content: `[Mengeksekusi: ${call.name}...]` }]);
        
        // Panggil fungsi database lokal
        const apiResponse = await executeTool(call.name, call.args);
        
        // Kirim hasil fungsi kembali ke Gemini agar Gemini memberi kesimpulan
        result = await chat.sendMessage([{
          functionResponse: {
            name: call.name,
            response: apiResponse
          }
        }]);
      }

      // Add final AI response
      const aiMsg = { 
        id: Date.now() + 1, 
        role: 'ai', 
        content: result.response.text() 
      };
      
      // Jika sebelumnya ada status mengeksekusi, kita replace pesan terakhir
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last.content.startsWith('[Mengeksekusi')) {
          return [...prev.slice(0, -1), aiMsg];
        }
        return [...prev, aiMsg];
      });

    } catch (error: any) {
      console.error(error);
      setMessages(prev => [...prev, { id: Date.now() + 1, role: 'ai', content: `Maaf, terjadi kesalahan: ${error.message}` }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-70px)] bg-background">
      {/* Header */}
      <div className="p-4 shrink-0 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-10 border-b border-zinc-800/50 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
          <Sparkles className="w-5 h-5 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold tracking-tight text-zinc-50">AI Copilot</h2>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs text-zinc-400">Online & Ready</span>
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-6 pb-4"
      >
        {messages.map((msg) => (
          <motion.div 
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${
              msg.role === 'user' 
                ? 'bg-zinc-800 border-zinc-700' 
                : 'bg-emerald-500/10 border-emerald-500/20'
            }`}>
              {msg.role === 'user' ? <User className="w-4 h-4 text-zinc-400" /> : <Bot className="w-4 h-4 text-emerald-400" />}
            </div>
            
            <div className={`px-4 py-3 rounded-2xl max-w-[80%] text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-zinc-800 text-zinc-100 rounded-tr-sm'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-tl-sm'
            }`}>
              {msg.content}
            </div>
          </motion.div>
        ))}

        {isTyping && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="flex gap-3 flex-row"
          >
            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border bg-emerald-500/10 border-emerald-500/20">
              <Bot className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="px-4 py-3 rounded-2xl bg-zinc-900 border border-zinc-800 rounded-tl-sm flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce"></span>
              <span className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
              <span className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
            </div>
          </motion.div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 shrink-0 bg-zinc-950 border-t border-zinc-800/50 pb-safe">
        {/* Suggestions */}
        <div className="flex overflow-x-auto gap-2 pb-3 hide-scrollbar -mx-4 px-4 snap-x">
          {suggestions.map((suggestion, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(suggestion)}
              className="snap-start shrink-0 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-xs text-zinc-300 whitespace-nowrap transition-colors"
            >
              {suggestion}
            </button>
          ))}
        </div>

        <div className="flex items-end gap-2 bg-zinc-900 border border-zinc-800 p-1.5 rounded-2xl focus-within:border-emerald-500/50 focus-within:ring-1 focus-within:ring-emerald-500/50 transition-all">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(input);
              }
            }}
            placeholder="Tanyakan sesuatu..."
            className="flex-1 max-h-32 min-h-[40px] bg-transparent resize-none outline-none px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500"
            rows={1}
          />
          <button 
            onClick={() => handleSend(input)}
            disabled={!input.trim() || isTyping}
            className="w-10 h-10 shrink-0 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-600 text-white rounded-xl flex items-center justify-center transition-colors mb-0.5 mr-0.5"
          >
            {isTyping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 ml-0.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
