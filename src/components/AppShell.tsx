import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Brain,
  CalendarCheck,
  FileText,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Map as MapIcon,
  Settings as SettingsIcon,
  Sparkles,
  Timer as TimerIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { disableGuest, isGuest } from "@/lib/guest-store";
import { profileQuery } from "@/lib/synapse-data";
import { AssistantBubble } from "@/components/AssistantBubble";
import { applyAccent } from "@/lib/accent";
import { onConnection, type ModuleKey } from "@/lib/connection-bus";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, key: "dashboard" },
  { to: "/assistant", label: "AI Assistant", icon: Sparkles, key: "assistant" },
  { to: "/planner", label: "Planner", icon: CalendarCheck, key: "planner" },
  { to: "/timer", label: "Timer", icon: TimerIcon, key: "timer" },
  { to: "/quiz", label: "Quizzes", icon: ListChecks, key: "quiz" },
  { to: "/resume", label: "Resume", icon: FileText, key: "resume" },
  { to: "/roadmap", label: "Roadmap", icon: MapIcon, key: "roadmap" },
  { to: "/analytics", label: "Analytics", icon: BarChart3, key: "analytics" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, key: "settings" },
] as const;

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const profile = useQuery(profileQuery());
  const guest = isGuest();
  const [pulsing, setPulsing] = useState<ModuleKey | null>(null);

  // "One brain" cue: when one module's data feeds another, flare the destination nav item.
  useEffect(() => {
    let timer: number | undefined;
    const off = onConnection((event) => {
      setPulsing(event.to);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setPulsing(null), 1900);
    });
    return () => {
      off();
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // Accent preset + motion preference are profile-level and apply app-wide.
  useEffect(() => {
    applyAccent(profile.data?.accent ?? null);
    document.documentElement.dataset["reducedMotion"] = profile.data?.reduced_motion
      ? "true"
      : "false";
  }, [profile.data?.accent, profile.data?.reduced_motion]);

  const name = guest ? "Guest" : (profile.data?.display_name ?? "Student");
  const initials = name.slice(0, 2).toUpperCase();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    disableGuest();
    if (!guest) await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="glass sticky top-0 z-20 hidden rounded-none border-x-0 border-y-0 border-r px-4 py-6 lg:flex lg:h-screen lg:w-64 lg:flex-col print:hidden">
        <Link to="/" className="mb-8 flex items-center gap-2.5">
          <span className="neon-ring grid size-9 place-items-center rounded-xl bg-primary/15">
            <Brain className="size-5 text-primary" aria-hidden />
          </span>
          <span className="text-gradient text-lg font-semibold tracking-tight">Kairo</span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1.5">
          {NAV.map((item) => (
            <NavItem
              key={item.to}
              item={item}
              active={pathname === item.to}
              pulse={pulsing === item.key}
            />
          ))}
        </nav>

        <div className="mt-6 space-y-2 border-t border-border pt-4">
          <div className="flex items-center gap-2.5 px-1">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/20 text-xs font-semibold text-accent">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{name}</p>
              <p className="text-xs text-muted-foreground">
                {guest ? "Guest mode — local only" : "Synced account"}
              </p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="press flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
          >
            <LogOut className="size-4" aria-hidden />
            {guest ? "Exit guest mode" : "Sign out"}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="glass sticky top-0 z-20 flex items-center justify-between rounded-none border-x-0 border-t-0 px-4 py-3 lg:hidden print:hidden">
        <Link to="/" className="flex items-center gap-2">
          <span className="neon-ring grid size-8 place-items-center rounded-lg bg-primary/15">
            <Brain className="size-4 text-primary" aria-hidden />
          </span>
          <span className="text-gradient text-base font-semibold tracking-tight">Kairo</span>
        </Link>
        <button
          onClick={handleSignOut}
          aria-label={guest ? "Exit guest mode" : "Sign out"}
          className="press grid size-11 place-items-center rounded-xl text-muted-foreground"
        >
          <LogOut className="size-4" aria-hidden />
        </button>
      </div>

      <main className="flex-1 px-4 pb-28 pt-6 sm:px-8 sm:pt-8 lg:pb-10 print:p-0">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 print:hidden">
          <div className="reveal">
            <h1 className="text-fluid-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle ? <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p> : null}
          </div>
          {actions}
        </header>
        {guest ? (
          <div className="glass mb-6 rounded-2xl px-4 py-3 text-sm text-muted-foreground print:hidden">
            You're in <span className="text-foreground">guest mode</span> — everything is saved to
            this browser only.{" "}
            <Link to="/auth" className="text-primary underline-offset-4 hover:underline">
              Create an account
            </Link>{" "}
            to sync across devices and unlock full AI answers.
          </div>
        ) : null}
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="glass fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 overflow-x-auto rounded-none border-x-0 border-b-0 px-2 py-2 lg:hidden print:hidden">
        {NAV.map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "press flex min-h-11 min-w-16 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-medium transition-colors",
                active ? "bg-primary/15 text-primary" : "text-muted-foreground",
                pulsing === item.key && "nav-pulse",
              )}
            >
              <item.icon className="size-4" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <AssistantBubble />
    </div>
  );
}

function NavItem({
  item,
  active,
  pulse = false,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  pulse?: boolean;
}) {
  return (
    <Link
      to={item.to}
      className={cn(
        "nav-item press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        active
          ? "is-active bg-primary/15 text-primary"
          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
        pulse && "nav-pulse",
      )}
    >
      <item.icon className="size-4" aria-hidden />
      <span>{item.label}</span>
    </Link>
  );
}
