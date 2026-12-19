/**
 * Curated accent presets. Each pair is contrast-checked against the near-black
 * background, and is applied by overriding the primary/accent design tokens on
 * <html> so every surface — including the custom cursor ring and the focus
 * timer glow — updates instantly, app-wide.
 */

export type AccentPreset = {
  key: string;
  label: string;
  /** oklch values for the design tokens */
  primary: string;
  accent: string;
  /** hex swatches used for the settings preview only */
  swatch: [string, string];
};

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    key: "cyan-violet",
    label: "Cyan / Violet",
    primary: "oklch(0.78 0.15 195)",
    accent: "oklch(0.66 0.21 300)",
    swatch: ["#00F2FE", "#7F00FF"],
  },
  {
    key: "emerald-amber",
    label: "Emerald / Amber",
    primary: "oklch(0.79 0.16 162)",
    accent: "oklch(0.81 0.16 78)",
    swatch: ["#10E5A0", "#F59E0B"],
  },
  {
    key: "rose-indigo",
    label: "Rose / Indigo",
    primary: "oklch(0.75 0.17 12)",
    accent: "oklch(0.62 0.19 275)",
    swatch: ["#FB7185", "#6366F1"],
  },
  {
    key: "amber-slate",
    label: "Amber / Slate",
    primary: "oklch(0.83 0.16 85)",
    accent: "oklch(0.72 0.06 250)",
    swatch: ["#FBBF24", "#94A3B8"],
  },
];

export const DEFAULT_ACCENT = ACCENT_PRESETS[0]!;

export function findAccent(key: string | null | undefined): AccentPreset {
  return ACCENT_PRESETS.find((p) => p.key === key) ?? DEFAULT_ACCENT;
}

export function applyAccent(key: string | null | undefined): void {
  if (typeof document === "undefined") return;
  const preset = findAccent(key);
  const root = document.documentElement;
  root.style.setProperty("--primary", preset.primary);
  root.style.setProperty("--ring", preset.primary);
  root.style.setProperty("--sidebar-primary", preset.primary);
  root.style.setProperty("--sidebar-ring", preset.primary);
  root.style.setProperty("--chart-1", preset.primary);
  root.style.setProperty("--accent", preset.accent);
  root.style.setProperty("--chart-2", preset.accent);
  root.dataset["accent"] = preset.key;
}
