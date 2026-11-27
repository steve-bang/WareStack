import { DomainError } from "../errors";
import type { Ctx } from "./context";
import { assertCan, audit, nowIso, today } from "./context";

/** Chứng từ đang chờ xử lý, lập trong kỳ, chặn việc khóa kỳ. */
export function blockersOf(db: Ctx["db"], key: string): string[] {
  const inPeriod = (iso: string) => iso.slice(0, 7) === key || new Date(new Date(iso).getTime() + 7 * 3_600_000).toISOString().slice(0, 7) === key;
  return [
    ...db.receipts.filter((r) => r.status === "pending_approval" && inPeriod(r.createdAt)).map((r) => `Phiếu nhập ${r.no} chờ duyệt`),
    ...db.purchaseOrders.filter((p) => p.status === "pending_approval" && inPeriod(p.createdAt)).map((p) => `Đơn mua ${p.no} chờ duyệt`),
    ...db.counts.filter((c) => (c.status === "counting" || c.status === "pending_approval") && inPeriod(c.createdAt)).map((c) => `Phiếu kiểm kê ${c.no} chưa xong`),
    ...db.returns.filter((r) => r.status === "pending_approval" && inPeriod(r.createdAt)).map((r) => `Phiếu trả hàng ${r.no} chờ duyệt`),
    ...db.waves.filter((w) => w.status === "picking" && inPeriod(w.createdAt)).map((w) => `Đợt soạn ${w.no} chưa hoàn tất`),
  ];
}

export function lockPeriod(ctx: Ctx, key: string): void {
  assertCan(ctx, "period.lock");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) throw new DomainError("Kỳ không hợp lệ.");
  if (key > today(ctx).slice(0, 7)) throw new DomainError("Chưa khóa được kỳ trong tương lai.");
  if (ctx.db.periods.some((p) => p.key === key && p.status === "locked")) throw new DomainError("Kỳ này đã khóa.", "conflict");
  const blockers = blockersOf(ctx.db, key);
  if (blockers.length > 0) {
    throw new DomainError(`Chưa khóa được kỳ ${key.slice(5)}/${key.slice(0, 4)}. Còn ${blockers.length} việc:\n${blockers.slice(0, 6).join("\n")}${blockers.length > 6 ? "\n…" : ""}`, "conflict");
  }
  const existing = ctx.db.periods.find((p) => p.key === key);
  const p = existing ?? { key, status: "open" as const };
  p.status = "locked";
  p.lockedBy = ctx.actor.id;
  p.lockedAt = nowIso(ctx);
  if (!existing) ctx.db.periods.push(p);
  audit(ctx, "period.lock", key, "Khóa kỳ");
}

/** Mở khóa: chỉ người có quyền cài đặt (chủ tài khoản), bắt buộc ghi lý do vào nhật ký. */
export function reopenPeriod(ctx: Ctx, key: string, reason: string): void {
  assertCan(ctx, "settings.manage");
  const p = ctx.db.periods.find((x) => x.key === key && x.status === "locked");
  if (!p) throw new DomainError("Kỳ này không ở trạng thái đã khóa.", "conflict");
  if (!reason.trim()) throw new DomainError("Nhập lý do mở khóa, lý do được ghi vào nhật ký.");
  p.status = "open";
  p.reopenReason = reason.trim();
  audit(ctx, "period.reopen", key, `Mở khóa: ${reason.trim()}`);
}
