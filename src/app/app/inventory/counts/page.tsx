import type { Metadata } from "next";
import Link from "next/link";
import { StartCountForm } from "@/components/features/stock-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, Empty } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtDateTime } from "@/lib/format";
import { COUNT_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Kiểm kê" };

export default async function CountsPage() {
  const user = await requireUser();
  const s = await snapshot();
  const rows = [...s.db.counts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <DocHeader crumbs={[{ label: "Tồn kho", href: "/app/inventory" }, { label: "Kiểm kê" }]} title="Kiểm kê kho" />
      {can(user.role, "count.create") ? <Card title="Mở phiếu mới" sub="Hệ thống chụp số tồn hiện tại của kho. Người kiểm đếm số thực tế, người khác duyệt thì tồn mới được điều chỉnh."><StartCountForm warehouses={s.db.warehouses} /></Card> : null}
      {rows.length === 0 ? <Empty title="Chưa có phiếu kiểm kê nào.">Mở phiếu đầu tiên ở trên.</Empty> : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Phiếu</th><th>Kho</th><th>Mở lúc</th><th>Người mở</th><th className="num">Số lô</th><th className="num">Lô lệch</th><th>Trạng thái</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}><td><Link className="link" href={`/app/inventory/counts/${c.id}`}>{c.no}</Link></td><td>{s.warehouseName(c.warehouseId)}</td><td>{fmtDateTime(c.createdAt)}</td><td>{s.userName(c.createdBy)}</td>
              <td className="num">{c.lines.length}</td><td className="num">{c.lines.filter((l) => l.counted !== null && l.counted !== l.expected).length}</td>
              <td><Badge tone={COUNT_STATUS[c.status].tone}>{COUNT_STATUS[c.status].label}</Badge></td></tr>
          ))}</tbody></table></div>
      )}
    </>
  );
}
