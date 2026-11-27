import type { Metadata } from "next";
import Link from "next/link";
import { MarkSeenButton } from "@/components/features/handover-forms";
import { Badge } from "@/components/ui/badge";
import { Card, Empty, PageHeader, Tabs } from "@/components/ui/page";
import { fmtAgo, fmtDateTime } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";
import { getTasks } from "@/server/queries/tasks";

export const metadata: Metadata = { title: "Thông báo" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireUser();
  const { tab = "tasks" } = await searchParams;
  const s = await snapshot();
  const tasks = await getTasks(me.role);
  const seen = s.db.users.find((u) => u.id === me.id)?.notifSeenAt ?? "";
  const feed = [...s.db.audit].filter((a) => a.userId !== me.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);
  const unread = feed.filter((a) => a.at > seen).length;
  return (
    <>
      <PageHeader title="Thông báo" subtitle="Việc đang chờ bạn và hoạt động mới của đồng nghiệp." actions={tab === "activity" && unread > 0 ? <MarkSeenButton /> : null} />
      <Tabs items={[{ label: `Cần xử lý (${tasks.length})`, href: "/app/notifications?tab=tasks", active: tab !== "activity" }, { label: `Hoạt động${unread ? ` (${unread} mới)` : ""}`, href: "/app/notifications?tab=activity", active: tab === "activity" }]} />
      {tab === "activity" ? (
        <Card>{feed.length === 0 ? <Empty title="Chưa có hoạt động nào." /> : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>{feed.map((a) => (
            <li key={a.id} style={{ display: "flex", gap: 12, fontWeight: a.at > seen ? 700 : 400 }}>
              <span className="ws-muted" style={{ minWidth: 150, fontWeight: 400 }} title={fmtDateTime(a.at)}>{fmtAgo(a.at, s.now)}</span>
              <span><b>{s.userName(a.userId)}</b>: {a.detail} <span className="ws-muted" style={{ fontWeight: 400 }}>({a.ref})</span></span>
              {a.at > seen ? <Badge tone="info">Mới</Badge> : null}
            </li>))}</ul>)}</Card>
      ) : tasks.length === 0 ? <Empty title="Không có việc nào đang chờ bạn.">Việc mới sẽ hiện ở đây và trên chuông.</Empty> : (
        <div className="stack">{tasks.map((t) => (
          <div key={t.id} className="card" style={{ padding: 12, display: "flex", gap: 12, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
            <div><Badge tone={t.tone}>{t.tag}</Badge> <strong>{t.title}</strong><div className="ws-muted">{t.detail}</div></div>
            <Link className="ws-btn" data-variant="secondary" href={t.href}>{t.cta}</Link>
          </div>))}</div>
      )}
    </>
  );
}
