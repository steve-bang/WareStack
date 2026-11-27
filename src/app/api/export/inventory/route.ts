import { can } from "@/domain/permissions";
import { availableQty } from "@/domain/rules";
import { getCurrentUser } from "@/server/auth/current-user";
import { inventoryRows } from "@/server/queries/inventory";
import { snapshot } from "@/server/queries/shared";

export const dynamic = "force-dynamic";

const cell = (v: string | number) => {
  let t = String(v);
  if (/^[=+\-@]/.test(t)) t = `'${t}`; // chặn công thức khi mở bằng Excel
  return `"${t.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Chưa đăng nhập", { status: 401 });
  if (!can(user.role, "inventory.view")) return new Response("Không có quyền", { status: 403 });
  const u = new URL(req.url).searchParams;
  const s = await snapshot();
  const rows = inventoryRows(s, { q: u.get("q") ?? "", filter: u.get("filter") ?? "all", wh: u.get("wh") ?? "" });
  const head = ["SKU", "Tên sản phẩm", "Lô", "Kho", "Vị trí", "Hạn dùng", "Tồn", "Giữ", "Khả dụng", "ĐVT", "Tạm giữ chất lượng"];
  const lines = rows.map(({ l, p }) => [p.sku, p.name, l.lotNo, s.warehouseName(l.warehouseId), l.locationCode, l.expiry ? l.expiry.split("-").reverse().join("/") : "", l.onHand, l.reserved, availableQty(l, s.today), p.unit, l.qualityHold ? "Có" : "Không"].map(cell).join(","));
  const body = `﻿${[head.map(cell).join(","), ...lines].join("\r\n")}\r\n`;
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ton-kho-${s.today}.csv"`, "Cache-Control": "no-store" } });
}
