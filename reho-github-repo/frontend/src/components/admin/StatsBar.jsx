import { Users, Flame, CalendarDays, Clock } from "lucide-react";

export const StatsBar = ({ stats }) => {
  const items = [
    ["total", "Total leads captured", Users, "text-[#0F382C]"],
    ["hot_week", "Hot leads this week", Flame, "text-red-600"],
    ["today", "New today", CalendarDays, "text-[#3D532B]"],
    ["pending", "Awaiting first call", Clock, "text-orange-600"],
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E0DAD0] border border-[#E0DAD0] rounded-xl overflow-hidden">
      {items.map(([k, label, Icon, c], i) => (
        <div key={k} className={`bg-white p-6 rise d${i + 1}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#5C6B64]">{label}</span>
            <Icon className={`w-4 h-4 ${c}`} />
          </div>
          <p data-testid={`stat-${k}`} className={`text-4xl font-light tracking-tight mt-3 ${c}`}>{stats ? stats[k] : "–"}</p>
        </div>
      ))}
    </div>
  );
};
