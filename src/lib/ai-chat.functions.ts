import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { detectAssistantAction } from "./ai-actions.server";
import { callChatCompletions, hasAiProvider } from "./ai-generate.server";
import { detectActionLocally } from "./assistant-action-types";
import { fallbackAssistantReply } from "./fallback-content";

type WireAttachment = {
  name: string;
  mime: string;
  kind: "text" | "image" | "pdf";
  text?: string;
  dataUrl?: string;
};

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "file"; file: { filename: string; file_data: string } };

/**
 * Sends a prompt (plus optional attachments) to the Kairo assistant,
 * persisting both sides of the exchange, and reports back any app action the
 * request maps to so the client can execute it.
 */
export const sendAssistantMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: { threadId: string; prompt: string; attachments?: WireAttachment[] }) => {
      const prompt = input.prompt.trim();
      if (!input.threadId) throw new Error("Missing conversation.");
      const attachments = (input.attachments ?? []).slice(0, 3).filter((a) => a && a.name);
      if (!prompt && attachments.length === 0) throw new Error("Message cannot be empty.");
      return {
        threadId: input.threadId,
        prompt: prompt.slice(0, 4000) || "Please review the attached file.",
        attachments,
      };
    },
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: history, error: historyError } = await supabase
      .from("chat_messages")
      .select("role, content")
      .eq("thread_id", data.threadId)
      .order("created_at", { ascending: true })
      .limit(30);
    if (historyError) throw new Error(historyError.message);

    const attachmentNote = data.attachments.length
      ? `\n\n📎 ${data.attachments.map((a) => a.name).join(", ")}`
      : "";

    const { error: userInsertError } = await supabase.from("chat_messages").insert({
      thread_id: data.threadId,
      user_id: userId,
      role: "user",
      content: data.prompt + attachmentNote,
    });
    if (userInsertError) throw new Error(userInsertError.message);

    const extractedText = data.attachments
      .filter((a) => a.kind === "text" && a.text)
      .map((a) => `File: ${a.name}\n${a.text!.slice(0, 40_000)}`)
      .join("\n\n");

    const blocks: ContentBlock[] = [
      {
        type: "text",
        text: extractedText
          ? `${data.prompt}\n\nAttached file contents:\n"""${extractedText}"""`
          : data.prompt,
      },
    ];
    for (const attachment of data.attachments) {
      if (attachment.kind === "image" && attachment.dataUrl) {
        blocks.push({ type: "image_url", image_url: { url: attachment.dataUrl } });
      } else if (attachment.kind === "pdf" && attachment.dataUrl) {
        blocks.push({
          type: "file",
          file: { filename: attachment.name, file_data: attachment.dataUrl },
        });
      }
    }

    let reply = fallbackAssistantReply(data.prompt, true);
    let action = detectActionLocally(data.prompt);

    if (hasAiProvider()) {
      const chatPromise = callChatCompletions({
        messages: [
          {
            role: "system",
            content:
              "You are Kairo, a study and career coach for students. Only help with studying, academic subjects, exam prep, productivity and career guidance; politely refuse off-topic, unsafe or academically dishonest requests and offer a study-focused alternative instead. You can act inside the app: creating planner tasks and study plans, generating quizzes, and generating career roadmaps. When the user asks for one of those, confirm briefly that you are doing it and summarise the content — never claim to do anything outside those capabilities. Users may attach PDFs, images or text files; use their contents as context. Give structured, actionable answers with short headings and bullet points. Keep replies under 250 words unless asked for more.",
          },
          ...(history ?? []).map((m) => ({ role: m.role, content: m.content })),
          { role: "user", content: blocks },
        ],
      });

      const actionPromise = detectAssistantAction(
        data.prompt,
        extractedText,
        new Date().toISOString().slice(0, 10),
      ).catch(() => null);

      const [chatResult, detected] = await Promise.all([chatPromise, actionPromise]);
      if (detected) action = detected;

      if (chatResult.ok) {
        reply = chatResult.text;
      } else if (chatResult.status === 429) {
        reply = "Rate limit reached. Try again in a moment.";
      } else if (chatResult.status === 402) {
        reply = "The AI provider is out of credits. Using offline study guidance instead.\n\n" + reply;
      } else if (chatResult.status === 400 && data.attachments.length) {
        reply =
          "I couldn't read that attachment — it may be an unsupported or corrupted file. Try a PDF, image or plain-text file, or paste the text directly.";
      }
    }

    const { error: assistantInsertError } = await supabase.from("chat_messages").insert({
      thread_id: data.threadId,
      user_id: userId,
      role: "assistant",
      content: reply,
    });
    if (assistantInsertError) throw new Error(assistantInsertError.message);

    const firstMessage = (history ?? []).length === 0;
    await supabase
      .from("chat_threads")
      .update({
        updated_at: new Date().toISOString(),
        ...(firstMessage ? { title: data.prompt.slice(0, 60) } : {}),
      })
      .eq("id", data.threadId);

    return { reply, action };
  });

/** Persists the confirmation line written after an action actually ran. */
export const recordAssistantNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { threadId: string; content: string }) => {
    if (!input.threadId) throw new Error("Missing conversation.");
    const content = input.content.trim().slice(0, 2000);
    if (!content) throw new Error("Nothing to record.");
    return { threadId: input.threadId, content };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("chat_messages").insert({
      thread_id: data.threadId,
      user_id: context.userId,
      role: "assistant",
      content: data.content,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
