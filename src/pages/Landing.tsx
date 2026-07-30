import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LiveBackground } from "@/components/LiveBackground";

const STEPS = [
  {
    title: "Idea",
    body: "Tell Romiia a problem you've noticed and your personal edge. It generates one specific, scored business idea — not generic filler.",
  },
  {
    title: "Validate",
    body: "See real demand, profit and feasibility scores, then run a concrete test before you build anything.",
  },
  {
    title: "Build",
    body: "Turn the validated idea into a real build plan, with milestones that only get marked done when there's actual proof.",
  },
];

export default function Landing() {
  return (
    <div className="relative min-h-screen">
      <LiveBackground />
      <header className="container relative z-10 flex items-center justify-between py-6">
        <span className="text-xl font-semibold tracking-tight">Romiia</span>
        <nav className="flex items-center gap-3">
          <Link to="/signin">
            <Button variant="ghost" size="sm">
              Log in
            </Button>
          </Link>
          <Link to="/signup">
            <Button size="sm">Get started</Button>
          </Link>
        </nav>
      </header>

      <main>
        <section className="container flex flex-col items-center gap-8 py-20 text-center">
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            Turn your idea into a <span className="text-gradient">real business</span>
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Romiia scores your idea, helps you validate it with real people, and walks you through
            building it — with proof at every step, not just checkboxes.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to="/signup">
              <Button size="lg">Start building — it's free</Button>
            </Link>
            <Link to="/signin">
              <Button variant="outline" size="lg">
                I already have an account
              </Button>
            </Link>
          </div>
        </section>

        <section className="container grid gap-6 py-12 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <Card key={step.title} className="animate-fade-in" style={{ animationDelay: `${i * 100}ms` }}>
              <CardContent className="pt-6">
                <div className="mb-3 text-sm font-semibold text-transparent bg-brand-gradient bg-clip-text">
                  0{i + 1}
                </div>
                <h3 className="mb-2 text-lg font-semibold">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.body}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="container py-16 text-center">
          <Card className="mx-auto max-w-2xl border-border/60 bg-gradient-to-br from-card to-background">
            <CardContent className="flex flex-col items-center gap-4 py-10">
              <h2 className="text-2xl font-semibold">Same account, same ideas, any device</h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Sign in with the same account you use on the Romiia iOS app — your ideas are
                end-to-end encrypted and stay in sync everywhere you work.
              </p>
              <Link to="/signup">
                <Button size="lg">Create your account</Button>
              </Link>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="container flex items-center justify-between border-t border-border py-8 text-xs text-muted-foreground">
        <span>© {new Date().getFullYear()} Romiia</span>
        <span>Also on iOS</span>
      </footer>
    </div>
  );
}
