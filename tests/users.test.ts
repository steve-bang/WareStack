import { describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { createUser, setUserRole } from "@/domain/commands/users";
import { DomainError } from "@/domain/errors";
import type { Db, Role } from "@/domain/types";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-11-27T05:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const fails = (fn: () => unknown, re: RegExp) => { try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); expect((e as Error).message).toMatch(re); return; } throw new Error("không ném lỗi"); };

describe("quản lý người dùng", () => {
  it("chủ tài khoản thêm người dùng, email không trùng, viết thường, có chữ viết tắt", () => {
    const db = buildSeed(NOW);
    const owner = as(db, "u_phuc", "owner");
    const u = createUser(owner, { name: "Nguyễn Thị Mai", email: "Mai@Demo.warestack.vn ", role: "warehouse_staff", passwordHash: "x:y" });
    expect(u.email).toBe("mai@demo.warestack.vn");
    expect(u.initials).toBe("NM");
    fails(() => createUser(owner, { name: "Khác", email: "mai@demo.warestack.vn", role: "accountant", passwordHash: "x" }), /đã có tài khoản/);
    fails(() => createUser(owner, { name: "Sai", email: "khong-hop-le", role: "accountant", passwordHash: "x" }), /định dạng/);
    fails(() => createUser(as(db, "u_nam", "warehouse_staff"), { name: "A", email: "a@b.vn", role: "owner", passwordHash: "x" }), /quyền/);
  });
  it("không hạ vai trò chủ tài khoản cuối cùng", () => {
    const db = buildSeed(NOW);
    const owners = db.users.filter((u) => u.role === "owner");
    expect(owners).toHaveLength(1);
    fails(() => setUserRole(as(db, owners[0]!.id, "owner"), owners[0]!.id, "director"), /chủ tài khoản/);
    setUserRole(as(db, owners[0]!.id, "owner"), "u_nam", "accountant");
    expect(db.users.find((u) => u.id === "u_nam")!.role).toBe("accountant");
  });
});
