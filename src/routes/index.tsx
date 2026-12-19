import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BarChart3, Brain, CalendarCheck, Database, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ConnectionGraph } from "@/components/ConnectionGraph";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kairo — Think Faster. Learn Smarter." },
      {
        name: "description",
        content:
          "Kairo is a futuristic study workspace: AI assistant, study planner and analytics, with every plan, task and chat saved to your account.",
      },
      { property: "og:title", content: "Kairo — Think Faster. Learn Smarter." },
      {
        property: "og:description",
        content: "A study workspace where plans, tasks, chats and analytics persist across sessions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
  }, []);

  return (
    <div className="min-h-screen px-4 py-6 sm:px-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="neon-ring grid size-9 place-items-center rounded-xl bg-primary/15">
            <Brain className="size-5 text-primary" aria-hidden />
          </span>
          <span className="text-gradient text-lg font-semibold tracking-tight">Kairo</span>
        </div>
        <Button asChild variant="secondary">
          <Link to={signedIn ? "/dashboard" : "/auth"}>
            {signedIn ? "Open workspace" : "Sign in"}
          </Link>
        </Button>
      </header>

      <main className="mx-auto max-w-6xl">
        <section className="grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="reveal">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-medium tracking-widest text-primary uppercase">
              <Database className="size-3.5" aria-hidden /> One shared brain
            </p>
            <h1 className="text-balance text-5xl leading-[0.95] font-semibold tracking-tight sm:text-7xl">
              Think Faster.
              <br />
              <span className="text-gradient">Learn Smarter.</span>
            </h1>
            <p className="mt-6 max-w-xl text-pretty text-base text-muted-foreground sm:text-lg">
              Planner, quizzes, resume, roadmap and analytics all read and write the same student
              profile. Score a quiz and your roadmap adapts. Finish a task and your analytics move.
              Seven modules, one connected system.
            </p>
            <div className="mt-9">
              <Button asChild size="lg" className="focus-glow press">
                <Link to={signedIn ? "/dashboard" : "/auth"}>
                  {signedIn ? "Go to dashboard" : "Start your workspace"}
                </Link>
              </Button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <ConnectionGraph />
          </div>
        </section>

        <section className="grid gap-5 pb-24 sm:grid-cols-2 lg:grid-cols-4">
          <Feature
            icon={Sparkles}
            title="Assistant as operator"
            body="Ask it to add tasks or build a roadmap — it acts on your workspace instead of just describing what to do."
          />
          <Feature
            icon={CalendarCheck}
            title="Planner that feeds back"
            body="Deadlines, priorities and completion state flow straight into your productivity data."
          />
          <Feature
            icon={BarChart3}
            title="Analytics from real work"
            body="Charts are computed from saved focus sessions, tasks and quiz scores — never throwaway page state."
          />
          <Feature
            icon={Database}
            title="Yours alone"
            body="Row-level security means each account only ever reads and writes its own data."
          />
        </section>
      </main>
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof Brain;
  title: string;
  body: string;
}) {
  return (
    <article className="glass rounded-3xl p-6">
      <span className="grid size-10 place-items-center rounded-xl bg-primary/15">
        <Icon className="size-5 text-primary" aria-hidden />
      </span>
      <h2 className="mt-4 font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </article>
  );
}
