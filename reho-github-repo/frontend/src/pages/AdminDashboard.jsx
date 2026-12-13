import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { admin, clearToken, errorText } from "@/lib/api";
import { Logo } from "@/components/landing/Top";
import { StatsBar } from "@/components/admin/StatsBar";
import { Checklist } from "@/components/admin/Checklist";
import { Snapshot } from "@/components/admin/Snapshot";
import { LeadsTable } from "@/components/admin/LeadsTable";
import { LeadDetail } from "@/components/admin/LeadDetail";
import { PortfolioManager } from "@/components/admin/PortfolioManager";

export default function AdminDashboard() {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState(null);
  const [selected, setSelected] = useState(null);
  const nav = useNavigate();

  const load = useCallback(async () => {
    try {
      const [l, s] = await Promise.all([admin.get("/admin/leads"), admin.get("/admin/stats")]);
      setLeads(l.data);
      setStats(s.data);
    } catch (e) {
      toast.error(errorText(e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onUpdated = (lead) => {
    setLeads((p) => p.map((x) => (x.id === lead.id ? lead : x)));
    setSelected(lead);
    admin.get("/admin/stats").then((r) => setStats(r.data));
  };

  const logout = () => { clearToken(); nav("/admin/login"); };
  const greet = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="min-h-screen bg-[#F8F6F0]" data-testid="admin-dashboard">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E0DAD0]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Logo className="h-10" />
          <div className="flex items-center gap-2">
            <button data-testid="dashboard-refresh-btn" onClick={load} className="p-2.5 rounded-full hover:bg-[#EFECE4]" title="Refresh"><RefreshCw className="w-4 h-4 text-[#0F382C]" /></button>
            <button data-testid="dashboard-logout-btn" onClick={logout} className="flex items-center gap-2 text-sm text-[#5C6B64] hover:text-[#0F382C] px-3 py-2 rounded-full hover:bg-[#EFECE4]"><LogOut className="w-4 h-4" /> Logout</button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-8">
        <div>
          <p className="label-caps">{greet}</p>
          <h1 className="font-serif-d text-4xl sm:text-5xl text-[#0F382C] mt-2">Owner's studio</h1>
        </div>
        <StatsBar stats={stats} />
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2"><Checklist /></div>
          <div className="lg:col-span-3"><Snapshot /></div>
        </div>
        <LeadsTable leads={leads} onSelect={setSelected} />
        <PortfolioManager />
      </main>
      <LeadDetail lead={selected} onClose={() => setSelected(null)} onUpdated={onUpdated} />
    </div>
  );
}
