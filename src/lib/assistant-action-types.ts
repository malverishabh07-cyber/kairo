/**
 * Shared vocabulary for the assistant's "act, not just talk" layer.
 *
 * Only actions the app already supports are representable here — the assistant
 * cannot invent capabilities, because anything outside this union is dropped by
 * `parseAssistantAction`.
 */

export type AssistantAction =
  | {
      kind: "create_task";
      title: string;
      hours: number | null;
      due_date: string | null;
      priority: "low" | "medium" | "high";
    }
  | {
      kind: "create_plan";
      title: string;
      subject: string | null;
      goal: string | null;
      start_date: string | null;
      end_date: string | null;
      tasks: string[];
    }
  | {
      kind: "generate_quiz";
      subject: string;
      topic: string;
      difficulty: "easy" | "medium" | "hard";
      count: number;
    }
  | {
      kind: "generate_roadmap";
      goal: string;
      horizon: string;
      level: string;
    };

export type AssistantActionKind = AssistantAction["kind"];

export const ACTION_TARGET: Record<
  AssistantActionKind,
  { route: string; label: string; module: "planner" | "quiz" | "roadmap" | "resume" }
> = {
  create_task: { route: "/planner", label: "Open Study Planner", module: "planner" },
  create_plan: { route: "/planner", label: "Open Study Planner", module: "planner" },
  generate_quiz: { route: "/quiz", label: "Open Quiz Generator", module: "quiz" },
  generate_roadmap: { route: "/roadmap", label: "Open Career Roadmap", module: "roadmap" },
};

function str(value: unknown, max: number): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

function date(value: unknown): string | null {
  const raw = str(value, 10);
  return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

/** Validates an untrusted (model-produced or locally guessed) action payload. */
export function parseAssistantAction(input: unknown): AssistantAction | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;

  switch (raw['kind']) {
    case "create_task": {
      const title = str(raw['title'], 120);
      if (!title) return null;
      const hours = typeof raw['hours'] === "number" && raw['hours'] > 0 ? Math.min(12, raw['hours']) : null;
      const priority = ["low", "medium", "high"].includes(String(raw['priority']))
        ? (raw['priority'] as "low" | "medium" | "high")
        : "medium";
      return { kind: "create_task", title, hours, due_date: date(raw['due_date']), priority };
    }
    case "create_plan": {
      const title = str(raw['title'], 120);
      if (!title) return null;
      const tasks = Array.isArray(raw['tasks'])
        ? raw['tasks']
            .map((t) => str(t, 120))
            .filter((t): t is string => Boolean(t))
            .slice(0, 12)
        : [];
      return {
        kind: "create_plan",
        title,
        subject: str(raw['subject'], 80),
        goal: str(raw['goal'], 200),
        start_date: date(raw['start_date']),
        end_date: date(raw['end_date']),
        tasks,
      };
    }
    case "generate_quiz": {
      const topic = str(raw['topic'], 120);
      if (!topic) return null;
      const count = typeof raw['count'] === "number" ? Math.min(10, Math.max(3, Math.round(raw['count']))) : 5;
      return {
        kind: "generate_quiz",
        subject: str(raw['subject'], 80) ?? topic,
        topic,
        difficulty: ["easy", "medium", "hard"].includes(String(raw['difficulty']))
          ? (raw['difficulty'] as "easy" | "medium" | "hard")
          : "medium",
        count,
      };
    }
    case "generate_roadmap": {
      const goal = str(raw['goal'], 120);
      if (!goal) return null;
      return {
        kind: "generate_roadmap",
        goal,
        horizon: str(raw['horizon'], 40) ?? "6 months",
        level: str(raw['level'], 40) ?? "beginner",
      };
    }
    default:
      return null;
  }
}

/**
 * Offline/guest intent detection. Deliberately conservative: it only fires on
 * explicit imperative phrasing so ordinary questions stay conversational.
 */
export function detectActionLocally(prompt: string): AssistantAction | null {
  const text = prompt.trim();
  const lower = text.toLowerCase();
  if (!/\b(create|add|make|generate|build|set up|plan)\b/.test(lower)) return null;

  const roadmap = lower.match(/(?:career\s+)?roadmap (?:for|to|towards)\s+(.{3,80})/);
  if (roadmap?.[1] || /\broadmap\b/.test(lower)) {
    const goal = roadmap?.[1]?.replace(/[.?!]+$/, "") ?? "my career goal";
    return { kind: "generate_roadmap", goal, horizon: "6 months", level: "beginner" };
  }

  if (/\b(quiz|mcq|questions?)\b/.test(lower)) {
    const topic =
      lower.match(/(?:quiz|mcqs?|questions?)\s+(?:on|about|from|for)\s+(.{3,80})/)?.[1] ??
      lower.match(/(?:on|about)\s+(.{3,80})/)?.[1] ??
      "my current topic";
    const clean = topic.replace(/[.?!]+$/, "");
    return { kind: "generate_quiz", subject: clean, topic: clean, difficulty: "medium", count: 5 };
  }

  if (/\bstudy plan\b|\bplan for my (exams?|finals?)\b/.test(lower)) {
    const subject = lower.match(/(?:for|on)\s+(.{3,60})/)?.[1]?.replace(/[.?!]+$/, "") ?? null;
    return {
      kind: "create_plan",
      title: subject ? `Study plan — ${subject}` : "Study plan",
      subject,
      goal: text.slice(0, 200),
      start_date: null,
      end_date: null,
      tasks: [
        "Map the syllabus and rate confidence per topic",
        "Two focused sessions on the weakest topic",
        "Practice problems with full review of mistakes",
        "Timed mock test",
        "Rework every mistake from the mock",
      ],
    };
  }

  if (/\btask\b/.test(lower)) {
    const title =
      text.match(/task (?:for|to|called|named)?\s*:?\s*(.{3,120})/i)?.[1]?.replace(/[.?!]+$/, "") ??
      text.slice(0, 120);
    const hours = Number(lower.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)/)?.[1] ?? "");
    return {
      kind: "create_task",
      title: title.replace(/,?\s*\d+(?:\.\d+)?\s*(hours?|hrs?)\s*$/i, "").trim() || title,
      hours: Number.isFinite(hours) && hours > 0 ? hours : null,
      due_date: null,
      priority: "medium",
    };
  }

  return null;
}
