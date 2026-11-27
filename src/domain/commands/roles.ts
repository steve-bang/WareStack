import { DomainError } from "../errors";
import { ALL_PERMISSIONS, OWNER_ONLY, setCustomRoles } from "../permissions";
import type { CustomRole, Role } from "../types";
import { assertCan, audit, mustFind, newId, type Ctx } from "./context";

function clean(name: string, permissions: string[], db: Ctx["db"], selfId?: string): { name: string; permissions: string[] } {
  const n = name.trim();
  if (!n) throw new DomainError("Nhập tên vai trò.");
  if (n.length > 40) throw new DomainError("Tên vai trò tối đa 40 ký tự.");
  if (db.roles.some((r) => r.id !== selfId && r.name.toLowerCase() === n.toLowerCase())) throw new DomainError("Đã có vai trò trùng tên này.", "conflict");
  const set = new Set<string>();
  for (const p of permissions) {
    if (!(ALL_PERMISSIONS as readonly string[]).includes(p)) throw new DomainError("Có quyền không hợp lệ trong danh sách.");
    if ((OWNER_ONLY as readonly string[]).includes(p)) throw new DomainError("Quyền Cài đặt và quản lý người dùng chỉ dành cho chủ tài khoản.");
    set.add(p);
  }
  if (set.size === 0) throw new DomainError("Chọn ít nhất một quyền cho vai trò.");
  return { name: n, permissions: [...set] };
}

export function createRole(ctx: Ctx, name: string, permissions: string[]): CustomRole {
  assertCan(ctx, "settings.manage");
  const c = clean(name, permissions, ctx.db);
  const role: CustomRole = { id: newId("r") as Role, ...c };
  ctx.db.roles.push(role);
  setCustomRoles(ctx.db.roles);
  audit(ctx, "role.create", role.name, `Tạo vai trò với ${role.permissions.length} quyền`);
  return role;
}

export function updateRole(ctx: Ctx, id: string, name: string, permissions: string[]): void {
  assertCan(ctx, "settings.manage");
  const role = mustFind(ctx.db.roles, id, "vai trò");
  Object.assign(role, clean(name, permissions, ctx.db, id));
  setCustomRoles(ctx.db.roles);
  audit(ctx, "role.update", role.name, `Cập nhật vai trò, còn ${role.permissions.length} quyền`);
}

export function deleteRole(ctx: Ctx, id: string): void {
  assertCan(ctx, "settings.manage");
  const role = mustFind(ctx.db.roles, id, "vai trò");
  const n = ctx.db.users.filter((u) => u.role === id).length;
  if (n > 0) throw new DomainError(`Còn ${n} người đang dùng vai trò này. Đổi vai trò của họ trước khi xóa.`, "conflict");
  ctx.db.roles = ctx.db.roles.filter((r) => r.id !== id);
  setCustomRoles(ctx.db.roles);
  audit(ctx, "role.delete", role.name, "Xóa vai trò");
}
