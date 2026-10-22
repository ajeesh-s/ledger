import { ImageResponse } from "next/og";

export const alt = "Calm Coins — free payday-to-payday budgeting. No bank connection, no ads.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Social preview card (WhatsApp, LinkedIn, Reddit, X…), in the Calm Coins brand colours.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #4d1821 0%, #8a3044 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 148 148">
            <g transform="translate(12,12) translate(-38,-38)">
              <path d="M136.8 63.2 A52 52 0 1 0 136.8 136.8" fill="none" stroke="#e3c67f" strokeWidth="20" strokeLinecap="round" />
              <path
                d="M100 76 a24 24 0 1 0 0.001 0 Z M100 82.25 a17.75 17.75 0 1 0 0.001 0 Z M100 84.75 a15.25 15.25 0 1 0 0.001 0 Z"
                fill="#e3c67f"
                fillRule="evenodd"
              />
            </g>
          </svg>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>Calm Coins</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 70, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, maxWidth: 950 }}>
            Know what&apos;s safe to spend until payday.
          </div>
          <div style={{ fontSize: 32, color: "rgba(255,255,255,0.8)", maxWidth: 950 }}>
            Free budgeting from one payday to the next — no bank connection, no ads, no data selling.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["Free forever", "Budget envelopes", "Debt payoff plan", "Bank statement import"].map((t) => (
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
    { ...size }
  );
}
