// apps/api/src/email/templates.ts — Calm Coins transactional email templates.
// Table-based, inline styles: renders consistently in Gmail, Outlook, Apple Mail and mobile clients.

import type { EmailMessage } from "./email.js";

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const BRAND = "#6A2331";
const BRAND_DARK = "#4D1821";
const GOLD = "#C9A24D";

function layout({ preview, body }: { preview: string; body: string }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>Calm Coins</title>
  <style>
    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; border-radius: 0 !important; }
      .pad { padding: 28px 22px !important; }
      .cta a { display: block !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <span style="display:none;font-size:0;max-height:0;line-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</span>
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FAF8F7;padding:36px 12px;">
    <tr>
      <td align="center">
        <table class="container" width="560" cellpadding="0" cellspacing="0" role="presentation"
               style="max-width:560px;width:100%;background-color:#FFFFFF;border:1px solid #EBE4E3;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="background-color:${BRAND_DARK};background:linear-gradient(135deg,${BRAND_DARK} 0%,#8A3044 100%);padding:28px 40px;" class="pad">
              <table cellpadding="0" cellspacing="0" role="presentation"><tr>
                <td style="width:30px;height:30px;border-radius:15px;background-color:rgba(255,255,255,0.14);text-align:center;vertical-align:middle;">
                  <span style="color:${GOLD};font-size:16px;font-weight:700;line-height:30px;">C</span>
                </td>
                <td style="padding-left:10px;color:#FFFFFF;font-size:17px;font-weight:600;letter-spacing:-0.2px;">Calm Coins</td>
              </tr></table>
            </td>
          </tr>
          <tr>
            <td class="pad" style="padding:36px 40px 28px;color:#1F1416;font-size:15px;line-height:1.6;">
              ${body}
            </td>
          </tr>
          <tr>
            <td class="pad" style="padding:20px 40px 28px;border-top:1px solid #EBE4E3;color:#8F8083;font-size:12px;line-height:1.6;">
              Calm Coins — calm, payday-anchored budgeting. Free forever, no ads, no data selling.<br />
              You received this email because this address was used to create a Calm Coins account.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function button(url: string, label: string) {
  return `<table cellpadding="0" cellspacing="0" role="presentation" class="cta" style="margin:28px 0;">
    <tr><td style="border-radius:12px;background-color:${BRAND};">
      <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 28px;color:#FFFFFF;font-size:15px;font-weight:600;text-decoration:none;border-radius:12px;">${label}</a>
    </td></tr>
  </table>`;
}

export function verificationEmail({
  to,
  name,
  url,
  expiresHours,
}: {
  to: string;
  name?: string | null | undefined;
  url: string;
  expiresHours: number;
}): EmailMessage {
  const first = (name ?? "").trim().split(/\s+/)[0] || "there";
  const body = `
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:600;color:#1F1416;">Confirm your email</h1>
    <p style="margin:0 0 12px;">Hi ${escapeHtml(first)},</p>
    <p style="margin:0;">Welcome to Calm Coins! Please confirm this is your email address so you can sign in and start budgeting from payday to payday.</p>
    ${button(url, "Confirm my email")}
    <p style="margin:0 0 12px;color:#66575A;font-size:13px;">This link works for ${expiresHours} hours. If the button doesn't work, copy this link into your browser:</p>
    <p style="margin:0 0 20px;font-size:12px;word-break:break-all;"><a href="${escapeHtml(url)}" style="color:${BRAND};">${escapeHtml(url)}</a></p>
    <p style="margin:0;color:#66575A;font-size:13px;">Didn't sign up? You can ignore this email — no account will be activated.</p>`;

  const text = [
    `Hi ${first},`,
    "",
    "Welcome to Calm Coins! Please confirm your email address to sign in:",
    url,
    "",
    `This link works for ${expiresHours} hours.`,
    "Didn't sign up? You can ignore this email — no account will be activated.",
  ].join("\n");

  return { to, subject: "Confirm your email for Calm Coins", html: layout({ preview: "Confirm your email to start using Calm Coins.", body }), text };
}
