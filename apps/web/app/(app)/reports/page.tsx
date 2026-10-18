"use client";

import { useCallback, useEffect, useState } from "react";
import { Bug, MessageSquareReply } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ISSUE_STATUSES, ISSUE_TYPES, timeAgo, type IssueStatus, type IssueType } from "@/lib/issues";
import { ISSUE_REPORTED_EVENT } from "@/components/ReportIssueDialog";
import { OPEN_REPORT_EVENT } from "@/components/AppShellNavigation";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/kit";

interface MyIssue {
  id: string;
  type: IssueType;
  title: string;
  description: string;
  pagePath: string | null;
  status: IssueStatus;
  adminNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function MyReportsPage() {
  const [issues, setIssues] = useState<MyIssue[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetchApi<{ data: MyIssue[] }>("/v1/issues/mine");
      setIssues(res.data ?? []);
    } catch (err: any) {
      toast.error("Couldn't load your reports", err?.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = () => void load();
    window.addEventListener(ISSUE_REPORTED_EVENT, refresh);
    return () => window.removeEventListener(ISSUE_REPORTED_EVENT, refresh);
  }, [load]);

  const report = () => window.dispatchEvent(new CustomEvent(OPEN_REPORT_EVENT));

  return (
    <div className="space-y-6 lg:space-y-8">
      <PageHeader
        title="My reports"
        description="Problems and ideas you've sent us, and what's happening with them."
        actions={
          <Button onClick={report}>
            <Bug /> Report a problem
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-card" />
          ))}
        </div>
      ) : issues.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bug}
            title="No reports yet"
            description="If something looks wrong or confusing, tell us — we read every report."
            action={<Button onClick={report}>Report a problem</Button>}
          />
        </Card>
      ) : (
        <ul className="stagger space-y-3">
          {issues.map((i) => {
            const T = ISSUE_TYPES[i.type] ?? ISSUE_TYPES.bug;
            const S = ISSUE_STATUSES[i.status] ?? ISSUE_STATUSES.open;
            const Icon = T.icon;
            return (
              <li key={i.id}>
                <Card className="space-y-3 p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-fg-2">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-semibold text-fg">{i.title}</h2>
                        <Badge variant={S.tone}>{S.userLabel}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-fg-3">
                        {T.label} · sent {timeAgo(i.createdAt)}
                        {i.pagePath ? ` · on ${i.pagePath}` : ""}
                      </p>
                    </div>
                  </div>
                  <p className="line-clamp-3 whitespace-pre-wrap text-sm text-fg-2">{i.description}</p>
                  {i.adminNote && (
                    <div
                      className={cn(
                        "rounded-xl border p-3 text-sm",
                        i.status === "resolved" ? "border-positive/25 bg-positive-subtle" : "border-line bg-surface-2/60"
                      )}
                    >
                      <p className="flex items-center gap-1.5 text-xs font-medium text-fg-2">
                        <MessageSquareReply className="size-3.5" /> Reply from Calm Coins · {timeAgo(i.updatedAt)}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-fg">{i.adminNote}</p>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
