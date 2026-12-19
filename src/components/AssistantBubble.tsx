import { Link } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";

/**
 * Floating AI assistant entry point, persistent bottom-right on every app page,
 * with an online-status indicator dot.
 */
export function AssistantBubble() {
  return (
    <Link
      to="/assistant"
      aria-label="Open the AI assistant"
      className="press spring fixed bottom-24 right-4 z-40 grid size-14 place-items-center rounded-full border border-border bg-gradient-to-br from-primary/90 to-accent/90 text-primary-foreground shadow-[0_18px_44px_-16px_color-mix(in_oklab,var(--primary)_70%,transparent)] hover:brightness-110 sm:right-6 lg:bottom-6 print:hidden"
    >
      <MessageCircle className="size-6" aria-hidden />
      <span className="absolute right-0.5 top-0.5 grid size-3.5 place-items-center rounded-full bg-background">
        <span className="status-dot size-2 rounded-full bg-emerald-400" />
      </span>
    </Link>
  );
}
