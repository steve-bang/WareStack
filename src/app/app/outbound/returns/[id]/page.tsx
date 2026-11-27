import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReturnDecision } from "@/components/features/return-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, Notice } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { RETURN_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Phiếu trả hàng" };

export default async function ReturnPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const r = s.db.returns.find((x) => x.id === id);
  if (!r) notFound();
  const st = RETURN_STATUS[r.status];
  const is = s.db.issues.find((i) => i.id === r.issueId);
  const canDecide = r.status === "pending_approval" && can(user.role, "return.approve") && r.createdBy !== user.id;
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: "Hàng khách trả", href: "/app/outbound/returns" }, { label: r.no }]} title={r.no} status={<Badge tone={st.tone}>{st.label}</Badge>} />
      {r.status === "pending_approval" && r.createdBy === user.id ? <Notice tone="info">Bạn là người lập nên cần người khác duyệt. Công nợ và tồn chỉ đổi sau khi duyệt.</Notice> : null}
      {r.status === "rejected" ? <Notice tone="danger">Bị từ chối: {r.rejectReason}</Notice> : null}
      <dl className="doc-sum">
        <div><dt>Khách hàng</dt><dd>{s.customerName(r.customerId)}</dd></div>
        <div><dt>Từ phiếu xuất</dt><dd>{is ? <Link className="link" href={`/app/outbound/issues/${is.id}`}>{is.no}</Link> : "—"}</dd></div>
        <div><dt>Lập lúc</dt><dd>{fmtDateTime(r.createdAt)}, {s.userName(r.createdBy)}</dd></div>
        {r.decidedBy ? <div><dt>Xử lý bởi</dt><dd>{s.userName(r.decidedBy)}, {fmtDateTime(r.decidedAt!)}</dd></div> : null}
        {r.reason ? <div><dt>Lý do</dt><dd>{r.reason}</dd></div> : null}
      </dl>
      <Card title="Hàng trả">
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm và lô</th><th className="num">Số lượng</th><th>Tình trạng</th></tr></thead>
          <tbody>{r.lines.map((l, i) => { const p = s.product(l.productId); const lot = s.db.lots.find((x) => x.id === l.lotId); return (
            <tr key={i}><td>{p.sku} {p.name} · lô {lot?.lotNo}</td><td className="num">{fmtNum(l.qty)} {p.unit}</td><td>{l.condition === "good" ? <Badge tone="success">Còn dùng được</Badge> : <Badge tone="warning">Hỏng, tạm giữ</Badge>}</td></tr>); })}</tbody></table></div>
      </Card>
      {canDecide ? <Card title="Quyết định"><ReturnDecision id={r.id} /></Card> : null}
    </>
  );
}
