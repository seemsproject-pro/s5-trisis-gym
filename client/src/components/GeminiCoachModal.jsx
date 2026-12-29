import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Send,
  X,
  Bot,
  User,
  RotateCcw
} from 'lucide-react';
import { askGeminiCoach, fetchCoachServerStatus } from '../services/geminiService';

const SUGGESTIONS = [
  'Evaluasi kondisi badan & BMI saya',
  'Kardio dulu atau angkat beban dulu?',
  'Menu tinggi protein murah sehari-hari?',
  'Creatine atau Whey dulu yang penting?',
  'Tips latihan dada & bahu biar cepat terbentuk'
];

let messageCounter = 1;
function generateMsgId(prefix = 'msg') {
  messageCounter += 1;
  return `${prefix}_${messageCounter}`;
}

/**
 * Renderer teks chat ringan untuk memformat **bold**, ### subjudul, dan bullet list (- / 1.)
 * tanpa menampilkan tanda bintang mentah (**) di layar.
 */
function renderInlineBold(lineText) {
  const parts = String(lineText || '').split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g);
  return parts.map((segment, idx) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <strong key={idx} className="font-bold text-white">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    if (segment.startsWith('*') && segment.endsWith('*') && segment.length > 2) {
      return (
        <em key={idx} className="italic text-amber-200/95">
          {segment.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{segment}</React.Fragment>;
  });
}

function FormattedChatText({ text, isUser }) {
  if (isUser) {
    return <div className="whitespace-pre-wrap">{text}</div>;
  }

  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="text-xs font-extrabold text-amber-300 pt-1">
              {renderInlineBold(line.replace(/^###\s+/, ''))}
            </h4>
          );
        }
        if (/^[-•]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
              <span className="flex-1">{renderInlineBold(line.replace(/^[-•]\s+/, ''))}</span>
            </div>
          );
        }
        const numbered = line.match(/^(\d+)\.\s+(.*)$/);
        if (numbered) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="font-bold text-amber-300 shrink-0">{numbered[1]}.</span>
              <span className="flex-1">{renderInlineBold(numbered[2])}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineBold(rawLine)}
          </p>
        );
      })}
    </div>
  );
}

export default function GeminiCoachModal({
  isOpen,
  onClose,
  profile,
  workoutSplit,
  macroEstimates
}) {
  const firstName = String(profile?.fullName || profile?.name || 'Sobat Trisis')
    .trim()
    .split(/\s+/)[0];

  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      role: 'model',
      text: `Halo **${firstName}**! 👋 Aku **Coach Trisis AI**. Mau ngobrol santai atau tanya apa aja seputar performa latihan, teknik otot, kardio, suplemen, atau strategi nutrisi kamu hari ini?`
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [coachStatus, setCoachStatus] = useState({
    configured: false,
    provider: 'CONVERSATIONAL_COACH',
    model: 'trisis-conversational-coach'
  });
  const messagesEndRef = useRef(null);

  const handleAnimatedClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose?.();
    }, 185);
  }, [isClosing, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchCoachServerStatus().then((st) => {
      if (active && st) setCoachStatus(st);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, loading]);

  if (!isOpen) return null;

  const handleSend = async (textToSend) => {
    const question = (textToSend || input).trim();
    if (!question || loading) return;

    const userMsg = {
      id: generateMsgId('user'),
      role: 'user',
      text: question
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const history = messages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await askGeminiCoach(
        question,
        { profile, workoutSplit, macroEstimates },
        history
      );

      setMessages((prev) => [
        ...prev,
        {
          id: generateMsgId('bot'),
          role: 'model',
          text: res.reply,
          source: res.source
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: generateMsgId('err'),
          role: 'model',
          text: 'Maaf, koneksi ke server Coach Trisis AI sedang terputus sesaat. Coba kirim ulang pesanmu ya!',
          source: 'ERROR'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: `Obrolan baru siap, **${firstName}**! 💪 Mau bahas latihan, progres beban, atau menu nutrisi apa sekarang?`
      }
    ]);
  };

  const badgeText =
    coachStatus.provider === 'GEMINI'
      ? 'Gemini AI Live'
      : coachStatus.provider === 'GROQ'
      ? 'Llama 3.3 AI Live'
      : 'Fitness AI Ready';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) handleAnimatedClose();
      }}
      className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md ${
        isClosing ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
      }`}
    >
      <div
        className={`w-full sm:max-w-lg bg-gradient-to-b from-[#151823] to-[#0B0D14] rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-white/[0.1] flex flex-col h-[88dvh] sm:h-[620px] max-h-(--sheet-max-h) overflow-hidden ${
          isClosing ? 'modal-card-exit' : 'modal-card-enter'
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="coach-modal-title"
      >
        <div className="h-1 w-full bg-gradient-to-r from-amber-500/40 via-amber-300 to-amber-500/40 shrink-0" />

        <div className="sm:hidden flex justify-center pt-2 pb-0.5 bg-zinc-900/50 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/18" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between bg-zinc-900/50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center relative">
              <Sparkles className="w-4 h-4" />
              <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -top-0.5 -right-0.5 ring-2 ring-[#111319]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="coach-modal-title" className="text-sm font-extrabold text-white">
                  Coach Trisis AI
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                  {badgeText}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Asisten Performa Latihan, Otot &amp; Nutrisi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReset}
              title="Mulai obrolan baru"
              className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleAnimatedClose}
              className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Area Percakapan */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#090A0E]/90">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold mt-0.5 ${
                  msg.role === 'user'
                    ? 'bg-amber-400 text-neutral-950'
                    : 'bg-zinc-800/90 text-amber-400 border border-white/[0.08]'
                }`}
              >
                {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
              </div>

              <div
                className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs ${
                  msg.role === 'user'
                    ? 'bg-amber-400 text-neutral-950 font-semibold rounded-tr-sm shadow-sm'
                    : 'bg-[#131620] text-zinc-200 border border-white/[0.08] rounded-tl-sm'
                }`}
              >
                <FormattedChatText text={msg.text} isUser={msg.role === 'user'} />
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-zinc-800 border border-white/[0.08] text-amber-400 flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5 animate-pulse" />
              </div>
              <div className="bg-[#131620] rounded-2xl rounded-tl-sm px-4 py-3 border border-white/[0.08] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                <span className="text-[11px] text-zinc-400 ml-1.5">Mengetik balasan...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Saran Pertanyaan Cepat */}
        <div className="px-3.5 py-2 bg-[#11131B] border-t border-white/[0.07] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {SUGGESTIONS.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSend(item)}
              disabled={loading}
              className="text-[11px] whitespace-nowrap px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-amber-400/15 hover:text-amber-300 hover:border-amber-400/30 text-zinc-300 transition-all cursor-pointer border border-white/[0.07] shrink-0"
            >
              {item}
            </button>
          ))}
        </div>

        {/* Input Chat */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 pb-safe bg-[#11131B] border-t border-white/[0.07] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ketik pesan apa saja ke Coach Trisis AI..."
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-2xl border border-white/[0.09] bg-zinc-950/80 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-2xl btn-gold-luxury disabled:opacity-40 text-neutral-950 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Kirim pesan"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
