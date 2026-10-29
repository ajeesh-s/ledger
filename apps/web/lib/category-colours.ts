/**
 * Curated category colours. Mid-tone hues: the avatar tints them against the surface and mixes the
 * glyph with the foreground token, so each reads well (≥4.2:1 glyph contrast) in light and dark themes.
 */
export const CATEGORY_COLOURS: readonly { hex: string; name: string }[] = [
  { hex: "#8A3044", name: "Burgundy" },
  { hex: "#E11D48", name: "Rose" },
  { hex: "#DC2626", name: "Red" },
  { hex: "#F97316", name: "Orange" },
  { hex: "#F59E0B", name: "Amber" },
  { hex: "#C9A24D", name: "Gold" },
  { hex: "#84CC16", name: "Lime" },
  { hex: "#22C55E", name: "Green" },
  { hex: "#10B981", name: "Emerald" },
  { hex: "#14B8A6", name: "Teal" },
  { hex: "#06B6D4", name: "Cyan" },
  { hex: "#0EA5E9", name: "Sky" },
  { hex: "#3B82F6", name: "Blue" },
  { hex: "#6366F1", name: "Indigo" },
  { hex: "#8B5CF6", name: "Violet" },
  { hex: "#A855F7", name: "Purple" },
  { hex: "#D946EF", name: "Fuchsia" },
  { hex: "#EC4899", name: "Pink" },
  { hex: "#B7791F", name: "Ochre" },
  { hex: "#78716C", name: "Stone" },
  { hex: "#64748B", name: "Slate" },
];

export const DEFAULT_CATEGORY_COLOUR = "#10B981";

export const HEX_COLOUR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function colourName(hex: string): string {
  return CATEGORY_COLOURS.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? `Custom ${hex.toUpperCase()}`;
}
