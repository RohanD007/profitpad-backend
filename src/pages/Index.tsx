import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Session } from "@supabase/supabase-js";
import { AuthPage } from "@/components/AuthPage";
import { Dashboard } from "@/components/Dashboard";
import { Sparkles } from "lucide-react";

const Index = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setLoading(false);
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-purple-500/5 to-background">
        <div className="text-center animate-fade-in">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary via-purple-600 to-accent mb-4 shadow-glow animate-gradient" style={{ backgroundSize: '200% 200%' }}>
            <Sparkles className="w-8 h-8 text-white animate-pulse" />
          </div>
          <p className="text-muted-foreground text-lg">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="transition-opacity duration-300 animate-fade-in">
      {session ? <Dashboard /> : <AuthPage />}
    </div>
  );
};

export default Index;