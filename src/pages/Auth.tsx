import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Lightbulb, Sparkles, CheckCircle2 } from "lucide-react";
import { MotionWrapper } from "@/components/MotionWrapper";

export default function Auth() {
  const navigate = useNavigate();
  const [isSignUp, setIsSignUp] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/create");
    });
  }, [navigate]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name },
            emailRedirectTo: `${window.location.origin}/create`
          }
        });

        if (error) throw error;
        setSuccess(true);
        setTimeout(() => {
          toast.success("Account created! Welcome to ProfitPad 🚀");
          navigate("/create");
        }, 500);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;
        setSuccess(true);
        setTimeout(() => {
          toast.success("Welcome back! Let's create something profitable 💡");
          navigate("/create");
        }, 500);
      }
    } catch (error: any) {
      toast.error(error.message || "Oops! Let's try that again");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionWrapper>
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-purple-500/5 to-background p-4 relative overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0 opacity-30 pointer-events-none">
          <div className="absolute top-20 left-10 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-gradient" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-accent/10 rounded-full blur-3xl animate-gradient" style={{ animationDelay: '2s' }} />
        </div>

        <div className="w-full max-w-md relative z-10">
          {/* Header */}
          <div className="text-center mb-8 animate-fade-in">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary via-purple-600 to-accent mb-4 shadow-glow animate-gradient">
              <Lightbulb className="w-8 h-8 text-white animate-pulse" />
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary via-purple-600 to-accent bg-clip-text text-transparent mb-2">
              ProfitPad
            </h1>
            <p className="text-muted-foreground text-lg">
              Your next profitable idea starts here
            </p>
          </div>

          {/* Auth Form */}
          <div className="bg-card/80 backdrop-blur-xl rounded-2xl shadow-glow p-8 border-2 border-primary/20 hover-lift">
            <div className="flex gap-2 mb-6">
              <Button
                variant={isSignUp ? "default" : "outline"}
                className={`flex-1 transition-all duration-300 ${isSignUp ? 'bg-gradient-to-r from-primary to-purple-600' : ''}`}
                onClick={() => setIsSignUp(true)}
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Sign Up
              </Button>
              <Button
                variant={!isSignUp ? "default" : "outline"}
                className={`flex-1 transition-all duration-300 ${!isSignUp ? 'bg-gradient-to-r from-primary to-purple-600' : ''}`}
                onClick={() => setIsSignUp(false)}
              >
                Sign In
              </Button>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              {isSignUp && (
                <div className="space-y-2 animate-fade-in">
                  <Label htmlFor="name">Your Name</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="What should we call you?"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onFocus={() => setFocusedField('name')}
                    onBlur={() => setFocusedField(null)}
                    className={`transition-all ${focusedField === 'name' ? 'ring-2 ring-primary/20 border-primary shadow-glow' : ''}`}
                    required={isSignUp}
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  className={`transition-all ${focusedField === 'email' ? 'ring-2 ring-primary/20 border-primary shadow-glow' : ''}`}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  className={`transition-all ${focusedField === 'password' ? 'ring-2 ring-primary/20 border-primary shadow-glow' : ''}`}
                  required
                  minLength={6}
                />
              </div>

              <Button
                type="submit"
                className={`w-full h-12 font-semibold bg-gradient-to-r from-primary via-purple-600 to-accent transition-all ${
                  loading ? 'opacity-70' : 'hover:shadow-glow hover:scale-105'
                } ${success ? 'bg-green-500' : ''}`}
                disabled={loading}
              >
                {success ? (
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" />
                    Success!
                  </span>
                ) : loading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {isSignUp ? 'Creating account...' : 'Signing in...'}
                  </span>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2" />
                    {isSignUp ? "Let's get started" : "Welcome back"}
                  </>
                )}
              </Button>
            </form>
          </div>

          {/* Footer */}
          <div className="mt-6 text-center">
            <p className="text-muted-foreground text-sm flex items-center justify-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              Join entrepreneurs transforming ideas into profits
            </p>
          </div>
        </div>
      </div>
    </MotionWrapper>
  );
}
