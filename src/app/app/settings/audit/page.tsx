import type { Metadata } from "next";
import { DocHeader } from "@/components/ui/page";
import { fmtDateTime } from "@/lib/format";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Nhật ký hoạt động" };

export default async function AuditPage() {
  await requirePageAccess("audit.view");
  const s = await snapshot();
  const rows = [...s.db.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200);
  return (
    <>
      <DocHeader crumbs={[{ label: "Cài đặt", href: "/app/settings" }, { label: "Nhật ký" }]} title="Nhật ký hoạt động" />
      <p className="ws-muted" style={{ margin: 0 }}>200 hoạt động gần nhất. Nhật ký chỉ ghi thêm, không sửa hay xóa được.</p>
      <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Lúc</th><th>Người làm</th><th>Việc</th><th>Chứng từ</th><th>Chi tiết</th></tr></thead>
        <tbody>{rows.map((a) => <tr key={a.id}><td>{fmtDateTime(a.at)}</td><td>{s.userName(a.userId)}</td><td>{a.action}</td><td>{a.ref}</td><td className="ws-trunc" title={a.detail}>{a.detail}</td></tr>)}</tbody></table></div>
    </>
  );
}
