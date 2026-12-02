import type { Db, Issue, Lot, Receipt } from "./types";

/** Một lần xuất lô này ra khỏi kho (hoặc đang giữ cho đơn xuất). */
export interface TraceIssue {
  issue: Issue;
  qty: number;
}

export interface TraceCustomer {
  customerId: string;
  /** Tổng đã giao theo các phiếu xuất. */
  shipped: number;
  /** Khách đã trả lại qua phiếu trả hàng đã duyệt. */
  returned: number;
  /** Khách còn giữ = đã giao trừ đã trả. */
  holding: number;
  issues: { id: string; no: string; qty: number; at: string }[];
}

export interface TraceResult {
  productId: string;
  lotNo: string;
  expiry: string | null;
  lots: Lot[];
  onHand: number;
  receipts: { receipt: Receipt; qty: number }[];
  /** Có tồn đầu kỳ nhập tay, không có phiếu nhập gốc. */
  hasOpening: boolean;
  customers: TraceCustomer[];
  /** Phiếu xuất đang soạn hoặc đã đóng gói, đang giữ hàng của lô. */
  pendingIssues: TraceIssue[];
  totalShipped: number;
}

/** Truy xuất một lô: nhận từ ai, đang ở đâu, đã giao cho ai. Hàm thuần, chỉ đọc dữ liệu. */
export function traceLot(db: Readonly<Db>, productId: string, lotNo: string): TraceResult | null {
  const lots = db.lots.filter((l) => l.productId === productId && l.lotNo === lotNo);
  if (lots.length === 0) return null;
  const ids = new Set(lots.map((l) => l.id));
  const receipts = db.receipts
    .filter((r) => r.status === "posted")
    .map((r) => ({ receipt: r, qty: r.lines.filter((l) => l.productId === productId && l.lotNo === lotNo).reduce((t, l) => t + l.delivered - (l.rejected ?? 0), 0) }))
    .filter((x) => x.qty > 0);
  const hasOpening = db.movements.some((m) => ids.has(m.lotId) && m.type === "opening");

  const byCustomer = new Map<string, TraceCustomer>();
  const pendingIssues: TraceIssue[] = [];
  for (const issue of db.issues) {
    if (issue.status === "cancelled") continue;
    const qty = issue.lines.flatMap((l) => l.allocations).filter((a) => ids.has(a.lotId)).reduce((t, a) => t + a.qty, 0);
    if (qty <= 0) continue;
    if (issue.status !== "delivered") { pendingIssues.push({ issue, qty }); continue; }
    const row = byCustomer.get(issue.customerId) ?? { customerId: issue.customerId, shipped: 0, returned: 0, holding: 0, issues: [] };
    row.shipped += qty;
    row.issues.push({ id: issue.id, no: issue.no, qty, at: issue.deliveredAt ?? issue.createdAt });
    byCustomer.set(issue.customerId, row);
  }
  for (const r of db.returns) {
    if (r.status !== "posted") continue;
    const row = byCustomer.get(r.customerId);
    if (!row) continue;
    row.returned += r.lines.filter((l) => ids.has(l.lotId)).reduce((t, l) => t + l.qty, 0);
  }
  const customers = [...byCustomer.values()].map((c) => ({ ...c, holding: Math.max(0, c.shipped - c.returned), issues: c.issues.sort((a, b) => a.at.localeCompare(b.at)) }))
    .sort((a, b) => b.holding - a.holding);
  return {
    productId, lotNo, expiry: lots[0]?.expiry ?? null, lots, onHand: lots.reduce((t, l) => t + l.onHand, 0),
    receipts, hasOpening, customers, pendingIssues, totalShipped: customers.reduce((t, c) => t + c.shipped, 0),
  };
}

/** Các nhóm (sản phẩm, số lô) khớp một từ khóa: số lô hoặc mã SKU hoặc tên sản phẩm. */
export function findLotGroups(db: Readonly<Db>, q: string): { productId: string; lotNo: string }[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const seen = new Set<string>();
  const out: { productId: string; lotNo: string }[] = [];
  for (const l of db.lots) {
    const p = db.products.find((x) => x.id === l.productId);
    const hit = l.lotNo.toLowerCase().includes(needle) || p?.sku.toLowerCase().includes(needle) || p?.name.toLowerCase().includes(needle);
    const key = `${l.productId}|${l.lotNo}`;
    if (hit && !seen.has(key)) { seen.add(key); out.push({ productId: l.productId, lotNo: l.lotNo }); }
  }
  return out.slice(0, 50);
}
