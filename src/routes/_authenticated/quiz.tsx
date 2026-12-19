import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { CheckCircle2, Loader2, Pencil, Sparkles, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { emitConnection } from "@/lib/connection-bus";
import { AppShell } from "@/components/AppShell";
import { CountUp, Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { isGuest } from "@/lib/guest-store";
import { fallbackQuiz, type QuizQuestion } from "@/lib/fallback-content";
import { generateQuiz } from "@/lib/ai-generate.functions";
import {
  deleteQuiz,
  quizQuestions,
  quizzesQuery,
  saveQuiz,
  updateQuiz,
  type Quiz,
} from "@/lib/synapse-modules";

export const Route = createFileRoute("/_authenticated/quiz")({
  head: () => ({
    meta: [
      { title: "Quiz Generator — Kairo" },
      {
        name: "description",
        content:
          "Generate multiple-choice quizzes on any subject, answer them with instant feedback and keep every score saved to your Kairo account.",
      },
      { property: "og:title", content: "Kairo Quiz Generator" },
      {
        property: "og:description",
        content: "AI-generated MCQs with instant scoring and a saved quiz history.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuizPage,
});

function QuizPage() {
  const queryClient = useQueryClient();
  const quizzes = useQuery(quizzesQuery());
  const generate = useServerFn(generateQuiz);
  const guest = isGuest();

  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState("5");
  const [active, setActive] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      const payload = {
        subject: subject.trim(),
        topic: topic.trim(),
        difficulty,
        count: Math.min(10, Math.max(3, Number(count) || 5)),
      };
      if (!payload.subject || !payload.topic) throw new Error("Add a subject and a topic first.");
      const questions: QuizQuestion[] = guest
        ? fallbackQuiz(payload.subject, payload.topic, payload.count)
        : (await generate({ data: payload })).questions;
      return saveQuiz({ ...payload, questions });
    },
    onSuccess: (quiz) => {
      setActive(quiz);
      setAnswers({});
      setSubmitted(false);
      toast.success("Quiz ready");
      queryClient.invalidateQueries({ queryKey: ["quizzes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const score = useMutation({
    mutationFn: async () => {
      if (!active) return;
      const questions = quizQuestions(active);
      const correct = questions.filter((q, i) => answers[i] === q.answer).length;
      await updateQuiz(active.id, { score: correct, completed_at: new Date().toISOString() });
      return correct;
    },
    onSuccess: (correct) => {
      setSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ["quizzes"] });
      emitConnection("quiz", "roadmap", `Quiz score ${correct ?? 0} → roadmap adjustment`);
      window.setTimeout(
        () => emitConnection("quiz", "analytics", "Quiz result → quiz performance chart"),
        1200,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: deleteQuiz,
    onSuccess: (_, id) => {
      if (active?.id === id) setActive(null);
      queryClient.invalidateQueries({ queryKey: ["quizzes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const editQuestion = useMutation({
    mutationFn: async (payload: { index: number; question: QuizQuestion }) => {
      if (!active) return;
      const next = quizQuestions(active).map((q, i) => (i === payload.index ? payload.question : q));
      const updated = await updateQuiz(active.id, {
        questions: next as unknown as Quiz["questions"],
      });
      return updated;
    },
    onSuccess: (updated) => {
      if (updated) setActive(updated);
      setEditing(null);
      toast.success("Question updated");
      queryClient.invalidateQueries({ queryKey: ["quizzes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const questions = active ? quizQuestions(active) : [];
  const hasAttemptAnswers = Object.keys(answers).length > 0;
  const correctCount = questions.filter((q, i) => answers[i] === q.answer).length;
  const displayedScore =
    submitted && !hasAttemptAnswers && active?.score != null ? active.score : correctCount;

  return (
    <AppShell
      title="Quiz Generator"
      subtitle="Generate MCQs on any topic, answer with instant feedback, and keep every score."
    >
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-6">
          <Reveal className="glass hover-lift rounded-3xl p-6">
            <h2 className="mb-4 text-lg font-semibold">New quiz</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="q-subject">Subject</Label>
                <Input
                  id="q-subject"
                  className="focus-glow"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Physics"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="q-topic">Topic</Label>
                <Input
                  id="q-topic"
                  className="focus-glow"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Newton's laws of motion"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Difficulty</Label>
                  <Select value={difficulty} onValueChange={setDifficulty}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">Easy</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="hard">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="q-count">Questions</Label>
                  <Input
                    id="q-count"
                    type="number"
                    min={3}
                    max={10}
                    value={count}
                    onChange={(e) => setCount(e.target.value)}
                  />
                </div>
              </div>
              <Button
                className="press w-full"
                onClick={() => create.mutate()}
                disabled={create.isPending}
              >
                {create.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Generating
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" /> Generate quiz
                  </>
                )}
              </Button>
            </div>
          </Reveal>

          <Reveal index={1} className="glass rounded-3xl p-6">
            <h2 className="mb-4 text-lg font-semibold">History</h2>
            {(quizzes.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No quizzes yet — generate your first one to start tracking scores.
              </p>
            ) : (
              <ul className="space-y-2">
                {(quizzes.data ?? []).map((quiz, i) => (
                  <Reveal as="li" index={i} key={quiz.id}>
                    <div
                      className={cn(
                        "hover-lift flex items-center gap-3 rounded-xl bg-secondary/40 px-3 py-2.5",
                        active?.id === quiz.id && "ring-1 ring-primary/50",
                      )}
                    >
                      <button
                        className="min-w-0 flex-1 text-left"
                        onClick={() => {
                          setActive(quiz);
                          setAnswers({});
                          setSubmitted(quiz.score !== null);
                        }}
                      >
                        <p className="truncate text-sm font-medium">{quiz.topic}</p>
                        <p className="text-xs text-muted-foreground">
                          {quiz.subject} · {quiz.difficulty} ·{" "}
                          {quiz.score === null
                            ? "not attempted"
                            : `${quiz.score}/${quiz.question_count}`}
                        </p>
                      </button>
                      <button
                        aria-label="Delete quiz"
                        onClick={() => remove.mutate(quiz.id)}
                        className="press text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </Reveal>
                ))}
              </ul>
            )}
          </Reveal>
        </div>

        <div className="glass rounded-3xl p-6">
          {!active ? (
            <div className="grid min-h-64 place-items-center text-center">
              <div>
                <Sparkles className="mx-auto mb-3 size-8 text-primary" aria-hidden />
                <p className="text-sm text-muted-foreground">
                  Generate a quiz, or pick one from your history, to start answering.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{active.topic}</h2>
                  <p className="text-xs text-muted-foreground">
                    {active.subject} · {active.difficulty} · {questions.length} questions
                  </p>
                </div>
                {submitted ? (
                  <p className="text-2xl font-semibold text-primary">
                    <CountUp value={displayedScore} />/{questions.length}
                  </p>
                ) : null}
              </div>

              {submitted && !hasAttemptAnswers && active.score !== null ? (
                <p className="mb-4 text-xs text-muted-foreground">
                  Showing your saved score from history. Click “Retake quiz” below to answer again.
                </p>
              ) : null}

              <ol className="space-y-4">
                {questions.map((q, i) => {
                  const picked = answers[i];
                  const isEditing = editing === i;
                  return (
                    <Reveal as="li" index={i} key={i} className="rounded-2xl bg-secondary/40 p-4">
                      {isEditing ? (
                        <QuestionEditor
                          question={q}
                          busy={editQuestion.isPending}
                          onCancel={() => setEditing(null)}
                          onSave={(question) => editQuestion.mutate({ index: i, question })}
                        />
                      ) : (
                        <>
                          <div className="mb-3 flex items-start gap-3">
                            <p className="flex-1 text-sm font-medium">
                              {i + 1}. {q.question}
                            </p>
                            <button
                              aria-label="Edit question"
                              onClick={() => setEditing(i)}
                              className="press text-muted-foreground hover:text-primary"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                          </div>
                          <div className="grid gap-2">
                            {q.options.map((option, oi) => {
                              const correct = submitted && oi === q.answer;
                              const wrong = submitted && picked === oi && oi !== q.answer;
                              return (
                                <button
                                  key={oi}
                                  disabled={submitted}
                                  onClick={() => setAnswers((prev) => ({ ...prev, [i]: oi }))}
                                  className={cn(
                                    "press flex min-h-11 items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-left text-sm transition-colors",
                                    picked === oi && !submitted
                                      ? "border-primary/60 bg-primary/10 text-primary"
                                      : "bg-background/40 hover:bg-background/70",
                                    correct && "answer-correct border-primary/60 bg-primary/10",
                                    wrong && "answer-wrong border-destructive/60 bg-destructive/10",
                                  )}
                                >
                                  {submitted && correct ? (
                                    <CheckCircle2 className="size-4 shrink-0 text-primary" />
                                  ) : null}
                                  {wrong ? (
                                    <XCircle className="size-4 shrink-0 text-destructive" />
                                  ) : null}
                                  <span>{option}</span>
                                </button>
                              );
                            })}
                          </div>
                          {submitted ? (
                            <p className="mt-3 text-xs text-muted-foreground">{q.explanation}</p>
                          ) : null}
                        </>
                      )}
                    </Reveal>
                  );
                })}
              </ol>

              <div className="mt-6 flex flex-wrap gap-3">
                {submitted ? (
                  <Button
                    variant="secondary"
                    className="press"
                    onClick={() => {
                      setAnswers({});
                      setSubmitted(false);
                    }}
                  >
                    Retake quiz
                  </Button>
                ) : (
                  <Button
                    className="press"
                    onClick={() => score.mutate()}
                    disabled={Object.keys(answers).length !== questions.length || score.isPending}
                  >
                    Submit answers
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function QuestionEditor({
  question,
  busy,
  onSave,
  onCancel,
}: {
  question: QuizQuestion;
  busy: boolean;
  onSave: (q: QuizQuestion) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(question.question);
  const [options, setOptions] = useState(question.options.join("\n"));
  const [answer, setAnswer] = useState(String(question.answer));
  const [explanation, setExplanation] = useState(question.explanation);
  const parsedOptions = options
    .split("\n")
    .map((o) => o.trim())
    .filter(Boolean);
  const maxOption = Math.max(1, parsedOptions.length);

  return (
    <div className="space-y-3">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} />
      <Textarea
        value={options}
        onChange={(e) => setOptions(e.target.value)}
        rows={4}
        placeholder="One option per line"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Correct option number</Label>
          <Input
            type="number"
            min={1}
            max={maxOption}
            value={String(Math.min(maxOption, Math.max(1, Number(answer) + 1)))}
            onChange={(e) =>
              setAnswer(String(Math.min(maxOption - 1, Math.max(0, Number(e.target.value) - 1))))
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label>Explanation</Label>
          <Input value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </div>
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => {
            if (!text.trim()) {
              toast.error("Question text cannot be empty.");
              return;
            }
            if (parsedOptions.length < 2) {
              toast.error("Provide at least 2 options.");
              return;
            }
            onSave({
              question: text.trim(),
              options: parsedOptions,
              answer: Math.min(parsedOptions.length - 1, Math.max(0, Number(answer) || 0)),
              explanation: explanation.trim(),
            });
          }}
        >
          Save
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
