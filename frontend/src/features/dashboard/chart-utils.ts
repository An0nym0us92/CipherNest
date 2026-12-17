import type { CategoryMeta } from "@/features/vault/categories";

export function scoreColor(score: number): string {
  if (score >= 80) return "var(--color-success)";
  if (score >= 50) return "var(--color-warning)";
  return "var(--color-danger)";
}

/**
 * Per-category chart color. Category tiles use the shared `.cat-*` accent
 * classes; this table mirrors those tones so the donut stays consistent with
 * the icon tiles in both themes.
 */
const CATEGORY_COLORS: Record<string, { light: string; dark: string }> = {
  "cat-primary": { light: "#006c7c", dark: "#6ce6f2" },
  "cat-cyan": { light: "#0e7490", dark: "#67e8f9" },
  "cat-mint": { light: "#0f7a4a", dark: "#6ee7b7" },
  "cat-violet": { light: "#5b45c9", dark: "#c4b5fd" },
  "cat-amber": { light: "#9a5b00", dark: "#fde68a" },
  "cat-magenta": { light: "#b01c7e", dark: "#f9a8d4" },
  "cat-rose": { light: "#be123c", dark: "#fda4af" },
  "cat-slate": { light: "#475569", dark: "#cbd5e1" },
};

const FALLBACK_PALETTE = ["#0891b2", "#db2777", "#7c3aed", "#059669", "#d97706", "#e11d48"];

export function categoryColor(meta: CategoryMeta, dark: boolean, fallbackIndex: number): string {
  const accentClass = meta.accent.split(/\s+/).find((token) => token in CATEGORY_COLORS);
  if (accentClass) {
    const tone = CATEGORY_COLORS[accentClass];
    if (tone) return dark ? tone.dark : tone.light;
  }
  return FALLBACK_PALETTE[fallbackIndex % FALLBACK_PALETTE.length] ?? "#0891b2";
}
