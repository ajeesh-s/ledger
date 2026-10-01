// packages/ui/src/theme/theme.ts
// Complete custom Mantine theme. Zero default Mantine aesthetics remain.
// Import this in both apps/web and apps/admin via packages/ui.

import { createTheme, type MantineThemeOverride } from "@mantine/core";
import {
  inkRamp,
  paperRamp,
  accentRamp,
  positiveRamp,
  negativeRamp,
  neutralRamp,
} from "./colors";

export const ledgerTheme: MantineThemeOverride = createTheme({
  // ─── Color Scheme ────────────────────────────────────────────────────────
  // Dark mode uses [data-mantine-color-scheme="dark"] selector.
  // Warm near-black canvas in dark — not pure #000.

  colors: {
    ink: inkRamp,
    paper: paperRamp,
    accent: accentRamp,
    positive: positiveRamp,
    negative: negativeRamp,
    neutral: neutralRamp,
  },

  // Primary color drives default Mantine component fills.
  // Set to accent; use sparingly.
  primaryColor: "accent",
  primaryShade: { light: 6, dark: 5 },

  // ─── Typography ─────────────────────────────────────────────────────────
  // Fonts are loaded via next/font in apps/web/app/layout.tsx and injected
  // as CSS variables: --font-geist-sans and --font-geist-mono.
  // Mantine references them here.
  fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
  fontFamilyMonospace: "var(--font-geist-mono), ui-monospace, monospace",

  // Type scale: 11 / 13 / 15 / 18 / 24 / 44px
  // Mantine uses rem-based scale internally. 16px = 1rem base.
  fontSizes: {
    xs: "0.6875rem",  // 11px
    sm: "0.8125rem",  // 13px
    md: "0.9375rem",  // 15px
    lg: "1.125rem",   // 18px
    xl: "1.5rem",     // 24px
    // "display" is custom — use via CSS: font-size: var(--fs-display)
  },

  // Line heights: editorial, generous vertical rhythm
  lineHeights: {
    xs: "1.5",
    sm: "1.5",
    md: "1.6",
    lg: "1.5",
    xl: "1.3",
  },

  // Weight: 400 and 500 only. Never 600 or 700.
  // fontWeight is not a theme field — we enforce in CSS Modules.

  // ─── Spacing (4px grid) ─────────────────────────────────────────────────
  spacing: {
    "2":  "0.125rem",  // 2px
    xs:   "0.25rem",   // 4px
    sm:   "0.5rem",    // 8px
    md:   "0.75rem",   // 12px
    lg:   "1rem",      // 16px
    xl:   "1.5rem",    // 24px
    "2xl":"2rem",      // 32px
    "3xl":"3rem",      // 48px
  },

  // ─── Border Radius ───────────────────────────────────────────────────────
  // 6px for controls, 10px for cards. No pills except status chips.
  radius: {
    xs: "0.25rem",   // 4px — tight
    sm: "0.375rem",  // 6px — controls, inputs, buttons
    md: "0.625rem",  // 10px — cards, panels
    lg: "0.75rem",   // 12px — (reserved, used rarely)
    xl: "1rem",      // 16px — status chips only
  },

  defaultRadius: "sm",

  // ─── Shadows ─────────────────────────────────────────────────────────────
  // No drop shadows except focus rings.
  // All shadow values set to "none" — override in CSS Module if needed.
  shadows: {
    xs: "none",
    sm: "none",
    md: "none",
    lg: "none",
    xl: "none",
  },

  // ─── Focus Ring ──────────────────────────────────────────────────────────
  // The one exception: focus rings use a 2px solid accent shadow.
  focusRing: "auto",

  // ─── Breakpoints ────────────────────────────────────────────────────────
  breakpoints: {
    xs: "23.5em",  // 376px — small phone
    sm: "40em",    // 640px — large phone / small tablet
    md: "52em",    // 832px — tablet
    lg: "72em",    // 1152px — laptop
    xl: "90em",    // 1440px — desktop
  },

  // ─── Component Overrides ─────────────────────────────────────────────────
  // Override Mantine component defaults to match the design system.

  components: {
    // Buttons: 500 weight, sm radius, no uppercase
    Button: {
      defaultProps: {
        radius: "sm",
        variant: "filled",
      },
      styles: {
        root: {
          fontWeight: 500,
          letterSpacing: "0",
          textTransform: "none",
          // No shadow
          boxShadow: "none",
        },
      },
    },

    // Input: hairline border, no shadow
    TextInput: {
      defaultProps: { radius: "sm" },
      styles: {
        input: {
          borderWidth: "1px",
          boxShadow: "none",
          "&:focus": {
            outline: "2px solid var(--mantine-color-accent-6)",
            outlineOffset: "2px",
          },
        },
      },
    },

    NumberInput: {
      defaultProps: { radius: "sm" },
      styles: {
        input: {
          fontFamily: "var(--font-geist-mono)",
          fontVariantNumeric: "tabular-nums",
          borderWidth: "1px",
          boxShadow: "none",
        },
      },
    },

    // Cards: 10px radius, hairline border, no shadow
    Card: {
      defaultProps: { radius: "md", withBorder: true },
      styles: {
        root: {
          boxShadow: "none",
          borderWidth: "1px",
        },
      },
    },

    Paper: {
      defaultProps: { radius: "md" },
      styles: {
        root: { boxShadow: "none" },
      },
    },

    // Select and other pickers
    Select: {
      defaultProps: { radius: "sm" },
    },

    // Avoid Mantine default badge pills unless in status-chip context
    Badge: {
      defaultProps: {
        radius: "sm",
        variant: "light",
      },
      styles: {
        root: {
          fontWeight: 500,
          fontSize: "0.6875rem", // 11px
          textTransform: "none",
          letterSpacing: "0",
        },
      },
    },

    // Modal
    Modal: {
      defaultProps: { radius: "md" },
      styles: {
        content: { boxShadow: "none" },
      },
    },

    // Tabs: sentence case, no uppercase
    Tabs: {
      styles: {
        tab: {
          fontWeight: 500,
          fontSize: "0.8125rem",
          textTransform: "none",
        },
      },
    },

    // Table: editorial, not zebra striped by default
    Table: {
      defaultProps: { verticalSpacing: "sm" },
      styles: {
        th: {
          fontWeight: 500,
          fontSize: "0.6875rem", // 11px labels
          textTransform: "none",
          letterSpacing: "0.04em",
        },
      },
    },

    // Notifications: no shadow, sm radius
    Notification: {
      defaultProps: { radius: "sm" },
      styles: {
        root: { boxShadow: "none" },
      },
    },
  },

  // ─── Other ───────────────────────────────────────────────────────────────
  cursorType: "pointer",

  // Maps theme semantic roles to our color ramp
  other: {
    // Used in CSS Modules via var(--mantine-other-*)
    inkColor:      "#0F172A",
    paperColor:    "#F8FAFC",
    surfaceColor:  "#FFFFFF",
    accentColor:   "#0F766E",
    positiveColor: "#059669",
    negativeColor: "#E11D48",
  },
});

