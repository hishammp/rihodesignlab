import { useState } from "react";
import { Sparkles, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { admin, copyText, errorText } from "@/lib/api";

export const Snapshot = () => {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      const r = await admin.post("/admin/snapshot");
      setText(r.data.summary);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => { await copyText(text); toast.success("Summary copied"); };

  return (
    <section data-testid="ai-snapshot" className="relative bg-[#0F382C] text-white rounded-xl p-6 h-full flex flex-col overflow-hidden grain">
      <div className="relative flex items-end justify-between gap-4">
        <div>
          <p className="label-caps !text-[#C9D6A8]">AI daily snapshot</p>
          <h2 className="font-serif-d text-2xl mt-1">Today's top follow-ups</h2>
        </div>
        <button data-testid="snapshot-generate-btn" onClick={generate} disabled={busy}
          className="rounded-full bg-[#3D532B] hover:bg-[#4d6a36] px-4 py-2 text-sm flex items-center gap-2 disabled:opacity-60 transition-colors">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} {text ? "Regenerate" : "Generate"}
        </button>
      </div>
      <textarea data-testid="snapshot-text" readOnly value={busy ? "Ashaan is reviewing your leads…" : text}
        placeholder="Tap Generate for a one-glance summary of today's hot follow-ups and priority sites."
        className="relative mt-5 flex-1 min-h-[220px] w-full bg-white/5 border border-white/15 rounded-lg p-4 text-sm leading-relaxed text-white/90 placeholder:text-white/40 resize-none outline-none font-mono-d" />
      <button data-testid="snapshot-copy-btn" onClick={copy} disabled={!text || busy}
        className="relative mt-4 self-start rounded-full bg-white text-[#0F382C] px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-40 hover:bg-[#EFECE4] transition-colors">
        <Copy className="w-4 h-4" /> Copy Summary
      </button>
    </section>
  );
};
