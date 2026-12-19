import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Brain, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { enableGuest } from "@/lib/guest-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in to Kairo — Study Smarter" },
      {
        name: "description",
        content:
          "Sign in or create a free Kairo account to save your study plans, tasks, AI chats and progress across every device.",
      },
      { property: "og:title", content: "Sign in to Kairo" },
      {
        property: "og:description",
        content: "Your study plans, tasks, AI chats and streaks — saved to your account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    navigate({ to: "/dashboard", replace: true });
  }

  async function signUp(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { display_name: displayName || email.split("@")[0] },
      },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data.session) {
      setCheckEmail(true);
      return;
    }
    navigate({ to: "/dashboard", replace: true });
  }

  async function google() {
    setBusy(true);
    setGoogleNotice(null);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      setBusy(false);
      toast.error(error?.message || "Google sign-in failed. Please try again.");
      return;
    }

    try {
      const probe = await fetch(data.url, { redirect: "manual" });
      if (probe.status >= 400) {
        const body = (await probe.json().catch(() => null)) as { msg?: string } | null;
        const detail = body?.msg || "Google OAuth is not configured on this Supabase project.";
        setBusy(false);
        setGoogleNotice(
          `${detail}. Add your Google Client ID & Secret in Supabase Dashboard → Authentication → Providers → Google (with ${window.location.origin}/dashboard in Redirect URLs).`,
        );
        toast.error("Google Sign-In is not enabled in Supabase yet.");
        return;
      }
    } catch {
      // If browser blocks manual-redirect probe, fall through to normal OAuth redirect.
    }

    window.location.assign(data.url);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
          <span className="neon-ring grid size-10 place-items-center rounded-xl bg-primary/15">
            <Brain className="size-5 text-primary" aria-hidden />
          </span>
          <span className="text-gradient text-xl font-semibold tracking-tight">Kairo</span>
        </Link>

        <div className="glass rounded-3xl p-6 sm:p-8">
          {checkEmail ? (
            <div className="space-y-3 text-center">
              <h2 className="text-lg font-semibold">Confirm your email</h2>
              <p className="text-sm text-muted-foreground">
                We sent a confirmation link to <span className="text-foreground">{email}</span>.
                Click it to activate your account, then sign in.
              </p>
              <Button variant="secondary" className="w-full" onClick={() => setCheckEmail(false)}>
                Back to sign in
              </Button>
            </div>
          ) : (
            <Tabs defaultValue="signin">
              <TabsList className="mb-6 grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Create account</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                <form onSubmit={signIn} className="space-y-4">
                  <Field id="in-email" label="Email">
                    <Input
                      id="in-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                    />
                  </Field>
                  <Field id="in-password" label="Password">
                    <Input
                      id="in-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? <Loader2 className="size-4 animate-spin" /> : "Sign in"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={signUp} className="space-y-4">
                  <Field id="up-name" label="Display name">
                    <Input
                      id="up-name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Ada"
                    />
                  </Field>
                  <Field id="up-email" label="Email">
                    <Input
                      id="up-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                    />
                  </Field>
                  <Field id="up-password" label="Password">
                    <Input
                      id="up-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </Field>
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? <Loader2 className="size-4 animate-spin" /> : "Create account"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          )}

          {!checkEmail ? (
            <>
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button variant="secondary" className="press w-full" onClick={google} disabled={busy}>
                Continue with Google
              </Button>
              {googleNotice ? (
                <p className="mt-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {googleNotice}
                </p>
              ) : null}
              <Button
                variant="ghost"
                className="press mt-2 w-full"
                onClick={() => {
                  enableGuest();
                  navigate({ to: "/dashboard", replace: true });
                }}
              >
                Continue as guest
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Guest mode saves to this browser only. Sign in to sync across devices.
              </p>
            </>
          ) : null}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Your plans, tasks, chats and progress are stored securely on your account.
        </p>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
