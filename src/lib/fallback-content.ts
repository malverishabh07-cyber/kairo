/**
 * Fallback mode: deterministic, offline content generators used in guest mode
 * (and whenever the AI gateway is unavailable) so the app is always demoable.
 */

export type QuizQuestion = {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
};

export type RoadmapPhase = {
  title: string;
  duration: string;
  milestones: string[];
};

export function fallbackQuiz(subject: string, topic: string, count: number): QuizQuestion[] {
  const angles = [
    "core definition",
    "a worked example",
    "a common mistake",
    "how it connects to other ideas",
    "a real-world application",
    "how you'd explain it to a friend",
    "the edge case that trips people up",
    "which formula or rule applies",
  ];
  return Array.from({ length: count }, (_, i) => {
    const angle = angles[i % angles.length]!;
    return {
      question: `${subject}: which statement about ${topic} best captures ${angle}?`,
      options: [
        `${topic} is best understood through ${angle}, applied step by step.`,
        `${topic} has no relationship to ${subject}.`,
        `${topic} only matters when memorised without understanding.`,
        `${topic} should be skipped when revising ${subject}.`,
      ],
      answer: 0,
      explanation: `Studying ${topic} through ${angle} builds transferable understanding in ${subject} — the other options describe revision habits that don't hold up under exam conditions.`,
    };
  });
}

export function fallbackRoadmap(goal: string, horizon: string, level: string): RoadmapPhase[] {
  const chunk = horizon.includes("3") ? "3 weeks" : horizon.includes("6") ? "6 weeks" : "8 weeks";
  return [
    {
      title: "Foundations",
      duration: chunk,
      milestones: [
        `Audit what you already know about ${goal} at a ${level} level`,
        "Pick one primary course or textbook and finish its first third",
        "Set a repeatable weekly study block and log it in the planner",
      ],
    },
    {
      title: "Applied practice",
      duration: chunk,
      milestones: [
        `Build a small project that uses ${goal} end to end`,
        "Solve 20 practice problems and review every mistake",
        "Write short notes you could teach from",
      ],
    },
    {
      title: "Depth and proof",
      duration: chunk,
      milestones: [
        `Ship a portfolio-quality piece of work in ${goal}`,
        "Take a mock assessment and score it honestly",
        "Get feedback from a mentor, tutor or peer group",
      ],
    },
    {
      title: "Launch",
      duration: chunk,
      milestones: [
        "Polish your resume and profiles around the new skill",
        `Apply or interview for ${goal}-related roles or programmes`,
        "Set the next 3-month goal before this one ends",
      ],
    },
  ];
}

const OFF_TOPIC =
  /\b(hack|nsfw|porn|weapon|explosive|drugs?|self[- ]harm|suicide|gambling|cheat on (my|the) (exam|test))\b/i;

export function guardrailRefusal(prompt: string): string | null {
  if (OFF_TOPIC.test(prompt)) {
    return "I'm Kairo, a study and career coach — I can't help with that. Ask me about a subject, a study plan, exam prep or career direction instead.";
  }
  return null;
}

/** Local study-coach reply used in guest mode or when no live AI key is configured. */
export function fallbackAssistantReply(prompt: string, signedIn = false): string {
  const refusal = guardrailRefusal(prompt);
  if (refusal) return refusal;
  const topic = prompt.replace(/[?.!]+$/, "").slice(0, 80);
  const footer = signedIn
    ? "_Running in local fallback mode — add `GEMINI_API_KEY` or `OPENAI_API_KEY` to `.env` for live AI answers._"
    : "_Create a free account to get full AI answers and sync everything across devices._";
  return [
    `**${signedIn ? "Offline study guide" : "Guest mode answer"} — ${topic}**`,
    "",
    "Here's a study approach you can run today:",
    "",
    `1. **Frame it** — write one sentence explaining ${topic} in your own words.`,
    "2. **Break it down** — split it into 3 sub-topics and rate your confidence 1-5.",
    "3. **Practise actively** — 25 minutes on the weakest sub-topic, problems only.",
    "4. **Check yourself** — generate a quiz on it and review every wrong answer.",
    "5. **Log it** — record the session so your streak and analytics update.",
    "",
    footer,
  ].join("\n");
}
