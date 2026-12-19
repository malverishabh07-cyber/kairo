import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { guestDb, isGuest } from "@/lib/guest-store";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type StudyPlan = Database["public"]["Tables"]["study_plans"]["Row"];
export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type ChatThread = Database["public"]["Tables"]["chat_threads"]["Row"];
export type ChatMessage = Database["public"]["Tables"]["chat_messages"]["Row"];
export type StudySession = Database["public"]["Tables"]["study_sessions"]["Row"];

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("You need to be signed in.");
  return data.user.id;
}

/* ------------------------------- queries ------------------------------- */

export const profileQuery = () =>
  queryOptions({
    queryKey: ["profile"],
    queryFn: async () => {
      if (isGuest()) {
        return (guestDb.list<Profile>("profiles")[0] ?? null) as Profile | null;
      }
      const userId = await currentUserId();
      return unwrap(
        await supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      ) as Profile | null;
    },
  });

export const plansQuery = () =>
  queryOptions({
    queryKey: ["plans"],
    queryFn: async () => {
      if (isGuest()) {
        return guestDb
          .list<StudyPlan>("study_plans")
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
      }
      return unwrap(
        await supabase.from("study_plans").select("*").order("created_at", { ascending: false }),
      ) as StudyPlan[];
    },
  });

