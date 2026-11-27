import type { Metadata } from "next";
import Link from "next/link";
import { CreateWaveForm } from "@/components/features/wave-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, Empty } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { WAVE_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Đợt soạn hàng" };

export default async function WavesPage() {
  const user = await requireUser();
  const s = await snapshot();
  const taken = new Set(s.db.waves.filter((w) => w.status === "picking").flatMap((w) => w.issueIds));
  const eligible = s.db.issues.filter((i) => i.status === "picking" && !taken.has(i.id) && i.lines.every((l) => l.short === 0));
  const rows = [...s.db.waves].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: "Đợt soạn hàng" }]} title="Đợt soạn hàng" />
      {can(user.role, "issue.process") ? (
        <Card title="Gom phiếu thành một lượt lấy hàng" sub="Chọn các phiếu cùng kho. Hệ thống gộp số lượng theo lô và xếp theo vị trí để đi một vòng kho. Phiếu còn thiếu hàng chưa gom được.">
          {s.db.warehouses.map((w) => {
            const list = eligible.filter((i) => i.warehouseId === w.id).map((i) => ({ id: i.id, no: i.no, customer: s.customerName(i.customerId), due: fmtDate(i.dueDate), late: i.dueDate < s.today, lines: i.lines.length }));
            return list.length ? <CreateWaveForm key={w.id} warehouseId={w.id} warehouseName={w.name} issues={list} /> : null;
          })}
          {eligible.length === 0 ? <p className="ws-muted" style={{ margin: 0 }}>Hiện không có phiếu nào đủ hàng đang chờ soạn.</p> : null}
        </Card>
      ) : null}
      {rows.length === 0 ? <Empty title="Chưa có đợt soạn nào." /> : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Đợt</th><th>Kho</th><th>Tạo lúc</th><th className="num">Số phiếu</th><th>Trạng thái</th></tr></thead>
          <tbody>{rows.map((w) => <tr key={w.id}><td><Link className="link" href={`/app/outbound/waves/${w.id}`}>{w.no}</Link></td><td>{s.warehouseName(w.warehouseId)}</td><td>{fmtDateTime(w.createdAt)}</td><td className="num">{w.issueIds.length}</td>
            <td><Badge tone={WAVE_STATUS[w.status].tone}>{WAVE_STATUS[w.status].label}</Badge></td></tr>)}</tbody></table></div>
      )}
    </>
  );
}
