import type { Metadata } from "next";
import { DocHeader, Empty } from "@/components/ui/page";
import { LeadStatus } from "@/components/features/lead-status";
import { fmtDateTime } from "@/lib/format";
import { requirePageAccess } from "@/server/auth/current-user";
import { notFound } from "next/navigation";
import { isOperatorSession, operatorStore } from "@/server/db/current";

export const metadata: Metadata = { title: "Khách đăng ký" };

export default async function LeadsPage() {
  await requirePageAccess("lead.view");
  if (!(await isOperatorSession())) notFound(); // khách đăng ký từ website thuộc bên vận hành, không thuộc công ty khách
  const db = await (await operatorStore()).read();
  const rows = [...db.leads].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <>
      <DocHeader crumbs={[{ label: "Cài đặt", href: "/app/settings" }, { label: "Khách đăng ký" }]} title="Khách đăng ký từ website" />
      {rows.length === 0 ? (
        <Empty title="Chưa có ai đăng ký">Khi có người gửi form trên website, thông tin hiện ở đây.</Empty>
      ) : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Lúc</th><th>Doanh nghiệp</th><th>Liên hệ</th><th>Số kho</th><th>Nguồn</th><th>Ghi chú</th><th>Trạng thái</th></tr></thead>
          <tbody>{rows.map((l) => (
            <tr key={l.id}><td>{fmtDateTime(l.at)}</td><td>{l.business}{l.name ? <><br /><span className="ws-muted">{l.name}</span></> : null}</td>
              <td>{l.phone}<br /><span className="ws-muted">{l.email}</span></td><td>{l.warehouses}</td><td>{l.source}</td>
              <td className="ws-trunc" title={l.note}>{l.note ?? ""}</td><td><LeadStatus id={l.id} status={l.status} /></td></tr>
          ))}</tbody></table></div>
      )}
    </>
  );
}
