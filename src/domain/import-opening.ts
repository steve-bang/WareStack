/** Đọc dữ liệu tồn đầu dán từ Excel (tab) hoặc tệp CSV (phẩy, chấm phẩy). Thuần, không phụ thuộc nơi lưu. */
export interface OpeningRow {
  line: number;
  sku: string;
  lotNo: string;
  expiry: string | null;
  qty: number;
  warehouseCode: string;
  location: string;
}

export interface ParseResult {
  rows: OpeningRow[];
  errors: string[];
}

export const OPENING_HEADER = "sku,so_lo,han_dung,so_luong,ma_kho,vi_tri";

function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Nhận dd/mm/yyyy hoặc yyyy-mm-dd, trả yyyy-mm-dd hoặc null nếu sai. */
export function parseDate(v: string): string | null {
  const t = v.trim();
  let y: number, m: number, d: number;
  let r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (r) { d = +r[1]!; m = +r[2]!; y = +r[3]!; }
  else if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) { y = +r[1]!; m = +r[2]!; d = +r[3]!; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseOpeningCsv(text: string): ParseResult {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).map((l, i) => ({ l, n: i + 1 })).filter((x) => x.l.trim() !== "");
  const errors: string[] = [];
  const rows: OpeningRow[] = [];
  if (lines.length === 0) return { rows, errors: ["Chưa có dữ liệu. Dán nội dung hoặc chọn tệp CSV."] };
  const first = lines[0]!.l;
  const sep = first.includes("\t") ? "\t" : first.split(";").length > first.split(",").length ? ";" : ",";
  const looksHeader = splitLine(first, sep)[0]!.toLowerCase() === "sku";
  const body = looksHeader ? lines.slice(1) : lines;
  if (body.length > 2000) return { rows, errors: ["Tối đa 2.000 dòng mỗi lần nhập. Hãy chia tệp."] };
  for (const { l, n } of body) {
    const c = splitLine(l, sep);
    if (c.length < 6) { errors.push(`Dòng ${n}: cần đủ 6 cột (${OPENING_HEADER}).`); continue; }
    const [sku, lotNo, exp, qtyRaw, warehouseCode, location] = c as [string, string, string, string, string, string];
    const qty = Number(qtyRaw.replace(/[.\s]/g, "").replace(",", "."));
    if (!sku) { errors.push(`Dòng ${n}: thiếu SKU.`); continue; }
    if (!lotNo) { errors.push(`Dòng ${n}: thiếu số lô.`); continue; }
    if (!Number.isInteger(qty) || qty <= 0) { errors.push(`Dòng ${n}: số lượng "${qtyRaw}" phải là số nguyên lớn hơn 0.`); continue; }
    let expiry: string | null = null;
    if (exp) {
      expiry = parseDate(exp);
      if (!expiry) { errors.push(`Dòng ${n}: hạn dùng "${exp}" sai, dùng dd/mm/yyyy.`); continue; }
    }
    if (!warehouseCode) { errors.push(`Dòng ${n}: thiếu mã kho.`); continue; }
    rows.push({ line: n, sku, lotNo, expiry, qty, warehouseCode: warehouseCode.toUpperCase(), location: (location || "CHUA-XEP").toUpperCase() });
  }
  return { rows, errors };
}
