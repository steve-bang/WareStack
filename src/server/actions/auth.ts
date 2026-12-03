"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SESSION_COOKIE, SESSION_TTL_MS, signSession } from "@/lib/session-token";
import { verifyPassword } from "@/server/auth/password";
import { operatorStore, storeForTenant } from "@/server/db/current";
import { controlPlane, DEFAULT_TENANT } from "@/server/db/tenants";
import type { ActionResult } from "./result";

const DUMMY_HASH = "00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000";
const LoginSchema = z.object({ company: z.string().trim().toLowerCase().max(40).optional(), email: z.string().trim().toLowerCase().email(), password: z.string().min(1), next: z.string().optional() });

// Giới hạn thử sai trong bộ nhớ: đủ để chặn dò mật khẩu thô sơ ở bản demo. Production nên đưa vào Redis.
const attempts = new Map<string, { n: number; until: number }>();
const MAX_TRIES = 5;
const LOCK_MS = 5 * 60_000;

const BAD = "Email hoặc mật khẩu chưa đúng. Kiểm tra lại, hoặc chọn \"Quên mật khẩu\" để đặt lại.";

function safeNext(next: string | undefined): string {
  return next && next.startsWith("/app") && !next.startsWith("//") ? next : "/app";
}

export async function loginAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = LoginSchema.safeParse({ email: form.get("email"), password: form.get("password"), company: String(form.get("company") ?? "") || undefined, next: form.get("next") ?? undefined });
  if (!parsed.success) return { ok: false, error: BAD };
  const { email, password, next, company } = parsed.data;

  // Mỗi công ty một cơ sở dữ liệu: tìm công ty theo mã trước, rồi mới tìm người dùng trong đó.
  const cp = controlPlane();
  const tenant = cp ? await cp.bySlug(company ?? DEFAULT_TENANT) : null;
  const usable = !cp || (tenant && tenant.status === "active");
  const key = `${tenant?.id ?? company ?? DEFAULT_TENANT}|${email}`;
  const state = attempts.get(key);
  if (state && state.until > Date.now() && state.n >= MAX_TRIES) {
    return { ok: false, error: "Đăng nhập sai quá nhiều lần. Đợi 5 phút rồi thử lại." };
  }
  const store = !cp ? await operatorStore() : usable && tenant ? storeForTenant(tenant) : null;
  const db = store ? await store.read() : null;
  const user = db?.users.find((u) => u.email === email && u.active);
  // Luôn băm một lần dù không có tài khoản, để thời gian phản hồi không lộ email nào tồn tại.
  const okPass = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !okPass) {
    if (attempts.size > 5000) attempts.clear();
    const n = (state && state.until > Date.now() ? state.n : 0) + 1;
    attempts.set(key, { n, until: Date.now() + LOCK_MS });
    return { ok: false, error: BAD };
  }
  attempts.delete(key);
  await store!.mutate((d) => { const u = d.users.find((x) => x.id === user.id); if (u) u.lastLoginAt = new Date().toISOString(); });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signSession({ uid: user.id, exp: Date.now() + SESSION_TTL_MS, pv: user.pwv ?? 0, ...(tenant && tenant.id !== DEFAULT_TENANT ? { tid: tenant.id } : {}) }), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/", maxAge: SESSION_TTL_MS / 1000,
  });
  redirect(safeNext(next));
}

export async function logoutAction(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
