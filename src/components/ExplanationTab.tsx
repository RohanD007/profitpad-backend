import { Lightbulb, Target, Sparkles, History, MousePointer, ArrowRight, CheckCircle2 } from "lucide-react";

export const ExplanationTab = () => {
  const steps = [
    {
      icon: Lightbulb,
      title: "Sign Up First",
      description: "Create your account to ensure all generated ideas are personal to you. No demo data, no clutter—just your ideas.",
      color: "from-purple-600 to-purple-500",
      bgColor: "bg-purple-500/10",
      borderColor: "border-purple-500/30",
      textColor: "text-purple-600 dark:text-purple-400",
      delay: "0s"
    },
    {
      icon: Target,
      title: "Two-Question Input",
      description: "Instead of vague brainstorming, we guide you with two focused questions:",
      bullets: [
        { label: "Problem", text: "What issue do you want to solve?" },
        { label: "Advantage", text: "What unique knowledge or perspective do you have?" }
      ],
      color: "from-orange-600 to-orange-500",
      bgColor: "bg-orange-500/10",
      borderColor: "border-orange-500/30",
      textColor: "text-orange-600 dark:text-orange-400",
      delay: "0.1s"
    },
    {
      icon: Sparkles,
      title: "AI-Powered Generation",
      description: "Our AI analyzes your inputs and generates a complete business opportunity with:",
      bullets: [
        "Catchy business title",
        "Marketing hook for customer attraction",
        "Monetization strategy with revenue models",
        "Quick action steps to validate within 48 hours",
        "Recommended platforms to launch"
      ],
      color: "from-primary to-purple-600",
      bgColor: "bg-primary/10",
      borderColor: "border-primary/30",
      textColor: "text-primary",
      delay: "0.2s"
    },
    {
      icon: MousePointer,
      title: "Hover for Details",
      description: "Hover over Marketing Hook and Monetization blocks to reveal the full content. Beautiful visuals keep you engaged.",
      color: "from-blue-600 to-blue-500",
      bgColor: "bg-blue-500/10",
      borderColor: "border-blue-500/30",
      textColor: "text-blue-600 dark:text-blue-400",
      delay: "0.3s"
    },
    {
      icon: History,
      title: "Personal History",
      description: "All generated ideas are automatically saved to your History tab. Review, revisit, and iterate on your best concepts anytime.",
      color: "from-green-600 to-green-500",
      bgColor: "bg-green-500/10",
      borderColor: "border-green-500/30",
      textColor: "text-green-600 dark:text-green-400",
      delay: "0.4s"
    }
  ];

  return (
    <div className="h-full flex flex-col px-4 py-6 overflow-hidden">
      {/* Top Section: Emotion */}
      <div className="text-center mb-6 flex-shrink-0 animate-fade-in">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-green-600 to-green-500 mb-3 shadow-glow animate-pulse">
          <Sparkles className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-3xl font-bold bg-gradient-to-r from-green-600 to-green-500 bg-clip-text text-transparent mb-2">
          How It Works
        </h2>
        <p className="text-muted-foreground text-sm max-w-2xl mx-auto">
          Transform your knowledge and observed problems into actionable business ideas
        </p>
      </div>

      {/* Middle Section: Interaction - Scrollable Steps */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-3xl mx-auto space-y-3 pb-4">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div
                key={index}
                className={`group hover-lift bg-card/50 backdrop-blur-sm rounded-xl p-4 border-2 ${step.borderColor} hover:border-opacity-100 transition-all duration-300 animate-fade-in`}
                style={{ animationDelay: step.delay }}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-full ${step.bgColor} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300`}>
                    <Icon className={`w-5 h-5 ${step.textColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`w-6 h-6 rounded-full bg-gradient-to-r ${step.color} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                        {index + 1}
                      </span>
                      <h3 className={`text-base font-bold ${step.textColor}`}>{step.title}</h3>
                    </div>
                    <p className="text-muted-foreground text-sm mb-2 leading-relaxed">
                      {step.description}
                    </p>
                    {step.bullets && (
                      <ul className="space-y-1">
                        {step.bullets.map((bullet, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-sm">
                            <CheckCircle2 className={`w-4 h-4 ${step.textColor} flex-shrink-0 mt-0.5`} />
                            <span className="text-muted-foreground">
                              {typeof bullet === 'string' ? (
                                bullet
                              ) : (
                                <>
                                  <strong className="text-foreground">{bullet.label}:</strong> {bullet.text}
                                </>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <ArrowRight className={`w-5 h-5 ${step.textColor} flex-shrink-0 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Section: Reinforcement */}
      <div className="flex-shrink-0 mt-4 animate-fade-in" style={{ animationDelay: "0.5s" }}>
        <div className="bg-gradient-to-br from-green-600/10 via-green-500/5 to-transparent rounded-xl p-4 border-2 border-green-500/30 max-w-3xl mx-auto hover-lift">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
              <Lightbulb className="w-5 h-5 text-green-600 dark:text-green-400 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold text-green-600 dark:text-green-400 mb-1">Why This Works</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                By combining your unique knowledge with identified problems, you create business ideas that are both authentic and valuable. This isn't random brainstorming—it's strategic opportunity discovery tailored to your strengths.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
