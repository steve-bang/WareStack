import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceiptForm } from "@/components/features/receipt-form";
import { RejectForm } from "@/components/features/reject-form";
import { Badge } from "@/components/ui/badge";
import { QuickAction } from "@/components/ui/form";
import { Card, DocHeader, Notice } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { receivedIntoStock } from "@/domain/rules";
import { fmtDate, fmtDateTime, fmtNum } from "@/lib/format";
import { RECEIPT_STATUS } from "@/lib/status";
import { approveReceiptAction, submitReceiptAction } from "@/server/actions/documents";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Phiếu nhập" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const r = s.db.receipts.find((x) => x.id === id);
  if (!r) notFound();
  const st = RECEIPT_STATUS[r.status];
  const po = r.poId ? s.db.purchaseOrders.find((p) => p.id === r.poId) : null;
  const editable = (r.status === "draft" || r.status === "rejected") && can(user.role, "receipt.create");
  const isCreator = r.createdBy === user.id;
  const canDecide = r.status === "pending_approval" && can(user.role, "receipt.approve") && !isCreator;

  if (editable) {
    const products = s.db.products.map((p) => ({ id: p.id, sku: p.sku, name: p.name, unit: p.unit, trackExpiry: p.trackExpiry }));
    return (
      <>
        <DocHeader crumbs={[{ label: "Nhập kho", href: "/app/receiving?tab=receipts" }, { label: r.no }]} title={r.no} status={<Badge tone={st.tone}>{st.label}</Badge>} />
        {r.status === "rejected" ? <Notice tone="danger">Phiếu bị trả lại: {r.decisionNote}. Sửa rồi gửi duyệt lại.</Notice> : null}
        <ReceiptForm receiptId={r.id} poId={r.poId} suppliers={s.db.suppliers} warehouses={s.db.warehouses} products={products} supplierId={r.supplierId} warehouseId={r.warehouseId} note={r.note}
          fixed={!!r.poId} initial={r.lines.map((l) => ({ ...l, expiry: l.expiry ?? "" }))} />
      </>
    );
  }

  return (
    <>
      <DocHeader crumbs={[{ label: "Nhập kho", href: "/app/receiving?tab=receipts" }, { label: r.no }]} title={r.no} status={<Badge tone={st.tone}>{st.label}</Badge>}
        actions={canDecide ? <QuickAction action={approveReceiptAction.bind(null, r.id)}>Duyệt và nhập kho</QuickAction> : null}
        hint={r.status === "pending_approval" && !canDecide ? (isCreator ? "Người lập phiếu không được tự duyệt. Chờ quản lý kho hoặc chủ tài khoản." : "Bạn không có quyền duyệt phiếu nhập.") : undefined} />
      <dl className="doc-sum">
        <div><dt>Nhà cung cấp</dt><dd>{s.supplierName(r.supplierId)}</dd></div>
        <div><dt>Đơn mua</dt><dd>{po ? <Link className="link" href={`/app/receiving/po/${po.id}`}>{po.no}</Link> : "Không qua đơn mua"}</dd></div>
        <div><dt>Kho nhận</dt><dd>{s.warehouseName(r.warehouseId)}</dd></div>
        <div><dt>Người lập</dt><dd>{s.userName(r.createdBy)}</dd></div>
        {r.decidedBy ? <div><dt>{r.status === "posted" ? "Người duyệt" : "Người trả lại"}</dt><dd>{s.userName(r.decidedBy)}, {fmtDateTime(r.decidedAt!)}</dd></div> : null}
      </dl>
      <div className="doc-cols">
        <div className="doc-main">
          <Card title="Hàng nhận">
            <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Sản phẩm</th><th className="num">Còn thiếu theo đơn</th><th className="num">Giao theo xe</th><th className="num">Từ chối</th><th className="num">Nhận vào kho</th><th>Lô</th><th>Hạn dùng</th><th>Vị trí</th></tr></thead>
              <tbody>{r.lines.map((l) => { const p = s.product(l.productId); return (
                <tr key={l.productId}><td><b>{p.sku}</b> {p.name}</td><td className="num">{fmtNum(l.ordered)}</td><td className="num">{fmtNum(l.delivered)}</td>
                  <td className="num">{l.rejected > 0 ? <span title={l.rejectReason}>{fmtNum(l.rejected)} <Badge tone="warning">{l.rejectReason || "Từ chối"}</Badge></span> : 0}</td>
                  <td className="num"><b>{fmtNum(receivedIntoStock(l))}</b></td><td>{l.lotNo || "—"}</td><td>{fmtDate(l.expiry)}</td><td>{l.locationCode}</td></tr>); })}</tbody></table></div>
          </Card>
          {r.status === "pending_approval" && isCreator ? <Notice tone="info">Phiếu đang chờ người khác duyệt. Bạn đã lập phiếu nên không tự duyệt được.</Notice> : null}
          {canDecide ? <Card title="Trả lại phiếu" sub="Dùng khi số liệu chưa đúng."><RejectForm id={r.id} /></Card> : null}
        </div>
        <div className="doc-side">
          <Card title="Tiến trình">
            <ol className="tl">
              <li data-s="done"><b>Lập phiếu nhập</b><time>{s.userName(r.createdBy)}, {fmtDateTime(r.createdAt)}</time></li>
              <li data-s={r.submittedAt ? "done" : "now"}><b>Gửi duyệt</b><time>{r.submittedAt ? fmtDateTime(r.submittedAt) : "Chưa gửi"}</time></li>
              <li data-s={r.status === "posted" ? "done" : r.status === "pending_approval" ? "now" : undefined}><b>Duyệt phiếu</b><time>Người khác với người lập</time></li>
              <li data-s={r.status === "posted" ? "done" : undefined}><b>Tồn kho tăng</b><time>{r.status === "posted" ? "Đã ghi tồn" : "Sau khi duyệt"}</time></li>
            </ol>
          </Card>
        </div>
      </div>
      {r.status === "draft" && !editable ? <QuickAction action={submitReceiptAction.bind(null, r.id)}>Gửi duyệt</QuickAction> : null}
    </>
  );
}
