"use server";

import { vnToday } from "@/domain/rules";
import { findByCode, type CodeHit } from "@/domain/lookup";
import { allowHit } from "@/server/security/limiter";
import { requirePermission } from "@/server/auth/current-user";
import { currentStore } from "@/server/db/current";

export type LookupResult = { ok: true; hits: CodeHit[] } | { ok: false; error: string };

/** Tra nhanh theo mã quét. Chỉ đọc, dùng cho màn Quét mã trên điện thoại. */
export async function lookupCodeAction(code: string): Promise<LookupResult> {
  try {
    const user = await requirePermission("inventory.view");
    if (!(await allowHit(`lookup:${user.id}`, 120, 60_000))) return { ok: false, error: "Tra cứu quá nhanh, thử lại sau ít giây." };
    const db = await (await currentStore()).read();
    return { ok: true, hits: findByCode(db, String(code).slice(0, 64), vnToday(new Date())) };
  } catch {
    return { ok: false, error: "Phiên đăng nhập đã hết hoặc bạn không có quyền xem tồn kho." };
  }
}
