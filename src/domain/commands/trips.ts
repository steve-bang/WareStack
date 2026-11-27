import { DomainError } from "../errors";
import type { Db, Issue, Trip } from "../types";
import { assertCan, audit, mustFind, newId, nextNo, nowIso, type Ctx } from "./context";
import { deliverIssue } from "./sales";

/** Mã kiện của một phiếu xuất: một kiện cho mỗi dòng hàng. */
export function packageCodes(issue: Issue): string[] {
  const tail = issue.no.slice(-4);
  return issue.lines.map((_, i) => `K-${tail}-${i + 1}`);
}

const live = (t: Trip) => t.status === "loading" || t.status === "on_road";

/** Phiếu xuất đã đóng gói và chưa nằm trong chuyến đang chạy. */
export function eligibleForTrip(db: Db): Issue[] {
  const taken = new Set(db.trips.filter(live).flatMap((t) => t.stops.map((s) => s.issueId)));
  return db.issues.filter((i) => i.status === "packed" && !taken.has(i.id));
}

export function createTrip(ctx: Ctx, warehouseId: string, issueIds: string[], driver: string, vehicle: string): Trip {
  assertCan(ctx, "issue.process");
  mustFind(ctx.db.warehouses, warehouseId, "kho");
  const ids = [...new Set(issueIds)];
  if (ids.length === 0) throw new DomainError("Chọn ít nhất một phiếu xuất.");
  if (!driver.trim()) throw new DomainError("Nhập tên tài xế.");
  const ok = new Set(eligibleForTrip(ctx.db).map((i) => i.id));
  for (const id of ids) {
    const i = mustFind(ctx.db.issues, id, "phiếu xuất");
    if (i.warehouseId !== warehouseId) throw new DomainError(`${i.no} thuộc kho khác, một chuyến chỉ chở hàng cùng kho.`);
    if (!ok.has(id)) throw new DomainError(`${i.no} chưa đóng gói xong hoặc đã nằm trong một chuyến đang chạy.`, "conflict");
  }
  const trip: Trip = {
    id: newId("tr"), no: nextNo(ctx, "CG"), warehouseId, driver: driver.trim(), vehicle: vehicle.trim().toUpperCase(), status: "loading",
    stops: ids.map((id) => ({ issueId: id, packages: packageCodes(ctx.db.issues.find((i) => i.id === id)!), loaded: [], outcome: "pending" as const })),
    createdBy: ctx.actor.id, createdAt: nowIso(ctx),
  };
  ctx.db.trips.push(trip);
  audit(ctx, "trip.create", trip.no, `${ids.length} phiếu, tài xế ${trip.driver}`);
  return trip;
}

/** Quét một kiện lên xe. Kiện không thuộc chuyến thì từ chối. */
export function scanPackage(ctx: Ctx, tripId: string, rawCode: string): { code: string; left: number } {
  assertCan(ctx, "issue.process");
  const t = mustFind(ctx.db.trips, tripId, "chuyến giao");
  if (t.status !== "loading") throw new DomainError("Chuyến không ở bước lên xe.", "conflict");
  const code = rawCode.trim().toUpperCase();
  const stop = t.stops.find((s) => s.packages.includes(code));
  if (!stop) throw new DomainError(`Kiện ${code || "(trống)"} không thuộc chuyến này. Kiểm tra mã kiện và chuyến.`);
  if (stop.loaded.includes(code)) throw new DomainError(`Kiện ${code} đã quét rồi.`, "conflict");
  stop.loaded.push(code);
  return { code, left: t.stops.reduce((n, s) => n + s.packages.length - s.loaded.length, 0) };
}

export function departTrip(ctx: Ctx, tripId: string): void {
  assertCan(ctx, "issue.process");
  const t = mustFind(ctx.db.trips, tripId, "chuyến giao");
  if (t.status !== "loading") throw new DomainError("Chuyến không ở bước lên xe.", "conflict");
  const left = t.stops.reduce((n, s) => n + s.packages.length - s.loaded.length, 0);
  if (left > 0) throw new DomainError(`Còn ${left} kiện chưa quét. Quét đủ kiện mới cho xe rời kho.`);
  t.status = "on_road";
  t.departedAt = nowIso(ctx);
  audit(ctx, "trip.depart", t.no, "Xe rời kho");
}

function stopOf(ctx: Ctx, tripId: string, issueId: string) {
  const t = mustFind(ctx.db.trips, tripId, "chuyến giao");
  if (t.status !== "on_road") throw new DomainError("Xe chưa rời kho hoặc chuyến đã đóng.", "conflict");
  const s = t.stops.find((x) => x.issueId === issueId);
  if (!s) throw new DomainError("Phiếu này không thuộc chuyến.");
  if (s.outcome !== "pending") throw new DomainError("Điểm giao này đã được xác nhận.", "conflict");
  return { t, s };
}

function closeIfDone(ctx: Ctx, t: Trip): void {
  if (t.stops.every((s) => s.outcome !== "pending")) {
    t.status = "completed";
    t.completedAt = nowIso(ctx);
    audit(ctx, "trip.complete", t.no, `${t.stops.filter((s) => s.outcome === "delivered").length}/${t.stops.length} điểm giao thành công`);
  }
}

/** Xác nhận đã giao: xuất kho phiếu (trừ tồn). */
export function confirmDelivery(ctx: Ctx, tripId: string, issueId: string, receiver: string): void {
  assertCan(ctx, "issue.process");
  const { t, s } = stopOf(ctx, tripId, issueId);
  if (!receiver.trim()) throw new DomainError("Nhập tên người nhận hàng.");
  deliverIssue(ctx, issueId);
  s.outcome = "delivered";
  s.receiver = receiver.trim();
  closeIfDone(ctx, t);
}

/** Giao không thành: phiếu vẫn ở trạng thái đã đóng gói để đưa vào chuyến khác. Không đổi tồn. */
export function failDelivery(ctx: Ctx, tripId: string, issueId: string, reason: string): void {
  assertCan(ctx, "issue.process");
  const { t, s } = stopOf(ctx, tripId, issueId);
  if (!reason.trim()) throw new DomainError("Nhập lý do giao không thành.");
  s.outcome = "failed";
  s.failReason = reason.trim();
  audit(ctx, "trip.fail", t.no, `Giao không thành ${ctx.db.issues.find((i) => i.id === issueId)?.no}: ${reason.trim()}`);
  closeIfDone(ctx, t);
}

export function cancelTrip(ctx: Ctx, tripId: string): void {
  assertCan(ctx, "issue.process");
  const t = mustFind(ctx.db.trips, tripId, "chuyến giao");
  if (t.status !== "loading") throw new DomainError("Chỉ hủy được chuyến chưa rời kho.", "conflict");
  t.status = "cancelled";
  audit(ctx, "trip.cancel", t.no, "Hủy chuyến, phiếu quay lại danh sách chờ giao");
}
