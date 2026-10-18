"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleDot, Clock, Inbox, Monitor, RefreshCw, Search, User } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  ISSUE_TYPES,
  timeAgo,
  type IssuePriority,
  type IssueStatus,
  type IssueType,
} from "@/lib/issues";
import { ISSUES_CHANGED_EVENT } from "@/components/AppShellNavigation";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, PageHeader, SegmentedControl, Skeleton, StatCard } from "@/components/ui/kit";

interface AdminIssue {
  id: string;
  type: IssueType;
  title: string;
  description: string;
  pagePath: string | null;
  context: Record<string, string> | null;
  status: IssueStatus;
  priority: IssuePriority;
  adminNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  reporterName: string | null;
  reporterEmail: string | null;
}

type StatusFilter = "active" | IssueStatus | "all";
const NOTE_MAX = 2000;

export default function AdminIssuesPage() {
  const [issues, setIssues] = useState<AdminIssue[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<StatusFilter>("active");
  const [type, setType] = useState<IssueType | "all">("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AdminIssue | null>(null);

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status, type });
      if (query) params.set("search", query);
      const res = await fetchApi<{ data: AdminIssue[]; meta: { counts: Record<string, number> } }>(`/v1/admin/issues?${params}`);
      setIssues(res.data ?? []);
      setCounts(res.meta?.counts ?? {});
    } catch (err: any) {
      toast.error("Couldn't load reported issues", err?.message);
    } finally {
      setLoading(false);
    }
  }, [status, type, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const total = useMemo(() => Object.values(counts).reduce((a, b) => a + b, 0), [counts]);

  const onSaved = (updated: AdminIssue) => {
    setSelected(null);
    window.dispatchEvent(new CustomEvent(ISSUES_CHANGED_EVENT));
    toast.success("Report updated", updated.title);
    void load();
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="Reported issues"
        description="Bugs, confusing moments and ideas sent by users. Reply, prioritise and resolve them here."
        actions={
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={cn(loading && "animate-spin")} /> Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Open" icon={Inbox} tone="info" value={String(counts["open"] ?? 0)} hint="Waiting for a first look" />
        <StatCard label="In progress" icon={Clock} tone="warning" value={String(counts["in_progress"] ?? 0)} hint="Being worked on" />
        <StatCard label="Resolved" icon={CheckCircle2} tone="positive" value={String(counts["resolved"] ?? 0)} hint="Fixed or answered" />
        <StatCard label="All reports" icon={CircleDot} value={String(total)} hint={`${counts["closed"] ?? 0} closed`} />
      </div>

      <Card className="p-0 sm:p-0">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <SegmentedControl<StatusFilter>
            value={status}
            onChange={setStatus}
            layoutId="issues-status"
            size="sm"
            options={[
              { value: "active", label: `Needs attention · ${(counts["open"] ?? 0) + (counts["in_progress"] ?? 0)}` },
              { value: "open", label: "Open" },
              { value: "in_progress", label: "In progress" },
              { value: "resolved", label: "Resolved" },
              { value: "closed", label: "Closed" },
              { value: "all", label: "All" },
            ]}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <NativeSelect aria-label="Type" value={type} onChange={(e) => setType(e.target.value as IssueType | "all")} className="h-9 sm:w-40">
              <option value="all">All types</option>
              {(Object.keys(ISSUE_TYPES) as IssueType[]).map((t) => (
                <option key={t} value={t}>
                  {ISSUE_TYPES[t].label}
                </option>
              ))}
            </NativeSelect>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" />
              <Input
                aria-label="Search reports"
                placeholder="Search title, details or email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 pl-9"
              />
            </div>
          </div>
        </div>

        {loading && issues.length === 0 ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : issues.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title={status === "active" && !query ? "All caught up" : "No reports match"}
            description={status === "active" && !query ? "Nothing needs attention right now." : "Try another filter or search."}
          />
        ) : (
          <ul className="stagger divide-y divide-line">
            {issues.map((i) => {
              const T = ISSUE_TYPES[i.type] ?? ISSUE_TYPES.bug;
              const S = ISSUE_STATUSES[i.status] ?? ISSUE_STATUSES.open;
              const P = ISSUE_PRIORITIES[i.priority] ?? ISSUE_PRIORITIES.normal;
              const Icon = T.icon;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(i)}
                    className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-surface-2/60 sm:px-5"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-fg-2">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-fg">{i.title}</span>
                        <Badge variant={S.tone}>{S.label}</Badge>
                        {i.priority !== "normal" && <Badge variant={P.tone}>{P.label}</Badge>}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-fg-3">
                        {i.reporterName || "Unknown"} · {i.reporterEmail} · {timeAgo(i.createdAt)}
                        {i.pagePath ? ` · ${i.pagePath}` : ""}
                      </span>
                      <span className="mt-1 line-clamp-1 block text-[13px] text-fg-2">{i.description}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {selected && <IssueDetail issue={selected} onClose={() => setSelected(null)} onSaved={onSaved} />}
    </div>
  );
}

function IssueDetail({ issue, onClose, onSaved }: { issue: AdminIssue; onClose: () => void; onSaved: (i: AdminIssue) => void }) {
  const [status, setStatus] = useState<IssueStatus>(issue.status);
  const [priority, setPriority] = useState<IssuePriority>(issue.priority);
  const [note, setNote] = useState(issue.adminNote ?? "");
  const [noteError, setNoteError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const save = async (override?: Partial<{ status: IssueStatus }>) => {
    if (note.trim().length > NOTE_MAX) {
      setNoteError(`Keep the reply under ${NOTE_MAX} characters.`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetchApi<{ data: AdminIssue }>(`/v1/admin/issues/${issue.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: override?.status ?? status, priority, adminNote: note.trim() || null }),
      });
      onSaved({ ...issue, ...res.data });
    } catch (err: any) {
      toast.error("Couldn't update the report", err?.message);
    } finally {
      setSaving(false);
    }
  };

  const T = ISSUE_TYPES[issue.type] ?? ISSUE_TYPES.bug;
  const ctx = issue.context ?? {};
  const changed = status !== issue.status || priority !== issue.priority || (note.trim() || null) !== (issue.adminNote ?? null);

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{issue.title}</DialogTitle>
          <DialogDescription>
            {T.label} · reported {timeAgo(issue.createdAt)}
            {issue.resolvedAt ? ` · resolved ${timeAgo(issue.resolvedAt)}` : ""}
          </DialogDescription>
        </DialogHeader>

        <p className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl bg-surface-2/60 p-4 text-sm text-fg">{issue.description}</p>

        <dl className="grid gap-3 text-[13px] sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <User className="mt-0.5 size-4 text-fg-3" />
            <div>
              <dt className="text-xs text-fg-3">Reported by</dt>
              <dd className="text-fg">
                {issue.reporterName || "Unknown"} <span className="text-fg-2">· {issue.reporterEmail}</span>
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Monitor className="mt-0.5 size-4 text-fg-3" />
            <div className="min-w-0">
              <dt className="text-xs text-fg-3">Where</dt>
              <dd className="text-fg">
                {issue.pagePath || "—"}
                {ctx["viewport"] ? ` · ${ctx["viewport"]}` : ""}
                {ctx["theme"] ? ` · ${ctx["theme"]} theme` : ""}
              </dd>
              {(ctx["userAgent"] || ctx["locale"] || ctx["timezone"]) && (
                <dd className="mt-0.5 break-words text-xs text-fg-3">
                  {[ctx["locale"], ctx["timezone"], ctx["userAgent"]].filter(Boolean).join(" · ")}
                </dd>
              )}
            </div>
          </div>
        </dl>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" htmlFor="issue-status">
            <NativeSelect id="issue-status" value={status} onChange={(e) => setStatus(e.target.value as IssueStatus)}>
              {(Object.keys(ISSUE_STATUSES) as IssueStatus[]).map((s) => (
                <option key={s} value={s}>
                  {ISSUE_STATUSES[s].label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Priority" htmlFor="issue-priority">
            <NativeSelect id="issue-priority" value={priority} onChange={(e) => setPriority(e.target.value as IssuePriority)}>
              {(Object.keys(ISSUE_PRIORITIES) as IssuePriority[]).map((p) => (
                <option key={p} value={p}>
                  {ISSUE_PRIORITIES[p].label}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>

        <Field
          label="Reply to the reporter"
          htmlFor="issue-note"
          error={noteError}
          hint={`Shown to them in My reports · ${note.trim().length}/${NOTE_MAX}`}
        >
          <Textarea
            id="issue-note"
            rows={3}
            value={note}
            maxLength={NOTE_MAX}
            placeholder="e.g. Thanks! This is fixed in today's release."
            aria-invalid={!!noteError || undefined}
            onChange={(e) => {
              setNote(e.target.value);
              setNoteError(undefined);
            }}
          />
        </Field>

        <DialogFooter className="sm:justify-between">
          <div className="flex gap-2">
            {issue.status === "open" && (
              <Button variant="outline" disabled={saving} onClick={() => void save({ status: "in_progress" })}>
                <Clock /> Start working
              </Button>
            )}
            {issue.status !== "resolved" && (
              <Button variant="outline" disabled={saving} onClick={() => void save({ status: "resolved" })}>
                <CheckCircle2 /> Resolve
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving || !changed}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
