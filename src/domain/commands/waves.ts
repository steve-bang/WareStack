import { DomainError } from "../errors";
import type { Db, PickWave } from "../types";
import { assertCan, audit, mustFind, newId, nextNo, nowIso, type Ctx } from "./context";
import { packIssue } from "./sales";

export interface PickLine {
  lotId: string;
  productId: string;
  lotNo: string;
  location: string;
  expiry: string | null;
  qty: number;
  /** Lấy cho phiếu xuất nào, bao nhiêu. */
  forIssues: { no: string; qty: number }[];
  picked: boolean;
}

/** Phiếu lấy hàng gộp: cộng số lượng theo lô, sắp theo vị trí để đi một vòng kho. */
export function buildPickList(db: Db, wave: PickWave): PickLine[] {
  const byLot = new Map<string, PickLine>();
  for (const id of wave.issueIds) {
    const issue = db.issues.find((i) => i.id === id);
    if (!issue) continue;
    for (const line of issue.lines) {
      for (const a of line.allocations) {
        const lot = db.lots.find((l) => l.id === a.lotId);
        if (!lot) continue;
        const row = byLot.get(lot.id) ?? { lotId: lot.id, productId: lot.productId, lotNo: lot.lotNo, location: lot.locationCode, expiry: lot.expiry, qty: 0, forIssues: [], picked: wave.picked.includes(lot.id) };
        row.qty += a.qty;
        row.forIssues.push({ no: issue.no, qty: a.qty });
        byLot.set(lot.id, row);
      }
    }
  }
  return [...byLot.values()].sort((a, b) => a.location.localeCompare(b.location) || a.lotNo.localeCompare(b.lotNo));
}

const active = (w: PickWave) => w.status === "picking";

export function createWave(ctx: Ctx, warehouseId: string, issueIds: string[]): PickWave {
  assertCan(ctx, "issue.process");
  mustFind(ctx.db.warehouses, warehouseId, "kho");
  const ids = [...new Set(issueIds)];
  if (ids.length === 0) throw new DomainError("Chọn ít nhất một phiếu xuất.");
  for (const id of ids) {
    const i = mustFind(ctx.db.issues, id, "phiếu xuất");
    if (i.warehouseId !== warehouseId) throw new DomainError(`${i.no} thuộc kho khác, một đợt chỉ gom phiếu cùng kho.`);
    if (i.status !== "picking") throw new DomainError(`${i.no} không ở trạng thái đang soạn.`, "conflict");
    if (i.lines.some((l) => l.short > 0)) throw new DomainError(`${i.no} còn thiếu hàng, xử lý thiếu hàng trước khi đưa vào đợt.`);
    if (ctx.db.waves.some((w) => active(w) && w.issueIds.includes(id))) throw new DomainError(`${i.no} đã nằm trong một đợt soạn đang chạy.`, "conflict");
  }
  const wave: PickWave = { id: newId("wv"), no: nextNo(ctx, "DS"), warehouseId, status: "picking", issueIds: ids, picked: [], createdBy: ctx.actor.id, createdAt: nowIso(ctx) };
  ctx.db.waves.push(wave);
  audit(ctx, "wave.create", wave.no, `Gom ${ids.length} phiếu xuất`);
  return wave;
}

export function setLotPicked(ctx: Ctx, waveId: string, lotId: string, picked: boolean): void {
  assertCan(ctx, "issue.process");
  const w = mustFind(ctx.db.waves, waveId, "đợt soạn");
  if (!active(w)) throw new DomainError("Đợt soạn này đã đóng.", "conflict");
  if (!buildPickList(ctx.db, w).some((l) => l.lotId === lotId)) throw new DomainError("Lô này không thuộc đợt soạn.");
  w.picked = picked ? [...new Set([...w.picked, lotId])] : w.picked.filter((x) => x !== lotId);
}

/** Lấy xong mọi lô thì đóng đợt và chuyển các phiếu xuất sang "đã đóng gói". */
export function completeWave(ctx: Ctx, waveId: string): void {
  assertCan(ctx, "issue.process");
  const w = mustFind(ctx.db.waves, waveId, "đợt soạn");
  if (!active(w)) throw new DomainError("Đợt soạn này đã đóng.", "conflict");
  const left = buildPickList(ctx.db, w).filter((l) => !l.picked).length;
  if (left > 0) throw new DomainError(`Còn ${left} lô chưa lấy. Đánh dấu đã lấy từng lô trước khi hoàn tất.`);
  for (const id of w.issueIds) packIssue(ctx, id);
  w.status = "done";
  w.doneAt = nowIso(ctx);
  audit(ctx, "wave.complete", w.no, `Soạn xong ${w.issueIds.length} phiếu`);
}

export function cancelWave(ctx: Ctx, waveId: string): void {
  assertCan(ctx, "issue.process");
  const w = mustFind(ctx.db.waves, waveId, "đợt soạn");
  if (!active(w)) throw new DomainError("Đợt soạn này đã đóng.", "conflict");
  w.status = "cancelled";
  audit(ctx, "wave.cancel", w.no, "Hủy đợt, các phiếu trở lại danh sách chờ soạn");
}
