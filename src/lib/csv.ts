/** Một ô CSV: bọc nháy kép, chặn công thức khi mở bằng Excel. */
export const csvCell = (v: string | number): string => {
  let t = String(v);
  if (/^[=+\-@]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
};

/** Ghép các dòng thành tệp CSV có BOM để Excel đọc đúng tiếng Việt. */
export const csvBody = (rows: (string | number)[][]): string => `﻿${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;

export const csvResponse = (rows: (string | number)[][], filename: string) =>
  new Response(csvBody(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });

export const dmy = (iso: string | null | undefined): string => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
