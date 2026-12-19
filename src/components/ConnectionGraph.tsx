import { useId } from "react";
import { cn } from "@/lib/utils";

const NODES = [
  { key: "assistant", label: "Assistant", x: 50, y: 50 },
  { key: "planner", label: "Planner", x: 50, y: 8 },
  { key: "quiz", label: "Quizzes", x: 88, y: 30 },
  { key: "analytics", label: "Analytics", x: 78, y: 82 },
  { key: "roadmap", label: "Roadmap", x: 22, y: 82 },
  { key: "resume", label: "Resume", x: 12, y: 30 },
] as const;

const EDGES: Array<[string, string]> = [
  ["assistant", "planner"],
  ["assistant", "quiz"],
  ["assistant", "analytics"],
  ["assistant", "roadmap"],
  ["assistant", "resume"],
  ["planner", "analytics"],
  ["quiz", "roadmap"],
  ["resume", "roadmap"],
];

function node(key: string) {
  return NODES.find((n) => n.key === key)!;
}

/**
 * The "one brain" motif: modules as nodes, shared data as edges, with pulses
 * travelling along the edges to show data flowing between features.
 */
export function ConnectionGraph({ className }: { className?: string }) {
  const uid = useId().replace(/[:]/g, "");

  return (
    <div className={cn("relative aspect-square w-full", className)} aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <radialGradient id={`glow-${uid}`}>
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.5" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="50" cy="50" r="46" fill={`url(#glow-${uid})`} opacity="0.35" />
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="var(--color-accent)"
          strokeOpacity="0.18"
          strokeDasharray="1 3"
          className="graph-orbit"
          style={{ transformOrigin: "50px 50px" }}
        />

        {EDGES.map(([a, b], i) => {
          const from = node(a);
          const to = node(b);
          return (
            <g key={`${a}-${b}`}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="var(--color-primary)"
                strokeOpacity="0.22"
                strokeWidth="0.4"
              />
              <circle r="0.9" fill="var(--color-primary)" className="graph-pulse">
                <animateMotion
                  dur={`${3.2 + i * 0.45}s`}
                  begin={`${i * 0.35}s`}
                  repeatCount="indefinite"
                  path={`M${from.x},${from.y} L${to.x},${to.y}`}
                />
              </circle>
            </g>
          );
        })}

        {NODES.map((n) => (
          <g key={n.key}>
            <circle
              cx={n.x}
              cy={n.y}
              r={n.key === "assistant" ? 5.5 : 3.6}
              fill="var(--color-background)"
              stroke={n.key === "assistant" ? "var(--color-accent)" : "var(--color-primary)"}
              strokeWidth="0.6"
            />
            <circle
              cx={n.x}
              cy={n.y}
              r={n.key === "assistant" ? 2.4 : 1.5}
              fill={n.key === "assistant" ? "var(--color-accent)" : "var(--color-primary)"}
              className="graph-node"
            />
            <text
              x={n.x}
              y={n.y + (n.y > 55 ? 9 : n.y < 20 ? -6 : -6.5)}
              textAnchor="middle"
              fill="var(--color-muted-foreground)"
              style={{ font: "500 3.4px Inter, sans-serif", letterSpacing: "0.06em" }}
            >
              {n.label.toUpperCase()}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
