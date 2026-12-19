/**
 * Cross-module "one brain" bus.
 *
 * Modules publish an event when an action in one part of the app affects another
 * (a completed task feeding Analytics, a quiz score feeding the Roadmap). The
 * app shell subscribes to pulse the destination nav icon, and Analytics renders
 * the recent activity log. Keeping this in one file means feature modules stay
 * decoupled from each other.
 */

export type ModuleKey =
  | "dashboard"
  | "assistant"
  | "planner"
  | "quiz"
  | "resume"
  | "roadmap"
  | "timer"
  | "analytics";

export type ConnectionEvent = {
  from: ModuleKey;
  to: ModuleKey;
  label: string;
  at: number;
};

const STORAGE_KEY = "kairo.connection-activity";
const MAX_ENTRIES = 12;

type Listener = (event: ConnectionEvent) => void;
const listeners = new Set<Listener>();

export function onConnection(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitConnection(from: ModuleKey, to: ModuleKey, label: string): void {
  const event: ConnectionEvent = { from, to, label, at: Date.now() };
  listeners.forEach((listener) => listener(event));

  if (typeof window === "undefined") return;
  try {
    const next = [event, ...readActivity()].slice(0, MAX_ENTRIES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — the live pulse still fired */
  }
}

export function readActivity(): ConnectionEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ConnectionEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function relativeTime(timestamp: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export const MODULE_LABEL: Record<ModuleKey, string> = {
  dashboard: "Dashboard",
  assistant: "Assistant",
  planner: "Planner",
  quiz: "Quizzes",
  resume: "Resume",
  roadmap: "Roadmap",
  timer: "Focus Timer",
  analytics: "Analytics",
};
