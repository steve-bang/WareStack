import { DomainError } from "@/domain/errors";
import { api } from "@/server/api";
import { snapshot, stockByProduct } from "@/server/queries/shared";

export const dynamic = "force-dynamic";

export const GET = api("inventory.view", async (_user, _req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const s = await snapshot();
  const p = s.db.products.find((x) => x.id === id || x.sku === id);
  if (!p) throw new DomainError("Không tìm thấy sản phẩm.", "not_found");
  return { id: p.id, sku: p.sku, name: p.name, unit: p.unit, barcode: p.barcode, stock: stockByProduct(s).get(p.id), lots: s.db.lots.filter((l) => l.productId === p.id && l.onHand > 0) };
});
