const nf = new Intl.NumberFormat("vi-VN");

export const fmtNum = (n: number): string => nf.format(n);
export const fmtVnd = (n: number): string => `${nf.format(n)} ₫`;

/** yyyy-mm-dd hoặc ISO đầy đủ → dd/mm/yyyy (theo giờ Việt Nam). */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = value.length <= 10 ? new Date(value + "T00:00:00Z") : new Date(value);
  const vn = new Date(d.getTime() + (value.length <= 10 ? 0 : 7 * 3_600_000));
  return `${String(vn.getUTCDate()).padStart(2, "0")}/${String(vn.getUTCMonth() + 1).padStart(2, "0")}/${vn.getUTCFullYear()}`;
}

export function fmtTime(iso: string): string {
  const vn = new Date(new Date(iso).getTime() + 7 * 3_600_000);
  return `${String(vn.getUTCHours()).padStart(2, "0")}:${String(vn.getUTCMinutes()).padStart(2, "0")}`;
}

export function fmtDateTime(iso: string): string {
  return `${fmtTime(iso)} ${fmtDate(iso)}`;
}

const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
export function fmtLongDate(iso: string): string {
  const vn = new Date(new Date(iso).getTime() + 7 * 3_600_000);
  return `${WEEKDAYS[vn.getUTCDay()]}, ${fmtDate(iso)}`;
}

/** Thời gian tương đối ngắn, ví dụ "5 phút trước". */
export function fmtAgo(iso: string, now: Date): string {
  const m = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (m < 1) return "vừa xong";
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return `${Math.round(h / 24)} ngày trước`;
}
