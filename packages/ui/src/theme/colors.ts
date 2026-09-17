// packages/ui/src/theme/colors.ts
// Each semantic color must be a 10-shade array for Mantine.
// Shades are ordered lightest (0) to darkest (9).
// All ramps are warm-toned — no blue-gray anywhere.

export type MantineColorsTuple = [
  string, string, string, string, string,
  string, string, string, string, string
];

// ─── Ink (warm near-black — primary text in dark mode context) ───────────────
// #16150F is shade [9]. We build lighter steps.
export const inkRamp: MantineColorsTuple = [
  "#F5F4F0", // [0] near-white warm
  "#E8E6DF", // [1]
  "#D0CEC4", // [2]
  "#B5B3A7", // [3]
  "#95938A", // [4]
  "#737169", // [5]
  "#504F48", // [6]
  "#343330", // [7]
  "#232119", // [8]
  "#16150F", // [9] ← brand ink
];

// ─── Paper (warm off-white — page background in light mode) ─────────────────
export const paperRamp: MantineColorsTuple = [
  "#FFFFFF", // [0]
  "#FDFCFA", // [1]
  "#FBFAF7", // [2] ← brand paper
  "#F5F3EE", // [3]
  "#EAE7E0", // [4]
  "#DDD9D0", // [5]
  "#CBC6BB", // [6]
  "#B0ABA0", // [7]
  "#8E8980", // [8]
  "#6B6760", // [9]
];

// ─── Accent (deep muted green — the ONLY accent, used sparingly) ─────────────
export const accentRamp: MantineColorsTuple = [
  "#E8F2EE", // [0]
  "#C6E0D6", // [1]
  "#9FCBB9", // [2]
  "#73B39A", // [3]
  "#4E9A7E", // [4]
  "#357F68", // [5]
  "#1D5E4A", // [6] ← brand accent
  "#174D3C", // [7]
  "#103C2E", // [8]
  "#0A2B21", // [9]
];

// ─── Positive (under budget, progress) ───────────────────────────────────────
export const positiveRamp: MantineColorsTuple = [
  "#E6F2ED", // [0]
  "#C2E0D2", // [1]
  "#98CCB4", // [2]
  "#6CB596", // [3]
  "#499D7D", // [4]
  "#2F7D5E", // [5] ← brand positive
  "#246748", // [6]
  "#1A5038", // [7]
  "#103A28", // [8]
  "#082519", // [9]
];

// ─── Negative (over budget — muted terracotta, never pure red) ───────────────
export const negativeRamp: MantineColorsTuple = [
  "#F5EAE7", // [0]
  "#E8C9C2", // [1]
  "#D9A498", // [2]
  "#C87D6E", // [3]
  "#BA6150", // [4]
  "#B4472C", // [5] ← brand negative
  "#9A3A23", // [6]
  "#7F2E1A", // [7]
  "#621F10", // [8]
  "#451208", // [9]
];

// ─── Neutral warm gray ramp (8 stops mapped to 10-array) ─────────────────────
// Warm gray: slightly yellowish undertone, not blue-gray.
export const neutralRamp: MantineColorsTuple = [
  "#FAFAF8", // [0]
  "#F0EFE9", // [1]
  "#E2E0D8", // [2]
  "#CECBC0", // [3]
  "#B8B5A8", // [4]
  "#9E9B8E", // [5]
  "#817E72", // [6]
  "#636058", // [7]
  "#404039", // [8] ← dark mode surface
  "#2A2924", // [9] ← dark mode card
];
