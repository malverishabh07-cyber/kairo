import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { recordAssistantNote, sendAssistantMessage } from "@/lib/ai-chat.functions";
import { generateQuiz, generateRoadmap } from "@/lib/ai-generate.functions";
import { isGuest } from "@/lib/guest-store";
import { fallbackAssistantReply } from "@/lib/fallback-content";
import {
  ACCEPTED_ATTACHMENTS,
  formatBytes,
  readAttachment,
  toServerAttachments,
  type ChatAttachment,
} from "@/lib/attachments";
import { detectActionLocally, type AssistantAction } from "@/lib/assistant-action-types";
import { runAssistantAction, type ActionResult } from "@/lib/assistant-actions";
import {
  appendGuestMessage,
  createThread,
  deleteThread,
  messagesQuery,
  threadsQuery,
} from "@/lib/synapse-data";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: [
      { title: "AI Assistant — Kairo" },
      {
        name: "description",
        content:
          "Chat with your Kairo study coach, attach PDFs, images or notes for context, and let it create planner tasks, quizzes and roadmaps for you.",
      },
      { property: "og:title", content: "Kairo Assistant" },
      {
        property: "og:description",
        content: "A study coach that reads your files and acts inside your workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AssistantPage,
});

function AttachmentIcon({ kind }: { kind: ChatAttachment["kind"] }) {
  if (kind === "image") return <ImageIcon className="size-3.5 shrink-0" aria-hidden />;
  if (kind === "unsupported") return <AlertCircle className="size-3.5 shrink-0" aria-hidden />;
  return <FileText className="size-3.5 shrink-0" aria-hidden />;
}

