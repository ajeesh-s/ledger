// packages/ui/src/theme/colors.ts
// Each semantic color must be a 10-shade array for Mantine.
// Shades are ordered lightest (0) to darkest (9).

export type MantineColorsTuple = [
  string, string, string, string, string,
  string, string, string, string, string
];

// ─── Ink (Slate dark / text ramp) ──────────────────────────────────────────
export const inkRamp: MantineColorsTuple = [
  "#F8FAFC", // [0]
  "#F1F5F9", // [1]
  "#E2E8F0", // [2]
  "#CBD5E1", // [3]
  "#94A3B8", // [4]
  "#64748B", // [5]
  "#475569", // [6]
  "#334155", // [7]
  "#1E293B", // [8]
  "#0F172A", // [9] ← brand ink
];

// ─── Paper (Clean off-white slate — page background in light mode) ────────
export const paperRamp: MantineColorsTuple = [
  "#FFFFFF", // [0]
  "#FAFAFA", // [1]
  "#F8FAFC", // [2] ← brand paper
  "#F1F5F9", // [3]
  "#E2E8F0", // [4]
  "#CBD5E1", // [5]
  "#94A3B8", // [6]
  "#64748B", // [7]
  "#475569", // [8]
  "#334155", // [9]
];

// ─── Accent (Emerald / Teal — primary financial accent) ──────────────────────
export const accentRamp: MantineColorsTuple = [
  "#F0FDF4", // [0]
  "#CCFBF1", // [1]
  "#99F6E4", // [2]
  "#5EEAD4", // [3]
  "#2DD4BF", // [4]
  "#14B8A6", // [5] ← dark primary
  "#0F766E", // [6] ← light primary
  "#0D9488", // [7]
  "#115E59", // [8]
  "#042F2E", // [9]
];

// ─── Positive (Income, under budget) ─────────────────────────────────────────
export const positiveRamp: MantineColorsTuple = [
  "#ECFDF5", // [0]
  "#D1FAE5", // [1]
  "#A7F3D0", // [2]
  "#6EE7B7", // [3]
  "#34D399", // [4]
  "#10B981", // [5] ← brand positive
  "#059669", // [6]
  "#047857", // [7]
  "#065F46", // [8]
  "#064E3B", // [9]
];

// ─── Negative (Expenses, over budget — refined Rose) ─────────────────────────
export const negativeRamp: MantineColorsTuple = [
  "#FFF1F2", // [0]
  "#FFE4E6", // [1]
  "#FECDD3", // [2]
  "#FDA4AF", // [3]
  "#FB7185", // [4]
  "#F43F5E", // [5]
  "#E11D48", // [6] ← brand negative
  "#BE123C", // [7]
  "#9F1239", // [8]
  "#881337", // [9]
];

// ─── Neutral Slate ramp ──────────────────────────────────────────────────────
export const neutralRamp: MantineColorsTuple = [
  "#F8FAFC", // [0]
  "#F1F5F9", // [1]
  "#E2E8F0", // [2]
  "#CBD5E1", // [3]
  "#94A3B8", // [4]
  "#64748B", // [5]
  "#475569", // [6]
  "#334155", // [7]
  "#1E293B", // [8] ← dark mode surface-2
  "#131C2E", // [9] ← dark mode surface
];

