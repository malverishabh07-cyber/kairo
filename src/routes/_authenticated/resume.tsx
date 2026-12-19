import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  emptyResume,
  resumeContent,
  resumeQuery,
  saveResume,
  type ResumeContent,
} from "@/lib/synapse-modules";

export const Route = createFileRoute("/_authenticated/resume")({
  head: () => ({
    meta: [
      { title: "Resume Builder — Kairo" },
      {
        name: "description",
        content:
          "Build a student resume with live preview, autosaved sections and a one-click print-ready PDF export.",
      },
      { property: "og:title", content: "Kairo Resume Builder" },
      {
        property: "og:description",
        content: "Live resume preview with saved drafts and PDF export.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResumePage,
});

const LIST_FIELDS: { key: keyof ResumeContent; label: string; placeholder: string }[] = [
  {
    key: "education",
    label: "Education",
    placeholder: "B.Tech Computer Science — VIT, 2023-2027 — CGPA 8.9",
  },
  { key: "skills", label: "Skills", placeholder: "React, Python, SQL, Figma" },
  {
    key: "projects",
    label: "Projects",
    placeholder: "Kairo — study workspace with AI planner and analytics",
  },
  {
    key: "experience",
    label: "Experience",
    placeholder: "Frontend intern, Acme — built the design system",
  },
  {
    key: "certifications",
    label: "Certifications",
    placeholder: "Google Data Analytics Certificate, 2025",
  },
];

function ResumePage() {
  const queryClient = useQueryClient();
  const resume = useQuery(resumeQuery());
  const [form, setForm] = useState<ResumeContent>(emptyResume);
  const [title, setTitle] = useState("My resume");
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (resume.data) {
      setForm(resumeContent(resume.data));
      setTitle(resume.data.title);
    }
  }, [resume.data]);

  const save = useMutation({
    mutationFn: () => saveResume(resume.data?.id ?? null, title, form),
    onSuccess: () => {
      toast.success("Resume saved");
      queryClient.invalidateQueries({ queryKey: ["resume"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function set(key: keyof ResumeContent, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFlash(key);
    window.setTimeout(() => setFlash((f) => (f === key ? null : f)), 600);
  }

  const lines = useMemo(
    () => (value: string) => value.split("\n").map((l) => l.trim()).filter(Boolean),
    [],
  );

  return (
    <AppShell
      title="Resume Builder"
      subtitle="Fill in your details on the left — the preview updates live and exports to PDF."
      actions={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className="press"
            onClick={() => save.mutate()}
            disabled={save.isPending}
          >
            {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save draft
          </Button>
          <Button className="press" onClick={() => window.print()}>
            <Download className="size-4" /> Download PDF
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 xl:grid-cols-2">
        <Reveal className="glass rounded-3xl p-6 print:hidden">
          <Tabs defaultValue="details">
            <TabsList className="mb-6 grid w-full grid-cols-3">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="sections">Sections</TabsTrigger>
              <TabsTrigger value="meta">Draft</TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="space-y-4">
              <TextField id="fullName" label="Full name" value={form.fullName} onChange={set} />
              <TextField
                id="headline"
                label="Headline"
                value={form.headline}
                onChange={set}
                placeholder="Computer science student · Frontend developer"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField id="email" label="Email" value={form.email} onChange={set} />
                <TextField id="phone" label="Phone" value={form.phone} onChange={set} />
                <TextField id="location" label="Location" value={form.location} onChange={set} />
                <TextField
                  id="links"
                  label="Links"
                  value={form.links}
                  onChange={set}
                  placeholder="github.com/you · linkedin.com/in/you"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="summary">Summary</Label>
                <Textarea
                  id="summary"
                  className="focus-glow"
                  rows={4}
                  value={form.summary}
                  onChange={(e) => set("summary", e.target.value)}
                />
              </div>
            </TabsContent>

            <TabsContent value="sections" className="space-y-4">
              {LIST_FIELDS.map((field) => (
                <div key={field.key} className="space-y-2">
                  <Label htmlFor={field.key}>{field.label}</Label>
                  <Textarea
                    id={field.key}
                    className="focus-glow"
                    rows={4}
                    placeholder={`${field.placeholder}\n(one entry per line)`}
                    value={form[field.key]}
                    onChange={(e) => set(field.key, e.target.value)}
                  />
                </div>
              ))}
            </TabsContent>

            <TabsContent value="meta" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Draft name</Label>
                <Input
                  id="title"
                  className="focus-glow"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Saved drafts reload automatically the next time you open this page.
              </p>
            </TabsContent>
          </Tabs>
        </Reveal>

        <Reveal index={1} className="glass rounded-3xl p-8 print:rounded-none print:border-0">
          <div id="resume-preview" className="space-y-6">
            <header className="border-b border-border pb-4">
              <h2 className={flash === "fullName" ? "flash text-2xl font-semibold" : "text-2xl font-semibold"}>
                {form.fullName || "Your name"}
              </h2>
              <p className="text-sm text-primary">{form.headline || "Your headline"}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {[form.email, form.phone, form.location, form.links].filter(Boolean).join("  ·  ") ||
                  "email · phone · location · links"}
              </p>
            </header>

            {form.summary ? (
              <Section title="Summary">
                <p className={flash === "summary" ? "flash text-sm" : "text-sm"}>{form.summary}</p>
              </Section>
            ) : null}

            {LIST_FIELDS.map((field) =>
              form[field.key] ? (
                <Section key={field.key} title={field.label}>
                  <ul className={flash === field.key ? "flash space-y-1.5" : "space-y-1.5"}>
                    {lines(form[field.key]).map((line, i) => (
                      <li key={i} className="text-sm">
                        • {line}
                      </li>
                    ))}
                  </ul>
                </Section>
              ) : null,
            )}

            {!form.fullName && !form.summary ? (
              <p className="text-sm text-muted-foreground">
                Start filling in your details — this preview mirrors the exported PDF exactly.
              </p>
            ) : null}
          </div>
        </Reveal>
      </div>
    </AppShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">{title}</h3>
      {children}
    </section>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: keyof ResumeContent;
  label: string;
  value: string;
  onChange: (key: keyof ResumeContent, value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="focus-glow"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(id, e.target.value)}
      />
    </div>
  );
}
