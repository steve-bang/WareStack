import { DomainError } from "../errors";
import { can, type Permission } from "../permissions";
import { formatDocNo, vnToday } from "../rules";
import type { Db, Lot, Movement, Product, Role } from "../types";

export interface Ctx {
  db: Db;
  actor: { id: string; role: Role };
  now: Date;
}

export const nowIso = (ctx: Ctx) => ctx.now.toISOString();
export const today = (ctx: Ctx) => vnToday(ctx.now);

let seq = 0;
export function newId(prefix: string): string {
  seq = (seq + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}${seq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function nextNo(ctx: Ctx, prefix: string): string {
  const year = Number(today(ctx).slice(0, 4));
  const key = `${prefix}-${year}`;
  const n = (ctx.db.counters[key] ?? 0) + 1;
  ctx.db.counters[key] = n;
  return formatDocNo(prefix, year, n);
}

export function audit(ctx: Ctx, action: string, ref: string, detail: string): void {
  ctx.db.audit.push({ id: newId("au"), at: nowIso(ctx), userId: ctx.actor.id, action, ref, detail });
}

export function assertCan(ctx: Ctx, permission: Permission): void {
  if (!can(ctx.actor.role, permission)) throw new DomainError("Bạn không có quyền thực hiện việc này.", "forbidden");
}

export function mustFind<T extends { id: string }>(list: T[], id: string, label: string): T {
  const found = list.find((x) => x.id === id);
  if (!found) throw new DomainError(`Không tìm thấy ${label}.`, "not_found");
  return found;
}

export function productOf(ctx: Ctx, id: string): Product {
  return mustFind(ctx.db.products, id, "sản phẩm");
}

/** Kỳ (tháng) của ngày hiện tại theo giờ Việt Nam, dạng YYYY-MM. */
export const periodKey = (ctx: Ctx) => today(ctx).slice(0, 7);

/** Mọi biến động kho phải đi qua đây nên kỳ đã khóa chặn được tất cả các nghiệp vụ ghi tồn. */
export function assertPeriodOpen(ctx: Ctx): void {
  const key = periodKey(ctx);
  if (ctx.db.periods.some((p) => p.key === key && p.status === "locked")) {
    throw new DomainError(`Kỳ ${key.slice(5)}/${key.slice(0, 4)} đã khóa, không ghi thêm biến động kho. Nhờ người có quyền mở khóa nếu thật cần.`, "conflict");
  }
}

export function addMovement(ctx: Ctx, m: { type: Movement["type"]; lot: Lot; qty: number; refNo: string }): void {
  assertPeriodOpen(ctx);
  ctx.db.movements.push({
    id: newId("mv"), at: nowIso(ctx), type: m.type, productId: m.lot.productId, lotId: m.lot.id, qty: m.qty, refNo: m.refNo, userId: ctx.actor.id,
  });
}
