import { setCustomRoles } from "@/domain/permissions";
import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { WH_COOKIE } from "@/lib/warehouse";
import { availableQty, vnToday } from "@/domain/rules";
import type { Db, Product } from "@/domain/types";
import { currentStore } from "@/server/db/current";

export interface Snapshot {
  db: Readonly<Db>;
  today: string;
  now: Date;
  product: (id: string) => Product;
  userName: (id: string) => string;
  supplierName: (id: string) => string;
  customerName: (id: string) => string;
  warehouseName: (id: string) => string;
}

/** Ảnh chụp dữ liệu cho một request, kèm các hàm tra cứu tên. */
export const snapshot = cache(async (): Promise<Snapshot> => {
  const db = await (await currentStore()).read();
  setCustomRoles(db.roles);
  const now = new Date();
  const byId = <T extends { id: string }>(list: readonly T[]) => new Map(list.map((x) => [x.id, x]));
  const products = byId(db.products), users = byId(db.users), suppliers = byId(db.suppliers), customers = byId(db.customers), warehouses = byId(db.warehouses);
  return {
    db, now, today: vnToday(now),
    product: (id) => products.get(id)!,
    userName: (id) => users.get(id)?.name ?? "—",
    supplierName: (id) => suppliers.get(id)?.name ?? "—",
    customerName: (id) => customers.get(id)?.name ?? "—",
    warehouseName: (id) => warehouses.get(id)?.name ?? "—",
  };
});

export interface StockSummary {
  productId: string;
  onHand: number;
  reserved: number;
  available: number;
  hold: number;
  expired: number;
}

export function stockByProduct(s: Snapshot, warehouseId?: string): Map<string, StockSummary> {
  const map = new Map<string, StockSummary>();
  for (const p of s.db.products) map.set(p.id, { productId: p.id, onHand: 0, reserved: 0, available: 0, hold: 0, expired: 0 });
  for (const lot of s.db.lots) {
    if (warehouseId && lot.warehouseId !== warehouseId) continue;
    const row = map.get(lot.productId);
    if (!row) continue;
    row.onHand += lot.onHand;
    row.reserved += lot.reserved;
    const avail = availableQty(lot, s.today);
    row.available += avail;
    if (lot.qualityHold) row.hold += lot.onHand;
    else if (avail === 0 && lot.expiry && lot.expiry < s.today) row.expired += lot.onHand;
  }
  return map;
}

/** Kho đang làm việc của người dùng (cookie), mặc định là kho đầu tiên. */
export async function workingWarehouse(s: Snapshot) {
  const id = (await cookies()).get(WH_COOKIE)?.value;
  return s.db.warehouses.find((w) => w.id === id) ?? s.db.warehouses[0]!;
}
