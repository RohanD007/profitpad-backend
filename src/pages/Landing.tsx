import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MotionWrapper, MotionCard } from "@/components/MotionWrapper";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Lightbulb, Sparkles, Target, Zap, Shield } from "lucide-react";

export default function Landing() {
  const navigate = useNavigate();
  const [showDemo, setShowDemo] = useState(false);

  return (
    <MotionWrapper>
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-background via-purple-500/5 to-background overflow-hidden">
        {/* Header */}
        <header className="border-b border-primary/20 bg-card/50 backdrop-blur-xl">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-purple-600 to-accent flex items-center justify-center shadow-glow animate-gradient">
                <Lightbulb className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary via-purple-600 to-accent bg-clip-text text-transparent">
                ProfitPad
              </h1>
            </div>
            <Button variant="outline" onClick={() => navigate("/auth")}>
              Sign In
            </Button>
          </div>
        </header>

        {/* Hero Section */}
        <main className="flex-1 flex items-center">
          <div className="container mx-auto px-4 py-12">
            <div className="grid md:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
              {/* Left: Headline + CTAs */}
              <div className="space-y-6">
                <h2 className="text-5xl font-bold leading-tight">
                  Turn your daily thoughts into{" "}
                  <span className="bg-gradient-to-r from-primary via-purple-600 to-accent bg-clip-text text-transparent">
                    micro-business ideas
                  </span>
                </h2>
                <p className="text-xl text-muted-foreground">
                  Answer two quick questions. Get monetizable ideas instantly. Start building your side income today.
                </p>
                <div className="flex gap-4">
                  <Button
                    size="lg"
                    onClick={() => navigate("/auth")}
                    className="bg-gradient-to-r from-primary via-purple-600 to-accent hover:shadow-glow transition-all"
                  >
                    <Sparkles className="w-5 h-5 mr-2" />
                    Get Started
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => setShowDemo(true)}>
                    See Live Demo
                  </Button>
                </div>

                {/* Trust Strip */}
                <div className="pt-6 border-t border-border/50">
                  <p className="text-sm text-muted-foreground flex items-center gap-2">
                    <Shield className="w-4 h-4 text-green-500" />
                    Your ideas are yours. We only store them for your history.
                  </p>
                </div>
              </div>

              {/* Right: Demo Visual */}
              <MotionCard className="bg-card/80 backdrop-blur-xl rounded-2xl p-8 border-2 border-primary/20 shadow-glow">
                <div className="aspect-video bg-gradient-to-br from-primary/20 via-purple-500/20 to-accent/20 rounded-xl flex items-center justify-center">
                  <div className="text-center space-y-4">
                    <Lightbulb className="w-16 h-16 mx-auto text-primary animate-pulse" />
                    <p className="text-lg font-semibold">Idea generation in action</p>
                    <p className="text-sm text-muted-foreground">Quick demo coming soon</p>
                  </div>
                </div>
              </MotionCard>
            </div>

            {/* How It Works - Tabs */}
            <div className="mt-16 max-w-4xl mx-auto">
              <h3 className="text-3xl font-bold text-center mb-8">How it works</h3>
              <Tabs defaultValue="problem" className="w-full">
                <TabsList className="grid w-full grid-cols-3 bg-card/50 backdrop-blur-sm border border-primary/20">
                  <TabsTrigger value="problem">
                    <Target className="w-4 h-4 mr-2" />
                    Tell the problem
                  </TabsTrigger>
                  <TabsTrigger value="advantage">
                    <Zap className="w-4 h-4 mr-2" />
                    Your advantage
                  </TabsTrigger>
                  <TabsTrigger value="ideas">
                    <Sparkles className="w-4 h-4 mr-2" />
                    Get ideas
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="problem" className="mt-6">
                  <MotionCard className="bg-card/80 backdrop-blur-xl rounded-xl p-8 border border-primary/20">
                    <h4 className="text-xl font-semibold mb-3">What problem do you want to solve?</h4>
                    <p className="text-muted-foreground">
                      Share the challenge you've noticed. ProfitPad helps you discover monetizable solutions.
                    </p>
                  </MotionCard>
                </TabsContent>
                <TabsContent value="advantage" className="mt-6">
                  <MotionCard className="bg-card/80 backdrop-blur-xl rounded-xl p-8 border border-primary/20">
                    <h4 className="text-xl font-semibold mb-3">What's your unique advantage?</h4>
                    <p className="text-muted-foreground">
                      Tell us what you know or can do. Your skills become your competitive edge.
                    </p>
                  </MotionCard>
                </TabsContent>
                <TabsContent value="ideas" className="mt-6">
                  <MotionCard className="bg-card/80 backdrop-blur-xl rounded-xl p-8 border border-primary/20">
                    <h4 className="text-xl font-semibold mb-3">Get monetizable ideas instantly</h4>
                    <p className="text-muted-foreground">
                      Receive custom ideas with monetization paths, action steps, and quick-start templates.
                    </p>
                  </MotionCard>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </main>

        {/* Demo Modal */}
        <Dialog open={showDemo} onOpenChange={setShowDemo}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Live Demo Preview</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm font-semibold mb-2">Problem:</p>
                <p className="text-sm">Freelancers struggle to track project hours accurately</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm font-semibold mb-2">Advantage:</p>
                <p className="text-sm">I'm a developer with UX design experience</p>
              </div>
              <div className="bg-primary/10 rounded-lg p-4 border-2 border-primary/30">
                <p className="font-bold mb-2">Generated Idea:</p>
                <p className="text-sm mb-3">
                  <strong>TimeFlow Pro</strong> - A beautiful time-tracking app designed specifically for freelancers
                </p>
                <p className="text-xs text-muted-foreground">
                  Monetize via freemium model, templates marketplace, or client-branded white-label
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MotionWrapper>
  );
}
