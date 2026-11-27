import type { Metadata } from "next";
import Link from "next/link";
import { CreateWhTransferForm } from "@/components/features/wh-transfer-forms";
import { Card, DocHeader, Empty } from "@/components/ui/page";
import { fmtDate } from "@/lib/format";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot, workingWarehouse } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Tạo phiếu chuyển kho" };

export default async function NewTransferPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  await requirePageAccess("stock.transfer");
  const { from: fromQ } = await searchParams;
  const s = await snapshot();
  const from = s.db.warehouses.find((w) => w.id === fromQ) ?? (await workingWarehouse(s));
  const crumbs = [{ label: "Chuyển kho", href: "/app/transfers" }, { label: "Tạo phiếu" }];
  if (!from || s.db.warehouses.length < 2) return <><DocHeader crumbs={crumbs} title="Tạo phiếu chuyển kho" /><Empty title="Cần có ít nhất hai kho để chuyển kho.">Thêm kho trong Kho và vị trí.</Empty></>;
  const rows = s.db.lots
    .filter((l) => l.warehouseId === from.id && !l.qualityHold && l.onHand - l.reserved > 0 && !(l.expiry && l.expiry < s.today))
    .sort((a, b) => (a.expiry ?? "9999").localeCompare(b.expiry ?? "9999"))
    .map((l) => { const p = s.product(l.productId); return { lotId: l.id, sku: p.sku, name: p.name, lotNo: l.lotNo, expiry: l.expiry ? fmtDate(l.expiry) : "Không có", location: l.locationCode, free: l.onHand - l.reserved, unit: p.unit }; });
  return (
    <>
      <DocHeader crumbs={crumbs} title="Tạo phiếu chuyển kho" />
      <Card title="Kho gửi" sub="Chọn kho gửi trước, danh sách lô bên dưới đổi theo kho.">
        <div className="toolbar">{s.db.warehouses.map((w) => <Link key={w.id} className="chip" aria-pressed={w.id === from.id} href={`/app/transfers/new?from=${w.id}`}>{w.name}</Link>)}</div>
      </Card>
      <Card title={`Hàng chuyển từ ${from.name}`} sub="Sắp theo hạn dùng gần nhất trước. Chỉ hiện lô còn hạn, không tạm giữ và còn phần chưa giữ cho đơn xuất.">
        {rows.length === 0 ? <Empty title="Kho này chưa có hàng để chuyển." /> : <CreateWhTransferForm from={from.id} warehouses={s.db.warehouses.map((w) => ({ id: w.id, name: w.name }))} rows={rows} />}
      </Card>
    </>
  );
}
