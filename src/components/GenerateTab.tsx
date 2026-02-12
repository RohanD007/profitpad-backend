import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sparkles, Info, RefreshCw, Megaphone, DollarSign, Rocket, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TooltipProvider } from "@/components/ui/tooltip";
import ideaCreative from "@/assets/idea-creative.png";
import marketingHook from "@/assets/marketing-hook.png";
import monetization from "@/assets/monetization.png";
import actionSteps from "@/assets/action-steps.png";
import platforms from "@/assets/platforms.png";

interface GeneratedIdea {
  title: string;
  marketing_hook: string;
  monetization: string;
  action_steps: string;
  platforms: string;
  hasPatent: boolean;
  patentInfo: string;
}

export const GenerateTab = () => {
  const [problem, setProblem] = useState("");
  const [advantage, setAdvantage] = useState("");
  const [loading, setLoading] = useState(false);
  const [generatedIdea, setGeneratedIdea] = useState<GeneratedIdea | null>(null);
  const [taglineIndex, setTaglineIndex] = useState(0);

  const taglines = [
    "Drive focused. Stay safe. Text later.",
    "Your safety. Our mission. Zero distractions.",
    "Focus on the road. We'll handle the rest."
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setTaglineIndex((prev) => (prev + 1) % taglines.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleGenerate = async () => {
    if (!problem.trim() || !advantage.trim()) {
      toast.error("Please answer both questions");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-idea', {
        body: { problem, advantage }
      });

      if (error) throw error;

      setGeneratedIdea(data);

      // Save to database
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('ideas').insert({
          user_id: user.id,
          problem,
          advantage,
          ...data
        });
      }

      toast.success("Idea generated successfully!");
    } catch (error: any) {
      toast.error(error.message || "Failed to generate idea");
    } finally {
      setLoading(false);
    }
  };

  if (!generatedIdea) {
    return (
      <div className="h-full flex items-center justify-center px-4">
        <div className="w-full max-w-2xl space-y-6">
          <div className="text-center animate-fade-in">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-primary via-accent to-primary-glow mb-4 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-3xl font-bold bg-gradient-to-r from-primary via-accent to-primary-glow bg-clip-text text-transparent mb-2">
              Let's Build Something Amazing
            </h2>
            <p className="text-muted-foreground">Answer two quick questions to unlock your business idea</p>
          </div>

          <div className="bg-gradient-to-br from-card via-card to-primary/5 rounded-2xl p-6 border-2 border-primary/20 shadow-glow">
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="problem" className="text-lg font-bold text-primary flex items-center gap-2">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm">1</span>
                  What problem do you want to solve?
                </Label>
                <Textarea
                  id="problem"
                  placeholder="E.g., People waste hours finding reliable recipes..."
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                  className="min-h-[80px] resize-none border-2 focus:border-primary"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="advantage" className="text-lg font-bold text-accent flex items-center gap-2">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-accent text-accent-foreground text-sm">2</span>
                  What's your unique advantage?
                </Label>
                <Textarea
                  id="advantage"
                  placeholder="E.g., I'm a chef with 10 years experience..."
                  value={advantage}
                  onChange={(e) => setAdvantage(e.target.value)}
                  className="min-h-[80px] resize-none border-2 focus:border-accent"
                />
              </div>

              <Button
                onClick={handleGenerate}
                disabled={loading || !problem.trim() || !advantage.trim()}
                className="w-full h-12 text-base font-semibold bg-gradient-to-r from-primary to-accent hover:shadow-glow transition-all hover:scale-105"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Generating Magic...
                  </span>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 mr-2 animate-pulse" />
                    Generate My Idea
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col px-4 py-3 overflow-hidden relative">
      {/* Animated Road Background */}
      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/20 via-transparent to-accent/20 animate-gradient" />
        <div 
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: `repeating-linear-gradient(
              90deg,
              transparent,
              transparent 50px,
              hsl(var(--primary) / 0.1) 50px,
              hsl(var(--primary) / 0.1) 60px
            )`,
            backgroundSize: '200% 100%',
            animation: 'road-lane 20s linear infinite'
          }}
        />
      </div>

      {/* Compact Title Banner with Animated Tagline */}
      <div className="bg-gradient-to-r from-primary via-accent to-primary-glow rounded-xl p-3 mb-3 border-2 border-primary/30 shadow-glow flex-shrink-0 relative z-10 animate-gradient">
        <div className="flex items-center gap-3 justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <img src={ideaCreative} alt="Idea" className="w-10 h-10 rounded-lg flex-shrink-0 animate-pulse" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white truncate">{generatedIdea.title}</h2>
              <p key={taglineIndex} className="text-white/90 text-xs font-medium animate-tagline">
                {taglines[taglineIndex]}
              </p>
            </div>
          </div>
          <Button
            onClick={() => setGeneratedIdea(null)}
            variant="outline"
            size="sm"
            className="bg-white/20 border-white/30 text-white hover:bg-white/30 flex-shrink-0 hover:scale-110 transition-all"
          >
            <RefreshCw className="w-4 h-4 mr-1 animate-pulse" />
            New
          </Button>
        </div>
      </div>

      {/* Patent Status Banner */}
      {generatedIdea.hasPatent !== undefined && (
        <div className={`${
          generatedIdea.hasPatent 
            ? 'bg-red-500/20 border-red-500/50' 
            : 'bg-green-500/20 border-green-500/50'
        } rounded-xl p-3 mb-3 border-2 flex-shrink-0`}>
          <div className="flex items-center gap-2">
            <span className="text-lg">{generatedIdea.hasPatent ? '⚠️' : '✅'}</span>
            <div>
              <p className={`font-bold text-sm ${generatedIdea.hasPatent ? 'text-red-400' : 'text-green-400'}`}>
                Patent Status: {generatedIdea.hasPatent ? 'YES - Patents Found' : 'NO - Clear to Proceed'}
              </p>
              <p className="text-xs text-foreground/80">{generatedIdea.patentInfo}</p>
            </div>
          </div>
        </div>
      )}

      {/* Compact Ideas Grid - Fixed height, no scroll */}
      <div className="flex-1 min-h-0 relative z-10">
        <TooltipProvider>
          <div className="grid grid-cols-2 gap-3 h-full animate-fade-in">
            {/* Marketing Hook - Hover Reveal with Enhanced Animation */}
            <div className="group hover-lift bg-gradient-to-br from-purple-600/10 via-purple-500/5 to-transparent rounded-xl p-4 border-2 border-purple-500/30 hover:border-purple-500 cursor-pointer relative overflow-hidden animate-gradient" style={{ backgroundSize: '200% 200%' }}>
              <div className="absolute inset-0 bg-gradient-to-br from-purple-600 via-purple-500 to-pink-500 opacity-0 group-hover:opacity-95 transition-all duration-500" />
              <div className="relative z-10 h-full flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-2 rounded-lg bg-purple-500/20 group-hover:bg-white/20 transition-colors">
                    <Megaphone className="w-5 h-5 text-purple-600 dark:text-purple-400 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="text-sm font-bold text-purple-600 dark:text-purple-400 group-hover:text-white transition-colors">Marketing Hook</h3>
                  <Info className="w-4 h-4 text-purple-500/60 group-hover:text-white/80 ml-auto animate-pulse" />
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-all duration-500 delay-100 flex-1 flex items-center">
                  <p className="text-white font-semibold text-sm leading-relaxed drop-shadow-lg">{generatedIdea.marketing_hook}</p>
                </div>
                <p className="text-muted-foreground group-hover:opacity-0 transition-opacity text-xs font-medium">
                  Curious? Hover to unlock ✨
                </p>
              </div>
            </div>

            {/* Monetization - Hover Reveal with Enhanced Animation */}
            <div className="group hover-lift bg-gradient-to-br from-orange-600/10 via-orange-500/5 to-transparent rounded-xl p-4 border-2 border-orange-500/30 hover:border-orange-500 cursor-pointer relative overflow-hidden animate-gradient" style={{ backgroundSize: '200% 200%' }}>
              <div className="absolute inset-0 bg-gradient-to-br from-orange-600 via-orange-500 to-red-500 opacity-0 group-hover:opacity-95 transition-all duration-500" />
              <div className="relative z-10 h-full flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-2 rounded-lg bg-orange-500/20 group-hover:bg-white/20 transition-colors">
                    <DollarSign className="w-5 h-5 text-orange-600 dark:text-orange-400 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="text-sm font-bold text-orange-600 dark:text-orange-400 group-hover:text-white transition-colors">Monetization</h3>
                  <Info className="w-4 h-4 text-orange-500/60 group-hover:text-white/80 ml-auto animate-pulse" />
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-all duration-500 delay-100 flex-1 flex items-center">
                  <p className="text-white font-semibold text-sm leading-relaxed whitespace-pre-line drop-shadow-lg">{generatedIdea.monetization}</p>
                </div>
                <p className="text-muted-foreground group-hover:opacity-0 transition-opacity text-xs font-medium">
                  Curious? Hover to unlock 💰
                </p>
              </div>
            </div>

            {/* Action Steps with Sequential Animation */}
            <div className="hover-lift bg-gradient-to-br from-blue-600/10 via-blue-500/5 to-transparent rounded-xl p-4 border-2 border-blue-500/30 hover:border-blue-500 animate-gradient" style={{ backgroundSize: '200% 200%' }}>
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 rounded-lg bg-blue-500/20">
                  <Rocket className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-sm font-bold text-blue-600 dark:text-blue-400">Action Steps</h3>
              </div>
              <div className="space-y-2">
                {generatedIdea.action_steps.split('\n').map((step, idx) => {
                  if (!step.trim()) return null;
                  const animationClass = idx === 0 ? 'number-animate-1' : idx === 1 ? 'number-animate-2' : 'number-animate-3';
                  return (
                    <div key={idx} className={`flex items-start gap-2 ${animationClass}`}>
                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold">
                        {idx + 1}
                      </span>
                      <p className="text-foreground text-sm leading-relaxed flex-1">{step.replace(/^\d+\.\s*/, '')}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Platforms with Logo Animation */}
            <div className="hover-lift bg-gradient-to-br from-green-600/10 via-green-500/5 to-transparent rounded-xl p-4 border-2 border-green-500/30 hover:border-green-500 animate-gradient" style={{ backgroundSize: '200% 200%' }}>
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 rounded-lg bg-green-500/20">
                  <Smartphone className="w-5 h-5 text-green-600 dark:text-green-400 animate-pulse" />
                </div>
                <h3 className="text-sm font-bold text-green-600 dark:text-green-400">Platforms</h3>
              </div>
              <p className="text-foreground text-sm leading-relaxed font-medium">{generatedIdea.platforms}</p>
            </div>
          </div>
        </TooltipProvider>
      </div>
    </div>
  );
};
