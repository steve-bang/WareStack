"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SESSION_COOKIE, SESSION_TTL_MS, signSession } from "@/lib/session-token";
import { verifyPassword } from "@/server/auth/password";
import { newId } from "@/domain/commands/context";
import { operatorStore, storeForTenant } from "@/server/db/current";
import type { DataStore } from "@/server/db/store";
import { controlPlane, DEFAULT_TENANT } from "@/server/db/tenants";
import { clientIp, UNKNOWN_IP } from "@/server/security/client-ip";
import { getLimiter, type FailPolicy } from "@/server/security/limiter";
import type { ActionResult } from "./result";

const DUMMY_HASH = "00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000";
const LoginSchema = z.object({ company: z.string().trim().toLowerCase().max(40).optional(), email: z.string().trim().toLowerCase().email(), password: z.string().min(1), next: z.string().optional() });

// Giới hạn đăng nhập sai (dùng chung giữa các bản sao khi có DATABASE_URL):
// - theo cặp công ty, email và IP: 5 lần sai trong 15 phút thì chờ 1, 2, 5, rồi 15 phút. Kẻ xấu ở IP khác không khóa được người dùng thật.
// - theo IP: 30 lần sai trong 15 phút (mọi email cộng lại) thì chờ 15 phút, để chặn dò nhiều email.
// Không biết IP (chưa đặt TRUSTED_PROXY_HOPS) thì chỉ còn giới hạn theo cặp.
const PAIR: FailPolicy = { max: 5, windowMs: 15 * 60_000, blockMs: [60_000, 2 * 60_000, 5 * 60_000, 15 * 60_000] };
const PER_IP: FailPolicy = { max: 30, windowMs: 15 * 60_000, blockMs: [15 * 60_000] };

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
  const ip = clientIp(await headers());
  const pairKey = `login:${tenant?.id ?? company ?? DEFAULT_TENANT}|${email}|${ip}`;
  const ipKey = ip === UNKNOWN_IP ? null : `login-ip:${ip}`;
  const limiter = getLimiter();
  let waitMs = 0;
  try {
    waitMs = Math.max(await limiter.check(pairKey), ipKey ? await limiter.check(ipKey) : 0);
  } catch (e) {
    console.error("[login] không kiểm tra được giới hạn:", (e as Error).message);
    return { ok: false, error: "Hệ thống đang bận. Thử lại sau ít phút." };
  }
  if (waitMs > 0) return { ok: false, error: `Đăng nhập sai quá nhiều lần. Thử lại sau ${Math.ceil(waitMs / 60_000)} phút.` };
  const store = !cp ? await operatorStore() : usable && tenant ? storeForTenant(tenant) : null;
  const db = store ? await store.read() : null;
  const user = db?.users.find((u) => u.email === email && u.active);
  // Luôn băm một lần dù không có tài khoản, để thời gian phản hồi không lộ email nào tồn tại.
  const okPass = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !okPass) {
    try {
      const r = await limiter.fail(pairKey, PAIR);
      if (ipKey) await limiter.fail(ipKey, PER_IP);
      if (r.justBlocked && store) await logLockout(store, user?.id, email, ip, r.blockedMs);
    } catch (e) {
      console.error("[login] không ghi được lần sai:", (e as Error).message);
    }
    return { ok: false, error: BAD };
  }
  await limiter.clear(pairKey).catch(() => undefined);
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

/** Ghi một dòng nhật ký khi một cặp email và IP bắt đầu bị chặn. Chỉ ghi lúc bắt đầu chặn, không ghi từng lần sai, để không bị bắt ghi liên tục. */
async function logLockout(store: DataStore, userId: string | undefined, email: string, ip: string, blockedMs: number): Promise<void> {
  await store.mutate((db) => {
    db.audit.push({ id: newId("au"), at: new Date().toISOString(), userId: userId ?? "system", action: "auth.locked", ref: email, detail: `Đăng nhập sai nhiều lần từ ${ip === UNKNOWN_IP ? "địa chỉ không rõ" : ip}, chặn ${Math.round(blockedMs / 60_000)} phút` });
  });
}
