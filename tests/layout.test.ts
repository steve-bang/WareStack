import { describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { deleteRowSpec, saveRowSpec } from "@/domain/commands/layout";
import { DomainError } from "@/domain/errors";
import type { Db, Role } from "@/domain/types";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-11-27T05:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const fails = (fn: () => unknown, re: RegExp) => { try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); expect((e as Error).message).toMatch(re); return; } throw new Error("không ném lỗi"); };

describe("cấu trúc kho", () => {
  it("thêm, sửa dãy; mã dãy và số liệu được kiểm tra; nhân viên không có quyền", () => {
    const db = buildSeed(NOW);
    const khoa = as(db, "u_khoa", "warehouse_manager");
    const n = db.layouts.length;
    saveRowSpec(khoa, { warehouseId: "wh_la", row: "z9", shelves: 4, levels: 3, slotCapacity: 100 });
    expect(db.layouts).toHaveLength(n + 1);
    saveRowSpec(khoa, { warehouseId: "wh_la", row: "Z9", shelves: 5, levels: 3, slotCapacity: 120 });
    expect(db.layouts).toHaveLength(n + 1);
    fails(() => saveRowSpec(khoa, { warehouseId: "wh_la", row: "9Z", shelves: 4, levels: 3, slotCapacity: 100 }), /mã dãy/i);
    fails(() => saveRowSpec(khoa, { warehouseId: "wh_la", row: "Z8", shelves: 0, levels: 3, slotCapacity: 100 }), /số kệ/i);
    fails(() => saveRowSpec(as(db, "u_nam", "warehouse_staff"), { warehouseId: "wh_la", row: "Z8", shelves: 2, levels: 3, slotCapacity: 100 }), /quyền/);
  });
  it("không thu nhỏ hoặc xóa dãy khi còn hàng ở đó", () => {
    const db = buildSeed(NOW);
    const khoa = as(db, "u_khoa", "warehouse_manager");
    fails(() => saveRowSpec(khoa, { warehouseId: "wh_bd", row: "A2", shelves: 2, levels: 4, slotCapacity: 450 }), /Còn hàng ở A2-03-1/);
    fails(() => deleteRowSpec(khoa, "ly_bd_A2"), /còn hàng/);
    const empty = saveRowSpec(khoa, { warehouseId: "wh_la", row: "Q1", shelves: 2, levels: 2, slotCapacity: 10 });
    deleteRowSpec(khoa, empty.id);
    expect(db.layouts.some((x) => x.id === empty.id)).toBe(false);
  });
});
