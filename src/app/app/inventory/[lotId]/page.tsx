import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DisposeForm, HoldForm } from "@/components/features/lot-actions";
import { TransferForm } from "@/components/features/stock-forms";
import { Badge } from "@/components/ui/badge";
import { Card, DocHeader, LifeBar, Notice } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { availableQty, expiryInfo } from "@/domain/rules";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Chi tiết lô" };

export default async function LotPage({ params }: { params: Promise<{ lotId: string }> }) {
  const user = await requireUser();
  const { lotId } = await params;
  const s = await snapshot();
  const lot = s.db.lots.find((l) => l.id === lotId);
  if (!lot) notFound();
  const p = s.product(lot.productId);
  const e = expiryInfo(lot.expiry, s.today, s.db.company.policy.expiryWarnDays);
  const moves = s.db.movements.filter((m) => m.lotId === lot.id).sort((a, b) => b.at.localeCompare(a.at));
  const manage = can(user.role, "stock.dispose");
  const free = lot.onHand - lot.reserved;
  return (
    <>
      <DocHeader crumbs={[{ label: "Tồn kho", href: "/app/inventory" }, { label: `Lô ${lot.lotNo}` }]} title={`Lô ${lot.lotNo}`}
        status={lot.qualityHold ? <Badge tone="warning">Tạm giữ chất lượng</Badge> : e.tone === "expired" ? <Badge tone="danger">Hết hạn</Badge> : <Badge tone="success">Dùng được</Badge>} />
      {e.tone === "expired" ? <Notice tone="danger">Lô đã hết hạn nên tự loại khỏi tồn khả dụng, không xuất được. Lập phiếu hủy hoặc trả nhà cung cấp.</Notice> : null}
      <dl className="doc-sum">
        <div><dt>Sản phẩm</dt><dd><Link className="link" href={`/app/products/${p.id}`}>{p.sku}</Link> {p.name}</dd></div>
        <div><dt>Truy xuất</dt><dd><Link className="link" href={`/app/inventory/trace?p=${p.id}&lot=${encodeURIComponent(lot.lotNo)}`}>Lô này đã giao cho ai</Link></dd></div>
        <div><dt>Vị trí</dt><dd>{s.warehouseName(lot.warehouseId)}, {lot.locationCode}</dd></div>
        <div><dt>Hạn dùng</dt><dd><LifeBar label={e.label} tone={e.tone} percent={e.percent} sub={lot.expiry?.split("-").reverse().join("/")} /></dd></div>
        <div><dt>Tồn</dt><dd className="big">{fmtNum(lot.onHand)}</dd></div>
        <div><dt>Giữ cho đơn xuất</dt><dd className="big">{fmtNum(lot.reserved)}</dd></div>
        <div><dt>Khả dụng</dt><dd className="big">{fmtNum(availableQty(lot, s.today))}</dd></div>
      </dl>
      {manage ? (
        <div className="cols">
          <Card title="Hủy hàng" sub="Chỉ hủy được phần không đang giữ cho đơn xuất."><DisposeForm lotId={lot.id} max={Math.max(0, free)} /></Card>
          <Card title="Tạm giữ chất lượng" sub="Lô tạm giữ không xuất được cho đến khi bỏ giữ."><HoldForm lotId={lot.id} hold={lot.qualityHold} /></Card>
        </div>
      ) : null}
      {can(user.role, "stock.transfer") ? (
        <Card title="Chuyển kho hoặc đổi vị trí" sub="Chuyển ngay, không cần duyệt. Chỉ chuyển được phần không đang giữ cho đơn xuất.">
          <TransferForm lotId={lot.id} max={Math.max(0, free)} warehouses={s.db.warehouses} defaultWarehouse={lot.warehouseId} />
        </Card>
      ) : null}
      <Card title="Lịch sử lô">
        <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Lúc</th><th>Chứng từ</th><th className="num">Số lượng</th><th>Người làm</th></tr></thead>
          <tbody>{moves.map((m) => <tr key={m.id}><td>{fmtDateTime(m.at)}</td><td>{m.refNo}</td><td className="num">{m.qty > 0 ? "+" : ""}{fmtNum(m.qty)}</td><td>{s.userName(m.userId)}</td></tr>)}</tbody></table></div>
      </Card>
    </>
  );
}
