import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can, setCustomRoles, type Permission } from "@/domain/permissions";
import { DomainError } from "@/domain/errors";
import type { User } from "@/domain/types";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";
import { getStore } from "@/server/db/store";

export type SessionUser = Omit<User, "passwordHash">;

/** Người dùng đang đăng nhập (null nếu chưa). Chỉ truy vấn một lần cho mỗi request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const payload = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!payload) return null;
  const db = await getStore().read();
  setCustomRoles(db.roles);
  const user = db.users.find((u) => u.id === payload.uid && u.active);
  if (!user || (payload.pv ?? 0) !== (user.pwv ?? 0)) return null;
  const { passwordHash: _omit, ...safe } = user;
  void _omit;
  return safe;
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Dùng trong Server Action và API: ném lỗi nếu thiếu quyền. */
export async function requirePermission(permission: Permission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new DomainError("Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.", "unauthorized");
  if (!can(user.role, permission)) throw new DomainError("Bạn không có quyền thực hiện việc này.", "forbidden");
  return user;
}

/** Dùng ở trang: thiếu quyền thì chuyển tới trang báo không có quyền. */
export async function requirePageAccess(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!can(user.role, permission)) redirect("/app/forbidden");
  return user;
}
