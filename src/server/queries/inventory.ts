import { expiryInfo } from "@/domain/rules";
import type { Snapshot } from "./shared";

export interface InventoryQuery { q?: string; filter?: string; wh?: string }

/** Danh sách lô còn tồn theo bộ lọc, xếp hạn dùng gần nhất trước (FEFO). Dùng chung cho trang Tồn kho và tệp xuất. */
export function inventoryRows(s: Snapshot, { q = "", filter = "all", wh = "" }: InventoryQuery) {
  const warn = s.db.company.policy.expiryWarnDays;
  const term = q.trim().toLowerCase();
  return s.db.lots
    .filter((l) => l.onHand > 0 && (!wh || l.warehouseId === wh))
    .map((l) => ({ l, p: s.product(l.productId), e: expiryInfo(l.expiry, s.today, warn) }))
    .filter(({ l, p }) => !term || `${p.sku} ${p.name} ${l.lotNo} ${l.locationCode}`.toLowerCase().includes(term))
    .filter(({ l, e }) => filter === "all" || (filter === "expiring" && ["warn", "danger", "expired"].includes(e.tone)) || (filter === "expired" && e.tone === "expired") || (filter === "hold" && l.qualityHold))
    .sort((a, b) => (a.l.expiry ?? "9999").localeCompare(b.l.expiry ?? "9999"));
}
