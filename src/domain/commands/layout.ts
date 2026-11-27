import { DomainError } from "../errors";
import type { RowSpec } from "../types";
import { assertCan, audit, mustFind, newId, type Ctx } from "./context";

export const ROW_CODE = /^[A-Z]+\d+$/;

/** Thêm hoặc sửa cấu hình một dãy kệ của kho. Không thu nhỏ dãy khi còn hàng ở vị trí sẽ bị cắt. */
export function saveRowSpec(ctx: Ctx, input: { warehouseId: string; row: string; shelves: number; levels: number; slotCapacity: number }): RowSpec {
  assertCan(ctx, "layout.manage");
  const wh = mustFind(ctx.db.warehouses, input.warehouseId, "kho");
  const row = input.row.trim().toUpperCase();
  if (!ROW_CODE.test(row)) throw new DomainError("Mã dãy gồm chữ và số, ví dụ A2 hoặc B10.");
  const ints: [number, number, number, string][] = [[input.shelves, 1, 40, "Số kệ"], [input.levels, 1, 12, "Số tầng"], [input.slotCapacity, 1, 1_000_000, "Sức chứa mỗi vị trí"]];
  for (const [v, lo, hi, label] of ints) if (!Number.isInteger(v) || v < lo || v > hi) throw new DomainError(`${label} phải là số nguyên từ ${lo} đến ${hi}.`);
  for (const l of ctx.db.lots) {
    if (l.warehouseId !== wh.id || l.onHand <= 0) continue;
    const m = /^([A-Z]+\d+)-(\d+)-(\d+)$/.exec(l.locationCode.toUpperCase());
    if (m && m[1] === row && (Number(m[2]) > input.shelves || Number(m[3]) > input.levels)) {
      throw new DomainError(`Còn hàng ở ${l.locationCode}, không thu nhỏ dãy ${row} xuống dưới vị trí này. Chuyển hàng đi trước.`, "conflict");
    }
  }
  let spec = ctx.db.layouts.find((x) => x.warehouseId === wh.id && x.row === row);
  if (spec) Object.assign(spec, { shelves: input.shelves, levels: input.levels, slotCapacity: input.slotCapacity });
  else { spec = { id: newId("ly"), warehouseId: wh.id, row, shelves: input.shelves, levels: input.levels, slotCapacity: input.slotCapacity }; ctx.db.layouts.push(spec); }
  audit(ctx, "layout.save", `${wh.code}/${row}`, `Dãy ${row}: ${input.shelves} kệ, ${input.levels} tầng, sức chứa ${input.slotCapacity} mỗi vị trí`);
  return spec;
}

/** Xóa cấu hình dãy (chỉ khi dãy không còn hàng). Sơ đồ vẫn hiện dãy nếu đang có hàng, nhưng không còn sức chứa. */
export function deleteRowSpec(ctx: Ctx, id: string): void {
  assertCan(ctx, "layout.manage");
  const spec = mustFind(ctx.db.layouts, id, "dãy kệ");
  const has = ctx.db.lots.some((l) => l.warehouseId === spec.warehouseId && l.onHand > 0 && l.locationCode.toUpperCase().startsWith(`${spec.row}-`));
  if (has) throw new DomainError(`Dãy ${spec.row} còn hàng, chuyển hàng đi trước khi xóa cấu hình.`, "conflict");
  ctx.db.layouts = ctx.db.layouts.filter((x) => x.id !== id);
  audit(ctx, "layout.delete", spec.row, `Xóa cấu hình dãy ${spec.row}`);
}
