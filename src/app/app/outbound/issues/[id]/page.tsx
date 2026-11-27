import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QuickAction } from "@/components/ui/form";
import { Card, DocHeader, LifeBar, Notice } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { expiryInfo } from "@/domain/rules";
import { fmtDate, fmtDateTime, fmtNum } from "@/lib/format";
import { ISSUE_STATUS } from "@/lib/status";
import { cancelSoAction, issueStepAction } from "@/server/actions/documents";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Phiếu xuất" };

export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const is = s.db.issues.find((x) => x.id === id);
  if (!is) notFound();
  const st = ISSUE_STATUS[is.status];
  const so = s.db.salesOrders.find((x) => x.id === is.soId);
  const process = can(user.role, "issue.process");
  const short = is.lines.reduce((t, l) => t + l.short, 0);
  const late = (is.status === "picking" || is.status === "packed") && is.dueDate < s.today;
  const warn = s.db.company.policy.expiryWarnDays;
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: is.no }]} title={is.no} status={<Badge tone={st.tone}>{st.label}</Badge>}
        actions={<>
          {is.status === "picking" && short > 0 && process ? <QuickAction variant="secondary" action={issueStepAction.bind(null, is.id, "retry")}>Giữ hàng bù</QuickAction> : null}
          {is.status === "picking" && process ? <QuickAction action={issueStepAction.bind(null, is.id, "pack")}>Xác nhận đã soạn và đóng gói</QuickAction> : null}
          {is.status === "delivered" && can(user.role, "return.create") ? <LinkButton variant="secondary" href={`/app/outbound/returns/new?issue=${is.id}`}>Nhận hàng khách trả</LinkButton> : null}
          {is.status === "packed" && process ? <QuickAction action={issueStepAction.bind(null, is.id, "deliver")}>Xác nhận xuất kho</QuickAction> : null}
          {(is.status === "picking" || is.status === "packed") && so && can(user.role, "issue.create") ? <QuickAction variant="secondary" confirm="Hủy đơn bán và nhả hàng đã giữ?" action={cancelSoAction.bind(null, so.id)}>Hủy đơn</QuickAction> : null}
        </>}
        hint={is.status === "picking" && short > 0 ? "Còn thiếu hàng nên chưa đóng gói được." : undefined} />
      {short > 0 && is.status === "picking" ? <Notice tone="danger">Thiếu {fmtNum(short)} đơn vị so với đơn bán. Chọn &ldquo;Giữ hàng bù&rdquo; khi hàng về, hoặc hủy đơn.</Notice> : null}
      {late ? <Notice tone="danger">Phiếu quá hạn giao từ {fmtDate(is.dueDate)}.</Notice> : null}
      <dl className="doc-sum">
        <div><dt>Khách hàng</dt><dd>{s.customerName(is.customerId)}</dd></div>
        <div><dt>Đơn bán</dt><dd>{so?.no ?? "—"}</dd></div>
        <div><dt>Kho xuất</dt><dd>{s.warehouseName(is.warehouseId)}</dd></div>
        <div><dt>Giao dự kiến</dt><dd>{fmtDate(is.dueDate)}</dd></div>
        <div><dt>Người lập</dt><dd>{s.userName(is.createdBy)}, {fmtDateTime(is.createdAt)}</dd></div>
        {is.deliveredAt ? <div><dt>Đã giao lúc</dt><dd>{fmtDateTime(is.deliveredAt)}</dd></div> : null}
      </dl>
      <Card title="Hàng cần lấy" sub="Mỗi dòng lấy từ lô có hạn dùng gần nhất trước (FEFO).">
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm</th><th className="num">Số lượng</th><th>Lấy từ lô</th><th>Trạng thái</th></tr></thead>
          <tbody>{is.lines.map((l) => { const p = s.product(l.productId); return (
            <tr key={l.productId}><td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link> {p.name}</td><td className="num">{fmtNum(l.qty)} {p.unit.toLowerCase()}</td>
              <td>{l.allocations.length === 0 ? "—" : (<span className="stack" style={{ gap: 4 }}>{l.allocations.map((a) => { const lot = s.db.lots.find((x) => x.id === a.lotId)!; const e = expiryInfo(lot.expiry, s.today, warn); return (
                <span key={a.lotId} className="row-gap" style={{ gap: 8 }}><Link className="link" href={`/app/inventory/${lot.id}`}>{lot.lotNo}</Link><span>{fmtNum(a.qty)} tại {lot.locationCode}</span><LifeBar label={e.label} tone={e.tone} percent={e.percent} /></span>); })}</span>)}</td>
              <td>{l.short > 0 ? <Badge tone="danger">{`Thiếu ${fmtNum(l.short)}`}</Badge> : l.picked >= l.qty ? <Badge tone="success">Đã soạn</Badge> : <Badge tone="info">Đã giữ đủ</Badge>}</td></tr>); })}</tbody></table></div>
      </Card>
    </>
  );
}
