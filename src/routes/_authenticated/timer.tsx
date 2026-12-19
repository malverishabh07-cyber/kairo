import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flame, Music, Pause, Play, RotateCcw, Volume2, VolumeX, Zap } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Magnetic } from "@/components/Magnetic";
import { CountUp, Reveal } from "@/components/motion";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { emitConnection } from "@/lib/connection-bus";
import { computeStreak, localDateKey, logSession, sessionsQuery } from "@/lib/synapse-data";

export const Route = createFileRoute("/_authenticated/timer")({
  head: () => ({
    meta: [
      { title: "Focus Timer — Kairo" },
      {
        name: "description",
        content:
          "A glowing Pomodoro-style focus timer that logs every completed session to your Kairo streak, XP and analytics.",
      },
      { property: "og:title", content: "Kairo Focus Timer" },
      {
        property: "og:description",
        content: "Focus and break cycles with streaks, XP and ambient sound.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TimerPage,
});

type ModeKey = "focus" | "short" | "long" | "custom";

const MODES: { key: ModeKey; label: string; minutes: number }[] = [
  { key: "focus", label: "Focus", minutes: 25 },
  { key: "short", label: "Short Break", minutes: 5 },
  { key: "long", label: "Long Break", minutes: 15 },
  { key: "custom", label: "Custom", minutes: 45 },
];

function format(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function TimerPage() {
  const queryClient = useQueryClient();
  const sessions = useQuery(sessionsQuery());

  const [mode, setMode] = useState<ModeKey>("focus");
  const [customMinutes, setCustomMinutes] = useState("45");
  const [running, setRunning] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [ambient, setAmbient] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bonusXp, setBonusXp] = useState(0);

  const total = useMemo(() => {
    if (mode === "custom") return Math.max(1, Math.min(180, Number(customMinutes) || 45)) * 60;
    return MODES.find((m) => m.key === mode)!.minutes * 60;
  }, [mode, customMinutes]);

  const [remaining, setRemaining] = useState(total);
  const completedRef = useRef(false);

  useEffect(() => {
    setRemaining(total);
    setRunning(false);
    completedRef.current = false;
  }, [total]);

  const save = useMutation({
    mutationFn: (minutes: number) =>
      logSession({
        subject: mode === "focus" ? "Focus session" : MODES.find((m) => m.key === mode)!.label,
        minutes,
        occurred_on: localDateKey(),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sessions"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const saveMutateRef = useRef(save.mutate);
  saveMutateRef.current = save.mutate;

  const complete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setRunning(false);
    setCelebrating(true);
    window.setTimeout(() => setCelebrating(false), 1200);
    const minutes = Math.round(total / 60);
    setBonusXp((xp) => xp + minutes * 4);
    saveMutateRef.current(minutes);
    if (!muted) chime();
    toast.success(`Session complete — ${minutes} min logged`);
    emitConnection("timer", "analytics", `Focus session (${minutes} min) → productivity data`);
  }, [total, muted]);

  useEffect(() => {
    if (!ambient || muted) return;
    const stop = startAmbientSound();
    return () => stop?.();
  }, [ambient, muted]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          window.clearInterval(id);
          complete();
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, complete]);

  const reset = useCallback(() => {
    setRunning(false);
    completedRef.current = false;
    setRemaining(total);
  }, [total]);

  // Keyboard shortcuts: Space toggles, R resets.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.code === "Space") {
        event.preventDefault();
        if (remaining > 0) setRunning((r) => !r);
      } else if (event.key.toLowerCase() === "r") {
        reset();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [remaining, reset]);

  const streak = computeStreak(sessions.data ?? []);
  const xp =
    (sessions.data ?? []).reduce((sum, s) => sum + s.minutes, 0) * 4 + bonusXp;
  const progress = total > 0 ? 1 - remaining / total : 0;

  return (
    <AppShell
      title="Focus Timer"
      subtitle="Space to start/pause · R to reset"
    >
      <div className="mx-auto max-w-2xl">
        <Reveal className="glass mb-8 flex flex-wrap items-center justify-center gap-1 rounded-full p-1.5">
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => setMode(m.key)}
              className={cn(
                "spring press relative rounded-full px-4 py-2 text-sm font-medium transition-colors",
                mode === m.key
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m.label}
              {mode === m.key ? (
                <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
              ) : null}
            </button>
          ))}
        </Reveal>

        {mode === "custom" ? (
          <div className="mx-auto mb-6 flex max-w-40 items-center gap-2">
            <Input
              type="number"
              min={1}
              max={180}
              className="focus-glow text-center"
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              aria-label="Custom minutes"
            />
            <span className="text-sm text-muted-foreground">min</span>
          </div>
        ) : null}

        <Reveal index={1} className="flex justify-center">
          <TimerRing
            progress={progress}
            label={MODES.find((m) => m.key === mode)!.label}
            time={format(remaining)}
            celebrating={celebrating}
          />
        </Reveal>

        <div className="mt-10 flex items-center justify-center gap-6">
          <Magnetic>
            <button
              onClick={reset}
              aria-label="Reset timer"
              className="press spring grid size-12 place-items-center rounded-full border border-border bg-secondary/50 text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-5" aria-hidden />
            </button>
          </Magnetic>

          <Magnetic strength={0.35}>
            <button
              onClick={() => setRunning((r) => (remaining > 0 ? !r : r))}
              aria-label={running ? "Pause timer" : "Start timer"}
              className="press spring grid size-20 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[0_20px_50px_-16px_color-mix(in_oklab,var(--primary)_75%,transparent)] hover:brightness-110"
            >
              {running ? (
                <Pause className="size-8" aria-hidden />
              ) : (
                <Play className="size-8 translate-x-0.5" aria-hidden />
              )}
            </button>
          </Magnetic>

          <Magnetic>
            <button
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute completion sound" : "Mute completion sound"}
              className="press spring grid size-12 place-items-center rounded-full border border-border bg-secondary/50 text-muted-foreground hover:text-foreground"
            >
              {muted ? (
                <VolumeX className="size-5" aria-hidden />
              ) : (
                <Volume2 className="size-5" aria-hidden />
              )}
            </button>
          </Magnetic>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <StatCard
            icon={Flame}
            tone="streak"
            label="Streak"
            value={`${streak} day${streak === 1 ? "" : "s"}`}
            idle={streak > 0}
          />
          <StatCard icon={Zap} tone="xp" label="XP" value={<CountUp value={xp} />} />
          <button
            onClick={() => setAmbient((a) => !a)}
            className="text-left"
            aria-pressed={ambient}
          >
            <StatCard
              icon={Music}
              tone="ambient"
              label="Ambient sound"
              value={ambient ? "On" : "Off"}
              idle={ambient}
            />
          </button>
        </div>
      </div>
    </AppShell>
  );
}

function TimerRing({
  progress,
  time,
  label,
  celebrating,
}: {
  progress: number;
  time: string;
  label: string;
  celebrating: boolean;
}) {
  const size = 288;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className={cn("relative grid place-items-center", celebrating && "timer-celebrate")}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          className="timer-ring-stroke"
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">{time}</p>
        <p className="mt-2 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  );
}

const TONES = {
  streak: "text-amber-400 bg-amber-400/12",
  xp: "text-primary bg-primary/12",
  ambient: "text-accent bg-accent/12",
} as const;

function StatCard({
  icon: Icon,
  tone,
  label,
  value,
  idle = false,
}: {
  icon: typeof Flame;
  tone: keyof typeof TONES;
  label: string;
  value: React.ReactNode;
  idle?: boolean;
}) {
  return (
    <div className="glass hover-lift spring h-full rounded-2xl p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className={cn("grid size-8 place-items-center rounded-lg", TONES[tone])}>
          <Icon className={cn("size-4", idle && "idle-flicker")} aria-hidden />
        </span>
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
      </div>
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

/** Gentle Web Audio brown-noise generator for focus sessions. */
function startAmbientSound(): (() => void) | undefined {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.5;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;

    const gain = ctx.createGain();
    gain.gain.value = 0.06;

    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();

    return () => {
      try {
        source.stop();
        void ctx.close();
      } catch {
        /* ignore teardown errors */
      }
    };
  } catch {
    return undefined;
  }
}

/** Short completion chime built with the Web Audio API (no asset needed). */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.9);
  } catch {
    /* audio unavailable — silent completion */
  }
}
