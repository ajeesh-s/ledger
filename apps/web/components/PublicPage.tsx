import Link from "next/link";
import { Logo } from "@/components/ui/kit";
import { ThemeToggle } from "@/components/ThemeToggle";

/** Simple shell for public text pages (privacy, terms): header, readable column, footer links. */
export function PublicPage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="Calm Coins home">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link href="/signup" className="rounded-xl bg-primary px-3 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover">
              Get started
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {updated && <p className="mt-2 text-sm text-fg-3">Last updated {updated}</p>}
        <div className="prose-calm mt-8 space-y-6 text-[15px] leading-relaxed text-fg-2 [&_a]:font-medium [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-fg [&_ul]:space-y-1.5">
          {children}
        </div>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-5 gap-y-2 px-4 py-6 text-[13px] text-fg-3 sm:px-6">
          <Link href="/" className="hover:text-fg">Home</Link>
          <Link href="/privacy" className="hover:text-fg">Privacy</Link>
          <Link href="/terms" className="hover:text-fg">Terms</Link>
          <Link href="/donate" className="hover:text-fg">Donate</Link>
        </div>
      </footer>
    </div>
  );
}

export const CONTACT_EMAIL = process.env["NEXT_PUBLIC_CONTACT_EMAIL"] || "support@calmcoins.com";
