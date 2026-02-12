import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sparkles, LogOut, Lightbulb, Copy, CheckCircle2, ArrowRight, TrendingUp, Target } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { MotionWrapper, MotionCard } from "@/components/MotionWrapper";

interface GeneratedIdea {
  title: string;
  marketing_hook: string;
  description: string;
  monetization: string;
  action_steps: string;
  platforms: string;
  hasPatent: boolean;
  patentInfo: string;
}

export default function Create() {
  const navigate = useNavigate();
  const [problem, setProblem] = useState("");
  const [advantage, setAdvantage] = useState("");
  const [loading, setLoading] = useState(false);
  const [generatedIdea, setGeneratedIdea] = useState<GeneratedIdea | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) navigate("/auth");
    });
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("See you soon! 👋");
    navigate("/");
  };

  const handleGenerate = async () => {
    if (!problem.trim() || !advantage.trim()) {
      toast.error("Please answer both questions");
      return;
    }

    if (problem.length < 10 || advantage.length < 10) {
      toast.error("Please provide more detail in your answers");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-idea', {
        body: { problem, advantage }
      });

      if (error) throw error;
      setGeneratedIdea(data);

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('ideas').insert({
          user_id: user.id,
          problem,
          advantage,
          ...data
        });
        toast.success("💾 Idea saved to History ✓");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to generate idea");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success("Copied!");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const problemChars = problem.length;
  const advantageChars = advantage.length;
  const canGenerate = problemChars >= 10 && advantageChars >= 10;

  return (
    <MotionWrapper>
      <div className="h-screen flex flex-col bg-gradient-to-br from-background via-purple-500/5 to-background overflow-hidden">
        {/* Header */}
        <header className="border-b border-primary/20 bg-card/50 backdrop-blur-xl flex-shrink-0">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-purple-600 to-accent flex items-center justify-center shadow-glow animate-gradient">
                <Lightbulb className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary via-purple-600 to-accent bg-clip-text text-transparent">
                ProfitPad
              </h1>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-hidden">
          <div className="h-full container mx-auto px-4 py-6 flex items-center justify-center">
            {!generatedIdea ? (
              <div className="w-full max-w-3xl space-y-6">
                <div className="text-center animate-fade-in">
                  <h2 className="text-4xl font-bold mb-2">Create Your Next Profitable Idea</h2>
                  <p className="text-muted-foreground text-lg">Answer two quick questions to get started</p>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <MotionCard className="bg-gradient-to-br from-card via-card to-purple-500/5 rounded-2xl p-6 border-2 border-purple-500/30 shadow-glow">
                    <Label className="text-lg font-bold text-purple-600 dark:text-purple-400 flex items-center gap-2 mb-3">
                      <span className="flex items-center justify-center w-8 h-8 rounded-full bg-purple-500 text-white text-sm">1</span>
                      What problem do you want to solve?
                    </Label>
                    <Textarea
                      placeholder="E.g., Freelancers waste time tracking hours across projects..."
                      value={problem}
                      onChange={(e) => setProblem(e.target.value.slice(0, 240))}
                      className="min-h-[120px] resize-none border-2 focus:border-purple-500"
                    />
                    <p className="text-xs text-muted-foreground mt-2">{problemChars}/240 characters</p>
                  </MotionCard>

                  <MotionCard className="bg-gradient-to-br from-card via-card to-orange-500/5 rounded-2xl p-6 border-2 border-orange-500/30 shadow-glow">
                    <Label className="text-lg font-bold text-orange-600 dark:text-orange-400 flex items-center gap-2 mb-3">
                      <span className="flex items-center justify-center w-8 h-8 rounded-full bg-orange-500 text-white text-sm">2</span>
                      What's your unique advantage?
                    </Label>
                    <Textarea
                      placeholder="E.g., I'm a UX designer who understands developer workflows..."
                      value={advantage}
                      onChange={(e) => setAdvantage(e.target.value.slice(0, 240))}
                      className="min-h-[120px] resize-none border-2 focus:border-orange-500"
                    />
                    <p className="text-xs text-muted-foreground mt-2">{advantageChars}/240 characters</p>
                  </MotionCard>
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={loading || !canGenerate}
                  className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-primary via-purple-600 to-accent hover:shadow-glow transition-all hover:scale-105"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Brewing your idea...
                    </span>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 mr-2" />
                      Generate Idea
                    </>
                  )}
                </Button>
              </div>
            ) : (
              <div className="w-full max-w-7xl h-full flex flex-col">
                {/* Header with Title */}
                <div className="flex justify-between items-center mb-6 flex-shrink-0">
                  <div className="flex-1">
                    <h2 className="text-3xl font-bold bg-gradient-to-r from-primary via-purple-600 to-accent bg-clip-text text-transparent mb-2">
                      {generatedIdea.title}
                    </h2>
                    {generatedIdea.hasPatent !== undefined && (
                      <p className={`text-sm ${generatedIdea.hasPatent ? 'text-red-500' : 'text-green-500'}`}>
                        {generatedIdea.hasPatent ? '⚠️ Patents Found' : '✅ Clear to Proceed'} - {generatedIdea.patentInfo}
                      </p>
                    )}
                  </div>
                  <Button onClick={() => setGeneratedIdea(null)} variant="outline" className="hover-lift">
                    <Sparkles className="w-4 h-4 mr-2" />
                    New Idea
                  </Button>
                </div>

                {/* 3-Column Grid Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 overflow-hidden">
                  {/* Column 1: Idea & Visual Mockup */}
                  <MotionCard 
                    className="bg-gradient-to-br from-card via-card to-purple-500/5 rounded-2xl p-6 border-2 border-purple-500/30 flex flex-col overflow-hidden group cursor-pointer"
                    onMouseEnter={() => setExpandedSection('idea')}
                    onMouseLeave={() => setExpandedSection(null)}
                  >
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-2xl">💡</span>
                      <h3 className="text-xl font-bold text-purple-600 dark:text-purple-400">Generated Idea</h3>
                    </div>

                    {/* Visual Mockup Preview */}
                    <div className="relative mb-4 h-32 bg-gradient-to-br from-purple-500/10 to-accent/10 rounded-xl border border-purple-500/20 overflow-hidden group-hover:h-40 transition-all duration-300">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center p-4">
                          <div className="w-12 h-12 mx-auto mb-2 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
                            <Lightbulb className="w-6 h-6 text-white" />
                          </div>
                          <p className="text-xs text-muted-foreground">Landing Page Preview</p>
                        </div>
                      </div>
                      <div className="absolute inset-0 bg-gradient-to-t from-card/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                        <p className="text-xs text-muted-foreground">Click to expand mockup</p>
                      </div>
                    </div>

                    {/* Summary */}
                    <div className="flex-1 overflow-hidden space-y-3">
                      <p className="text-sm font-semibold text-purple-600 dark:text-purple-400">{generatedIdea.marketing_hook}</p>
                      <div className={`space-y-2 transition-all duration-300 ${expandedSection === 'idea' ? '' : 'line-clamp-4'}`}>
                        {generatedIdea.description?.split('\n').filter(Boolean).map((point, idx) => (
                          <div key={idx} className="flex gap-2 items-start">
                            <span className="text-purple-500 mt-1 flex-shrink-0">•</span>
                            <p className="text-sm leading-relaxed flex-1">{point.replace(/^[•\-*\d+\.\s]+/, '')}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* What to Do Next */}
                    <div className="mt-4 p-3 bg-purple-500/10 rounded-lg border border-purple-500/20">
                      <div className="flex items-start gap-2">
                        <ArrowRight className="w-4 h-4 text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-purple-600 dark:text-purple-400">Next Step:</p>
                          <p className="text-xs text-muted-foreground mt-1">Validate with 3 people and draft a landing test</p>
                        </div>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 w-full"
                      onClick={() => handleCopy(generatedIdea.marketing_hook, 'hook')}
                    >
                      {copiedField === 'hook' ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                      {copiedField === 'hook' ? 'Copied!' : 'Copy Idea'}
                    </Button>
                  </MotionCard>

                  {/* Column 2: Monetization */}
                  <MotionCard 
                    className="bg-gradient-to-br from-card via-card to-orange-500/5 rounded-2xl p-6 border-2 border-orange-500/30 flex flex-col overflow-hidden group cursor-pointer"
                    onMouseEnter={() => setExpandedSection('monetize')}
                    onMouseLeave={() => setExpandedSection(null)}
                  >
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-2xl">💰</span>
                      <h3 className="text-xl font-bold text-orange-600 dark:text-orange-400">Monetize</h3>
                    </div>

                    {/* Revenue Potential Indicator */}
                    <div className="mb-4 p-3 bg-orange-500/10 rounded-lg border border-orange-500/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">Revenue Potential</span>
                        <TrendingUp className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                      </div>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <div key={i} className={`flex-1 h-2 rounded-full overflow-hidden ${
                            i <= 4 ? 'bg-gradient-to-r from-orange-500 to-accent' : 'bg-orange-500/20'
                          }`} />
                        ))}
                      </div>
                    </div>

                    {/* Summary */}
                    <div className="flex-1 overflow-hidden">
                      <p className={`text-sm leading-relaxed whitespace-pre-line transition-all duration-300 ${expandedSection === 'monetize' ? 'line-clamp-none' : 'line-clamp-4'}`}>
                        {generatedIdea.monetization}
                      </p>
                    </div>

                    {/* What to Do Next */}
                    <div className="mt-4 p-3 bg-orange-500/10 rounded-lg border border-orange-500/20">
                      <div className="flex items-start gap-2">
                        <ArrowRight className="w-4 h-4 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">Next Step:</p>
                          <p className="text-xs text-muted-foreground mt-1">Choose one path and set a $100 revenue goal</p>
                        </div>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 w-full"
                      onClick={() => handleCopy(generatedIdea.monetization, 'monetize')}
                    >
                      {copiedField === 'monetize' ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                      {copiedField === 'monetize' ? 'Copied!' : 'Copy Strategy'}
                    </Button>
                  </MotionCard>

                  {/* Column 3: Quick Actions */}
                  <MotionCard 
                    className="bg-gradient-to-br from-card via-card to-blue-500/5 rounded-2xl p-6 border-2 border-blue-500/30 flex flex-col overflow-hidden group cursor-pointer"
                    onMouseEnter={() => setExpandedSection('actions')}
                    onMouseLeave={() => setExpandedSection(null)}
                  >
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-2xl">⚡</span>
                      <h3 className="text-xl font-bold text-blue-600 dark:text-blue-400">Quick Actions</h3>
                    </div>

                    {/* Action Steps */}
                    <div className="flex-1 overflow-hidden space-y-3 mb-4">
                      {generatedIdea.action_steps.split('\n').slice(0, 3).map((step, idx) => {
                        if (!step.trim()) return null;
                        return (
                          <div key={idx} className="flex items-start gap-3 p-2 rounded-lg hover:bg-blue-500/5 transition-colors">
                            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold number-animate-1">
                              {idx + 1}
                            </span>
                            <p className="text-sm leading-relaxed flex-1">{step.replace(/^\d+\.\s*/, '')}</p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Platforms */}
                    <div className="p-3 bg-green-500/10 rounded-lg border border-green-500/20 mb-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Target className="w-4 h-4 text-green-600 dark:text-green-400" />
                        <p className="text-xs font-semibold text-green-600 dark:text-green-400">Best Platforms:</p>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{generatedIdea.platforms}</p>
                    </div>

                    {/* What to Do Next */}
                    <div className="p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
                      <div className="flex items-start gap-2">
                        <ArrowRight className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">Next Step:</p>
                          <p className="text-xs text-muted-foreground mt-1">Complete step 1 within 24 hours</p>
                        </div>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 w-full"
                      onClick={() => handleCopy(generatedIdea.action_steps, 'actions')}
                    >
                      {copiedField === 'actions' ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                      {copiedField === 'actions' ? 'Copied!' : 'Copy Actions'}
                    </Button>
                  </MotionCard>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </MotionWrapper>
  );
}
