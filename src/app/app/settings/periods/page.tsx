import type { Metadata } from "next";
import { LockPeriodButton, ReopenPeriodForm } from "@/components/features/return-forms";
import { Badge } from "@/components/ui/badge";
import { DocHeader, Notice } from "@/components/ui/page";
import { blockersOf } from "@/domain/commands/periods";
import { can } from "@/domain/permissions";
import { vnToday } from "@/domain/rules";
import { fmtDateTime } from "@/lib/format";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Khóa kỳ" };

export default async function PeriodsPage() {
  const user = await requirePageAccess("period.lock");
  const s = await snapshot();
  const cur = vnToday(s.now).slice(0, 7);
  const keys = Array.from({ length: 6 }, (_, i) => {
    const [y, m] = cur.split("-").map(Number) as [number, number];
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  return (
    <>
      <DocHeader crumbs={[{ label: "Cài đặt", href: "/app/settings" }, { label: "Khóa kỳ" }]} title="Khóa kỳ kế toán" />
      <Notice tone="info">Kỳ đã khóa không ghi thêm biến động kho (nhập, xuất, chuyển, kiểm kê, trả hàng). Khóa kỳ hiện tại sẽ chặn mọi thao tác kho trong tháng này, hãy chỉ khóa khi đã chốt số liệu. Mở khóa cần chủ tài khoản và ghi lý do vào nhật ký.</Notice>
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Kỳ</th><th>Trạng thái</th><th>Khóa bởi</th><th>Chặn khóa</th><th>Thao tác</th></tr></thead>
        <tbody>{keys.map((k) => {
          const p = s.db.periods.find((x) => x.key === k);
          const locked = p?.status === "locked";
          const blockers = locked ? [] : blockersOf(s.db, k);
          return (
            <tr key={k}><td>{k.slice(5)}/{k.slice(0, 4)}{k === cur ? " (hiện tại)" : ""}</td>
              <td>{locked ? <Badge tone="danger">Đã khóa</Badge> : <Badge tone="success">Đang mở</Badge>}</td>
              <td>{locked && p ? `${s.userName(p.lockedBy!)}, ${fmtDateTime(p.lockedAt!)}` : "—"}</td>
              <td style={{ whiteSpace: "pre-line" }}>{blockers.length ? blockers.slice(0, 3).join("\n") + (blockers.length > 3 ? `\n… và ${blockers.length - 3} việc nữa` : "") : "—"}</td>
              <td>{locked ? (can(user.role, "settings.manage") ? <ReopenPeriodForm periodKey={k} /> : "Cần chủ tài khoản mở khóa") : <LockPeriodButton periodKey={k} />}</td></tr>
          );
        })}</tbody></table></div>
    </>
  );
}
