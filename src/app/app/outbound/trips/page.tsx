import type { Metadata } from "next";
import Link from "next/link";
import { CreateTripForm } from "@/components/features/trip-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, Empty } from "@/components/ui/page";
import { eligibleForTrip, packageCodes } from "@/domain/commands/trips";
import { can } from "@/domain/permissions";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { TRIP_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Chuyến giao hàng" };

export default async function TripsPage() {
  const user = await requireUser();
  const s = await snapshot();
  const eligible = eligibleForTrip(s.db);
  const rows = [...s.db.trips].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: "Chuyến giao hàng" }]} title="Chuyến giao hàng" />
      {can(user.role, "issue.process") ? (
        <Card title="Gom phiếu đã đóng gói lên một xe" sub="Chọn các phiếu cùng kho, nhập tài xế. Thủ kho quét từng kiện khi chất lên xe, đủ kiện mới cho xe rời kho. Tồn chỉ trừ khi tài xế xác nhận đã giao.">
          {s.db.warehouses.map((w) => {
            const list = eligible.filter((i) => i.warehouseId === w.id).map((i) => ({ id: i.id, no: i.no, customer: s.customerName(i.customerId), due: fmtDate(i.dueDate), packages: packageCodes(i).length }));
            return list.length ? <CreateTripForm key={w.id} warehouseId={w.id} warehouseName={w.name} issues={list} /> : null;
          })}
          {eligible.length === 0 ? <p className="ws-muted" style={{ margin: 0 }}>Chưa có phiếu nào đóng gói xong và đang chờ giao. Hoàn tất một đợt soạn hàng hoặc xác nhận đóng gói một phiếu xuất trước.</p> : null}
        </Card>
      ) : null}
      {rows.length === 0 ? <Empty title="Chưa có chuyến giao nào." /> : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Chuyến</th><th>Kho</th><th>Tài xế</th><th>Tạo lúc</th><th className="num">Điểm giao</th><th>Trạng thái</th></tr></thead>
          <tbody>{rows.map((t) => <tr key={t.id}><td><Link className="link" href={`/app/outbound/trips/${t.id}`}>{t.no}</Link></td><td>{s.warehouseName(t.warehouseId)}</td><td>{t.driver}{t.vehicle ? ` · ${t.vehicle}` : ""}</td><td>{fmtDateTime(t.createdAt)}</td><td className="num">{t.stops.length}</td>
            <td><Badge tone={TRIP_STATUS[t.status].tone}>{TRIP_STATUS[t.status].label}</Badge></td></tr>)}</tbody></table></div>
      )}
    </>
  );
}
