import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarCheck, CheckCircle2, Flame, Sparkles, Timer } from "lucide-react";
import { toast } from "sonner";
import { emitConnection } from "@/lib/connection-bus";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  computeStreak,
  localDateKey,
  logSession,
  plansQuery,
  profileQuery,
  sessionsQuery,
  tasksQuery,
  toggleTask,
  type Task,
} from "@/lib/synapse-data";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Kairo Study Workspace" },
      {
        name: "description",
        content:
          "Your saved study streak, today's tasks, active plans and focus minutes — all restored from your Kairo account.",
      },
      { property: "og:title", content: "Kairo Dashboard" },
      {
        property: "og:description",
        content: "Streaks, tasks and study plans that persist across every session.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const queryClient = useQueryClient();
  const profile = useQuery(profileQuery());
  const plans = useQuery(plansQuery());
  const tasks = useQuery(tasksQuery());
  const sessions = useQuery(sessionsQuery());

  const [minutes, setMinutes] = useState("30");
  const [subject, setSubject] = useState("");

  const toggle = useMutation({
    mutationFn: toggleTask,
    onSuccess: (_data, task) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      if (!task.completed) {
        emitConnection("planner", "analytics", `Task "${task.title}" → productivity data`);
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const log = useMutation({
    mutationFn: () =>
      logSession({
        subject: subject.trim() || null,
        minutes: Math.max(1, Number(minutes) || 0),
        occurred_on: localDateKey(),
      }),
    onSuccess: () => {
      setSubject("");
      toast.success("Focus session saved");
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const allTasks: Task[] = tasks.data ?? [];
  const done = allTasks.filter((t) => t.completed).length;
  const completion = allTasks.length ? Math.round((done / allTasks.length) * 100) : 0;
  const today = localDateKey();
  const todaysMinutes = (sessions.data ?? [])
    .filter((s) => s.occurred_on === today)
    .reduce((sum, s) => sum + s.minutes, 0);
  const streak = computeStreak(sessions.data ?? []);
  const activePlans = (plans.data ?? []).filter((p) => p.status === "active");

  return (
    <AppShell
      title={`Welcome back${profile.data?.display_name ? `, ${profile.data.display_name}` : ""}`}
      subtitle="Everything here is saved to your account and restored on every device."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Flame} label="Study streak" value={`${streak} day${streak === 1 ? "" : "s"}`} />
        <Stat icon={Timer} label="Minutes today" value={`${todaysMinutes}`} />
        <Stat icon={CheckCircle2} label="Tasks completed" value={`${done}/${allTasks.length}`} />
        <Stat icon={CalendarCheck} label="Active plans" value={`${activePlans.length}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="glass rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Task progress</h2>
            <span className="text-sm text-muted-foreground">{completion}%</span>
          </div>
          <Progress value={completion} className="mb-6" />

          {allTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No tasks yet.{" "}
              <Link to="/planner" className="text-primary underline-offset-4 hover:underline">
                Create your first study plan
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-2">
              {allTasks.slice(0, 6).map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 rounded-xl bg-secondary/40 px-3 py-2.5"
                >
                  <Checkbox
                    checked={task.completed}
                    onCheckedChange={() => toggle.mutate(task)}
                    aria-label={`Mark ${task.title} complete`}
                  />
                  <span
                    className={
                      task.completed ? "text-sm text-muted-foreground line-through" : "text-sm"
                    }
                  >
                    {task.title}
                  </span>
                  {task.due_date ? (
                    <span className="ml-auto text-xs text-muted-foreground">{task.due_date}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass rounded-3xl p-6">
          <h2 className="mb-4 text-lg font-semibold">Log a focus session</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Linear algebra"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="minutes">Minutes</Label>
              <Input
                id="minutes"
                type="number"
                min={1}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </div>
            <Button className="w-full" onClick={() => log.mutate()} disabled={log.isPending}>
              Save session
            </Button>
            <p className="text-xs text-muted-foreground">
              Saved sessions power your streak and the analytics charts.
            </p>
          </div>

          <Link
            to="/assistant"
            className="mt-6 flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2.5 text-sm font-medium text-primary"
          >
            <Sparkles className="size-4" aria-hidden /> Ask the AI assistant
          </Link>
        </section>
      </div>
    </AppShell>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
}) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-3 flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 text-primary" aria-hidden />
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}
