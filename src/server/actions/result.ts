import "server-only";
import { DomainError } from "@/domain/errors";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

/** Chạy một lệnh, đổi lỗi nghiệp vụ thành thông điệp hiển thị được. Lỗi hệ thống chỉ ghi log, không lộ chi tiết. */
export async function safe(fn: () => Promise<void> | void, message?: string): Promise<ActionResult> {
  try {
    await fn();
    return { ok: true, message };
  } catch (e) {
    if (e instanceof DomainError) return { ok: false, error: e.message };
    console.error("[action]", e);
    return { ok: false, error: "Có lỗi hệ thống, chưa lưu được. Thử lại, nếu vẫn lỗi hãy báo quản trị." };
  }
}
