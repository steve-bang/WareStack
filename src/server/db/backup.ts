import { execFile } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export interface BackupItem { name: string; url: string }
export interface BackupResult { name: string; file: string; bytes: number; pruned: number }

/** Tách mật khẩu khỏi URL để không lộ trong danh sách tiến trình; pg_dump nhận mật khẩu qua PGPASSWORD. */
export function splitPassword(url: string): { url: string; password?: string } {
  const m = url.match(/^(postgres(?:ql)?:\/\/)([^:@/]+):([^@/]*)@(.*)$/);
  if (!m) return { url };
  return { url: `${m[1]}${m[2]}@${m[4]}`, password: decodeURIComponent(m[3]!) };
}

const stamp = (d: Date) => d.toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");

/**
 * Sao lưu một cơ sở dữ liệu bằng pg_dump (định dạng custom), ghi ra tệp tạm rồi đổi tên khi xong,
 * kiểm tra đọc lại được bằng pg_restore --list, rồi chỉ giữ `keep` bản mới nhất của cơ sở đó.
 */
export async function backupOne(item: BackupItem, dir: string, keep: number, now = new Date()): Promise<BackupResult> {
  mkdirSync(dir, { recursive: true });
  const safe = item.name.replace(/[^a-z0-9_-]/gi, "_");
  const final = path.join(dir, `${safe}-${stamp(now)}.dump`);
  const part = `${final}.part`;
  const { url, password } = splitPassword(item.url);
  const env = { ...process.env, ...(password !== undefined ? { PGPASSWORD: password } : {}) };
  try {
    await run("pg_dump", ["-Fc", "--no-owner", "-f", part, `--dbname=${url}`], { env, maxBuffer: 1 << 20 });
    const list = await run("pg_restore", ["--list", part], { maxBuffer: 64 << 20 });
    if (!/TABLE DATA/.test(list.stdout)) throw new Error("Bản sao lưu không có dữ liệu bảng.");
    renameSync(part, final);
  } catch (e) {
    rmSync(part, { force: true });
    const err = e as { code?: string; stderr?: string; message: string };
    if (err.code === "ENOENT") throw new Error("Không tìm thấy pg_dump/pg_restore. Cài postgresql-client cùng phiên bản với máy chủ.");
    throw new Error(`Sao lưu ${item.name} lỗi: ${(err.stderr || err.message).trim().split("\n")[0]}`);
  }
  const re = new RegExp(`^${safe.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-\\d{8}-\\d{4}\\.dump$`);
  const old = readdirSync(dir).filter((f) => re.test(f)).sort().reverse().slice(Math.max(1, keep));
  for (const f of old) rmSync(path.join(dir, f), { force: true });
  return { name: item.name, file: final, bytes: statSync(final).size, pruned: old.length };
}
