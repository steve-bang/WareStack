/**
 * IP của người gọi. Chỉ tin header `X-Forwarded-For` theo số lớp proxy tin cậy (`TRUSTED_PROXY_HOPS`):
 * mỗi proxy thêm IP của máy gọi nó vào cuối chuỗi, nên IP thật là phần tử thứ N tính từ cuối.
 * Mặc định 0: bỏ qua header (kẻ xấu tự điền được) và trả về "unknown".
 */
export const UNKNOWN_IP = "unknown";

export function clientIp(headers: { get(name: string): string | null }, hops: number = Number(process.env.TRUSTED_PROXY_HOPS ?? 0)): string {
  if (!Number.isInteger(hops) || hops <= 0) return UNKNOWN_IP;
  const list = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const ip = list.at(-hops);
  return ip && /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip.toLowerCase() : UNKNOWN_IP;
}
