"use client";

/**
 * "Report a problem" — lets users tell the team about bugs, confusing bits or ideas.
 * The current page and basic device details are attached (and shown to the user first).
 */

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bug, CheckCircle2, HelpCircle, Lightbulb } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { useTheme } from "@/lib/theme-context";
import { focusFirstError } from "@/lib/validation";
import { track } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/kit";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type IssueType = "bug" | "confusing" | "idea";

export const ISSUE_TYPE_LABEL: Record<IssueType, string> = {
  bug: "Something's broken",
  confusing: "Something's confusing",
  idea: "Idea",
};

/** Fired after a report is sent, so "My reports" can refresh. */
export const ISSUE_REPORTED_EVENT = "ledger:issue-reported";

const TITLE_MAX = 120;
const DESCRIPTION_MAX = 5000;

const PLACEHOLDER: Record<IssueType, { title: string; description: string }> = {
  bug: {
    title: "e.g. Budget total doesn't update after saving",
    description: "What did you do, what did you expect, and what happened instead?",
  },
  confusing: {
    title: "e.g. I don't understand 'Safe to spend'",
    description: "What were you trying to do, and what got in the way?",
  },
  idea: {
    title: "e.g. Let me split a transaction across categories",
    description: "What would you like, and how would it help you?",
  },
};

export function ReportIssueDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const [type, setType] = React.useState<IssueType>("bug");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [errors, setErrors] = React.useState<{ title?: string | undefined; description?: string | undefined }>({});
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  // Reset each time the dialog opens.
  React.useEffect(() => {
    if (open) {
      setSent(false);
      setErrors({});
    }
  }, [open]);

  const context = React.useMemo(() => {
    if (typeof window === "undefined") return null;
    return {
      userAgent: navigator.userAgent.slice(0, 400),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      theme: resolvedTheme,
      locale: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    // Recompute when reopened so the size/page are current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resolvedTheme]);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sending) return;
    const t = title.trim();
    const d = description.trim();
    const next: typeof errors = {};
    if (t.length < 3) next.title = t ? "Add a bit more to the title (at least 3 characters)." : "Add a short title.";
    else if (t.length > TITLE_MAX) next.title = `Keep the title under ${TITLE_MAX} characters.`;
    if (d.length < 10) next.description = d ? "Add a bit more detail (at least 10 characters)." : "Tell us what happened.";
    else if (d.length > DESCRIPTION_MAX) next.description = `Keep it under ${DESCRIPTION_MAX} characters.`;
    setErrors(next);
    if (Object.keys(next).length) {
      focusFirstError(next, (k) => `issue-${k}`);
      return;
    }

    setSending(true);
    try {
      await fetchApi("/v1/issues", {
        method: "POST",
        body: JSON.stringify({ type, title: t, description: d, pagePath: pathname, context }),
      });
      setSent(true);
      track("issue_reported", type);
      setTitle("");
      setDescription("");
      window.dispatchEvent(new CustomEvent(ISSUE_REPORTED_EVENT));
    } catch (err: any) {
      toast.error("Couldn't send your report", err?.message || "Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        {sent ? (
          <div className="flex flex-col items-center py-4 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-positive-subtle text-positive">
              <CheckCircle2 className="size-6" />
            </span>
            <DialogTitle className="mt-4">Thanks — we&apos;ve got it</DialogTitle>
            <DialogDescription className="mt-1 max-w-sm">
              We read every report. You can follow its status, and see our reply, in My reports.
            </DialogDescription>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button variant="outline" asChild onClick={() => onOpenChange(false)}>
                <Link href="/reports">See my reports</Link>
              </Button>
              <Button onClick={() => onOpenChange(false)}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-5">
            <DialogHeader>
              <DialogTitle>Report a problem</DialogTitle>
              <DialogDescription>Found a bug, got stuck, or have an idea? Tell us — it goes straight to the team.</DialogDescription>
            </DialogHeader>

            <SegmentedControl<IssueType>
              value={type}
              onChange={setType}
              layoutId="issue-type"
              className="w-full [&>button]:flex-1 [&>button]:justify-center"
              options={[
                { value: "bug", label: "Bug", icon: Bug },
                { value: "confusing", label: "Confusing", icon: HelpCircle },
                { value: "idea", label: "Idea", icon: Lightbulb },
              ]}
            />

            <Field label="Title" htmlFor="issue-title" error={errors.title}>
              <Input
                id="issue-title"
                value={title}
                maxLength={TITLE_MAX}
                placeholder={PLACEHOLDER[type].title}
                aria-invalid={!!errors.title || undefined}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
                }}
              />
            </Field>

            <Field
              label="Details"
              htmlFor="issue-description"
              error={errors.description}
              hint={`${description.trim().length}/${DESCRIPTION_MAX}`}
            >
              <Textarea
                id="issue-description"
                rows={5}
                value={description}
                maxLength={DESCRIPTION_MAX}
                placeholder={PLACEHOLDER[type].description}
                aria-invalid={!!errors.description || undefined}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) setErrors((p) => ({ ...p, description: undefined }));
                }}
              />
            </Field>

            <p className="rounded-xl bg-surface-2/60 p-3 text-xs text-fg-2">
              To help us reproduce it we&apos;ll also include: this page (<span className="font-medium text-fg">{pathname}</span>), your
              browser, screen size ({context?.viewport}) and theme. No financial data is attached.
            </p>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
                Cancel
              </Button>
              <Button type="submit" disabled={sending}>
                {sending ? "Sending…" : "Send report"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
