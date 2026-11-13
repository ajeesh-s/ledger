import { ImageResponse } from "next/og";

export const alt =
  "Calm Coins — free money helper. Find where your money leaks and know what's safe to spend until payday. Free, no bank login, not crypto.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const GOLD = "#e3c67f";

const leaks: [string, string][] = [
  ["Takeaways up 42%", "+€64"],
  ["Small buys under €5", "€46"],
  ["Fees and card interest", "€19"],
  ["Subscriptions", "€19/mo"],
];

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
          padding: "64px 72px",
          background: "linear-gradient(135deg, #4d1821 0%, #8a3044 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width="56" height="56" viewBox="0 0 148 148">
              <g transform="translate(12,12) translate(-38,-38)">
                <path d="M136.8 63.2 A52 52 0 1 0 136.8 136.8" fill="none" stroke={GOLD} strokeWidth="20" strokeLinecap="round" />
                <path
                  d="M100 76 a24 24 0 1 0 0.001 0 Z M100 82.25 a17.75 17.75 0 1 0 0.001 0 Z M100 84.75 a15.25 15.25 0 1 0 0.001 0 Z"
                  fill={GOLD}
                  fillRule="evenodd"
                />
              </g>
            </svg>
            <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: -1 }}>Calm Coins</div>
          </div>
          <div style={{ fontSize: 24, color: "rgba(255,255,255,0.75)" }}>Your free money helper</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20, width: 640 }}>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 66, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
              <span>Find where your money leaks.</span>
              <span style={{ color: GOLD }}>Keep more of it.</span>
            </div>
            <div style={{ fontSize: 28, lineHeight: 1.3, color: "rgba(255,255,255,0.82)" }}>
              See where your money goes and what&apos;s safe to spend until payday.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 360,
              padding: "24px 26px",
              borderRadius: 24,
              background: "rgba(255,255,255,0.09)",
              border: "1px solid rgba(255,255,255,0.18)",
            }}
          >
            <div style={{ fontSize: 20, color: "rgba(255,255,255,0.7)" }}>Money leaks found</div>
            <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1, marginTop: 4 }}>€148.60</div>
            <div style={{ display: "flex", flexDirection: "column", marginTop: 14 }}>
              {leaks.map(([label, amount]) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "10px 0",
                    borderTop: "1px solid rgba(255,255,255,0.14)",
                    fontSize: 21,
                  }}
                >
                  <span style={{ color: "rgba(255,255,255,0.88)" }}>{label}</span>
                  <span style={{ color: GOLD, fontWeight: 700 }}>{amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["Free forever", "No bank login", "Not crypto", "No ads"].map((t) => (
            <div
              key={t}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 22px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.22)",
                fontSize: 24,
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
