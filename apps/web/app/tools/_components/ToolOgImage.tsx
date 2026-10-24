// Link-preview card (1200×630) for a calculator result, in the same look as app/opengraph-image.tsx.
// Used by the tools' og/route.tsx handlers.

import { ImageResponse } from "next/og";
import type { OgSummary } from "../_lib/og-summary";

export const OG_SIZE = { width: 1200, height: 630 };

type Card = Pick<OgSummary, "eyebrow" | "headline" | "sub" | "chips">;

export function toolOgImage(card: Card, { maxAge, sMaxAge }: { maxAge: number; sMaxAge: number }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: "linear-gradient(135deg, #4d1821 0%, #8a3044 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <svg width="60" height="60" viewBox="0 0 148 148">
              <g transform="translate(12,12) translate(-38,-38)">
                <path d="M136.8 63.2 A52 52 0 1 0 136.8 136.8" fill="none" stroke="#e3c67f" strokeWidth="20" strokeLinecap="round" />
                <path
                  d="M100 76 a24 24 0 1 0 0.001 0 Z M100 82.25 a17.75 17.75 0 1 0 0.001 0 Z M100 84.75 a15.25 15.25 0 1 0 0.001 0 Z"
                  fill="#e3c67f"
                  fillRule="evenodd"
                />
              </g>
            </svg>
            <div style={{ fontSize: 38, fontWeight: 700, letterSpacing: -1 }}>Calm Coins</div>
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#e3c67f" }}>calmcoins.com/tools</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: "#e3c67f", textTransform: "uppercase", letterSpacing: 2 }}>
            {card.eyebrow}
          </div>
          <div style={{ display: "flex", fontSize: 88, fontWeight: 700, lineHeight: 1.02, letterSpacing: -3, maxWidth: 1040 }}>
            {card.headline}
          </div>
          <div style={{ display: "flex", fontSize: 36, color: "rgba(255,255,255,0.85)", maxWidth: 1040 }}>{card.sub}</div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {card.chips.map((t) => (
            <div
              key={t}
              style={{
                display: "flex",
                padding: "10px 20px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.2)",
                fontSize: 24,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      headers: {
        "Cache-Control": `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=${sMaxAge * 7}`,
      },
    }
  );
}
