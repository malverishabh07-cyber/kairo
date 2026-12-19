import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Loader2, Map as MapIcon, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isGuest } from "@/lib/guest-store";
import { fallbackRoadmap, type RoadmapPhase } from "@/lib/fallback-content";
import { generateRoadmap } from "@/lib/ai-generate.functions";
import {
  deleteRoadmap,
  roadmapPhases,
  roadmapsQuery,
  saveRoadmap,
  updateRoadmap,
} from "@/lib/synapse-modules";

export const Route = createFileRoute("/_authenticated/roadmap")({
  head: () => ({
    meta: [
      { title: "Career Roadmap — Kairo" },
      {
        name: "description",
        content:
          "Generate a phased career roadmap with editable milestones, saved to your Kairo account and exportable to PDF.",
      },
      { property: "og:title", content: "Kairo Career Roadmap" },
      {
        property: "og:description",
        content: "Phased, editable career roadmaps for students.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RoadmapPage,
});

function RoadmapPage() {
  const queryClient = useQueryClient();
  const roadmaps = useQuery(roadmapsQuery());
  const generate = useServerFn(generateRoadmap);
  const guest = isGuest();

  const [goal, setGoal] = useState("");
  const [horizon, setHorizon] = useState("6 months");
  const [level, setLevel] = useState("beginner");
  const [editing, setEditing] = useState<{ roadmapId: string; index: number } | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      const payload = { goal: goal.trim(), horizon: horizon.trim(), level: level.trim() };
      if (!payload.goal) throw new Error("Tell me the career goal first.");
      const phases: RoadmapPhase[] = guest
        ? fallbackRoadmap(payload.goal, payload.horizon, payload.level)
        : (await generate({ data: payload })).phases;
      return saveRoadmap({ ...payload, phases });
    },
    onSuccess: () => {
      setGoal("");
      toast.success("Roadmap generated");
      queryClient.invalidateQueries({ queryKey: ["roadmaps"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const editPhase = useMutation({
    mutationFn: (input: { id: string; phases: RoadmapPhase[] }) =>
      updateRoadmap(input.id, input.phases),
    onSuccess: () => {
      setEditing(null);
      toast.success("Milestone updated");
      queryClient.invalidateQueries({ queryKey: ["roadmaps"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: deleteRoadmap,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["roadmaps"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell
      title="AI Career Roadmap"
      subtitle="Turn a career goal into a phased plan — then edit any milestone to fit your reality."
      actions={
        <Button variant="secondary" className="press print:hidden" onClick={() => window.print()}>
          Export PDF
        </Button>
      }
    >
      <Reveal className="glass mb-6 rounded-3xl p-6 print:hidden">
        <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
          <div className="space-y-2">
            <Label htmlFor="goal">Career goal</Label>
            <Input
              id="goal"
              className="focus-glow"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Frontend engineer at a product company"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="horizon">Time horizon</Label>
            <Input
              id="horizon"
              className="focus-glow"
              value={horizon}
              onChange={(e) => setHorizon(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="level">Current level</Label>
            <Input
              id="level"
              className="focus-glow"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            />
          </div>
          <Button className="press" onClick={() => create.mutate()} disabled={create.isPending}>
            {create.isPending ? <Loader2 className="size-4 animate-spin" /> : "Generate"}
          </Button>
        </div>
      </Reveal>

      {(roadmaps.data ?? []).length === 0 ? (
        <div className="glass grid min-h-56 place-items-center rounded-3xl p-6 text-center">
          <div>
            <MapIcon className="mx-auto mb-3 size-8 text-primary" aria-hidden />
            <p className="text-sm text-muted-foreground">
              No roadmaps yet — describe a goal above to generate your first one.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {(roadmaps.data ?? []).map((roadmap) => {
            const phases = roadmapPhases(roadmap);
            return (
              <section key={roadmap.id} className="glass rounded-3xl p-6">
                <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">{roadmap.goal}</h2>
                    <p className="text-xs text-muted-foreground">
                      {roadmap.horizon} · starting at {roadmap.level} level
                    </p>
                  </div>
                  <button
                    aria-label="Delete roadmap"
                    onClick={() => remove.mutate(roadmap.id)}
                    className="press text-muted-foreground hover:text-destructive print:hidden"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                <ol className="timeline space-y-4">
                  {phases.map((phase, i) => {
                    const isEditing =
                      editing?.roadmapId === roadmap.id && editing.index === i;
                    return (
                      <Reveal as="li" index={i} key={i} className="timeline-item">
                        <div className="rounded-2xl bg-secondary/40 p-4">
                          {isEditing ? (
                            <PhaseEditor
                              phase={phase}
                              busy={editPhase.isPending}
                              onCancel={() => setEditing(null)}
                              onSave={(next) =>
                                editPhase.mutate({
                                  id: roadmap.id,
                                  phases: phases.map((p, pi) => (pi === i ? next : p)),
                                })
                              }
                            />
                          ) : (
                            <>
                              <div className="mb-2 flex items-start gap-3">
                                <div className="flex-1">
                                  <h3 className="text-sm font-semibold">
                                    Phase {i + 1} · {phase.title}
                                  </h3>
                                  <p className="text-xs text-muted-foreground">{phase.duration}</p>
                                </div>
                                <button
                                  aria-label="Edit phase"
                                  onClick={() => setEditing({ roadmapId: roadmap.id, index: i })}
                                  className="press text-muted-foreground hover:text-primary print:hidden"
                                >
                                  <Pencil className="size-3.5" />
                                </button>
                              </div>
                              <ul className="space-y-1.5">
                                {phase.milestones.map((milestone, mi) => (
                                  <li key={mi} className="text-sm text-muted-foreground">
                                    • {milestone}
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}
                        </div>
                      </Reveal>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}

function PhaseEditor({
  phase,
  busy,
  onSave,
  onCancel,
}: {
  phase: RoadmapPhase;
  busy: boolean;
  onSave: (phase: RoadmapPhase) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(phase.title);
  const [duration, setDuration] = useState(phase.duration);
  const [milestones, setMilestones] = useState(phase.milestones.join("\n"));

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Phase title" />
        <Input
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          placeholder="Duration"
        />
      </div>
      <Textarea
        rows={4}
        value={milestones}
        onChange={(e) => setMilestones(e.target.value)}
        placeholder="One milestone per line"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() =>
            onSave({
              title,
              duration,
              milestones: milestones
                .split("\n")
                .map((m) => m.trim())
                .filter(Boolean),
            })
          }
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
