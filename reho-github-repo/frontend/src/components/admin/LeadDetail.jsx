import { Copy, Phone, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { admin, copyText, errorText } from "@/lib/api";
import { LeadBadge, fmtDate } from "@/components/admin/LeadBadge";

const Row = ({ k, v }) => (
  <div className="flex justify-between gap-4 py-2.5 border-b border-[#E0DAD0]/70 text-sm">
    <span className="text-[#5C6B64]">{k}</span><span className="text-right text-[#1A2421]">{v || "—"}</span>
  </div>
);

export const LeadDetail = ({ lead, onClose, onUpdated }) => {
  const copyWa = async () => { await copyText(lead.whatsapp_message); toast.success("WhatsApp message copied"); };
  const setStatus = async (status) => {
    try { const r = await admin.patch(`/admin/leads/${lead.id}`, { status }); onUpdated(r.data); }
    catch (e) { toast.error(errorText(e)); }
  };
  const resend = async () => {
    try {
      const r = await admin.post(`/admin/leads/${lead.id}/alert`);
      onUpdated(r.data);
      r.data.alert_status === "sent" ? toast.success("Alert email sent") : toast.error("Email couldn't be sent — check Universal Key balance");
    } catch (e) { toast.error(errorText(e)); }
  };
  const waLink = lead ? `https://wa.me/${lead.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(lead.whatsapp_message)}` : "";

  return (
    <Sheet open={!!lead} onOpenChange={(o) => !o && onClose()}>
      <SheetContent data-testid="lead-detail-sheet" className="w-full sm:max-w-lg overflow-y-auto bg-[#F8F6F0]">
        {lead && (
          <>
            <SheetHeader className="text-left items-start">
              <div className="w-fit"><LeadBadge label={lead.label} testId="lead-detail-label" /></div>
              <SheetTitle data-testid="lead-detail-name" className="font-serif-d text-4xl text-[#0F382C] font-normal mt-3">{lead.name}</SheetTitle>
              <SheetDescription>{fmtDate(lead.created_at)} · {lead.label_reason}</SheetDescription>
            </SheetHeader>
            <div className="mt-6 bg-white border border-[#E0DAD0] rounded-xl p-5">
              <p className="label-caps">AI summary</p>
              <p data-testid="lead-detail-summary" className="text-sm leading-relaxed mt-3 text-[#1A2421]">{lead.summary}</p>
            </div>
            <div className="mt-6">
              <Row k="Phone" v={lead.phone} />
              <Row k="Location" v={lead.location} />
              <Row k="Category" v={lead.category} />
              <Row k="Construction" v={lead.construction_type} />
              <Row k="Services" v={lead.services?.join(", ")} />
              <Row k="Timeline" v={lead.timeline} />
              <Row k="Notes" v={lead.notes} />
              <Row k="Chat language" v={lead.language} />
            </div>
            {lead.label === "Hot" && (
              <div data-testid="lead-alert-status" className="mt-4 flex items-center justify-between gap-3 text-sm bg-white border border-[#E0DAD0] rounded-xl px-4 py-3">
                <span className="text-[#5C6B64]">Email alert: <b className={lead.alert_status === "sent" ? "text-[#3D532B]" : "text-red-700"}>{lead.alert_status === "sent" ? "Sent" : lead.alert_status === "failed" ? "Failed" : "Pending"}</b></span>
                {lead.alert_status !== "sent" && (
                  <button data-testid="lead-resend-alert-btn" onClick={resend} className="text-[#0F382C] underline underline-offset-4">Send again</button>
                )}
              </div>
            )}
            <div className="mt-6 bg-[#0F382C] text-white rounded-xl p-5">
              <p className="label-caps !text-[#C9D6A8] flex items-center gap-2"><MessageSquare className="w-3.5 h-3.5" /> WhatsApp follow-up</p>
              <p data-testid="lead-detail-whatsapp" className="text-sm leading-relaxed mt-3 text-white/90">{lead.whatsapp_message}</p>
              <div className="flex flex-wrap gap-2 mt-4">
                <button data-testid="lead-copy-whatsapp-btn" onClick={copyWa} className="rounded-full bg-white text-[#0F382C] px-4 py-2 text-sm flex items-center gap-2 hover:bg-[#EFECE4]"><Copy className="w-4 h-4" /> Copy message</button>
                <a data-testid="lead-open-whatsapp-link" href={waLink} target="_blank" rel="noreferrer" className="rounded-full border border-white/40 px-4 py-2 text-sm hover:bg-white/10">Open WhatsApp</a>
                <a data-testid="lead-call-link" href={`tel:${lead.phone}`} className="rounded-full border border-white/40 px-4 py-2 text-sm flex items-center gap-2 hover:bg-white/10"><Phone className="w-4 h-4" /> Call</a>
              </div>
            </div>
            <div className="mt-6">
              <p className="label-caps">Status</p>
              <div className="flex gap-2 mt-3">
                {["new", "contacted", "closed"].map((s) => (
                  <button key={s} data-testid={`lead-status-${s}`} onClick={() => setStatus(s)}
                    className={`rounded-full px-4 py-2 text-sm capitalize transition-colors ${lead.status === s ? "bg-[#0F382C] text-white" : "bg-white border border-[#E0DAD0] text-[#5C6B64] hover:bg-[#EFECE4]"}`}>{s}</button>
                ))}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
