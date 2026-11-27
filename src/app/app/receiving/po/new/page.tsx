import type { Metadata } from "next";
import { PoForm } from "@/components/features/po-form";
import { DocHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Tạo đơn mua" };

export default async function NewPoPage() {
  const user = await requirePageAccess("po.create");
  const s = await snapshot();
  const products = s.db.products.filter((p) => p.status === "active").map((p) => ({ id: p.id, sku: p.sku, name: p.name, unit: p.unit, trackExpiry: p.trackExpiry, cost: can(user.role, "cost.view") ? p.cost : 0 }));
  return (
    <>
      <DocHeader crumbs={[{ label: "Nhập kho", href: "/app/receiving" }, { label: "Đơn mua mới" }]} title="Tạo đơn mua" />
      <PoForm suppliers={s.db.suppliers} warehouses={s.db.warehouses} products={products} threshold={s.db.company.policy.poThreshold} showCost={can(user.role, "cost.view")} />
    </>
  );
}