function AssistantPage() {
  const queryClient = useQueryClient();
  const threads = useQuery(threadsQuery());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const currentId = activeId ?? threads.data?.[0]?.id ?? null;
  const messages = useQuery(messagesQuery(currentId));
  const send = useServerFn(sendAssistantMessage);
  const note = useServerFn(recordAssistantNote);
  const makeQuiz = useServerFn(generateQuiz);
  const makeRoadmap = useServerFn(generateRoadmap);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.data, actionResult]);

  const newThread = useMutation({
    mutationFn: () => createThread(),
    onSuccess: (thread) => {
      setActiveId(thread.id);
      setActionResult(null);
      queryClient.invalidateQueries({ queryKey: ["threads"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeThread = useMutation({
    mutationFn: deleteThread,
    onSuccess: () => {
      setActiveId(null);
      setActionResult(null);
      queryClient.invalidateQueries({ queryKey: ["threads"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function performAction(action: AssistantAction, threadId: string) {
    try {
      const result = await runAssistantAction(action, { quiz: makeQuiz, roadmap: makeRoadmap });
      setActionResult(result);
      if (isGuest()) {
        appendGuestMessage(threadId, "assistant", result.summary);
      } else {
        await note({ data: { threadId, content: result.summary } });
      }
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      queryClient.invalidateQueries({ queryKey: ["quizzes"] });
      queryClient.invalidateQueries({ queryKey: ["roadmaps"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That action couldn't be completed.");
    }
  }

  const ask = useMutation({
    mutationFn: async (prompt: string) => {
      let threadId = currentId;
      if (!threadId) {
        const thread = await createThread();
        threadId = thread.id;
        setActiveId(thread.id);
      }
      setActionResult(null);

      const usable = toServerAttachments(attachments);
      const unsupported = attachments.filter((a) => a.kind === "unsupported");

      if (isGuest()) {
        const attachmentNote = usable.length ? `\n\n📎 ${usable.map((a) => a.name).join(", ")}` : "";
        appendGuestMessage(threadId, "user", prompt + attachmentNote);
        const extracted = attachments
          .filter((a) => a.kind === "text" && a.text)
          .map((a) => a.text!)
          .join("\n");
        appendGuestMessage(
          threadId,
          "assistant",
          [
            fallbackAssistantReply(prompt),
            usable.some((a) => a.kind !== "text")
              ? "\n_Guest mode reads plain-text attachments only. Sign in for full PDF and image understanding._"
              : extracted
                ? `\n_Read ${usable.length} attached file(s) — ${extracted.length} characters of context._`
                : "",
            ...unsupported.map((a) => `\n_${a.name}: ${a.note}_`),
          ]
            .filter(Boolean)
            .join("\n"),
        );
        const local = detectActionLocally(prompt);
        if (local) await performAction(local, threadId);
      } else {
        const result = await send({ data: { threadId, prompt, attachments: usable } });
        if (unsupported.length) {
          await note({
            data: {
              threadId,
              content: unsupported.map((a) => `⚠️ ${a.name} — ${a.note}`).join("\n"),
            },
          });
        }
        if (result.action) await performAction(result.action, threadId);
      }
      return threadId;
    },
    onSuccess: (threadId) => {
      setDraft("");
      setAttachments([]);
      queryClient.invalidateQueries({ queryKey: ["messages", threadId] });
      queryClient.invalidateQueries({ queryKey: ["threads"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function onPickFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const read = await Promise.all(files.slice(0, 3).map(readAttachment));
    setAttachments((prev) => [...prev, ...read].slice(0, 3));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const prompt = draft.trim();
    if (ask.isPending) return;
    if (!prompt && attachments.length === 0) return;
    ask.mutate(prompt || "Please review the attached file.");
  }

  const threadList = threads.data ?? [];
  const messageList = messages.data ?? [];

  return (
    <AppShell
      title="AI Assistant"
      subtitle="Attach a document, ask a question, or tell it to build something — it acts inside your workspace and saves every conversation."
    >
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <section className="glass rounded-3xl p-4">
          <Button
            className="mb-4 w-full"
            variant="secondary"
            onClick={() => newThread.mutate()}
            disabled={newThread.isPending}
          >
            <MessageSquarePlus className="size-4" aria-hidden /> New chat
          </Button>
          {threadList.length === 0 ? (
            <p className="px-1 text-xs text-muted-foreground">No saved conversations yet.</p>
          ) : (
            <ul className="space-y-1">
              {threadList.map((thread) => (
                <li key={thread.id} className="group flex items-center gap-1">
                  <button
                    onClick={() => {
                      setActiveId(thread.id);
                      setActionResult(null);
                    }}
                    className={cn(
                      "min-w-0 flex-1 truncate rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                      thread.id === currentId
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    {thread.title}
                  </button>
                  <button
                    onClick={() => removeThread.mutate(thread.id)}
                    className="rounded-lg p-1.5 text-muted-foreground opacity-0 transition hover:text-destructive group-hover:opacity-100"
                    aria-label={`Delete ${thread.title}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass flex h-[70vh] flex-col rounded-3xl p-4">
          <ScrollArea className="flex-1 pr-3">
            {messageList.length === 0 ? (
              <div className="grid h-full place-items-center px-6 text-center">
                <div>
                  <p className="font-medium">Ask anything about your studies</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try “Create a study plan for my physics exam”, or attach a PDF and ask for quiz
                    questions from it.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="space-y-3 py-2">
                {messageList.map((message) => (
                  <li
                    key={message.id}
                    className={cn(
                      "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm",
                      message.role === "user"
                        ? "ml-auto bg-primary/15 text-foreground"
                        : "bg-secondary/50",
                    )}
                  >
                    {message.content}
                  </li>
                ))}
              </ul>
            )}

            {actionResult ? (
              <div className="mt-2 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
                <Sparkles className="size-4 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">Done — it's saved in your workspace.</span>
                <Button asChild size="sm" variant="secondary">
                  <Link to={actionResult.route}>{actionResult.label}</Link>
                </Button>
              </div>
            ) : null}

            {ask.isPending ? (
              <p className="flex items-center gap-2 px-1 py-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Kairo is thinking…
              </p>
            ) : null}
            <div ref={bottomRef} />
          </ScrollArea>

          {attachments.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {attachments.map((attachment, index) => (
                <li
                  key={`${attachment.name}-${index}`}
                  className={cn(
                    "flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs",
                    attachment.kind === "unsupported"
                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                      : "border-border/60 bg-secondary/50 text-muted-foreground",
                  )}
                >
                  <AttachmentIcon kind={attachment.kind} />
                  <span className="max-w-[16rem] truncate">{attachment.name}</span>
                  <span className="opacity-70">{formatBytes(attachment.size)}</span>
                  {attachment.note ? (
                    <span className="max-w-[18rem] truncate" title={attachment.note}>
                      — {attachment.note}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((_, i) => i !== index))
                    }
                    className="rounded-full p-0.5 transition hover:text-foreground"
                    aria-label={`Remove ${attachment.name}`}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <form onSubmit={submit} className="mt-3 flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={ACCEPTED_ATTACHMENTS}
              onChange={onPickFiles}
              className="hidden"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => fileRef.current?.click()}
              aria-label="Attach a file"
            >
              <Paperclip className="size-4" aria-hidden />
            </Button>
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) submit(e);
              }}
              placeholder="Ask a question, or say “add a task for Linear Algebra, 2 hours”…"
              className="min-h-[52px] resize-none"
            />
            <Button
              type="submit"
              disabled={ask.isPending || (!draft.trim() && attachments.length === 0)}
              aria-label="Send"
            >
              <Send className="size-4" aria-hidden />
            </Button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
