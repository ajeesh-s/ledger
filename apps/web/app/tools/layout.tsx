import Link from "next/link";
import { Logo } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";

/** Public layout for the free tools (no sign-in, outside the app shell). */
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-5">
            <Link href="/" aria-label="Calm Coins home" className="shrink-0">
              <Logo />
            </Link>
            <Link href="/tools" className="hidden text-[13px] font-medium text-fg-2 transition-colors hover:text-fg sm:inline">
              Free tools
            </Link>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle compact />
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Start free</Link>
            </Button>
          </div>
        </div>
      </header>

      {children}

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-8 text-[13px] text-fg-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Calm Coins. Free, payday-to-payday budgeting.</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/tools" className="py-1 hover:text-fg">
              Free tools
            </Link>
            <Link href="/tools/debt-payoff-calculator" className="py-1 hover:text-fg">
              Debt payoff calculator
            </Link>
            <Link href="/tools/safe-to-spend-calculator" className="py-1 hover:text-fg">
              Safe-to-spend calculator
            </Link>
            <Link href="/signup" className="py-1 hover:text-fg">
              Create account
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
