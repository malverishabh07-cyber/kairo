import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createPlan,
  createTask,
  deletePlan,
  deleteTask,
  localDateKey,
  plansQuery,
  tasksQuery,
  toggleTask,
  updatePlan,
} from "@/lib/synapse-data";

export const Route = createFileRoute("/_authenticated/planner")({
  head: () => ({
    meta: [
      { title: "Study Planner — Kairo" },
      {
        name: "description",
        content:
          "Build study plans and tasks with deadlines and priorities. Every change is written to your Kairo account instantly.",
      },
      { property: "og:title", content: "Kairo Study Planner" },
      {
        property: "og:description",
        content: "Plans, deadlines and tasks that never disappear on refresh.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlannerPage,
});

const TODAY = () => localDateKey();

function PlannerPage() {
  const queryClient = useQueryClient();
  const plans = useQuery(plansQuery());
  const tasks = useQuery(tasksQuery());

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [goal, setGoal] = useState("");
  const [endDate, setEndDate] = useState("");

  const [taskTitle, setTaskTitle] = useState("");
  const [taskPlan, setTaskPlan] = useState("none");
  const [taskDue, setTaskDue] = useState("");
  const [taskPriority, setTaskPriority] = useState("medium");

  const invalidate = (key: string) => queryClient.invalidateQueries({ queryKey: [key] });
  const fail = (e: Error) => toast.error(e.message);

  const addPlan = useMutation({
    mutationFn: () => {
      const trimmed = title.trim();
      if (!trimmed) throw new Error("Add a plan title first.");
      return createPlan({
        title: trimmed,
        subject: subject.trim() || null,
        goal: goal.trim() || null,
        start_date: TODAY(),
        end_date: endDate || null,
      });
    },
    onSuccess: () => {
      setTitle("");
      setSubject("");
      setGoal("");
      setEndDate("");
      toast.success("Plan saved");
      invalidate("plans");
    },
    onError: fail,
  });

  const archive = useMutation({
    mutationFn: (input: { id: string; status: string }) =>
      updatePlan(input.id, { status: input.status }),
    onSuccess: () => invalidate("plans"),
    onError: fail,
  });

  const removePlan = useMutation({
    mutationFn: deletePlan,
    onSuccess: (_data, deletedId) => {
      if (taskPlan === deletedId) setTaskPlan("none");
      toast.success("Plan deleted");
      invalidate("plans");
      invalidate("tasks");
    },
    onError: fail,
  });

  const addTask = useMutation({
    mutationFn: () => {
      const trimmed = taskTitle.trim();
      if (!trimmed) throw new Error("Add a task title first.");
      return createTask({
        title: trimmed,
        plan_id: taskPlan === "none" ? null : taskPlan,
        due_date: taskDue || null,
        priority: taskPriority,
        notes: null,
      });
    },
    onSuccess: () => {
      setTaskTitle("");
      setTaskDue("");
      toast.success("Task saved");
      invalidate("tasks");
    },
    onError: fail,
  });

  const toggle = useMutation({
    mutationFn: toggleTask,
    onSuccess: () => invalidate("tasks"),
    onError: fail,
  });

  const removeTask = useMutation({
    mutationFn: deleteTask,
    onSuccess: () => invalidate("tasks"),
    onError: fail,
  });

  const planList = plans.data ?? [];
  const taskList = tasks.data ?? [];

  return (
    <AppShell
      title="Study Planner"
      subtitle="Plans and tasks are stored in your account — close the tab and pick up exactly where you left off."
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <section className="glass rounded-3xl p-6">
            <h2 className="mb-4 text-lg font-semibold">New study plan</h2>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                addPlan.mutate();
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="plan-title">Title</Label>
                <Input
                  id="plan-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Final exam sprint"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="plan-subject">Subject</Label>
                  <Input
                    id="plan-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Physics"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-end">Target date</Label>
                  <Input
                    id="plan-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-goal">Goal</Label>
                <Textarea
                  id="plan-goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="Cover all 8 chapters and 4 mock papers"
                />
              </div>
              <Button type="submit" className="w-full" disabled={addPlan.isPending}>
                <Plus className="size-4" aria-hidden /> Save plan
              </Button>
            </form>
          </section>

          <section className="glass rounded-3xl p-6">
            <h2 className="mb-4 text-lg font-semibold">New task</h2>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                addTask.mutate();
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="task-title">Task</Label>
                <Input
                  id="task-title"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Revise chapter 3 problems"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="task-due">Due</Label>
                  <Input
                    id="task-due"
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select value={taskPriority} onValueChange={setTaskPriority}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Attach to plan</Label>
                <Select value={taskPlan} onValueChange={setTaskPlan}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Standalone task</SelectItem>
                    {planList.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        {plan.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" className="w-full" disabled={addTask.isPending}>
                <Plus className="size-4" aria-hidden /> Save task
              </Button>
            </form>
          </section>
        </div>

        <div className="space-y-6">
          <section className="glass rounded-3xl p-6">
            <h2 className="mb-4 text-lg font-semibold">Your plans</h2>
            {planList.length === 0 ? (
              <p className="text-sm text-muted-foreground">No plans saved yet.</p>
            ) : (
              <ul className="space-y-3">
                {planList.map((plan) => {
                  const planTasks = taskList.filter((t) => t.plan_id === plan.id);
                  const complete = planTasks.filter((t) => t.completed).length;
                  return (
                    <li key={plan.id} className="rounded-2xl bg-secondary/40 p-4">
                      <div className="flex flex-wrap items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{plan.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {plan.subject ?? "General"} · {plan.start_date}
                            {plan.end_date ? ` → ${plan.end_date}` : ""} · {complete}/
                            {planTasks.length} tasks done
                          </p>
                          {plan.goal ? (
                            <p className="mt-2 text-sm text-muted-foreground">{plan.goal}</p>
                          ) : null}
                        </div>
                        <Badge variant={plan.status === "active" ? "default" : "secondary"}>
                          {plan.status}
                        </Badge>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            archive.mutate({
                              id: plan.id,
                              status: plan.status === "active" ? "archived" : "active",
                            })
                          }
                        >
                          {plan.status === "active" ? "Archive" : "Reactivate"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removePlan.mutate(plan.id)}
                          aria-label={`Delete ${plan.title}`}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="glass rounded-3xl p-6">
            <h2 className="mb-4 text-lg font-semibold">All tasks</h2>
            {taskList.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tasks saved yet.</p>
            ) : (
              <ul className="space-y-2">
                {taskList.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 rounded-xl bg-secondary/40 px-3 py-2.5"
                  >
                    <Checkbox
                      checked={task.completed}
                      onCheckedChange={() => toggle.mutate(task)}
                      aria-label={`Mark ${task.title} complete`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className={task.completed ? "text-sm line-through opacity-60" : "text-sm"}>
                        {task.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {task.priority} priority
                        {task.due_date ? ` · due ${task.due_date}` : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeTask.mutate(task.id)}
                      aria-label={`Delete ${task.title}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
