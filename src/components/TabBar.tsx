import { useNavigate, useLocation } from "react-router-dom";
import { Home, Sparkles, Clock, CircleUserRound } from "lucide-react";
import { motion } from "framer-motion";
import { BRAND } from "@/lib/theme";

// Web port of ContentView.swift's TabView — same 4 tabs, same order, same
// icons (house.fill / sparkles / clock.fill / person.circle.fill), same
// active-tint color (#A79BD0). Always visible across every app screen,
// matching how SwiftUI's TabView stays mounted under pushed NavigationStack
// content.
const TABS = [
  { id: "home", label: "Home", icon: Home, path: "/app" },
  { id: "generate", label: "Generate", icon: Sparkles, path: "/app/new" },
  { id: "history", label: "History", icon: Clock, path: "/app/history" },
  { id: "profile", label: "Profile", icon: CircleUserRound, path: "/app/profile" },
] as const;

export function TabBar({ active }: { active: "home" | "generate" | "history" | "profile" | null }) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3"
      style={{ background: "linear-gradient(to top, rgba(6,1,13,0.92), rgba(6,1,13,0.55) 60%, transparent)" }}
    >
      <div
        className="flex w-full max-w-md items-center justify-around rounded-[26px] px-2 py-2"
        style={{ background: "rgba(15,13,22,0.92)", border: "1px solid rgba(255,255,255,0.08)", backdropFilter: "blur(20px)" }}
      >
        {TABS.map((t) => {
          const isActive = active ? active === t.id : location.pathname === t.path;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => navigate(t.path)}
              className="relative flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5"
            >
              {isActive && (
                <motion.span
                  layoutId="tabbar-active-pill"
                  className="absolute inset-0 rounded-2xl"
                  style={{ background: "rgba(167,155,208,0.14)" }}
                  transition={{ type: "spring", stiffness: 480, damping: 32 }}
                />
              )}
              <span className="relative z-10 flex flex-col items-center gap-1">
                <Icon size={22} color={isActive ? BRAND.lavender : "rgba(255,255,255,0.45)"} fill={isActive && (t.id === "home" || t.id === "profile") ? BRAND.lavender : "none"} />
                <span className="text-[10.5px] font-semibold" style={{ color: isActive ? BRAND.lavender : "rgba(255,255,255,0.45)" }}>
                  {t.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
