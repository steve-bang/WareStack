import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DocHeader, Empty } from "@/components/ui/page";
import { recallProgress } from "@/domain/commands/recalls";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Thu hồi lô hàng" };

export default async function RecallsPage() {
  await requireUser();
  const s = await snapshot();
  const rows = [...s.db.recalls].sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === "open" ? -1 : 1));
  return (
    <>
      <DocHeader crumbs={[{ label: "Tồn kho", href: "/app/inventory" }, { label: "Thu hồi" }]} title="Thu hồi lô hàng"
        actions={<Link className="ws-btn" href="/app/inventory/trace">Truy xuất lô</Link>} />
      <p className="ws-muted" style={{ margin: 0 }}>Để mở đợt thu hồi: truy xuất lô, rồi bấm &ldquo;Mở đợt thu hồi&rdquo;. Lô sẽ tạm giữ ngay và hệ thống lập danh sách khách đã nhận hàng.</p>
      {rows.length === 0 ? <Empty title="Chưa có đợt thu hồi nào." /> : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Đợt</th><th>Sản phẩm và lô</th><th>Lý do</th><th>Mở lúc</th><th className="num">Chưa thu hồi</th><th className="num">Khách chưa xác nhận</th><th>Trạng thái</th></tr></thead>
          <tbody>{rows.map((r) => { const pr = recallProgress(r); const p = s.product(r.productId); return (
            <tr key={r.id}><td><Link className="link" href={`/app/inventory/recalls/${r.id}`}>{r.no}</Link></td><td className="ws-trunc" style={{ maxWidth: 260 }} title={p.name}>{p.sku} {p.name} · lô {r.lotNo}</td>
              <td className="ws-trunc" style={{ maxWidth: 220 }} title={r.reason}>{r.reason}</td><td>{fmtDateTime(r.createdAt)}</td><td className="num">{fmtNum(pr.outstanding)}</td><td className="num">{pr.unacknowledged}</td>
              <td>{r.status === "open" ? <Badge tone="danger">Đang thu hồi</Badge> : <Badge tone="success">Đã đóng</Badge>}</td></tr>); })}</tbody></table></div>
      )}
    </>
  );
}
