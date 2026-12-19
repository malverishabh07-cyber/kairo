import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { guestDb, isGuest } from "@/lib/guest-store";
import type { QuizQuestion, RoadmapPhase } from "@/lib/fallback-content";

export type Quiz = Database["public"]["Tables"]["quizzes"]["Row"];
export type Resume = Database["public"]["Tables"]["resumes"]["Row"];
export type Roadmap = Database["public"]["Tables"]["roadmaps"]["Row"];

export type ResumeContent = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: string;
  summary: string;
  education: string;
  skills: string;
  projects: string;
  experience: string;
  certifications: string;
};

export const emptyResume: ResumeContent = {
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  links: "",
  summary: "",
  education: "",
  skills: "",
  projects: "",
  experience: "",
  certifications: "",
};

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to be signed in.");
  return data.user.id;
}

/* -------------------------------- quizzes -------------------------------- */

export const quizzesQuery = () =>
  queryOptions({
    queryKey: ["quizzes"],
    queryFn: async () => {
      if (isGuest())
        return guestDb
          .list<Quiz>("quizzes")
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
      return unwrap(
        await supabase.from("quizzes").select("*").order("created_at", { ascending: false }),
      ) as Quiz[];
    },
  });

export async function saveQuiz(input: {
  subject: string;
  topic: string;
  difficulty: string;
  questions: QuizQuestion[];
}) {
  const values = {
    subject: input.subject,
    topic: input.topic,
    difficulty: input.difficulty,
    questions: input.questions as unknown as Json,
    question_count: input.questions.length,
  };
  if (isGuest())
    return guestDb.insert<Quiz>("quizzes", { ...values, score: null, completed_at: null });
  const user_id = await currentUserId();
  return unwrap(await supabase.from("quizzes").insert({ ...values, user_id }).select().single());
}

export async function updateQuiz(id: string, patch: Partial<Quiz>) {
  if (isGuest()) return guestDb.update<Quiz>("quizzes", id, patch);
  return unwrap(await supabase.from("quizzes").update(patch).eq("id", id).select().single());
}

export async function deleteQuiz(id: string) {
  if (isGuest()) return guestDb.remove("quizzes", id);
  const { error } = await supabase.from("quizzes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export function quizQuestions(quiz: Quiz): QuizQuestion[] {
  return (Array.isArray(quiz.questions) ? quiz.questions : []) as unknown as QuizQuestion[];
}

/* -------------------------------- resumes -------------------------------- */

export const resumeQuery = () =>
  queryOptions({
    queryKey: ["resume"],
    queryFn: async () => {
      if (isGuest()) return (guestDb.list<Resume>("resumes")[0] ?? null) as Resume | null;
      return unwrap(
        await supabase
          .from("resumes")
          .select("*")
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as Resume | null;
    },
  });

export async function saveResume(existingId: string | null, title: string, content: ResumeContent) {
  const values = {
    title,
    content: content as unknown as Json,
  };
  if (isGuest()) return guestDb.upsertSingleton<Resume>("resumes", values);
  if (existingId) {
    return unwrap(
      await supabase.from("resumes").update(values).eq("id", existingId).select().single(),
    );
  }
  const user_id = await currentUserId();
  return unwrap(await supabase.from("resumes").insert({ ...values, user_id }).select().single());
}

export function resumeContent(resume: Resume | null): ResumeContent {
  if (!resume) return emptyResume;
  return { ...emptyResume, ...(resume.content as unknown as Partial<ResumeContent>) };
}

/* ------------------------------- roadmaps ------------------------------- */

export const roadmapsQuery = () =>
  queryOptions({
    queryKey: ["roadmaps"],
    queryFn: async () => {
      if (isGuest())
        return guestDb
          .list<Roadmap>("roadmaps")
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
      return unwrap(
        await supabase.from("roadmaps").select("*").order("created_at", { ascending: false }),
      ) as Roadmap[];
    },
  });

export async function saveRoadmap(input: {
  goal: string;
  horizon: string;
  level: string;
  phases: RoadmapPhase[];
}) {
  const values = {
    goal: input.goal,
    horizon: input.horizon,
    level: input.level,
    phases: input.phases as unknown as Json,
  };
  if (isGuest()) return guestDb.insert<Roadmap>("roadmaps", values);
  const user_id = await currentUserId();
  return unwrap(await supabase.from("roadmaps").insert({ ...values, user_id }).select().single());
}

export async function updateRoadmap(id: string, phases: RoadmapPhase[]) {
  const patch = {
    phases: phases as unknown as Json,
  };
  if (isGuest()) return guestDb.update<Roadmap>("roadmaps", id, patch);
  return unwrap(await supabase.from("roadmaps").update(patch).eq("id", id).select().single());
}

export async function deleteRoadmap(id: string) {
  if (isGuest()) return guestDb.remove("roadmaps", id);
  const { error } = await supabase.from("roadmaps").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export function roadmapPhases(roadmap: Roadmap): RoadmapPhase[] {
  return (Array.isArray(roadmap.phases) ? roadmap.phases : []) as unknown as RoadmapPhase[];
}
