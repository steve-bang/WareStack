import { beforeEach, describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { createRole, deleteRole, updateRole } from "@/domain/commands/roles";
import { createUser, setUserRole } from "@/domain/commands/users";
import { DomainError } from "@/domain/errors";
import { can, roleLabel, setCustomRoles } from "@/domain/permissions";
import type { Db, Role } from "@/domain/types";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-11-27T05:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const fails = (fn: () => unknown, re: RegExp) => { try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); expect((e as Error).message).toMatch(re); return; } throw new Error("không ném lỗi"); };

beforeEach(() => setCustomRoles([]));

describe("vai trò riêng", () => {
  it("tạo vai trò, gán cho người dùng, quyền có hiệu lực ngay và sửa quyền cập nhật theo", () => {
    const db = buildSeed(NOW);
    const owner = as(db, "u_phuc", "owner");
    const r = createRole(owner, "Trưởng ca", ["inventory.view", "stock.transfer"]);
    expect(roleLabel(r.id)).toBe("Trưởng ca");
    setUserRole(owner, "u_nam", r.id);
    expect(can(r.id, "stock.transfer")).toBe(true);
    expect(can(r.id, "report.view")).toBe(false);
    updateRole(owner, r.id, "Trưởng ca", ["inventory.view", "report.view"]);
    expect(can(r.id, "stock.transfer")).toBe(false);
    expect(can(r.id, "report.view")).toBe(true);
    const u = createUser(owner, { name: "Lê Văn A", email: "a@x.vn", role: r.id, passwordHash: "x" });
    expect(u.role).toBe(r.id);
  });
  it("chặn quyền chủ tài khoản, tên trùng, không quyền, người không phải chủ, xóa khi còn người dùng", () => {
    const db = buildSeed(NOW);
    const owner = as(db, "u_phuc", "owner");
    fails(() => createRole(owner, "X", ["settings.manage"]), /chủ tài khoản/);
    fails(() => createRole(owner, "X", []), /ít nhất một quyền/);
    fails(() => createRole(owner, "X", ["khong.co"]), /không hợp lệ/);
    fails(() => createRole(as(db, "u_khoa", "warehouse_manager"), "X", ["inventory.view"]), /quyền/);
    const r = createRole(owner, "Thủ kho", ["inventory.view"]);
    fails(() => createRole(owner, "thủ kho", ["inventory.view"]), /trùng/);
    setUserRole(owner, "u_nam", r.id);
    fails(() => deleteRole(owner, r.id), /đang dùng/);
    setUserRole(owner, "u_nam", "warehouse_staff");
    deleteRole(owner, r.id);
    expect(db.roles).toHaveLength(0);
    fails(() => setUserRole(owner, "u_nam", "r_khong_ton_tai"), /không tồn tại/);
  });
});
