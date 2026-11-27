import { describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { acknowledgeHandover, createHandover } from "@/domain/commands/handover";
import { DomainError } from "@/domain/errors";
import type { Db, Role } from "@/domain/types";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-11-27T05:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const fails = (fn: () => unknown, re: RegExp) => { try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); expect((e as Error).message).toMatch(re); return; } throw new Error("không ném lỗi"); };

describe("bàn giao ca", () => {
  it("lưu ghi chú kèm số liệu, người khác xác nhận, người lập không tự xác nhận", () => {
    const db = buildSeed(NOW);
    const h = createHandover(as(db, "u_nam", "warehouse_staff"), "wh_bd", "Đơn PX-0408 còn thiếu dầu ăn");
    expect(h.snapshot.openIssues).toBeGreaterThan(0);
    expect(h.snapshot.inTransit).toBe(1);
    fails(() => createHandover(as(db, "u_nam", "warehouse_staff"), "wh_bd", "  "), /ghi ít nhất/i);
    fails(() => acknowledgeHandover(as(db, "u_nam", "warehouse_staff"), h.id), /không tự xác nhận/);
    acknowledgeHandover(as(db, "u_khoa", "warehouse_manager"), h.id);
    expect(h.ackBy).toBe("u_khoa");
    fails(() => acknowledgeHandover(as(db, "u_khoa", "warehouse_manager"), h.id), /đã được xác nhận/);
  });
});
