import type { NextRequest } from "next/server";
import { can } from "@/domain/permissions";
import { api } from "@/server/api";
import { snapshot, stockByProduct } from "@/server/queries/shared";

export const dynamic = "force-dynamic";

export const GET = api("inventory.view", async (user, req: NextRequest) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const s = await snapshot();
  const stock = stockByProduct(s);
  return s.db.products
    .filter((p) => !q || `${p.sku} ${p.name} ${p.barcode}`.toLowerCase().includes(q))
    .map((p) => ({ id: p.id, sku: p.sku, name: p.name, unit: p.unit, status: p.status, minStock: p.minStock, ...stock.get(p.id), ...(can(user.role, "cost.view") ? { cost: p.cost } : {}) }));
});
