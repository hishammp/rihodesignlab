const STYLES = {
  Hot: "bg-red-50 text-red-700 border-red-200",
  Warm: "bg-orange-50 text-orange-700 border-orange-200",
  Cold: "bg-slate-100 text-slate-600 border-slate-200",
};
const DOT = { Hot: "bg-red-600", Warm: "bg-orange-500", Cold: "bg-slate-400" };

export const LeadBadge = ({ label, testId }) => (
  <span data-testid={testId} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${STYLES[label] || STYLES.Cold}`}>
    <span className={`w-1.5 h-1.5 rounded-full ${DOT[label] || DOT.Cold}`} />{label}
  </span>
);

export const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
