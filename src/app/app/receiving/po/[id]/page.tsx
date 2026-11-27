import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { QuickAction } from "@/components/ui/form";
import { Card, DocHeader, Notice } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { poTotal } from "@/domain/rules";
import { fmtDate, fmtDateTime, fmtNum, fmtVnd } from "@/lib/format";
import { PO_STATUS } from "@/lib/status";
import { poStepAction } from "@/server/actions/documents";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Đơn mua" };

export default async function PoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const po = s.db.purchaseOrders.find((p) => p.id === id);
  if (!po) notFound();
  const st = PO_STATUS[po.status];
  const showCost = can(user.role, "cost.view");
  const total = poTotal(po.lines);
  const receipts = s.db.receipts.filter((r) => r.poId === po.id);
  const canApprove = po.status === "pending_approval" && can(user.role, "po.approve") && po.createdBy !== user.id;
  return (
    <>
      <DocHeader crumbs={[{ label: "Nhập kho", href: "/app/receiving" }, { label: po.no }]} title={po.no} status={<Badge tone={st.tone}>{st.label}</Badge>}
        actions={<>
          {canApprove ? <QuickAction action={poStepAction.bind(null, po.id, "approve")}>Duyệt đơn</QuickAction> : null}
          {po.status === "approved" && can(user.role, "po.create") ? <QuickAction action={poStepAction.bind(null, po.id, "send")}>Gửi nhà cung cấp</QuickAction> : null}
          {(po.status === "sent" || po.status === "partial") && can(user.role, "receipt.create") ? <LinkButton href={`/app/receiving/receipts/new?po=${po.id}`}>Nhận hàng</LinkButton> : null}
          {["draft", "pending_approval", "approved", "sent"].includes(po.status) && can(user.role, "po.create") && po.lines.every((l) => l.receivedQty === 0)
            ? <QuickAction variant="secondary" confirm="Hủy đơn mua này?" action={poStepAction.bind(null, po.id, "cancel")}>Hủy đơn</QuickAction> : null}
        </>}
        hint={po.status === "pending_approval" && !canApprove ? (po.createdBy === user.id ? "Người lập đơn không được tự duyệt." : "Đang chờ giám đốc hoặc chủ tài khoản duyệt.") : undefined} />
      {po.status === "pending_approval" ? <Notice tone="info">Đơn vượt ngưỡng {fmtVnd(s.db.company.policy.poThreshold)} nên cần giám đốc duyệt trước khi gửi nhà cung cấp.</Notice> : null}
      <dl className="doc-sum">
        <div><dt>Nhà cung cấp</dt><dd>{s.supplierName(po.supplierId)}</dd></div>
        <div><dt>Kho nhận</dt><dd>{s.warehouseName(po.warehouseId)}</dd></div>
        <div><dt>Giao dự kiến</dt><dd>{fmtDate(po.expectedDate)}</dd></div>
        <div><dt>Người lập</dt><dd>{s.userName(po.createdBy)}, {fmtDateTime(po.createdAt)}</dd></div>
        {po.approvedBy ? <div><dt>Người duyệt</dt><dd>{s.userName(po.approvedBy)}</dd></div> : null}
        {showCost ? <div><dt>Giá trị</dt><dd className="big">{fmtVnd(total)}</dd></div> : null}
      </dl>
      <Card title="Dòng hàng">
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm</th><th className="num">Đặt</th><th className="num">Đã nhận</th><th className="num">Còn thiếu</th>{showCost ? <><th className="num">Đơn giá</th><th className="num">Thành tiền</th></> : null}</tr></thead>
          <tbody>{po.lines.map((l) => { const p = s.product(l.productId); return (
            <tr key={l.productId}><td><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link> {p.name}</td><td className="num">{fmtNum(l.qty)}</td><td className="num">{fmtNum(l.receivedQty)}</td><td className="num">{fmtNum(Math.max(0, l.qty - l.receivedQty))}</td>
              {showCost ? <><td className="num">{fmtVnd(l.unitCost)}</td><td className="num">{fmtVnd(l.qty * l.unitCost)}</td></> : null}</tr>); })}</tbody></table></div>
      </Card>
      {receipts.length > 0 ? (
        <Card title="Phiếu nhập theo đơn này"><ul className="act">{receipts.map((r) => <li key={r.id}><Link className="link" href={`/app/receiving/receipts/${r.id}`}>{r.no}</Link><span className="ws-muted">{s.userName(r.createdBy)}</span></li>)}</ul></Card>
      ) : null}
    </>
  );
}
