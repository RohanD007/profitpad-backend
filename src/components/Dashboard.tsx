import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LogOut, Lightbulb, Sparkles, History, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { GenerateTab } from "./GenerateTab";
import { HistoryTab } from "./HistoryTab";
import { ExplanationTab } from "./ExplanationTab";

export const Dashboard = () => {
  const [activeTab, setActiveTab] = useState("generate");
  const [isTransitioning, setIsTransitioning] = useState(false);

  const handleTabChange = (value: string) => {
    setIsTransitioning(true);
    setTimeout(() => {
      setActiveTab(value);
      setIsTransitioning(false);
    }, 150);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("See you soon! 👋");
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-gradient-to-br from-background via-purple-500/5 to-background">
      {/* Header with Animation */}
      <header className="border-b border-primary/20 bg-card/50 backdrop-blur-xl flex-shrink-0 animate-fade-in">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-purple-600 to-accent flex items-center justify-center shadow-glow animate-gradient" style={{ backgroundSize: '200% 200%' }}>
                <Lightbulb className="w-6 h-6 text-white animate-pulse" />
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-primary via-purple-600 to-accent bg-clip-text text-transparent animate-gradient" style={{ backgroundSize: '200% 200%' }}>
                Thought to Profit
              </h1>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleLogout}
              className="hover:border-primary hover:text-primary hover:shadow-glow transition-all duration-300"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="h-full flex flex-col">
          <div className="flex-shrink-0 border-b border-primary/10 bg-background/50 backdrop-blur-sm">
            <div className="container mx-auto px-4 py-2">
              <TabsList className="grid w-full max-w-2xl mx-auto grid-cols-3 bg-card/50 backdrop-blur-sm border border-primary/20">
                <TabsTrigger 
                  value="generate" 
                  className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-purple-600 data-[state=active]:text-white transition-all duration-300"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate
                </TabsTrigger>
                <TabsTrigger 
                  value="history"
                  className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-600 data-[state=active]:to-blue-500 data-[state=active]:text-white transition-all duration-300"
                >
                  <History className="w-4 h-4 mr-2" />
                  History
                </TabsTrigger>
                <TabsTrigger 
                  value="explanation"
                  className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-600 data-[state=active]:to-green-500 data-[state=active]:text-white transition-all duration-300"
                >
                  <BookOpen className="w-4 h-4 mr-2" />
                  Guide
                </TabsTrigger>
              </TabsList>
            </div>
          </div>

          <div className={`flex-1 overflow-hidden transition-opacity duration-150 ${isTransitioning ? 'opacity-0' : 'opacity-100'}`}>
            <TabsContent value="generate" className="h-full m-0 overflow-hidden animate-fade-in">
              <GenerateTab />
            </TabsContent>

            <TabsContent value="history" className="h-full m-0 overflow-hidden animate-fade-in">
              <HistoryTab />
            </TabsContent>

            <TabsContent value="explanation" className="h-full m-0 overflow-hidden animate-fade-in">
              <ExplanationTab />
            </TabsContent>
          </div>
        </Tabs>
      </main>
    </div>
  );
};