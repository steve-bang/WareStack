import { DomainError } from "../errors";
import type { Role, User } from "../types";
import { isBaseRole } from "../permissions";
import { assertCan, audit, mustFind, newId, type Ctx } from "./context";

/** Đặt mật khẩu mới cho một người dùng (chủ tài khoản làm). Mọi phiên đang đăng nhập của người đó hết hiệu lực. */
export function resetUserPassword(ctx: Ctx, userId: string, passwordHash: string): void {
  assertCan(ctx, "settings.manage");
  const u = mustFind(ctx.db.users, userId, "người dùng");
  u.passwordHash = passwordHash;
  u.pwv = (u.pwv ?? 0) + 1;
  audit(ctx, "user.password_reset", u.email, "Đặt lại mật khẩu");
}

/** Vô hiệu hóa hoặc kích hoạt lại người dùng. Không tự khóa mình và luôn còn ít nhất một chủ tài khoản. */
export function setUserActive(ctx: Ctx, userId: string, active: boolean): void {
  assertCan(ctx, "settings.manage");
  const u = mustFind(ctx.db.users, userId, "người dùng");
  if (!active) {
    if (u.id === ctx.actor.id) throw new DomainError("Bạn không thể tự vô hiệu hóa tài khoản của mình.", "conflict");
    if (u.role === "owner" && ctx.db.users.filter((x) => x.role === "owner" && x.active && x.id !== u.id).length === 0) {
      throw new DomainError("Phải còn ít nhất một chủ tài khoản đang hoạt động.", "conflict");
    }
  }
  u.active = active;
  audit(ctx, active ? "user.activate" : "user.deactivate", u.email, active ? "Kích hoạt lại" : "Vô hiệu hóa, người dùng bị đăng xuất");
}

/** Chữ viết tắt kiểu "Lê Minh Khoa" thành "LK": chữ đầu họ và chữ đầu tên. */
const initialsOf = (name: string) => {
  const w = name.trim().split(/\s+/);
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? (w[w.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
};

/** Thêm nhân viên với mật khẩu ban đầu do chủ tài khoản đặt. Người dùng đổi lại ở trang Hồ sơ. */
export function createUser(ctx: Ctx, input: { name: string; email: string; role: Role; passwordHash: string }): User {
  assertCan(ctx, "settings.manage");
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) throw new DomainError("Nhập họ tên người dùng.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new DomainError("Email chưa đúng định dạng.");
  if (!isBaseRole(input.role) && !ctx.db.roles.some((r) => r.id === input.role)) throw new DomainError("Vai trò không tồn tại.");
  if (ctx.db.users.some((u) => u.email === email)) throw new DomainError("Email này đã có tài khoản.", "conflict");
  const u: User = { id: newId("u"), name, email, role: input.role, passwordHash: input.passwordHash, active: true, initials: initialsOf(name), pwv: 0 };
  ctx.db.users.push(u);
  audit(ctx, "user.create", email, `Thêm người dùng ${name}`);
  return u;
}

/** Đổi vai trò. Luôn còn ít nhất một chủ tài khoản đang hoạt động. */
export function setUserRole(ctx: Ctx, userId: string, role: Role): void {
  assertCan(ctx, "settings.manage");
  const u = mustFind(ctx.db.users, userId, "người dùng");
  if (!isBaseRole(role) && !ctx.db.roles.some((r) => r.id === role)) throw new DomainError("Vai trò không tồn tại.");
  if (u.role === role) return;
  if (u.role === "owner" && ctx.db.users.filter((x) => x.role === "owner" && x.active && x.id !== u.id).length === 0) {
    throw new DomainError("Phải còn ít nhất một chủ tài khoản đang hoạt động.", "conflict");
  }
  const from = u.role;
  u.role = role;
  audit(ctx, "user.role", u.email, `Đổi vai trò ${from} thành ${role}`);
}

export function renameCompany(ctx: Ctx, name: string): void {
  assertCan(ctx, "settings.manage");
  if (!name.trim()) throw new DomainError("Nhập tên công ty.");
  ctx.db.company.name = name.trim();
  audit(ctx, "company.rename", ctx.db.company.id, `Đổi tên công ty thành ${ctx.db.company.name}`);
}
