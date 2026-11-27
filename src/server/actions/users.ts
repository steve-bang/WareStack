"use server";

import { revalidatePath } from "next/cache";
import { createUser, renameCompany, resetUserPassword, setUserActive, setUserRole } from "@/domain/commands/users";
import type { Role } from "@/domain/types";
import { hashPassword } from "@/server/auth/password";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function resetPasswordAction(userId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const pw = String(form.get("password") ?? "");
  if (pw.length < 8) return { ok: false, error: "Mật khẩu cần ít nhất 8 ký tự." };
  const r = await safe(() => withCtx("settings.manage", (ctx) => resetUserPassword(ctx, userId, hashPassword(pw))), "Đã đặt mật khẩu mới. Người này cần đăng nhập lại.");
  revalidatePath("/app/settings", "layout");
  return r;
}

export async function setUserActiveAction(userId: string, active: boolean): Promise<ActionResult> {
  const r = await safe(() => withCtx("settings.manage", (ctx) => setUserActive(ctx, userId, active)));
  revalidatePath("/app/settings");
  return r;
}

export async function createUserAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const pw = String(form.get("password") ?? "");
  if (pw.length < 8) return { ok: false, error: "Mật khẩu ban đầu cần ít nhất 8 ký tự." };
  const role = String(form.get("role") ?? "") as Role;
  if (!role) return { ok: false, error: "Chọn vai trò cho người dùng." };
  const r = await safe(() => withCtx("settings.manage", (ctx) => { createUser(ctx, { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), role, passwordHash: hashPassword(pw) }); }), "Đã thêm người dùng. Gửi email và mật khẩu ban đầu cho họ, họ đổi lại ở trang Hồ sơ.");
  revalidatePath("/app/settings", "layout");
  return r;
}

export async function setUserRoleAction(userId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const role = String(form.get("role") ?? "") as Role;
  if (!role) return { ok: false, error: "Vai trò không hợp lệ." };
  const r = await safe(() => withCtx("settings.manage", (ctx) => setUserRole(ctx, userId, role)), "Đã đổi vai trò.");
  revalidatePath("/app", "layout");
  return r;
}

export async function renameCompanyAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("settings.manage", (ctx) => renameCompany(ctx, String(form.get("name") ?? ""))), "Đã lưu tên công ty.");
  revalidatePath("/app", "layout");
  return r;
}
