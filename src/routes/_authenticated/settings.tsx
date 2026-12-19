import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { clearGuestData, isGuest } from "@/lib/guest-store";
import { ACCENT_PRESETS, applyAccent, DEFAULT_ACCENT, findAccent } from "@/lib/accent";
import { profileQuery, updateProfile } from "@/lib/synapse-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Kairo" },
      {
        name: "description",
        content:
          "Update your display name, daily study target, notification preferences and motion settings in Kairo.",
      },
      { property: "og:title", content: "Kairo Settings" },
      {
        property: "og:description",
        content: "Profile, study target, notifications and accessibility preferences.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const queryClient = useQueryClient();
  const profile = useQuery(profileQuery());
  const guest = isGuest();

  const [displayName, setDisplayName] = useState("");
  const [targetHours, setTargetHours] = useState("2");
  const [notifications, setNotifications] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [accent, setAccent] = useState(DEFAULT_ACCENT.key);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile.data) return;
    setDisplayName(profile.data.display_name ?? "");
    setTargetHours(String(profile.data.target_hours ?? 2));
    setNotifications(profile.data.notifications_enabled ?? true);
    setReducedMotion(profile.data.reduced_motion ?? false);
    setAccent(findAccent(profile.data.accent).key);
  }, [profile.data]);

  useEffect(() => {
    document.documentElement.dataset["reducedMotion"] = reducedMotion ? "true" : "false";
  }, [reducedMotion]);

  useEffect(() => {
    applyAccent(accent);
  }, [accent]);

  const save = useMutation({
    mutationFn: () =>
      updateProfile({
        display_name: displayName,
        target_hours: Math.max(1, Number(targetHours) || 2),
        notifications_enabled: notifications,
        reduced_motion: reducedMotion,
        accent,
      }),
    onSuccess: () => {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Settings" subtitle="Personalise your workspace, targets and motion preferences.">
      <div className="grid gap-6 lg:grid-cols-2">
        <Reveal className="glass hover-lift rounded-3xl p-6">
          <h2 className="mb-4 text-lg font-semibold">Profile</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Display name</Label>
              <Input
                id="name"
                className="focus-glow"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ada"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="target">Daily study target (hours)</Label>
              <Input
                id="target"
                type="number"
                min={1}
                max={16}
                className="focus-glow"
                value={targetHours}
                onChange={(e) => setTargetHours(e.target.value)}
              />
            </div>
            <Button className="press w-full" onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : saved ? (
                <>
                  <Check className="size-4" /> Saved
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          </div>
        </Reveal>

        <Reveal index={1} className="glass hover-lift rounded-3xl p-6">
          <h2 className="mb-4 text-lg font-semibold">Preferences</h2>
          <div className="space-y-5">
            <ToggleRow
              id="notifications"
              label="Study reminders"
              hint="Show in-app nudges when you haven't logged a session today."
              checked={notifications}
              onChange={setNotifications}
            />
            <ToggleRow
              id="motion"
              label="Reduce motion"
              hint="Collapses animations and disables the ambient cursor glow."
              checked={reducedMotion}
              onChange={setReducedMotion}
            />
            <div className="space-y-2">
              <Label>Accent theme</Label>
              <div className="grid grid-cols-2 gap-2">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setAccent(preset.key)}
                    className={cn(
                      "press flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                      accent === preset.key
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="flex -space-x-1">
                      <span
                        className="size-3.5 rounded-full border border-background"
                        style={{ background: preset.swatch[0] }}
                      />
                      <span
                        className="size-3.5 rounded-full border border-background"
                        style={{ background: preset.swatch[1] }}
                      />
                    </span>
                    <span className="truncate">{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Local fallback mode runs automatically. Add <code>GEMINI_API_KEY</code> or{" "}
              <code>OPENAI_API_KEY</code> to <code>.env</code> for live AI responses.
              {guest ? " Guest mode uses offline fallback content." : ""}
            </p>
          </div>
        </Reveal>

        {guest ? (
          <Reveal index={2} className="glass rounded-3xl p-6 lg:col-span-2">
            <h2 className="mb-2 text-lg font-semibold">Guest data</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Guest data lives in this browser only. Clearing it cannot be undone.
            </p>
            <Button
              variant="secondary"
              className="press"
              onClick={() => {
                clearGuestData();
                queryClient.invalidateQueries();
                toast.success("Guest data cleared");
              }}
            >
              Clear guest data
            </Button>
          </Reveal>
        ) : null}
      </div>
    </AppShell>
  );
}

function ToggleRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <Label htmlFor={id}>{label}</Label>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
