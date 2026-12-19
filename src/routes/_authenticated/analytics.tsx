import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ConnectionGraph } from "@/components/ConnectionGraph";
import {
  MODULE_LABEL,
  onConnection,
  readActivity,
  relativeTime,
  type ConnectionEvent,
} from "@/lib/connection-bus";
import {
  computeStreak,
  lastNDays,
  sessionsQuery,
  tasksQuery,
  plansQuery,
} from "@/lib/synapse-data";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — Kairo Study Insights" },
      {
        name: "description",
        content:
          "Interactive charts for weekly study hours, task completion and productivity, built from your saved Kairo study history.",
      },
      { property: "og:title", content: "Kairo Analytics" },
      {
        property: "og:description",
        content: "Study hours, completion rates and productivity trends from persisted data.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

const CHART_COLORS = ["oklch(0.72 0.18 250)", "oklch(0.78 0.15 195)", "oklch(0.68 0.2 305)"];

function AnalyticsPage() {
  const sessions = useQuery(sessionsQuery());
  const tasks = useQuery(tasksQuery());
  const plans = useQuery(plansQuery());
  const [activity, setActivity] = useState<ConnectionEvent[]>([]);

  useEffect(() => {
    setActivity(readActivity());
    return onConnection(() => setActivity(readActivity()));
  }, []);

  const sessionList = sessions.data ?? [];
  const taskList = tasks.data ?? [];

  const days = lastNDays(7);
  const weekly = days.map((day) => {
    const minutes = sessionList
      .filter((s) => s.occurred_on === day)
      .reduce((sum, s) => sum + s.minutes, 0);
    return {
      day: new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" }),
      hours: Number((minutes / 60).toFixed(2)),
      minutes,
    };
  });

  const done = taskList.filter((t) => t.completed).length;
  const completion = [
    { name: "Completed", value: done },
    { name: "Outstanding", value: Math.max(0, taskList.length - done) },
  ];

  const bySubject = Object.entries(
    sessionList.reduce<Record<string, number>>((acc, session) => {
      const key = session.subject?.trim() || "Unlabelled";
      acc[key] = (acc[key] ?? 0) + session.minutes;
      return acc;
    }, {}),
  )
    .map(([subject, minutes]) => ({ subject, minutes }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 6);

  const totalMinutes = sessionList.reduce((sum, s) => sum + s.minutes, 0);
  const completionRate = taskList.length ? Math.round((done / taskList.length) * 100) : 0;
  const streak = computeStreak(sessionList);
  const productivity = Math.min(
    100,
    Math.round(completionRate * 0.5 + Math.min(streak, 14) * 2 + Math.min(totalMinutes / 60, 20)),
  );

  return (
    <AppShell
      title="Analytics"
      subtitle="Charts are computed from your saved study sessions and tasks — nothing is lost between visits."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total study time" value={`${(totalMinutes / 60).toFixed(1)} h`} />
        <Kpi label="Task completion" value={`${completionRate}%`} />
        <Kpi label="Current streak" value={`${streak} d`} />
        <Kpi label="Productivity score" value={`${productivity}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Weekly study hours">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={weekly}>
              <CartesianGrid stroke="oklch(0.3 0.02 265)" strokeDasharray="4 4" />
              <XAxis dataKey="day" stroke="currentColor" fontSize={12} />
              <YAxis stroke="currentColor" fontSize={12} />
              <Tooltip
                contentStyle={{
                  background: "oklch(0.18 0.02 265)",
                  border: "1px solid oklch(0.3 0.02 265)",
                  borderRadius: 12,
                }}
              />
              <Line
                type="monotone"
                dataKey="hours"
                stroke={CHART_COLORS[0]}
                strokeWidth={3}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Task completion">
          {taskList.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Add tasks in the Study Planner to track completion here.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={completion} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95}>
                  {completion.map((entry, index) => (
                    <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip
                  contentStyle={{
                    background: "oklch(0.18 0.02 265)",
                    border: "1px solid oklch(0.3 0.02 265)",
                    borderRadius: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Panel>

        <Panel title="Minutes by subject">
          {bySubject.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Log a focus session on the dashboard to populate this chart.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={bySubject}>
                <CartesianGrid stroke="oklch(0.3 0.02 265)" strokeDasharray="4 4" />
                <XAxis dataKey="subject" stroke="currentColor" fontSize={12} />
                <YAxis stroke="currentColor" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: "oklch(0.18 0.02 265)",
                    border: "1px solid oklch(0.3 0.02 265)",
                    borderRadius: 12,
                  }}
                />
                <Bar dataKey="minutes" fill={CHART_COLORS[1]} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Panel>

        <Panel title="Plan overview">
          <ul className="space-y-2 text-sm">
            {(plans.data ?? []).length === 0 ? (
              <li className="text-muted-foreground">No plans saved yet.</li>
            ) : (
              (plans.data ?? []).map((plan) => {
                const planTasks = taskList.filter((t) => t.plan_id === plan.id);
                const planDone = planTasks.filter((t) => t.completed).length;
                return (
                  <li
                    key={plan.id}
                    className="flex items-center justify-between rounded-xl bg-secondary/40 px-3 py-2.5"
                  >
                    <span className="truncate">{plan.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {planDone}/{planTasks.length} done
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </Panel>

        <Panel title="Cross-module activity">
          <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
            <ConnectionGraph className="mx-auto max-w-[13rem]" />
            <ul className="space-y-2 text-sm">
              {activity.length === 0 ? (
                <li className="text-muted-foreground">
                  Complete a task or a quiz and you'll see the data move between modules here.
                </li>
              ) : (
                activity.map((event) => (
                  <li
                    key={`${event.at}-${event.label}`}
                    className="flex items-center justify-between gap-3 rounded-xl bg-secondary/40 px-3 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="text-primary">
                        {MODULE_LABEL[event.from]} → {MODULE_LABEL[event.to]}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {event.label}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {relativeTime(event.at)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </Panel>
      </div>
    </AppShell>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-2xl p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-3xl p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
