// Exact hex palette pulled from the iOS app's SwiftUI views (LandingView.swift,
// FounderProfileView.swift, LiveBackground.swift, GenerateView.swift) so the
// website reads as pixel-consistent with the app, not just "same brand family."
export const BRAND = {
  lavender: "#A79BD0",
  mauve: "#A585A0",
  violet: "#7E70B4",
  pink: "#C6A6C6",
  cyan: "#7EE8FA",
  green: "#43E97B",
  teal: "#38F9D7",
  blue: "#00B3FF",
  amber: "#FFB000",
  orange: "#FF9F6B",
  yellow: "#FFD166",
  surface: "#17171F", // Color.brandSurface
  stroke: "rgba(255,255,255,0.07)", // Color.brandStroke
  sheetBg: "#0B0B14", // solid sheet background (WheelPickerSheet / ChecklistSheet)
};

export const GRADIENTS = {
  title: `linear-gradient(90deg, ${BRAND.lavender}, ${BRAND.pink})`,
  titleAlt: `linear-gradient(90deg, ${BRAND.lavender}, ${BRAND.mauve})`,
  primaryButton: `linear-gradient(90deg, ${BRAND.violet}, ${BRAND.mauve})`,
  success: `linear-gradient(90deg, ${BRAND.green}, ${BRAND.teal})`,
  agent: `linear-gradient(135deg, ${BRAND.blue}, ${BRAND.violet})`,
  chatBorder: `linear-gradient(90deg, ${BRAND.yellow}, ${BRAND.cyan})`,
  calendarDay: `linear-gradient(180deg, ${BRAND.lavender}, ${BRAND.mauve})`,
};

// Verbatim port of GenerateView.swift's premiumPalette(seed:) — 12 fixed
// 4-color combos, indexed by `abs(seed) % 12`. iOS seeds this with
// idea.styleSeed to give every idea a distinct, consistent accent instead of
// one fixed brand gradient everywhere (visible as e.g. the teal-to-gold
// border on a "Landing Page & Build Kit" card for one idea vs. a
// purple-to-cyan one for another).
export interface PremiumPalette {
  a: string;
  b: string;
  c: string;
  d: string;
}

const PREMIUM_PALETTES: PremiumPalette[] = [
  { a: "#A585A0", b: "#A79BD0", c: "#7E70B4", d: "#00D1FF" },
  { a: "#00D1FF", b: "#7E70B4", c: "#A585A0", d: "#FFB000" },
  { a: "#A585A0", b: "#A44CFF", c: "#00B3FF", d: "#A79BD0" },
  { a: "#00FFB3", b: "#00B3FF", c: "#7E70B4", d: "#A585A0" },
  { a: "#FFB000", b: "#A79BD0", c: "#A585A0", d: "#00D1FF" },
  { a: "#7E70B4", b: "#FF0090", c: "#00D1FF", d: "#FFB000" },
  { a: "#00B3FF", b: "#00FFB3", c: "#A585A0", d: "#A79BD0" },
  { a: "#A44CFF", b: "#A585A0", c: "#FFB000", d: "#00D1FF" },
  { a: "#A79BD0", b: "#A585A0", c: "#00D1FF", d: "#7E70B4" },
  { a: "#00D1FF", b: "#FFB000", c: "#A44CFF", d: "#A585A0" },
  { a: "#A585A0", b: "#00B3FF", c: "#A79BD0", d: "#00FFB3" },
  { a: "#A79BD0", b: "#A79BD0", c: "#00D1FF", d: "#FFB000" },
];

export function premiumPalette(seed: number): PremiumPalette {
  const idx = Math.abs(Math.trunc(seed)) % PREMIUM_PALETTES.length;
  return PREMIUM_PALETTES[idx];
}

// ---------------------------------------------------------------------------
// STUDIO — a "technical schematic" structural language (corner brackets, a
// connected build path, monospace data readouts) layered ON TOP OF the
// app's original lavender/mauve/violet palette and purple LiveBackground
// wash, not a replacement for them. An earlier pass swapped in an unrelated
// ink-navy/cyan/coral palette; per explicit direction that lost the original
// colors and background, so every color here now maps straight back to
// BRAND. Only the type pairing (Space Grotesk + IBM Plex Mono) is genuinely
// new — typography, not color/background.
export const STUDIO = {
  ink: BRAND.sheetBg,
  panel: BRAND.surface,
  panelSoft: "rgba(0,0,0,0.22)",
  line: `${BRAND.lavender}29`,
  lineFaint: `${BRAND.lavender}12`,
  cyan: BRAND.lavender,
  coral: BRAND.orange,
  green: BRAND.green,
  text: "#FFFFFF",
  textMuted: "rgba(255,255,255,0.58)",
  textFaint: "rgba(255,255,255,0.36)",
  fontDisplay: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
  fontMono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;
