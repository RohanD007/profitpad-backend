import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Trash2, LogOut, Lightbulb, Copy, CheckCircle2, ArrowRight, TrendingUp, Target, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { MotionWrapper, MotionCard } from "@/components/MotionWrapper";

interface Idea {
  id: string;
  problem: string;
  advantage: string;
  title: string;
  marketing_hook: string;
  description?: string;
  monetization: string;
  action_steps: string;
  platforms: string;
  created_at: string;
  has_patent?: boolean;
  patent_info?: string;
}

export default function History() {
  const navigate = useNavigate();
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIdea, setSelectedIdea] = useState<Idea | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const itemsPerPage = 5;

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        toast.error("Sign in to view your ideas");
        navigate("/auth");
      }
    });
  }, [navigate]);

  const fetchIdeas = async () => {
    try {
      const { data, error } = await supabase
        .from('ideas')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setIdeas(data || []);
      if (data && data.length > 0 && !selectedIdea) {
        setSelectedIdea(data[0]);
      }
    } catch (error: any) {
      toast.error("Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIdeas();

    const channel = supabase
      .channel('ideas-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ideas' }, () => {
        fetchIdeas();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("See you soon! 👋");
    navigate("/");
  };

  const clearHistory = async () => {
    if (!confirm("Are you sure you want to delete all your ideas?")) return;

    try {
      const { error } = await supabase.from('ideas').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) throw error;
      setIdeas([]);
      setSelectedIdea(null);
      toast.success("History cleared");
    } catch (error: any) {
      toast.error("Failed to clear history");
    }
  };

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success("Copied!");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const totalPages = Math.ceil(ideas.length / itemsPerPage);
  const paginatedIdeas = ideas.slice(currentPage * itemsPerPage, (currentPage + 1) * itemsPerPage);

  const handlePrevPage = () => setCurrentPage(prev => Math.max(0, prev - 1));
  const handleNextPage = () => setCurrentPage(prev => Math.min(totalPages - 1, prev + 1));

  if (loading) {
    return (
      <MotionWrapper>
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center">
          <div className="text-center">
            <Lightbulb className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
            <p className="text-muted-foreground">Loading your ideas...</p>
          </div>
        </div>
      </MotionWrapper>
    );
  }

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
              <Button variant="outline" size="sm" onClick={() => navigate("/create")}>
                Create New
              </Button>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </header>

        {/* Main Content with Sidebar */}
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
          <aside className="w-80 border-r border-primary/20 bg-card/30 backdrop-blur-sm flex flex-col">
            <div className="p-4 border-b border-primary/20">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-lg font-bold">Your Ideas</h2>
                <Button variant="ghost" size="sm" onClick={clearHistory} disabled={ideas.length === 0}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{ideas.length} idea{ideas.length !== 1 ? 's' : ''} saved</p>
            </div>

            {/* Ideas List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {ideas.length === 0 ? (
                <div className="text-center py-8">
                  <Lightbulb className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
                  <p className="text-sm text-muted-foreground">No ideas yet</p>
                  <Button variant="link" size="sm" onClick={() => navigate("/create")} className="mt-2">
                    Create your first idea
                  </Button>
                </div>
              ) : (
                paginatedIdeas.map((idea) => (
                  <button
                    key={idea.id}
                    onClick={() => setSelectedIdea(idea)}
                    className={`w-full text-left p-3 rounded-lg border transition-all ${
                      selectedIdea?.id === idea.id
                        ? 'bg-primary/10 border-primary/40 shadow-md'
                        : 'bg-card/50 border-primary/10 hover:bg-card/80'
                    }`}
                  >
                    <h3 className="font-semibold text-sm line-clamp-2 mb-1">{idea.title}</h3>
                    <p className="text-xs text-muted-foreground">{format(new Date(idea.created_at), 'MMM d, yyyy')}</p>
                  </button>
                ))
              )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="p-3 border-t border-primary/20 flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handlePrevPage}
                  disabled={currentPage === 0}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-xs text-muted-foreground">
                  Page {currentPage + 1} of {totalPages}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages - 1}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 overflow-auto p-6">
            {!selectedIdea ? (
              <div className="h-full flex items-center justify-center">
                <div className="text-center">
                  <Lightbulb className="w-16 h-16 mx-auto mb-4 text-primary opacity-50" />
                  <h2 className="text-2xl font-bold mb-2">Select an idea to view</h2>
                  <p className="text-muted-foreground">Choose from your saved ideas on the left</p>
                </div>
              </div>
            ) : (
              <div className="max-w-7xl mx-auto h-full flex flex-col">
                {/* Header with Title */}
                <div className="mb-6 flex-shrink-0">
                  <h2 className="text-3xl font-bold bg-gradient-to-r from-primary via-purple-600 to-accent bg-clip-text text-transparent mb-2">
                    {selectedIdea.title}
                  </h2>
                  <p className="text-sm text-muted-foreground mb-2">
                    Created on {format(new Date(selectedIdea.created_at), 'MMMM d, yyyy')}
                  </p>
                  {selectedIdea.has_patent !== undefined && (
                    <p className={`text-sm ${selectedIdea.has_patent ? 'text-red-500' : 'text-green-500'}`}>
                      {selectedIdea.has_patent ? '⚠️ Patents Found' : '✅ Clear to Proceed'} - {selectedIdea.patent_info}
                    </p>
                  )}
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
                    </div>

                    {/* Summary */}
                    <div className="flex-1 overflow-hidden space-y-3">
                      <p className="text-sm font-semibold text-purple-600 dark:text-purple-400">{selectedIdea.marketing_hook}</p>
                      {selectedIdea.description && (
                        <div className={`space-y-2 transition-all duration-300 ${expandedSection === 'idea' ? '' : 'line-clamp-4'}`}>
                          {selectedIdea.description.split('\n').filter(Boolean).map((point, idx) => (
                            <div key={idx} className="flex gap-2 items-start">
                              <span className="text-purple-500 mt-1 flex-shrink-0">•</span>
                              <p className="text-sm leading-relaxed flex-1">{point.replace(/^[•\-*\d+\.\s]+/, '')}</p>
                            </div>
                          ))}
                        </div>
                      )}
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
                      onClick={() => handleCopy(selectedIdea.marketing_hook, 'hook')}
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
                        {selectedIdea.monetization}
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
                      onClick={() => handleCopy(selectedIdea.monetization, 'monetize')}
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
                      {selectedIdea.action_steps.split('\n').slice(0, 3).map((step, idx) => {
                        if (!step.trim()) return null;
                        return (
                          <div key={idx} className="flex items-start gap-3 p-2 rounded-lg hover:bg-blue-500/5 transition-colors">
                            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold">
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
                      <p className="text-xs text-muted-foreground line-clamp-2">{selectedIdea.platforms}</p>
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
                      onClick={() => handleCopy(selectedIdea.action_steps, 'actions')}
                    >
                      {copiedField === 'actions' ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                      {copiedField === 'actions' ? 'Copied!' : 'Copy Actions'}
                    </Button>
                  </MotionCard>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </MotionWrapper>
  );
}
