import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Empty, PageHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtDate, fmtNum } from "@/lib/format";
import { ISSUE_STATUS, SO_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Xuất kho" };

export default async function OutboundPage({ searchParams }: { searchParams: Promise<{ tab?: string; filter?: string; q?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const { tab = "issues", filter = "all" } = sp;
  const s = await snapshot();
  const open = (st: string) => st === "picking" || st === "packed";
  const issues = [...s.db.issues].sort((a, b) => b.no.localeCompare(a.no)).filter((i) =>
    filter === "all" || (filter === "short" && i.lines.some((l) => l.short > 0) && open(i.status)) || (filter === "late" && i.dueDate < s.today && open(i.status))
    || (filter === "picking" && i.status === "picking") || (filter === "done" && i.status === "delivered"));
  const orders = [...s.db.salesOrders].sort((a, b) => b.no.localeCompare(a.no));
  const q = (sp.q ?? "").trim().toLowerCase();
  const match = (f: string) => s.db.issues.filter((i) => f === "all" || (f === "short" && i.lines.some((l) => l.short > 0) && open(i.status)) || (f === "late" && i.dueDate < s.today && open(i.status)) || (f === "picking" && i.status === "picking") || (f === "packed" && i.status === "packed") || (f === "done" && i.status === "delivered")).length;
  const chip = (k: string, label: string) => <Link key={k} className="chip" aria-pressed={filter === k} href={`/app/outbound?${new URLSearchParams({ tab: "issues", filter: k, q: sp.q ?? "" }).toString()}`}>{label}{k === "all" ? "" : ` (${match(k)})`}</Link>;
  return (
    <>
      <PageHeader title="Xuất kho" subtitle="Phiếu xuất sinh ra khi xác nhận đơn bán. Hàng được giữ khi xác nhận và lấy theo hạn dùng gần nhất."
        actions={can(user.role, "issue.create") ? <LinkButton href="/app/outbound/so/new">Tạo đơn bán</LinkButton> : null} />
      <div className="toolbar" role="group" aria-label="Các bước xuất kho">
        <Link className="chip" aria-pressed={tab === "orders"} href="/app/outbound?tab=orders">Đơn bán ({orders.length})</Link>
        <Link className="chip" aria-pressed={tab !== "orders"} href="/app/outbound?tab=issues">Phiếu xuất ({s.db.issues.length})</Link>
        <Link className="chip" href="/app/outbound/waves">Soạn hàng ({s.db.waves.length})</Link>
        <Link className="chip" href="/app/outbound/trips">Giao hàng ({s.db.trips.length})</Link>
        <Link className="chip" href="/app/outbound/returns">Khách trả hàng ({s.db.returns.length})</Link>
      </div>
      {tab === "orders" ? (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Số đơn</th><th>Khách hàng</th><th>Giao dự kiến</th><th>Trạng thái</th><th>Phiếu xuất</th></tr></thead>
          <tbody>{orders.map((o) => { const st = SO_STATUS[o.status]; const is = s.db.issues.find((i) => i.id === o.issueId); return (
            <tr key={o.id}><td>{o.no}</td><td>{s.customerName(o.customerId)}</td><td>{fmtDate(o.dueDate)}</td><td><Badge tone={st.tone}>{st.label}</Badge></td>
              <td>{is ? <Link className="link" href={`/app/outbound/issues/${is.id}`}>{is.no}</Link> : "—"}</td></tr>); })}</tbody></table></div>
      ) : (
        <>
          <form className="toolbar" role="search" action="/app/outbound">
            <input type="hidden" name="tab" value="issues" /><input type="hidden" name="filter" value={filter} />
            <label style={{ flex: "1 1 260px", maxWidth: 340 }}><span className="sr-only">Tìm số phiếu hoặc khách hàng</span><input className="input" name="q" defaultValue={sp.q ?? ""} placeholder="Tìm số phiếu hoặc khách hàng" /></label>
            {chip("all", "Tất cả")}{chip("short", "Thiếu hàng")}{chip("late", "Quá hạn giao")}{chip("picking", "Đang soạn")}{chip("packed", "Đã đóng gói")}{chip("done", "Đã giao")}
          </form>
          {issues.filter((i) => !q || `${i.no} ${s.customerName(i.customerId)}`.toLowerCase().includes(q)).length === 0 ? <Empty title="Không có phiếu xuất khớp bộ lọc.">Thử chọn bộ lọc khác.</Empty> : (
            <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Số phiếu</th><th>Khách hàng</th><th>Đơn bán</th><th>Giao dự kiến</th><th>Tiến độ</th><th>Trạng thái</th></tr></thead>
              <tbody>{issues.filter((i) => !q || `${i.no} ${s.customerName(i.customerId)}`.toLowerCase().includes(q)).map((i) => {
                const st = ISSUE_STATUS[i.status]; const short = i.lines.reduce((t, l) => t + l.short, 0);
                const late = open(i.status) && i.dueDate < s.today;
                const so = s.db.salesOrders.find((x) => x.id === i.soId);
                return (<tr key={i.id}><td><Link className="link" href={`/app/outbound/issues/${i.id}`}>{i.no}</Link></td><td>{s.customerName(i.customerId)}</td><td>{so?.no ?? "—"}</td>
                  <td>{fmtDate(i.dueDate)} {late ? <Badge tone="danger">Trễ</Badge> : null}</td>
                  <td>{i.status === "delivered" ? "Đã giao" : i.status === "packed" ? "Đã đóng gói" : short > 0 ? <Badge tone="danger">{`Thiếu hàng ${fmtNum(short)}`}</Badge> : `Soạn ${i.lines.length} dòng`}</td>
                  <td><Badge tone={st.tone}>{st.label}</Badge></td></tr>);
              })}</tbody></table></div>
          )}
        </>
      )}
    </>
  );
}
