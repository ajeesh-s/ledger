"use client";

import React from "react";
import { Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import { parseAvatarKey } from "@/lib/category-icon-keys";
import { useLucideIcon } from "@/lib/category-icon-loader";

export type CategoryAvatarVariant = "tile" | "soft" | "solid" | "glyph";

export interface CategoryAvatarProps {
  /** "Icon<LucideName>", "emoji:<emoji>" or a legacy key. Unknown keys show a tag. */
  iconKey?: string | null | undefined;
  /** Category colour (hex or any CSS colour). Missing → neutral. */
  colour?: string | null | undefined;
  /** Pixel size (20–64 look best). */
  size?: number | string;
  /** Legacy: "xl" = circle, "xs" = tight corners. Prefer `shape`. */
  radius?: number | string;
  shape?: "rounded" | "circle";
  /**
   * tile  — soft gradient tile with a fine ring (default; lists, cards)
   * soft  — flat tint, no ring (dense rows, chips)
   * solid — filled with the colour, light glyph (selected states, hero)
   * glyph — no tile, just the coloured glyph (inline next to text)
   */
  variant?: CategoryAvatarVariant;
  /** Accessible name. Without it the avatar is decorative (aria-hidden). */
  label?: string | undefined;
  className?: string | undefined;
}

/** Colour-emoji font stack so emoji look the same everywhere (and never fall back to text glyphs). */
export const EMOJI_FONT_STACK =
  '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla","Segoe UI Symbol",sans-serif';

const NEUTRAL = "var(--fg-3)";

/**
 * Theme-aware colours for a category tint. Mixing with --fg makes the glyph a deeper shade on light
 * surfaces and a lighter one on dark surfaces, keeping ≥4.5:1 contrast on the tile in both themes.
 */
export function categoryTones(colour: string | null | undefined) {
  const c = colour && colour.trim() ? colour : NEUTRAL;
  return {
    base: c,
    glyph: `color-mix(in oklab, ${c} 52%, var(--fg))`,
    tileFrom: `color-mix(in oklab, ${c} 9%, var(--surface))`,
    tileTo: `color-mix(in oklab, ${c} 22%, var(--surface))`,
    soft: `color-mix(in oklab, ${c} 15%, var(--surface))`,
    ring: `color-mix(in oklab, ${c} 24%, transparent)`,
  };
}

function cornerRadius(size: number, radius: CategoryAvatarProps["radius"], shape: CategoryAvatarProps["shape"]) {
  if (shape === "circle" || radius === "xl") return "50%";
  if (typeof radius === "number") return radius;
  if (radius === "xs") return Math.round(size * 0.2);
  return Math.round(size * 0.3);
}

export function CategoryAvatar({
  iconKey,
  colour,
  size = 32,
  radius,
  shape = "rounded",
  variant = "tile",
  label,
  className,
}: CategoryAvatarProps) {
  const px = typeof size === "number" ? size : Number.parseInt(String(size), 10) || 32;
  const parsed = parseAvatarKey(iconKey);
  const tones = categoryTones(colour);
  const glyphOnly = variant === "glyph";

  const style: React.CSSProperties = {
    width: px,
    height: px,
    borderRadius: cornerRadius(px, radius, shape),
    color: variant === "solid" ? "var(--on-category, #fff)" : tones.glyph,
  };
  if (variant === "tile") {
    style.backgroundImage = `linear-gradient(145deg, ${tones.tileFrom}, ${tones.tileTo})`;
    style.boxShadow = `inset 0 0 0 1px ${tones.ring}, inset 0 1px 0 0 var(--avatar-highlight)`;
  } else if (variant === "soft") {
    style.backgroundColor = tones.soft;
  } else if (variant === "solid") {
    style.backgroundImage = `linear-gradient(145deg, color-mix(in oklab, ${tones.base} 82%, #fff), color-mix(in oklab, ${tones.base} 90%, #000))`;
    style.boxShadow = `inset 0 1px 0 0 rgb(255 255 255 / 0.25), 0 1px 2px color-mix(in oklab, ${tones.base} 35%, transparent)`;
  }

  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-avatar={parsed.kind}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden",
        // A soft top highlight that reads as light on a tile in both themes.
        "[--avatar-highlight:rgb(255_255_255/0.65)] dark:[--avatar-highlight:rgb(255_255_255/0.06)]",
        className
      )}
      style={style}
    >
      {parsed.kind === "emoji" ? (
        <span
          className="block text-center leading-none"
          style={{
            fontFamily: EMOJI_FONT_STACK,
            fontSize: Math.round(px * (glyphOnly ? 0.8 : 0.56)),
            // Colour emoji sit slightly high in most fonts; nudge to the optical centre.
            transform: "translateY(0.04em)",
          }}
        >
          {parsed.emoji}
        </span>
      ) : (
        <AvatarGlyph name={parsed.name} px={glyphOnly ? px * 1.4 : px} />
      )}
    </span>
  );
}

function AvatarGlyph({ name, px }: { name: string; px: number }) {
  const Icon = useLucideIcon(name);
  const iconSize = Math.max(12, Math.round(px * 0.5));
  const strokeWidth = px >= 44 ? 1.75 : px <= 22 ? 2.25 : 2;
  // Still loading: keep the tile, no glyph, so nothing shifts when it arrives.
  if (Icon === undefined) return <span aria-hidden style={{ width: iconSize, height: iconSize }} />;
  return React.createElement(Icon ?? Tag, { size: iconSize, strokeWidth, "aria-hidden": true });
}
