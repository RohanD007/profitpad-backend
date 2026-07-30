import { type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { LiveBackground } from "@/components/LiveBackground";
import { TabBar } from "@/components/TabBar";
import { PrivacyGate } from "@/components/PrivacyGate";
import { EncryptionUnlockGate } from "@/components/EncryptionUnlockGate";

/** Web port of ContentView.swift's TabView + every tab's
 *  .safeAreaInset(edge: .bottom) { AIDisclaimerBar() } — LiveBackground,
 *  the persistent bottom tab bar, and the "Romiia uses AI" disclaimer line
 *  are shared chrome across every screen in the app, not per-page. */
export function AppShell({
  children,
  activeTab,
}: {
  children: ReactNode;
  activeTab: "home" | "generate" | "history" | "profile" | null;
}) {
  return (
    <div className="relative min-h-screen">
      <LiveBackground />
      <div className="pb-[150px]">{children}</div>
      <div className="fixed inset-x-0 bottom-[86px] z-30 flex items-center justify-center gap-1.5 px-5 text-center">
        <Sparkles size={11} className="shrink-0 text-white/40" />
        <p className="max-w-md text-[10.5px] font-medium text-white/40">
          Romiia uses AI — it can make mistakes. Double-check anything important.
        </p>
      </div>
      <TabBar active={activeTab} />
      <PrivacyGate />
      <EncryptionUnlockGate />
    </div>
  );
}
