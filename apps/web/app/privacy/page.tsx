import type { Metadata } from "next";
import { CONTACT_EMAIL, PublicPage } from "@/components/PublicPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Calm Coins, a free budgeting app, handles your data: no bank login, no ads, no selling your data, and export or deletion on request.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PublicPage title="Privacy policy" updated="October 2026">
      <p>
        Calm Coins is a free budgeting app. It is not a cryptocurrency, a bank or a financial adviser, and it never holds or
        moves your money. We built it to be private by default: <strong>we never connect to your bank, we
        don&apos;t show ads, and we never sell or share your data for marketing.</strong> This page explains, in plain language, what
        we store and why.
      </p>

      <h2>What we store</h2>
      <ul>
        <li><strong>Your account:</strong> name, email address and a securely hashed password (we can&apos;t see your password).</li>
        <li><strong>What you enter:</strong> accounts, transactions, budgets, debts, subscriptions, categories and settings. If you import a bank statement, the file is read in your browser and only the rows you approve are saved.</li>
        <li><strong>Sign-in sessions:</strong> a session cookie that keeps you signed in. We don&apos;t use advertising or tracking cookies.</li>
        <li><strong>Problem reports:</strong> if you report an issue, we store your message plus the page you were on, your browser, screen size and theme. No financial data is attached.</li>
      </ul>

      <h2>How we use it</h2>
      <p>Only to run Calm Coins for you: show your budget, keep you signed in, send account emails, and fix problems. We don&apos;t sell your data or use it for advertising.</p>

      <h2>Services we use</h2>
      <ul>
        <li><strong>Email (Brevo):</strong> sends account emails such as the confirmation link. Brevo receives your email address and name.</li>
        <li><strong>Donations (PayPal):</strong> if you choose to donate, PayPal processes the payment. We never see your card details.</li>
        <li><strong>Google sign-in (optional):</strong> if you sign in with Google, Google shares your name and email address with us.</li>
        <li><strong>Analytics (optional):</strong> we may use privacy-friendly, cookie-less analytics (Umami) to count page visits and a few anonymous events, such as &ldquo;sign-up completed&rdquo;. It never includes amounts, categories, notes or other financial details.</li>
        <li><strong>Hosting:</strong> Calm Coins runs on our own server, where your data is stored.</li>
      </ul>

      <h2>Your choices and rights</h2>
      <ul>
        <li>You can view and edit your data in the app at any time.</li>
        <li>You can ask us to export or permanently delete your account and data — email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</li>
        <li>If you live in the EU/EEA or UK, you have rights under the GDPR, including access, correction, deletion and objection, and you can complain to your data protection authority.</li>
      </ul>

      <h2>Demo accounts</h2>
      <p>If you try the demo, we create a temporary account filled with sample data. It&apos;s deleted automatically within 24 hours.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a meaningful way, we&apos;ll update this page and the date above.</p>

      <h2>Contact</h2>
      <p>Questions about privacy? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </PublicPage>
  );
}
