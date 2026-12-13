import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { admin, todayStr } from "@/lib/api";

export const Checklist = () => {
  const [data, setData] = useState({ items: [], checked: [] });
  const date = todayStr();

  useEffect(() => { admin.get("/admin/checklist", { params: { date } }).then((r) => setData(r.data)); }, [date]);

  const toggle = async (i) => {
    const checked = data.checked.includes(i) ? data.checked.filter((x) => x !== i) : [...data.checked, i];
    setData({ ...data, checked });
    const r = await admin.put("/admin/checklist", { date, checked });
    setData(r.data);
  };

  const pct = data.items.length ? Math.round((data.checked.length / data.items.length) * 100) : 0;

  return (
    <section data-testid="morning-checklist" className="bg-white border border-[#E0DAD0] rounded-xl p-6 h-full">
      <div className="flex items-end justify-between">
        <div>
          <p className="label-caps">Daily</p>
          <h2 className="font-serif-d text-2xl text-[#0F382C] mt-1">Morning checklist</h2>
        </div>
        <span data-testid="checklist-progress" className="font-mono-d text-xs text-[#5C6B64]">{data.checked.length}/{data.items.length}</span>
      </div>
      <div className="h-1 bg-[#EFECE4] rounded-full mt-4 overflow-hidden">
        <div className="h-full bg-[#3D532B] transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-5 space-y-1">
        {data.items.map((t, i) => {
          const on = data.checked.includes(i);
          return (
            <li key={i}>
              <button data-testid={`checklist-item-${i}`} onClick={() => toggle(i)}
                className="w-full flex items-center gap-3 text-left py-2.5 px-2 rounded-lg hover:bg-[#F8F6F0] transition-colors">
                <span className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${on ? "bg-[#0F382C] border-[#0F382C]" : "border-[#C8C0B2]"}`}>
                  {on && <Check className="w-3.5 h-3.5 text-white" />}
                </span>
                <span className={`text-sm ${on ? "line-through text-[#5C6B64]/70" : "text-[#1A2421]"}`}>{t}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
