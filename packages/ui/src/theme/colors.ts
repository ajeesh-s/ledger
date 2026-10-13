// packages/ui/src/theme/colors.ts
// Each semantic color must be a 10-shade array for Mantine.
// Shades are ordered lightest (0) to darkest (9).

export type MantineColorsTuple = [
  string, string, string, string, string,
  string, string, string, string, string
];

// ─── Ink (warm near-black text ramp) ─────────────────────────────
export const inkRamp: MantineColorsTuple = [
  "#FAF8F7", // [0]
  "#F6F2F1", // [1]
  "#EBE4E3", // [2]
  "#DCD1D0", // [3]
  "#8F8083", // [4]
  "#66575A", // [5]
  "#4A3E41", // [6]
  "#33282B", // [7]
  "#241B1E", // [8]
  "#1F1416", // [9] ← brand ink
];

// ─── Paper (warm off-white page background) ─────────────────────────────
export const paperRamp: MantineColorsTuple = [
  "#FFFFFF", // [0]
  "#FDFCFB", // [1]
  "#FAF8F7", // [2] ← brand paper
  "#F6F2F1", // [3]
  "#EEE8E7", // [4]
  "#DCD1D0", // [5]
  "#8F8083", // [6]
  "#66575A", // [7]
  "#4A3E41", // [8]
  "#33282B", // [9]
];

// ─── Accent (Calm Coins burgundy — primary brand accent) ─────────────────────────────
export const accentRamp: MantineColorsTuple = [
  "#FCF3F5", // [0]
  "#F7E3E7", // [1]
  "#EDC2CC", // [2]
  "#DB93A3", // [3] ← dark primary
  "#C4657B", // [4]
  "#A8425A", // [5]
  "#8A3044", // [6]
  "#6A2331", // [7] ← light primary
  "#4D1821", // [8]
  "#2E0E14", // [9]
];

// ─── Positive (income, under budget) ─────────────────────────────
export const positiveRamp: MantineColorsTuple = [
  "#E5F3EA", // [0]
  "#C9E8D4", // [1]
  "#A1D6B4", // [2]
  "#74C394", // [3]
  "#5CC98A", // [4]
  "#2F9A5E", // [5]
  "#1F7A47", // [6] ← brand positive
  "#196339", // [7]
  "#134D2C", // [8]
  "#0D361F", // [9]
];

// ─── Negative (expenses, over budget) ─────────────────────────────
export const negativeRamp: MantineColorsTuple = [
  "#FBE8E9", // [0]
  "#F7CDD0", // [1]
  "#F0A3A8", // [2]
  "#FF7A7F", // [3]
  "#E2545C", // [4]
  "#D13C45", // [5]
  "#C2303A", // [6] ← brand negative
  "#9E2730", // [7]
  "#7A1E25", // [8]
  "#56151A", // [9]
];

// ─── Neutral (warm neutral ramp) ─────────────────────────────
export const neutralRamp: MantineColorsTuple = [
  "#FAF8F7", // [0]
  "#F6F2F1", // [1]
  "#EEE8E7", // [2]
  "#DCD1D0", // [3]
  "#BFAFB3", // [4]
  "#8F8083", // [5]
  "#66575A", // [6]
  "#433639", // [7]
  "#2A2023", // [8] ← dark mode surface-2
  "#1B1416", // [9] ← dark mode surface
];

