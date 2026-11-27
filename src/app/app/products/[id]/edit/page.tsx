import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/features/product-form";
import { DocHeader } from "@/components/ui/page";
import { can } from "@/domain/permissions";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Sửa sản phẩm" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageAccess("catalog.manage");
  const { id } = await params;
  const s = await snapshot();
  const product = s.db.products.find((p) => p.id === id);
  if (!product) notFound();
  return (
    <>
      <DocHeader crumbs={[{ label: "Danh mục", href: "/app/products" }, { label: product.sku, href: `/app/products/${product.id}` }, { label: "Sửa" }]} title={`Sửa ${product.sku}`} />
      <ProductForm product={product} categories={s.db.categories} canCost={can(user.role, "cost.edit")} />
    </>
  );
}
