import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Empty, PageHeader } from "@/components/ui/page";
import { requireUser } from "@/server/auth/current-user";
import { getTasks } from "@/server/queries/tasks";

export const metadata: Metadata = { title: "Việc cần xử lý" };

export default async function TasksPage() {
  const user = await requireUser();
  const tasks = await getTasks(user.role);
  return (
    <>
      <PageHeader title="Việc cần xử lý" subtitle="Sắp theo mức khẩn: đỏ trước, rồi vàng, rồi xanh." />
      {tasks.length === 0 ? <Empty title="Không có việc nào đang chờ bạn.">Việc mới sẽ hiện ở đây khi có phiếu chờ duyệt, hàng hết hạn hoặc đơn trễ giao.</Empty> : (
        <section className="card"><ul className="todo">{tasks.map((t) => (
          <li key={t.id}><Badge tone={t.tone}>{t.tag}</Badge><div className="t"><b>{t.title}</b><span>{t.detail}</span></div>
            <Link className="ws-btn" data-variant={t.tone === "warning" ? "secondary" : undefined} href={t.href}>{t.cta}</Link></li>))}</ul></section>
      )}
    </>
  );
}
