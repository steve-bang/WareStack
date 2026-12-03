"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { audit } from "@/domain/commands/context";
import { THEMES, THEME_COOKIE } from "@/lib/theme";
import { SESSION_COOKIE, SESSION_TTL_MS, signSession } from "@/lib/session-token";
import { requireUser } from "@/server/auth/current-user";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { currentStore } from "@/server/db/current";
import type { ActionResult } from "./result";


/** Người dùng tự đổi mật khẩu: cần mật khẩu hiện tại. Các phiên khác hết hiệu lực, phiên này được cấp lại. */
export async function changeOwnPasswordAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireUser();
  const cur = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next.length < 8) return { ok: false, error: "Mật khẩu mới cần ít nhất 8 ký tự." };
  if (next !== String(form.get("confirm") ?? "")) return { ok: false, error: "Hai lần nhập mật khẩu mới chưa khớp." };
  if (next === cur) return { ok: false, error: "Mật khẩu mới cần khác mật khẩu hiện tại." };
  const stored = (await (await currentStore()).read()).users.find((u) => u.id === me.id);
  if (!stored || !verifyPassword(cur, stored.passwordHash)) return { ok: false, error: "Mật khẩu hiện tại chưa đúng." };
  const pv = await (await currentStore()).mutate((db) => {
    const u = db.users.find((x) => x.id === me.id)!;
    u.passwordHash = hashPassword(next);
    u.pwv = (u.pwv ?? 0) + 1;
    audit({ db, actor: { id: me.id, role: me.role }, now: new Date() }, "user.password_change", u.email, "Tự đổi mật khẩu");
    return u.pwv;
  });
  (await cookies()).set(SESSION_COOKIE, await signSession({ uid: me.id, exp: Date.now() + SESSION_TTL_MS, pv }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1", path: "/", maxAge: SESSION_TTL_MS / 1000,
  });
  return { ok: true, message: "Đã đổi mật khẩu. Các thiết bị khác cần đăng nhập lại." };
}

export async function setThemeAction(theme: string): Promise<void> {
  await requireUser();
  if (!(THEMES as readonly string[]).includes(theme)) return;
  (await cookies()).set(THEME_COOKIE, theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/app", "layout");
}