export const tasksQuery = () =>
  queryOptions({
    queryKey: ["tasks"],
    queryFn: async () => {
      if (isGuest()) {
        return guestDb
          .list<Task>("tasks")
          .sort(
            (a, b) =>
              Number(a.completed) - Number(b.completed) ||
              (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
          );
      }
      return unwrap(
        await supabase
          .from("tasks")
          .select("*")
          .order("completed", { ascending: true })
          .order("due_date", { ascending: true, nullsFirst: false }),
      ) as Task[];
    },
  });

export const threadsQuery = () =>
  queryOptions({
    queryKey: ["threads"],
    queryFn: async () => {
      if (isGuest()) {
        return guestDb
          .list<ChatThread>("chat_threads")
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      }
      return unwrap(
        await supabase.from("chat_threads").select("*").order("updated_at", { ascending: false }),
      ) as ChatThread[];
    },
  });

export const messagesQuery = (threadId: string | null) =>
  queryOptions({
    queryKey: ["messages", threadId],
    enabled: Boolean(threadId),
    queryFn: async () => {
      if (isGuest()) {
        return guestDb
          .list<ChatMessage>("chat_messages")
          .filter((m) => m.thread_id === threadId)
          .sort((a, b) => a.created_at.localeCompare(b.created_at));
      }
      return unwrap(
        await supabase
          .from("chat_messages")
          .select("*")
          .eq("thread_id", threadId!)
          .order("created_at", { ascending: true }),
      ) as ChatMessage[];
    },
  });

export const sessionsQuery = () =>
  queryOptions({
    queryKey: ["sessions"],
    queryFn: async () => {
      if (isGuest()) {
        return guestDb
          .list<StudySession>("study_sessions")
          .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
      }
      return unwrap(
        await supabase
          .from("study_sessions")
          .select("*")
          .order("occurred_on", { ascending: true }),
      ) as StudySession[];
    },
  });

/* ------------------------------ mutations ------------------------------ */

export async function updateProfile(patch: {
  display_name?: string;
  target_hours?: number;
  notifications_enabled?: boolean;
  reduced_motion?: boolean;
  accent?: string;
}) {
  if (isGuest()) return guestDb.upsertSingleton<Profile>("profiles", { ...patch, id: "guest" });
  const userId = await currentUserId();
  return unwrap(
    await supabase
      .from("profiles")
      .upsert({ id: userId, ...patch })
      .select()
      .single(),
  );
}

export async function createPlan(input: {
  title: string;
  subject: string | null;
  goal: string | null;
  start_date: string;
  end_date: string | null;
}) {
  if (isGuest()) return guestDb.insert<StudyPlan>("study_plans", { ...input, status: "active" });
  const user_id = await currentUserId();
  return unwrap(await supabase.from("study_plans").insert({ ...input, user_id }).select().single());
}

export async function updatePlan(id: string, patch: Partial<StudyPlan>) {
  if (isGuest()) return guestDb.update<StudyPlan>("study_plans", id, patch);
  return unwrap(await supabase.from("study_plans").update(patch).eq("id", id).select().single());
}

export async function deletePlan(id: string) {
  if (isGuest()) {
    guestDb.remove("study_plans", id);
    guestDb
      .list<Task>("tasks")
      .filter((t) => t.plan_id === id)
      .forEach((t) => guestDb.remove("tasks", t.id));
    return;
  }
  const { error } = await supabase.from("study_plans").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function createTask(input: {
  title: string;
  plan_id: string | null;
  due_date: string | null;
  priority: string;
  notes: string | null;
}) {
  if (isGuest())
    return guestDb.insert<Task>("tasks", { ...input, completed: false, completed_at: null });
  const user_id = await currentUserId();
  return unwrap(await supabase.from("tasks").insert({ ...input, user_id }).select().single());
}

export async function updateTask(id: string, patch: Partial<Task>) {
  if (isGuest()) return guestDb.update<Task>("tasks", id, patch);
  return unwrap(await supabase.from("tasks").update(patch).eq("id", id).select().single());
}

export async function toggleTask(task: Task) {
  const patch = {
    completed: !task.completed,
    completed_at: task.completed ? null : new Date().toISOString(),
  };
  if (isGuest()) return guestDb.update<Task>("tasks", task.id, patch);
  return unwrap(await supabase.from("tasks").update(patch).eq("id", task.id).select().single());
}

export async function deleteTask(id: string) {
  if (isGuest()) return guestDb.remove("tasks", id);
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function createThread(title = "New conversation"): Promise<ChatThread> {
  if (isGuest()) return guestDb.insert<ChatThread>("chat_threads", { title });
  const user_id = await currentUserId();
  return unwrap(await supabase.from("chat_threads").insert({ title, user_id }).select().single());
}

export async function renameThread(id: string, title: string) {
  if (isGuest()) return guestDb.update<ChatThread>("chat_threads", id, { title });
  return unwrap(
    await supabase.from("chat_threads").update({ title }).eq("id", id).select().single(),
  );
}

export async function deleteThread(id: string) {
  if (isGuest()) {
    guestDb.remove("chat_threads", id);
    guestDb
      .list<ChatMessage>("chat_messages")
      .filter((m) => m.thread_id === id)
      .forEach((m) => guestDb.remove("chat_messages", m.id));
    return;
  }
  const { error } = await supabase.from("chat_threads").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** Guest-mode chat: stores both sides of the exchange locally. */
export function appendGuestMessage(threadId: string, role: "user" | "assistant", content: string) {
  return guestDb.insert<ChatMessage>("chat_messages", { thread_id: threadId, role, content });
}

export async function logSession(input: {
  subject: string | null;
  minutes: number;
  occurred_on: string;
}) {
  if (isGuest()) return guestDb.insert<StudySession>("study_sessions", input);
  const user_id = await currentUserId();
  return unwrap(
    await supabase.from("study_sessions").insert({ ...input, user_id }).select().single(),
  );
}

export async function deleteSession(id: string) {
  if (isGuest()) return guestDb.remove("study_sessions", id);
  const { error } = await supabase.from("study_sessions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* ------------------------------ analytics ------------------------------ */

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeStreak(sessions: StudySession[]): number {
  const days = new Set(sessions.map((s) => s.occurred_on));
  let streak = 0;
  const cursor = new Date();
  for (;;) {
    const key = localDateKey(cursor);
    if (!days.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function lastNDays(n: number): string[] {
  const out: string[] = [];
  const cursor = new Date();
  cursor.setDate(cursor.getDate() - (n - 1));
  for (let i = 0; i < n; i += 1) {
    out.push(localDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}
