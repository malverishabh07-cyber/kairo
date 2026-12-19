import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * Fades + slides content in on mount. `index` staggers siblings by 40ms each.
 * Motion collapses automatically when prefers-reduced-motion is set (CSS).
 */
export function Reveal({
  children,
  index = 0,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  index?: number;
  className?: string;
  as?: "div" | "section" | "li" | "article";
}) {
  const style = { "--reveal-delay": `${index * 40}ms` } as CSSProperties;
  return (
    <Tag className={cn("reveal", className)} style={style}>
      {children}
    </Tag>
  );
}

/**
 * Wraps a group of children and staggers each one's reveal by 40ms, so every
 * card grid / list in the app animates identically without per-page code.
 */
export function StaggerGroup({
  children,
  className,
  step = 40,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  step?: number;
  as?: "div" | "section" | "ul";
}) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<{
    className?: string;
    style?: CSSProperties;
  }>[];

  return (
    <Tag className={className}>
      {items.map((child, i) =>
        cloneElement(child, {
          className: cn("reveal", child.props.className),
          style: {
            ...child.props.style,
            ["--reveal-delay" as string]: `${i * step}ms`,
          } as CSSProperties,
        }),
      )}
    </Tag>
  );
}

/** Animated count-up for metric values. */
export function CountUp({
  value,
  duration = 700,
  suffix = "",
}: {
  value: number;
  duration?: number;
  suffix?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced]);

  return (
    <>
      {display}
      {suffix}
    </>
  );
}
