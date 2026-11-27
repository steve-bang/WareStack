import type { ApprovalPolicy, Lot, PoLine, ReceiptLine } from "./types";

const DAY = 86_400_000;

/** Số ngày từ `today` đến `expiry` (âm nếu đã hết hạn). Cả hai là yyyy-mm-dd, tính theo UTC để không lệch múi giờ. */
export function daysUntil(expiry: string, today: string): number {
  return Math.round((Date.parse(expiry + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / DAY);
}

export type ExpiryTone = "none" | "ok" | "warn" | "danger" | "expired";

export interface ExpiryInfo {
  tone: ExpiryTone;
  days: number | null;
  label: string;
  /** 0 đến 100: phần hạn dùng còn lại, tối đa ứng với 12 tháng. */
  percent: number;
}

export function expiryInfo(expiry: string | null, today: string, warnDays = 60): ExpiryInfo {
  if (!expiry) return { tone: "none", days: null, label: "Không có hạn dùng", percent: 0 };
  const days = daysUntil(expiry, today);
  if (days < 0) return { tone: "expired", days, label: `Hết hạn ${-days} ngày`, percent: 100 };
  const percent = Math.max(4, Math.min(100, Math.round((days / 365) * 100)));
  const label = days <= 60 ? `Còn ${days} ngày` : `Còn ${Math.round(days / 30)} tháng`;
  if (days <= Math.min(30, warnDays)) return { tone: "danger", days, label, percent };
  if (days <= warnDays) return { tone: "warn", days, label, percent };
  return { tone: "ok", days, label, percent };
}

/** Lô có thể xuất: không bị tạm giữ, chưa hết hạn, còn hàng khả dụng. */
export function availableQty(lot: Lot, today: string): number {
  if (lot.qualityHold) return 0;
  if (lot.expiry && daysUntil(lot.expiry, today) < 0) return 0;
  return Math.max(0, lot.onHand - lot.reserved);
}

export interface FefoResult {
  allocations: { lotId: string; qty: number }[];
  short: number;
}

/** Giữ hàng theo hạn dùng gần nhất trước (FEFO). Lô không có hạn dùng xếp cuối. Không sửa dữ liệu đầu vào. */
export function allocateFefo(lots: Lot[], qty: number, today: string): FefoResult {
  const sorted = [...lots].sort((a, b) => {
    if (a.expiry === b.expiry) return a.receivedAt.localeCompare(b.receivedAt);
    if (!a.expiry) return 1;
    if (!b.expiry) return -1;
    return a.expiry.localeCompare(b.expiry);
  });
  const allocations: { lotId: string; qty: number }[] = [];
  let remaining = qty;
  for (const lot of sorted) {
    if (remaining <= 0) break;
    const take = Math.min(availableQty(lot, today), remaining);
    if (take > 0) {
      allocations.push({ lotId: lot.id, qty: take });
      remaining -= take;
    }
  }
  return { allocations, short: Math.max(0, remaining) };
}

export function poTotal(lines: PoLine[]): number {
  return lines.reduce((sum, l) => sum + l.qty * l.unitCost, 0);
}

/** Đơn mua cần Giám đốc duyệt khi bật duyệt và giá trị vượt ngưỡng. */
export function poNeedsApproval(total: number, policy: ApprovalPolicy): boolean {
  return policy.poApprovalEnabled && total > policy.poThreshold;
}

/** Nhận vào kho = giao theo xe − từ chối. */
export function receivedIntoStock(line: Pick<ReceiptLine, "delivered" | "rejected">): number {
  return Math.max(0, line.delivered - line.rejected);
}

export function formatDocNo(prefix: string, year: number, seq: number): string {
  return `${prefix}-${year}-${String(seq).padStart(4, "0")}`;
}

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return toIsoDate(new Date(Date.parse(iso + "T00:00:00Z") + days * DAY));
}

/** Ngày hôm nay theo giờ Việt Nam (UTC+7), dạng yyyy-mm-dd. */
export function vnToday(now: Date): string {
  return toIsoDate(new Date(now.getTime() + 7 * 3_600_000));
}

/** Tháng (yyyy-mm) của một thời điểm ISO, theo giờ Việt Nam. */
export function vnMonthOf(iso: string): string {
  return toIsoDate(new Date(Date.parse(iso) + 7 * 3_600_000)).slice(0, 7);
}
