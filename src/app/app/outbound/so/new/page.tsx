import type { Metadata } from "next";
import { SoForm } from "@/components/features/so-form";
import { DocHeader } from "@/components/ui/page";
import { addDays } from "@/domain/rules";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Tạo đơn bán" };

export default async function NewSoPage() {
  await requirePageAccess("issue.create");
  const s = await snapshot();
  const products = s.db.products.filter((p) => p.status === "active").map((p) => ({ id: p.id, sku: p.sku, name: p.name, unit: p.unit, trackExpiry: p.trackExpiry }));
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: "Đơn bán mới" }]} title="Tạo đơn bán" />
      <SoForm customers={s.db.customers} warehouses={s.db.warehouses} products={products} defaultDue={addDays(s.today, 1)} />
    </>
  );
}
