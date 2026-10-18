// Shared labels/tones for issue reports (user "My reports" and the admin backoffice).

import { Bug, HelpCircle, Lightbulb, type LucideIcon } from "lucide-react";

export type IssueType = "bug" | "confusing" | "idea";
export type IssueStatus = "open" | "in_progress" | "resolved" | "closed";
export type IssuePriority = "low" | "normal" | "high" | "urgent";

export const ISSUE_TYPES: Record<IssueType, { label: string; icon: LucideIcon }> = {
  bug: { label: "Bug", icon: Bug },
  confusing: { label: "Confusing", icon: HelpCircle },
  idea: { label: "Idea", icon: Lightbulb },
};

type Tone = "info" | "warning" | "positive" | "secondary" | "destructive" | "default";

export const ISSUE_STATUSES: Record<IssueStatus, { label: string; userLabel: string; tone: Tone }> = {
  open: { label: "Open", userLabel: "Received", tone: "info" },
  in_progress: { label: "In progress", userLabel: "Being looked at", tone: "warning" },
  resolved: { label: "Resolved", userLabel: "Resolved", tone: "positive" },
  closed: { label: "Closed", userLabel: "Closed", tone: "secondary" },
};

export const ISSUE_PRIORITIES: Record<IssuePriority, { label: string; tone: Tone }> = {
  low: { label: "Low", tone: "secondary" },
  normal: { label: "Normal", tone: "default" },
  high: { label: "High", tone: "warning" },
  urgent: { label: "Urgent", tone: "destructive" },
};

export function timeAgo(iso: string | Date) {
  const d = new Date(iso);
  const secs = Math.round((Date.now() - d.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (secs < 60) return rtf.format(-secs, "second");
  if (secs < 3600) return rtf.format(-Math.round(secs / 60), "minute");
  if (secs < 86400) return rtf.format(-Math.round(secs / 3600), "hour");
  if (secs < 86400 * 30) return rtf.format(-Math.round(secs / 86400), "day");
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
