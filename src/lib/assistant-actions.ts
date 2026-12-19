/**
 * Executes assistant actions against the app's real data layer. Everything here
 * routes through the same functions the feature pages use, so guest mode and
 * signed-in mode behave identically.
 */

import { isGuest } from "@/lib/guest-store";
import { createPlan, createTask } from "@/lib/synapse-data";
import { saveQuiz, saveRoadmap } from "@/lib/synapse-modules";
import { fallbackQuiz, fallbackRoadmap } from "@/lib/fallback-content";
import { emitConnection } from "@/lib/connection-bus";
import { ACTION_TARGET, type AssistantAction } from "@/lib/assistant-action-types";
import type { QuizQuestion, RoadmapPhase } from "@/lib/fallback-content";

export type ActionResult = {
  summary: string;
  route: string;
  label: string;
};

type Generators = {
  quiz: (input: {
    data: { subject: string; topic: string; difficulty: string; count: number };
  }) => Promise<{ questions: QuizQuestion[]; fallback: boolean }>;
  roadmap: (input: {
    data: { goal: string; horizon: string; level: string };
  }) => Promise<{ phases: RoadmapPhase[]; fallback: boolean }>;
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function runAssistantAction(
  action: AssistantAction,
  generators: Generators,
): Promise<ActionResult> {
  const target = ACTION_TARGET[action.kind];
  const guest = isGuest();

  switch (action.kind) {
    case "create_task": {
      const suffix = action.hours ? ` (${action.hours}h)` : "";
      await createTask({
        title: action.title + suffix,
        plan_id: null,
        due_date: action.due_date,
        priority: action.priority,
        notes: "Added by the Kairo assistant",
      });
      emitConnection("assistant", "planner", `Task added: ${action.title}`);
      return {
        summary: `✅ Added **${action.title}${suffix}** to your Study Planner.`,
        ...target,
      };
    }

    case "create_plan": {
      const plan = await createPlan({
        title: action.title,
        subject: action.subject,
        goal: action.goal,
        start_date: action.start_date ?? today(),
        end_date: action.end_date,
      });
      if (!plan) throw new Error("Could not create the study plan.");
      const titles = action.tasks.length
        ? action.tasks
        : ["Map the syllabus", "Focused revision session", "Practice problems", "Timed mock test"];
      for (const [index, title] of titles.entries()) {
        await createTask({
          title,
          plan_id: plan.id,
          due_date: addDays(index + 1),
          priority: index < 2 ? "high" : "medium",
          notes: `From plan: ${action.title}`,
        });
      }
      emitConnection("assistant", "planner", `Study plan created: ${action.title}`);
      return {
        summary: `✅ Created the plan **${action.title}** with ${titles.length} scheduled tasks in your Study Planner.`,
        ...target,
      };
    }

    case "generate_quiz": {
      const { questions } = guest
        ? { questions: fallbackQuiz(action.subject, action.topic, action.count) }
        : await generators.quiz({
            data: {
              subject: action.subject,
              topic: action.topic,
              difficulty: action.difficulty,
              count: action.count,
            },
          });
      await saveQuiz({
        subject: action.subject,
        topic: action.topic,
        difficulty: action.difficulty,
        questions,
      });
      emitConnection("assistant", "quiz", `Quiz generated: ${action.topic}`);
      return {
        summary: `✅ Generated a ${questions.length}-question ${action.difficulty} quiz on **${action.topic}** and saved it to Quizzes.`,
        ...target,
      };
    }

    case "generate_roadmap": {
      const { phases } = guest
        ? { phases: fallbackRoadmap(action.goal, action.horizon, action.level) }
        : await generators.roadmap({
            data: { goal: action.goal, horizon: action.horizon, level: action.level },
          });
      await saveRoadmap({
        goal: action.goal,
        horizon: action.horizon,
        level: action.level,
        phases,
      });
      emitConnection("assistant", "roadmap", `Roadmap generated: ${action.goal}`);
      return {
        summary: `✅ Built a ${action.horizon} roadmap for **${action.goal}** with ${phases.length} phases and saved it to Career Roadmap.`,
        ...target,
      };
    }
  }
}
