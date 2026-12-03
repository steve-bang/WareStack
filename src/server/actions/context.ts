import "server-only";
import type { Ctx } from "@/domain/commands/context";
import { setCustomRoles, type Permission } from "@/domain/permissions";
import { requirePermission } from "@/server/auth/current-user";
import { currentStore } from "@/server/db/current";

/** Chạy một lệnh nghiệp vụ trong một giao dịch ghi, với người dùng đang đăng nhập. */
export async function withCtx<T>(permission: Permission, fn: (ctx: Ctx) => T): Promise<T> {
  const user = await requirePermission(permission);
  return (await currentStore()).mutate((db) => { setCustomRoles(db.roles); return fn({ db, actor: { id: user.id, role: user.role }, now: new Date() }); });
}
