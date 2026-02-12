import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Trash2, Calendar, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface Idea {
  id: string;
  problem: string;
  advantage: string;
  title: string;
  marketing_hook: string;
  monetization_strategy: string;
  action_steps: string;
  platforms: string;
  created_at: string;
}

export const HistoryTab = () => {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIdea, setSelectedIdea] = useState<Idea | null>(null);

  const fetchIdeas = async () => {
    try {
      const { data, error } = await supabase
        .from('ideas')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      const mappedData = (data || []).map(item => ({
        ...item,
        monetization_strategy: item.monetization || ''
      }));
      setIdeas(mappedData);
    } catch (error: any) {
      toast.error("Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    if (!confirm("Are you sure you want to delete all your ideas?")) return;

    try {
      const { error } = await supabase.from('ideas').delete().neq('id', '00000000-0000-0000-0000-000000000000');

      if (error) throw error;
      setIdeas([]);
      toast.success("History cleared");
    } catch (error: any) {
      toast.error("Failed to clear history");
    }
  };

  useEffect(() => {
    fetchIdeas();

    const channel = supabase
      .channel('ideas-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'ideas'
        },
        () => fetchIdeas()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-muted-foreground">Loading your ideas...</p>
      </div>
    );
  }

  if (ideas.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center">
        <p className="text-xl font-semibold mb-2">No Ideas Yet</p>
        <p className="text-muted-foreground">
          Generate your first idea in the Generate tab to see it here
        </p>
      </div>
    );
  }

  if (selectedIdea) {
    return (
      <div className="h-full flex flex-col p-6">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" size="sm" onClick={() => setSelectedIdea(null)}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to History
          </Button>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Calendar className="w-3 h-3" />
            {format(new Date(selectedIdea.created_at), 'MMM d, yyyy')}
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col gap-4">
          <div className="text-center mb-2">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-primary to-purple-500 bg-clip-text text-transparent">
              {selectedIdea.title}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
            {/* Marketing Hook - Hover Reveal */}
            <div className="group bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl p-4 border-2 border-primary/30 hover:border-primary hover:shadow-glow transition-all cursor-pointer relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary-glow opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10 h-full flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-sm font-bold text-primary group-hover:text-white">📢 Marketing Hook</h3>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex-1 flex items-center">
                  <p className="text-white font-medium text-sm leading-relaxed">{selectedIdea.marketing_hook}</p>
                </div>
                <p className="text-muted-foreground group-hover:opacity-0 transition-opacity text-xs">
                  Hover to reveal ✨
                </p>
              </div>
            </div>

            {/* Monetization - Hover Reveal */}
            <div className="group bg-gradient-to-br from-accent/10 to-accent/5 rounded-xl p-4 border-2 border-accent/30 hover:border-accent hover:shadow-glow transition-all cursor-pointer relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-accent to-orange-500 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10 h-full flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-sm font-bold text-accent group-hover:text-white">💰 Monetization</h3>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex-1 flex items-center">
                  <p className="text-white font-medium text-sm leading-relaxed whitespace-pre-line">{selectedIdea.monetization_strategy}</p>
                </div>
                <p className="text-muted-foreground group-hover:opacity-0 transition-opacity text-xs">
                  Hover to reveal 💰
                </p>
              </div>
            </div>

            {/* Action Steps */}
            <div className="bg-gradient-to-br from-blue-500/10 to-blue-500/5 rounded-xl p-4 border-2 border-blue-500/30 hover:border-blue-500 hover:shadow-soft transition-all">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-sm font-bold text-blue-600 dark:text-blue-400">🚀 Action Steps</h3>
              </div>
              <p className="text-foreground text-sm leading-relaxed whitespace-pre-line">{selectedIdea.action_steps}</p>
            </div>

            {/* Platforms */}
            <div className="bg-gradient-to-br from-green-500/10 to-green-500/5 rounded-xl p-4 border-2 border-green-500/30 hover:border-green-500 hover:shadow-soft transition-all">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-sm font-bold text-green-600 dark:text-green-400">🌐 Platforms</h3>
              </div>
              <p className="text-foreground text-sm leading-relaxed">{selectedIdea.platforms}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col px-4 py-4">
      <div className="flex justify-between items-center mb-4 flex-shrink-0">
        <h2 className="text-2xl font-bold">Your Ideas ({ideas.length})</h2>
        <Button variant="destructive" size="sm" onClick={clearHistory}>
          <Trash2 className="w-4 h-4 mr-2" />
          Clear History
        </Button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="grid gap-3 pb-4">
          {ideas.map((idea) => (
            <Button
              key={idea.id}
              variant="outline"
              className="h-auto py-4 px-5 text-left justify-start hover:bg-accent/50 transition-all"
              onClick={() => setSelectedIdea(idea)}
            >
              <div className="flex items-center justify-between w-full gap-4">
                <h3 className="text-base font-semibold truncate flex-1">{idea.title}</h3>
                <div className="flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
                  <Calendar className="w-3 h-3" />
                  {format(new Date(idea.created_at), 'MMM d, yyyy')}
                </div>
              </div>
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
};
