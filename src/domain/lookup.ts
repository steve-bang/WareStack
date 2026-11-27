import { availableQty, expiryInfo } from "./rules";
import type { Db } from "./types";

export interface LotHit {
  lotId: string;
  lotNo: string;
  where: string;
  expiry: string | null;
  expiryLabel: string;
  tone: "none" | "ok" | "warn" | "danger" | "expired";
  onHand: number;
  available: number;
  hold: boolean;
}

export interface CodeHit {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  barcode: string;
  totalAvailable: number;
  /** Lô nên lấy trước (hạn gần nhất còn dùng được). */
  pickFirst: string | null;
  lots: LotHit[];
}

/** Tra theo mã vạch, SKU hoặc số lô (không phân biệt hoa thường). Số lô có thể thuộc nhiều sản phẩm. */
export function findByCode(db: Db, raw: string, today: string): CodeHit[] {
  const code = raw.trim().toLowerCase();
  if (!code) return [];
  const warn = db.company.policy.expiryWarnDays;
  const byProduct = db.products.filter((p) => p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code);
  const ids = new Set(byProduct.map((p) => p.id));
  for (const l of db.lots) if (l.lotNo.toLowerCase() === code) ids.add(l.productId);
  return [...ids].map((id) => {
    const p = db.products.find((x) => x.id === id)!;
    const lots = db.lots
      .filter((l) => l.productId === id && l.onHand > 0)
      .map((l) => {
        const e = expiryInfo(l.expiry, today, warn);
        const wh = db.warehouses.find((w) => w.id === l.warehouseId);
        return { lotId: l.id, lotNo: l.lotNo, where: `${wh?.code ?? "?"} · ${l.locationCode}`, expiry: l.expiry, expiryLabel: e.label, tone: e.tone, onHand: l.onHand, available: availableQty(l, today), hold: l.qualityHold };
      })
      .sort((a, b) => (a.expiry ?? "9999").localeCompare(b.expiry ?? "9999"));
    const pick = lots.find((l) => l.available > 0 && !l.hold && l.tone !== "expired");
    return { productId: p.id, sku: p.sku, name: p.name, unit: p.unit, barcode: p.barcode, totalAvailable: lots.reduce((s, l) => s + (l.hold ? 0 : l.available), 0), pickFirst: pick?.lotNo ?? null, lots };
  });
}
