import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { DocHeader, Empty } from "@/components/ui/page";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { RETURN_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Hàng khách trả" };

export default async function ReturnsPage() {
  await requireUser();
  const s = await snapshot();
  const rows = [...s.db.returns].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: "Hàng khách trả" }]} title="Hàng khách trả" />
      <p className="ws-muted" style={{ margin: 0 }}>Phiếu trả hàng lập từ phiếu xuất đã giao: mở phiếu xuất, bấm &ldquo;Nhận hàng khách trả&rdquo;. Tồn chỉ thay đổi sau khi người khác duyệt.</p>
      {rows.length === 0 ? <Empty title="Chưa có phiếu trả hàng nào." /> : (
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Phiếu</th><th>Khách hàng</th><th>Từ phiếu xuất</th><th>Lập lúc</th><th className="num">Số lượng</th><th>Trạng thái</th></tr></thead>
          <tbody>{rows.map((r) => { const st = RETURN_STATUS[r.status]; const is = s.db.issues.find((i) => i.id === r.issueId); return (
            <tr key={r.id}><td><Link className="link" href={`/app/outbound/returns/${r.id}`}>{r.no}</Link></td><td>{s.customerName(r.customerId)}</td>
              <td>{is ? <Link className="link" href={`/app/outbound/issues/${is.id}`}>{is.no}</Link> : "—"}</td><td>{fmtDateTime(r.createdAt)}</td>
              <td className="num">{fmtNum(r.lines.reduce((t, l) => t + l.qty, 0))}</td><td><Badge tone={st.tone}>{st.label}</Badge></td></tr>); })}</tbody></table></div>
      )}
    </>
  );
}
