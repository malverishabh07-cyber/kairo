import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateQuizContent, generateRoadmapContent } from "./ai-generate.server";

/** Generates MCQs for a subject/topic. Falls back to offline content on failure. */
export const generateQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: { subject: string; topic: string; difficulty: string; count: number }) => {
      const subject = input.subject.trim().slice(0, 80);
      const topic = input.topic.trim().slice(0, 120);
      if (!subject || !topic) throw new Error("Subject and topic are required.");
      return {
        subject,
        topic,
        difficulty: ["easy", "medium", "hard"].includes(input.difficulty)
          ? input.difficulty
          : "medium",
        count: Math.min(10, Math.max(3, Math.round(input.count) || 5)),
      };
    },
  )
  .handler(async ({ data }) => generateQuizContent(data));

/** Generates a phased career roadmap. Falls back to offline content on failure. */
export const generateRoadmap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { goal: string; horizon: string; level: string }) => {
    const goal = input.goal.trim().slice(0, 120);
    if (!goal) throw new Error("Tell me the career goal first.");
    return {
      goal,
      horizon: input.horizon.trim().slice(0, 40) || "6 months",
      level: input.level.trim().slice(0, 40) || "beginner",
    };
  })
  .handler(async ({ data }) => generateRoadmapContent(data));
