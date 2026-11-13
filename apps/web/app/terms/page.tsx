import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, PublicPage } from "@/components/PublicPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The simple terms for using Calm Coins, a free budgeting app.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PublicPage title="Terms of use" updated="October 2026">
      <p>Thanks for using Calm Coins. By creating an account or using the app, you agree to these terms. We&apos;ve kept them short and plain.</p>

      <h2>The service</h2>
      <ul>
        <li>Calm Coins is a free budgeting app. It is not a cryptocurrency, a bank or a financial adviser, and it never holds or moves your money.</li>
        <li>Calm Coins is free. There are no paid plans and nothing is locked behind a payment.</li>
        <li>We may add, change or remove features over time.</li>
        <li>Calm Coins is a tool to help you organise your own money. It is <strong>not financial, tax or legal advice</strong>. Calculations such as &ldquo;safe to spend&rdquo; and debt payoff estimates depend on the information you enter and are estimates.</li>
      </ul>

      <h2>Your account</h2>
      <ul>
        <li>Use a real email address you control and keep your password safe.</li>
        <li>You&apos;re responsible for the information you enter and for activity on your account.</li>
        <li>Don&apos;t misuse the service: no attempts to break, overload or access other people&apos;s data, and no unlawful use.</li>
      </ul>

      <h2>Your data</h2>
      <p>
        Your data is yours. See our <Link href="/privacy">privacy policy</Link> for what we store and how to export or delete it.
      </p>

      <h2>Donations</h2>
      <p>Donations are voluntary gifts to support the project. They don&apos;t buy any features, and they&apos;re handled by PayPal.</p>

      <h2>Availability and liability</h2>
      <p>
        We work hard to keep Calm Coins running and your data safe, but the service is provided &ldquo;as is&rdquo;, without guarantees of
        uninterrupted availability. To the extent the law allows, we&apos;re not liable for indirect losses or for decisions you make
        based on the app. Nothing in these terms limits rights you have under consumer law.
      </p>

      <h2>Closing your account</h2>
      <p>You can stop using Calm Coins at any time and ask us to delete your account. We may suspend accounts that misuse the service.</p>

      <h2>Contact</h2>
      <p>Questions? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </PublicPage>
  );
}
