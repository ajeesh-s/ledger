// apps/api/src/email/email.ts — Transactional email (same approach as the MockPrepAI project).
//
// Providers:
//   console — prints the email (and its links) to the API log. Default in development.
//   brevo   — Brevo transactional API over HTTPS (port 443). Used whenever BREVO_API_KEY is set,
//             because many VPS hosts (Hostinger, DigitalOcean…) block outbound SMTP ports.
//
// Env: EMAIL_PROVIDER (console | brevo), BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME.

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

/** Emails "sent" while running tests, so tests can read verification links. */
export const testOutbox: EmailMessage[] = [];

export function emailProvider(): "console" | "brevo" | "test" {
  if (process.env["VITEST"]) return "test";
  const configured = (process.env["EMAIL_PROVIDER"] ?? "").trim().toLowerCase();
  if (configured === "console") return "console";
  // Brevo needs a key; without one we fall back to printing emails rather than failing every send.
  if ((process.env["BREVO_API_KEY"] ?? "").trim()) return "brevo";
  return "console";
}

/**
 * Whether new accounts must confirm their email before signing in.
 * Always in development/tests (links are printed to the log); in production only when emails can
 * actually be delivered — otherwise new users could never sign in.
 */
export function emailVerificationRequired(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  return emailProvider() === "brevo";
}

const sender = () => ({
  email: (process.env["EMAIL_FROM"] || "noreply@calmcoins.com").trim(),
  name: (process.env["EMAIL_FROM_NAME"] || "Calm Coins").trim(),
});

export async function sendEmail(message: EmailMessage): Promise<void> {
  const provider = emailProvider();

  if (provider === "test") {
    testOutbox.push(message);
    return;
  }

  if (provider === "console") {
    const links = [...message.text.matchAll(/https?:\/\/\S+/g)].map((m) => m[0]);
    console.log(
      `\n📧  Email (console mode — not sent)\n   To: ${message.to}\n   Subject: ${message.subject}\n${links
        .map((l) => `   Link: ${l}`)
        .join("\n")}\n`
    );
    return;
  }

  const apiKey = (process.env["BREVO_API_KEY"] ?? "").trim();
  if (!apiKey) throw new Error("EMAIL_PROVIDER is brevo but BREVO_API_KEY is not set.");

  const res = await fetch(BREVO_ENDPOINT, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json", "api-key": apiKey },
    body: JSON.stringify({
      sender: sender(),
      to: [{ email: message.to.trim() }],
      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    // Brevo explains the problem in the body (e.g. unverified sender address).
    const body = await res.text().catch(() => "");
    throw new Error(`Brevo API error (${res.status}): ${body.slice(0, 500)}`);
  }
}

/** Logs startup info so a misconfigured production email setup is obvious in the logs. */
export function logEmailConfig() {
  const provider = emailProvider();
  if (provider === "test") return;
  if (provider === "console" && process.env.NODE_ENV === "production") {
    console.warn(
      "⚠️  No BREVO_API_KEY — emails are only printed to this log, so sign-up email verification is OFF " +
        "(new users can sign in without confirming). Set BREVO_API_KEY and EMAIL_FROM (a sender verified in Brevo) to turn it on."
    );
  } else {
    console.log(`📧 Email provider: ${provider} (from ${sender().email})`);
  }
}
