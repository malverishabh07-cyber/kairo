import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Magnetic pull: while the pointer is within `radius` px of the element's
 * centre, the element eases toward the pointer (capped by `strength`), then
 * springs back on leave. Skipped on touch devices and under reduced motion.
 */
export function Magnetic({
  children,
  className,
  radius = 110,
  strength = 0.28,
}: {
  children: ReactNode;
  className?: string;
  radius?: number;
  strength?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let dx = 0;
    let dy = 0;
    let cx = 0;
    let cy = 0;

    function paint() {
      frame = 0;
      cx += (dx - cx) * 0.18;
      cy += (dy - cy) * 0.18;
      el!.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
      if (Math.abs(dx - cx) > 0.2 || Math.abs(dy - cy) > 0.2) frame = requestAnimationFrame(paint);
    }

    function onMove(event: PointerEvent) {
      const rect = el!.getBoundingClientRect();
      const mx = event.clientX - (rect.left + rect.width / 2);
      const my = event.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(mx, my);
      if (distance < radius) {
        dx = mx * strength;
        dy = my * strength;
      } else {
        dx = 0;
        dy = 0;
      }
      if (!frame) frame = requestAnimationFrame(paint);
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
      el.style.transform = "";
    };
  }, [radius, strength]);

  return (
    <span ref={ref} className={cn("inline-flex spring", className)}>
      {children}
    </span>
  );
}
