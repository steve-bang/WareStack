import type { Metadata } from "next";
import { ProductForm } from "@/components/features/product-form";
import { DocHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Thêm sản phẩm" };

export default async function NewProductPage() {
  const user = await requirePageAccess("catalog.manage");
  const s = await snapshot();
  return (
    <>
      <DocHeader crumbs={[{ label: "Danh mục", href: "/app/products" }, { label: "Thêm sản phẩm" }]} title="Thêm sản phẩm" />
      <ProductForm categories={s.db.categories} canCost={can(user.role, "cost.edit")} />
    </>
  );
}
