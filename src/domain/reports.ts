import type { Db, Movement } from "./types";
import { vnMonthOf } from "./rules";

export interface StockLedgerRow {
  productId: string;
  opening: number;
  inQty: number;
  outQty: number;
  closing: number;
}

/**
 * Báo cáo nhập xuất tồn theo tháng (giờ Việt Nam). Chuyển kho giữa hai kho tính là nhập và xuất của từng kho,
 * nên khi xem một kho các dòng chuyển kho hiện đúng; khi xem tất cả kho chúng triệt tiêu nhau ở cột tồn nhưng vẫn nằm trong nhập, xuất.
 */
export function stockLedger(db: Db, month: string, warehouseId?: string): StockLedgerRow[] {
  const whOfLot = new Map(db.lots.map((l) => [l.id, l.warehouseId]));
  const acc = new Map<string, StockLedgerRow>();
  const row = (id: string) => { let r = acc.get(id); if (!r) { r = { productId: id, opening: 0, inQty: 0, outQty: 0, closing: 0 }; acc.set(id, r); } return r; };
  for (const m of db.movements as Movement[]) {
    if (warehouseId && whOfLot.get(m.lotId) !== warehouseId) continue;
    const mm = vnMonthOf(m.at);
    if (mm > month) continue;
    const r = row(m.productId);
    if (mm < month) r.opening += m.qty;
    else if (m.qty >= 0) r.inQty += m.qty;
    else r.outQty += -m.qty;
  }
  const out = [...acc.values()].map((r) => ({ ...r, closing: r.opening + r.inQty - r.outQty }));
  return out.filter((r) => r.opening !== 0 || r.inQty !== 0 || r.outQty !== 0 || r.closing !== 0);
}

/** Danh sách tháng có thể chọn: từ tháng có biến động đầu tiên đến tháng hiện tại, mới nhất trước. */
export function reportMonths(db: Db, currentMonth: string): string[] {
  const first = db.movements.reduce((m, x) => { const k = vnMonthOf(x.at); return k < m ? k : m; }, currentMonth);
  const out: string[] = [];
  let [y, mo] = first.split("-").map(Number) as [number, number];
  for (;;) {
    const k = `${y}-${String(mo).padStart(2, "0")}`;
    out.push(k);
    if (k >= currentMonth) break;
    mo += 1; if (mo > 12) { mo = 1; y += 1; }
  }
  return out.reverse();
}

export const AGING_BUCKETS = [
  { key: "d30", label: "0 đến 30 ngày", max: 30 },
  { key: "d60", label: "31 đến 60 ngày", max: 60 },
  { key: "d90", label: "61 đến 90 ngày", max: 90 },
  { key: "d90p", label: "Trên 90 ngày", max: Infinity },
] as const;

export interface AgingRow { productId: string; qty: Record<(typeof AGING_BUCKETS)[number]["key"], number>; total: number; value: number }

/** Tuổi tồn: số ngày từ lúc lô vào kho đến hôm nay, gom theo nhóm 30/60/90 ngày cho từng sản phẩm. */
export function agingReport(db: Db, todayIso: string, warehouseId?: string): AgingRow[] {
  const rows = new Map<string, AgingRow>();
  const prod = new Map(db.products.map((p) => [p.id, p]));
  for (const l of db.lots) {
    if (l.onHand <= 0 || (warehouseId && l.warehouseId !== warehouseId)) continue;
    const days = Math.max(0, Math.floor((Date.parse(todayIso + "T00:00:00Z") - Date.parse(l.receivedAt.slice(0, 10) + "T00:00:00Z")) / 86_400_000));
    const b = AGING_BUCKETS.find((x) => days <= x.max)!;
    const r = rows.get(l.productId) ?? { productId: l.productId, qty: { d30: 0, d60: 0, d90: 0, d90p: 0 }, total: 0, value: 0 };
    r.qty[b.key] += l.onHand; r.total += l.onHand; r.value += l.onHand * (prod.get(l.productId)?.cost ?? 0);
    rows.set(l.productId, r);
  }
  return [...rows.values()].sort((a, b) => b.qty.d90p - a.qty.d90p || b.total - a.total);
}

export interface ProductivityRow { userId: string; receipt: number; issue: number; adjust: number; other: number; total: number }

/** Năng suất theo người trong tháng: số bút toán kho họ ghi nhận, chia theo loại. */
export function productivityReport(db: Db, month: string): ProductivityRow[] {
  const rows = new Map<string, ProductivityRow>();
  for (const m of db.movements) {
    if (vnMonthOf(m.at) !== month) continue;
    const r = rows.get(m.userId) ?? { userId: m.userId, receipt: 0, issue: 0, adjust: 0, other: 0, total: 0 };
    if (m.type === "receipt" || m.type === "return") r.receipt++;
    else if (m.type === "issue") r.issue++;
    else if (m.type === "adjust" || m.type === "dispose") r.adjust++;
    else r.other++;
    r.total++;
    rows.set(m.userId, r);
  }
  return [...rows.values()].sort((a, b) => b.total - a.total);
}
