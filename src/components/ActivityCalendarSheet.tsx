import { useMemo, useState } from "react";
import { Flame, Sparkles } from "lucide-react";
import { Sheet } from "@/components/Brand";
import { BRAND, GRADIENTS } from "@/lib/theme";
import type { StoredIdea } from "@/lib/ideaContent";
import type { StreakState } from "@/lib/streak";

// Web port of ActivityCalendarSheet.swift. iOS has a full ActivityLog of
// created/edited events; the website doesn't persist that log yet, so "active
// days" here are approximated from each idea's createdAt timestamp — close in
// spirit (a month grid + streak card), not a byte-for-byte port.
export function ActivityCalendarSheet({
  open,
  onClose,
  ideas,
  streak,
}: {
  open: boolean;
  onClose: () => void;
  ideas: StoredIdea[];
  streak: StreakState;
}) {
  const [month, setMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));

  const activeDays = useMemo(() => {
    const set = new Set<string>();
    for (const idea of ideas) {
      if (idea.createdAt) set.add(dayKey(new Date(idea.createdAt)));
    }
    return set;
  }, [ideas]);

  const daysInMonth = useMemo(() => buildMonthGrid(month), [month]);

  const dayEvents = ideas.filter((i) => i.createdAt && dayKey(new Date(i.createdAt)) === dayKey(selectedDay));

  return (
    <Sheet open={open} onClose={onClose} title="Activity">
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3.5 rounded-2xl p-4" style={{ background: BRAND.surface, border: `1px solid ${BRAND.stroke}`, boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 10px 24px rgba(0,0,0,0.16)" }}>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: `${BRAND.amber}22` }}>
            <Flame size={22} style={{ color: BRAND.amber }} />
          </div>
          <div className="flex-1">
            <p className="text-[15px] font-semibold text-white">
              {streak.current > 0 ? `${streak.current} day streak` : "No streak yet"}
            </p>
            <p className="text-[12px] font-semibold text-white/60">Best: {streak.best} days</p>
          </div>
          <div className="text-right">
            <p className="text-[15px] font-semibold text-white">{ideas.length}</p>
            <p className="text-[11px] font-semibold text-white/60">ideas created</p>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={() => setMonth((m) => addMonths(m, -1))}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/5"
          >
            ‹
          </button>
          <p className="text-[16px] font-semibold text-white">
            {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </p>
          <button
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/5"
          >
            ›
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-white/50">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {daysInMonth.map((d, i) => {
            if (!d) return <div key={i} className="h-10" />;
            const key = dayKey(d);
            const active = activeDays.has(key);
            const isSelected = key === dayKey(selectedDay);
            const isToday = key === dayKey(new Date());
            return (
              <button
                key={i}
                onClick={() => setSelectedDay(d)}
                className="flex h-10 items-center justify-center rounded-xl text-[14px]"
                style={{
                  background: active ? GRADIENTS.calendarDay : "transparent",
                  opacity: active ? 0.9 : 1,
                  color: active ? "white" : "rgba(255,255,255,0.55)",
                  fontWeight: active ? 800 : 500,
                  outline: isSelected ? "2px solid white" : isToday ? "1px solid rgba(255,255,255,0.4)" : "none",
                }}
              >
                {d.getDate()}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl p-4" style={{ background: BRAND.surface, border: `1px solid ${BRAND.stroke}`, boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 10px 24px rgba(0,0,0,0.16)" }}>
          <p className="mb-2 text-[15px] font-semibold text-white">
            {selectedDay.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
          </p>
          {dayEvents.length === 0 ? (
            <p className="text-[14px] text-white/50">No activity this day.</p>
          ) : (
            dayEvents.map((e) => (
              <p key={e.id} className="flex items-center gap-1.5 py-1 text-[14px] font-semibold text-white/90">
                <Sparkles size={13} style={{ color: BRAND.lavender }} /> Created "{e.title}"
              </p>
            ))
          )}
        </div>
      </div>
    </Sheet>
  );
}

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}
function dayKey(d: Date): string {
  return startOfDay(d).toISOString().slice(0, 10);
}
function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function buildMonthGrid(month: Date): (Date | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const leading = first.getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = Array(leading).fill(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(month.getFullYear(), month.getMonth(), day));
  }
  return cells;
}
