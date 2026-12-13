import { useState } from "react";
import { Search, Download } from "lucide-react";
import { toast } from "sonner";
import { admin, errorText } from "@/lib/api";
import { LeadBadge, fmtDate } from "@/components/admin/LeadBadge";

const FILTERS = ["All", "Hot", "Warm", "Cold"];

const exportCsv = async () => {
  try {
    const r = await admin.get("/admin/leads/export", { responseType: "blob" });
    const name = r.headers["content-disposition"]?.match(/filename="(.+)"/)?.[1] || "riho-leads.csv";
    const url = URL.createObjectURL(r.data);
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    toast.error(errorText(e));
  }
};

export const LeadsTable = ({ leads, onSelect }) => {
  const [filter, setFilter] = useState("All");
  const [q, setQ] = useState("");
  const rows = leads.filter((l) => (filter === "All" || l.label === filter)
    && `${l.name} ${l.phone} ${l.location}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <section data-testid="leads-table-section" className="bg-white border border-[#E0DAD0] rounded-xl">
      <div className="p-6 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E0DAD0]">
        <div>
          <p className="label-caps">Pipeline</p>
          <h2 className="font-serif-d text-2xl text-[#0F382C] mt-1">Leads</h2>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5C6B64]" />
            <input data-testid="leads-search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, place"
              className="bg-[#F8F6F0] rounded-full pl-9 pr-4 py-2 text-sm outline-none focus:ring-1 focus:ring-[#0F382C] w-56" />
          </div>
          {FILTERS.map((f) => (
            <button key={f} data-testid={`leads-filter-${f.toLowerCase()}`} onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-2 text-sm transition-colors ${filter === f ? "bg-[#0F382C] text-white" : "bg-[#F8F6F0] text-[#5C6B64] hover:bg-[#EFECE4]"}`}>{f}</button>
          ))}
          <button data-testid="leads-export-btn" onClick={exportCsv}
            className="rounded-full border border-[#0F382C] text-[#0F382C] px-4 py-2 text-sm flex items-center gap-2 hover:bg-[#0F382C] hover:text-white transition-colors">
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="text-left text-xs text-[#5C6B64] border-b border-[#E0DAD0]">
              {["Name", "Phone", "Location", "Project type", "Date", "Label"].map((h) => <th key={h} className="font-medium px-6 py-3">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} data-testid={`lead-row-${l.id}`} onClick={() => onSelect(l)}
                className="border-b border-[#E0DAD0]/60 hover:bg-[#F8F6F0] cursor-pointer transition-colors">
                <td className="px-6 py-4 font-medium text-[#0F382C]">
                  {l.name || "—"}{l.status === "new" && <span className="ml-2 text-[10px] font-mono-d text-[#3D532B] uppercase">new</span>}
                </td>
                <td className="px-6 py-4 font-mono-d text-xs">{l.phone}</td>
                <td className="px-6 py-4">{l.location}</td>
                <td className="px-6 py-4">{[l.category, l.construction_type].filter(Boolean).join(" · ")}</td>
                <td className="px-6 py-4 text-[#5C6B64]">{fmtDate(l.created_at)}</td>
                <td className="px-6 py-4"><LeadBadge label={l.label} testId={`lead-label-${l.id}`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p data-testid="leads-empty" className="text-center text-sm text-[#5C6B64] py-16">
            No leads yet. Enquiries captured by Ashaan will appear here.
          </p>
        )}
      </div>
    </section>
  );
};
