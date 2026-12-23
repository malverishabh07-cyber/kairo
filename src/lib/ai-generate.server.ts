import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  fallbackQuiz,
  fallbackRoadmap,
  type QuizQuestion,
  type RoadmapPhase,
} from "./fallback-content";

type AiProviderConfig = {
  endpoint: string;
  apiKey: string;
  model: string;
};

let cachedDotEnv: Record<string, string> | undefined;

function readServerDotEnv(): Record<string, string> {
  if (cachedDotEnv) return cachedDotEnv;
  const parsed: Record<string, string> = {};
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      parsed[key] = val;
    }
  } catch {
    /* .env absent or unreadable — rely on process.env */
  }
  cachedDotEnv = parsed;
  return parsed;
}

function getServerEnv(name: string): string | undefined {
  const fromProc = process.env[name]?.trim();
  if (fromProc) return fromProc;
  return readServerDotEnv()[name]?.trim() || undefined;
}

function resolveAiProvider(): AiProviderConfig | null {
  const geminiKey = getServerEnv("GEMINI_API_KEY") || getServerEnv("GOOGLE_API_KEY");
  if (geminiKey) {
    return {
      endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      apiKey: geminiKey,
      model: getServerEnv("GEMINI_MODEL") || "gemini-3.5-flash-lite",
    };
  }

  const openaiKey = getServerEnv("OPENAI_API_KEY");
  if (openaiKey) {
    return {
      endpoint: "https://api.openai.com/v1/chat/completions",
      apiKey: openaiKey,
      model: getServerEnv("OPENAI_MODEL") || "gpt-4o-mini",
    };
  }

  const gatewayKey = getServerEnv("AI_GATEWAY_API_KEY") || getServerEnv("VERCEL_OIDC_TOKEN");
  if (gatewayKey) {
    return {
      endpoint: "https://ai-gateway.vercel.sh/v1/chat/completions",
      apiKey: gatewayKey,
      model: getServerEnv("AI_GATEWAY_MODEL") || "google/gemini-2.5-flash",
    };
  }

  const lovableKey = getServerEnv("LOVABLE_API_KEY");
  if (lovableKey) {
    return {
      endpoint: "https://ai.gateway.lovable.dev/v1/chat/completions",
      apiKey: lovableKey,
      model: "google/gemini-3.5-flash",
    };
  }

  return null;
}

export async function callChatCompletions(body: {
  messages: unknown[];
  jsonMode?: boolean;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; reason: string }> {
  const provider = resolveAiProvider();
  if (!provider) {
    return { ok: false, status: 0, reason: "missing_key" };
  }

  try {
    const response = await fetch(provider.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: provider.model,
        messages: body.messages,
        ...(body.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("AI gateway error", response.status, detail);
      return { ok: false, status: response.status, reason: detail };
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = payload.choices?.[0]?.message?.content?.trim();
    if (!text) return { ok: false, status: 500, reason: "empty_response" };
    return { ok: true, text };
  } catch (error) {
    console.error("AI generation failed", error);
    return { ok: false, status: 500, reason: "network_error" };
  }
}

export function hasAiProvider(): boolean {
  return resolveAiProvider() !== null;
}

export async function askForJson(system: string, user: string): Promise<unknown | null> {
  const result = await callChatCompletions({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    jsonMode: true,
  });
  if (!result.ok) return null;
  try {
    return JSON.parse(result.text);
  } catch {
    return null;
  }
}

export async function generateQuizContent(input: {
  subject: string;
  topic: string;
  difficulty: string;
  count: number;
}): Promise<{ questions: QuizQuestion[]; fallback: boolean }> {
  const parsed = (await askForJson(
    "You are Kairo, an exam-prep question writer for students. Stay strictly on academic study topics; if the request is off-topic or inappropriate, return an empty questions array. Reply with JSON only.",
    `Write ${input.count} multiple-choice questions at ${input.difficulty} difficulty about "${input.topic}" in the subject "${input.subject}". JSON shape: {"questions":[{"question":string,"options":[4 strings],"answer":0-3,"explanation":string}]}`,
  )) as { questions?: QuizQuestion[] } | null;

  const questions = (parsed?.questions ?? []).filter(
    (q) =>
      q &&
      typeof q.question === "string" &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      typeof q.answer === "number",
  );

  if (questions.length === 0) {
    return { questions: fallbackQuiz(input.subject, input.topic, input.count), fallback: true };
  }
  return { questions: questions.slice(0, input.count), fallback: false };
}

export async function generateRoadmapContent(input: {
  goal: string;
  horizon: string;
  level: string;
}): Promise<{ phases: RoadmapPhase[]; fallback: boolean }> {
  const parsed = (await askForJson(
    "You are Kairo, a career coach for students. Stay on study and career topics only. Reply with JSON only.",
    `Build a ${input.horizon} career roadmap for someone at ${input.level} level aiming for "${input.goal}". JSON shape: {"phases":[{"title":string,"duration":string,"milestones":[3-5 strings]}]} with 3-5 phases.`,
  )) as { phases?: RoadmapPhase[] } | null;

  const phases = (parsed?.phases ?? []).filter(
    (p) => p && typeof p.title === "string" && Array.isArray(p.milestones),
  );

  if (phases.length === 0) {
    return { phases: fallbackRoadmap(input.goal, input.horizon, input.level), fallback: true };
  }
  return { phases, fallback: false };
}
