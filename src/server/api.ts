import "server-only";
import { NextResponse } from "next/server";
import { DomainError } from "@/domain/errors";
import type { Permission } from "@/domain/permissions";
import { requirePermission, type SessionUser } from "@/server/auth/current-user";

const STATUS = { validation: 400, forbidden: 403, not_found: 404, conflict: 409, unauthorized: 401 } as const;

/** Bọc một route handler: kiểm tra đăng nhập và quyền, đổi lỗi nghiệp vụ thành mã HTTP chuẩn. */
export function api<Args extends unknown[]>(permission: Permission, handler: (user: SessionUser, ...args: Args) => Promise<unknown>) {
  return async (...args: Args): Promise<NextResponse> => {
    try {
      const user = await requirePermission(permission);
      return NextResponse.json({ data: await handler(user, ...args) });
    } catch (e) {
      if (e instanceof DomainError) return NextResponse.json({ error: e.message, code: e.code }, { status: STATUS[e.code] });
      console.error("[api]", e);
      return NextResponse.json({ error: "Lỗi hệ thống." }, { status: 500 });
    }
  };
}
