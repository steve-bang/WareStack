import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReceiptForm } from "@/components/features/receipt-form";
import { DocHeader } from "@/components/ui/page";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Phiếu nhập mới" };

export default async function NewReceiptPage({ searchParams }: { searchParams: Promise<{ po?: string }> }) {
  await requirePageAccess("receipt.create");
  const { po: poId } = await searchParams;
  const s = await snapshot();
  const po = poId ? s.db.purchaseOrders.find((p) => p.id === poId) : null;
  if (poId && !po) notFound();
  const products = s.db.products.filter((p) => p.status === "active").map((p) => ({ id: p.id, sku: p.sku, name: p.name, unit: p.unit, trackExpiry: p.trackExpiry }));
  const initial = po
    ? po.lines.filter((l) => l.qty > l.receivedQty).map((l) => ({ productId: l.productId, ordered: l.qty - l.receivedQty, delivered: l.qty - l.receivedQty, rejected: 0, locationCode: "" }))
    : [];
  return (
    <>
      <DocHeader crumbs={[{ label: "Nhập kho", href: "/app/receiving?tab=receipts" }, ...(po ? [{ label: po.no, href: `/app/receiving/po/${po.id}` }] : []), { label: "Phiếu nhập mới" }]}
        title={po ? `Nhận hàng theo đơn ${po.no}` : "Nhập không qua đơn mua"} />
      <ReceiptForm receiptId={null} poId={po?.id ?? null} suppliers={s.db.suppliers} warehouses={s.db.warehouses} products={products}
        initial={initial} supplierId={po?.supplierId} warehouseId={po?.warehouseId} fixed={!!po} />
    </>
  );
}
