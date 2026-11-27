import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CancelWhTransferButton, CloseVarianceForm, ReceiveWhTransferForm, SendWhTransferForm } from "@/components/features/wh-transfer-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, Notice } from "@/components/ui/page";
import { TRANSFER_RECEIVE_LOCATION, whTransferShortage } from "@/domain/commands/wh-transfer";
import { can } from "@/domain/permissions";
import { fmtDate, fmtDateTime, fmtNum } from "@/lib/format";
import { WH_TRANSFER_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Phiếu chuyển kho" };

export default async function TransferPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const t = s.db.whTransfers.find((x) => x.id === id);
  if (!t) notFound();
  const st = WH_TRANSFER_STATUS[t.status];
  const canMove = can(user.role, "stock.transfer");
  const sh = whTransferShortage(t);
  const lines = t.lines.map((l) => { const p = s.product(l.productId); const lot = s.db.lots.find((x) => x.id === l.lotId); return { l, p, lot }; });
  const steps = [
    { title: "Tạo phiếu", meta: `${fmtDateTime(t.createdAt)} · ${s.userName(t.createdBy)}`, done: true },
    { title: "Xe rời kho, trừ tồn", meta: t.sentAt ? `${fmtDateTime(t.sentAt)} · ${s.userName(t.sentBy ?? "")}` : "Chưa xuất kho", done: !!t.sentAt },
    { title: `Nhận tại ${s.warehouseName(t.toWarehouseId)}`, meta: t.receivedAt ? `${fmtDateTime(t.receivedAt)} · ${s.userName(t.receivedBy ?? "")}` : t.expectedAt ? `Dự kiến ${fmtDate(t.expectedAt)}` : "Chưa nhận", done: !!t.receivedAt },
    ...(t.status === "variance" || t.status === "closed" ? [{ title: "Chốt chênh lệch", meta: t.closedAt ? `${fmtDateTime(t.closedAt)} · ${s.userName(t.closedBy ?? "")}` : "Chờ xử lý", done: !!t.closedAt }] : []),
  ];
  return (
    <>
      <DocHeader crumbs={[{ label: "Chuyển kho", href: "/app/transfers" }, { label: t.no }]} title={`Phiếu chuyển ${t.no}`} status={<Badge tone={st.tone}>{st.label}</Badge>}
        actions={t.status === "packing" && canMove ? <CancelWhTransferButton id={t.id} /> : undefined}
        hint={t.status === "in_transit" ? `Đang chờ ${s.warehouseName(t.toWarehouseId)} nhận. Kho gửi không xác nhận nhận hàng.` : undefined} />
      <dl className="doc-sum">
        <div><dt>Kho gửi</dt><dd>{s.warehouseName(t.fromWarehouseId)}</dd></div>
        <div><dt>Kho nhận</dt><dd>{s.warehouseName(t.toWarehouseId)}</dd></div>
        <div><dt>Dự kiến đến</dt><dd>{t.expectedAt ? fmtDate(t.expectedAt) : "—"}</dd></div>
        <div><dt>Hàng</dt><dd>{t.lines.length} dòng · {fmtNum(t.lines.reduce((n, l) => n + l.qty, 0))} đơn vị</dd></div>
      </dl>
      {t.status === "packing" ? <Notice tone="info">Phần hàng chuyển đang được giữ chỗ ở kho gửi. Tồn chỉ trừ khi xe rời kho.</Notice> : null}
      {t.status === "in_transit" ? <Notice tone="info">Hàng đã trừ khỏi {s.warehouseName(t.fromWarehouseId)} và đang vận chuyển, chưa vào tồn {s.warehouseName(t.toWarehouseId)}. Nhận thiếu thì chênh lệch chờ xử lý.</Notice> : null}
      {t.status === "received" || t.status === "variance" || t.status === "closed" ? <Notice tone="success">Hàng nhận được đang ở vị trí {TRANSFER_RECEIVE_LOCATION} của {s.warehouseName(t.toWarehouseId)}. Mở lô trong Tồn kho và bấm Chuyển vị trí để cất vào vị trí thật.</Notice> : null}
      {t.status === "variance" ? <Notice tone="warning">Nhận lệch: thiếu {fmtNum(sh.short)}, hỏng hoặc từ chối {fmtNum(sh.rejected)}. {can(user.role, "count.approve") ? "Ghi nguyên nhân để chốt." : "Cần quản lý kho hoặc giám đốc chốt chênh lệch."}</Notice> : null}
      {t.closeNote ? <Notice tone="info">Đã chốt: {t.closeNote}</Notice> : null}
      <div className="cols">
        <div className="stack" style={{ flex: "2 1 520px", minWidth: 0 }}>
          <Card title="Hàng chuyển">
            <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>SKU</th><th>Sản phẩm</th><th>Lô</th><th>Hạn dùng</th><th className="num">Chuyển</th>{t.receivedAt ? <><th className="num">Nhận được</th><th className="num">Hỏng</th></> : null}</tr></thead>
              <tbody>{lines.map(({ l, p, lot }) => (
                <tr key={l.lotId}><td>{p.sku}</td><td>{p.name}</td><td>{lot?.lotNo}</td><td>{lot?.expiry ? fmtDate(lot.expiry) : "—"}</td><td className="num">{fmtNum(l.qty)} {p.unit}</td>
                  {t.receivedAt ? <><td className="num">{fmtNum(l.receivedQty ?? 0)}</td><td className="num">{fmtNum(l.rejectedQty ?? 0)}</td></> : null}</tr>))}</tbody></table></div>
          </Card>
          {t.vehicle ? <Card title="Vận chuyển"><dl className="doc-sum"><div><dt>Xe</dt><dd>{t.vehicle}</dd></div><div><dt>Tài xế</dt><dd>{t.driver || "—"}</dd></div><div><dt>Xe rời kho</dt><dd>{t.sentAt ? fmtDateTime(t.sentAt) : "—"}</dd></div></dl></Card> : null}
          {t.note ? <Card title="Ghi chú"><p style={{ margin: 0 }}>{t.note}</p></Card> : null}
          {t.status === "packing" && canMove ? <Card title="Xác nhận xe rời kho"><SendWhTransferForm id={t.id} /></Card> : null}
          {t.status === "in_transit" && canMove ? <Card title="Nhận hàng tại kho nhận"><ReceiveWhTransferForm id={t.id} rows={lines.map(({ l, p, lot }) => ({ lotId: l.lotId, name: `${p.sku} ${p.name}`, lotNo: lot?.lotNo ?? "", expiry: lot?.expiry ? fmtDate(lot.expiry) : "—", qty: l.qty, unit: p.unit }))} /></Card> : null}
          {t.status === "variance" && can(user.role, "count.approve") ? <Card title="Chốt chênh lệch"><CloseVarianceForm id={t.id} /></Card> : null}
        </div>
        <Card title="Tiến trình">
          <ol className="timeline" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 14 }}>
            {steps.map((x) => <li key={x.title}><strong style={{ opacity: x.done ? 1 : 0.55 }}>{x.title}</strong><div className="ws-muted">{x.meta}</div></li>)}
          </ol>
        </Card>
      </div>
    </>
  );
}
