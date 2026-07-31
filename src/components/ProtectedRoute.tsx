import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Onboarding, ONBOARDING_KEY } from "@/components/Onboarding";
import { PageTransition } from "@/components/PageTransition";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [seenOnboarding, setSeenOnboarding] = useState(() => localStorage.getItem(ONBOARDING_KEY) === "true");

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!user) return <Navigate to="/signin" replace />;
  // Premium first-run intro, gated exactly like OnboardingView.swift's
  // @AppStorage("hasSeenOnboarding") — shown once before the rest of the app.
  if (!seenOnboarding) return <Onboarding onFinish={() => setSeenOnboarding(true)} />;
  return <PageTransition>{children}</PageTransition>;
}
