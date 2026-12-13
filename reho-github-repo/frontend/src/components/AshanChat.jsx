import { useEffect, useRef, useState } from "react";
import { X, Send, RotateCcw, CheckCircle2 } from "lucide-react";
import { API } from "@/lib/api";

const GREETING = "Namaste! I'm Ashaan from Riho Design Lab, Calicut. I'd love to help with your project. May I have your name and phone number to begin?\n\nനമസ്കാരം! മലയാളത്തിലും സംസാരിക്കാം — താങ്കളുടെ പേരും ഫോൺ നമ്പറും പറയാമോ?";
const newSession = () => `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const Bubble = ({ m, i }) => (
  <div className={`flex items-end gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
    {m.role !== "user" && <img src="/ashaan.jpg" alt="" className="w-6 h-6 rounded-full object-cover shrink-0" />}
    <div data-testid={`chat-msg-${m.role}-${i}`}
      className={`max-w-[82%] px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${m.role === "user"
        ? "bg-[#0F382C] text-white rounded-2xl rounded-br-sm"
        : "bg-white border border-[#E0DAD0] text-[#1A2421] rounded-2xl rounded-bl-sm"}`}>
      {m.content || <span className="flex gap-1 py-1">{[0, 1, 2].map((d) => <span key={d} className="dot w-1.5 h-1.5 bg-[#3D532B] rounded-full" style={{ animationDelay: `${d * 0.2}s` }} />)}</span>}
    </div>
  </div>
);

export const AshanChat = ({ open, setOpen }) => {
  const [session, setSession] = useState(newSession);
  const [msgs, setMsgs] = useState([{ role: "assistant", content: GREETING }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, open, done]);

  const append = (text) => setMsgs((p) => {
    const c = [...p];
    c[c.length - 1] = { ...c[c.length - 1], content: c[c.length - 1].content + text };
    return c;
  });

  const send = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy || done) return;
    setInput("");
    setBusy(true);
    setMsgs((p) => [...p, { role: "user", content: text }, { role: "assistant", content: "" }]);
    try {
      const res = await fetch(`${API}/chat/stream`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session, message: text }),
      });
      if (!res.ok) throw new Error("bad");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done: d } = await reader.read();
        if (d) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop();
        for (const p of parts) {
          if (!p.startsWith("data: ")) continue;
          const ev = JSON.parse(p.slice(6));
          if (ev.type === "delta" || ev.type === "error") append(ev.content);
          if (ev.type === "complete") setDone(true);
        }
      }
    } catch {
      append("Sorry, I couldn't connect just now. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setSession(newSession());
    setMsgs([{ role: "assistant", content: GREETING }]);
    setDone(false);
  };

  return (
    <>
      {!open && (
        <button data-testid="ashan-chat-open-btn" onClick={() => setOpen(true)} aria-label="Chat with Ashaan"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex items-center gap-2.5 rounded-full bg-[#0F382C] text-white p-1.5 sm:pr-5 shadow-2xl hover:bg-[#3D532B] transition-colors">
          <span className="relative flex">
            <img src="/ashaan.jpg" alt="" className="w-11 h-11 rounded-full object-cover border-2 border-white/20" />
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-[#9BC26B] rounded-full border-2 border-[#0F382C]" />
          </span>
          <span className="hidden sm:inline text-sm">Chat with Ashaan</span>
        </button>
      )}
      {open && (
        <div data-testid="ashan-chat-panel"
          className="fixed z-50 inset-x-2 bottom-2 h-[min(78dvh,620px)] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px] sm:h-[600px] flex flex-col bg-[#F8F6F0] rounded-2xl shadow-2xl border border-[#E0DAD0] overflow-hidden rise">
          <div className="bg-[#0F382C] text-white px-4 py-3 flex items-center gap-3">
            <img src="/ashaan.jpg" alt="Ashaan" data-testid="ashan-avatar" className="w-10 h-10 rounded-full object-cover border border-white/20" />
            <div className="flex-1 min-w-0">
              <p className="font-medium leading-tight">Ashaan</p>
              <p className="text-[11px] text-white/60 truncate">Riho Design Lab · English & മലയാളം</p>
            </div>
            <button data-testid="ashan-chat-restart-btn" onClick={restart} title="New conversation" className="p-2 hover:bg-white/10 rounded-full"><RotateCcw className="w-4 h-4" /></button>
            <button data-testid="ashan-chat-close-btn" onClick={() => setOpen(false)} aria-label="Close chat" className="p-2 hover:bg-white/10 rounded-full"><X className="w-4 h-4" /></button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-3" data-testid="ashan-chat-messages">
            {msgs.map((m, i) => <Bubble key={i} m={m} i={i} />)}
            {done && (
              <div data-testid="ashan-chat-complete" className="flex items-center gap-2 text-xs text-[#3D532B] justify-center pt-2">
                <CheckCircle2 className="w-4 h-4" /> Enquiry received — expect a call soon.
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={send} className="px-3 pt-3 pb-safe border-t border-[#E0DAD0] bg-white flex gap-2">
            <input data-testid="ashan-chat-input" value={input} onChange={(e) => setInput(e.target.value)} disabled={done}
              placeholder={done ? "Chat complete — tap ↻ to restart" : "Type your reply…"} enterKeyHint="send"
              className="flex-1 min-w-0 bg-[#F8F6F0] rounded-full px-4 py-2.5 text-base sm:text-sm outline-none focus:ring-1 focus:ring-[#0F382C] disabled:opacity-60" />
            <button data-testid="ashan-chat-send-btn" disabled={busy || done || !input.trim()}
              className="w-10 h-10 rounded-full bg-[#0F382C] text-white flex items-center justify-center disabled:opacity-40 hover:bg-[#3D532B] transition-colors">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
