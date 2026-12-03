import { describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { backupOne, splitPassword } from "@/server/db/backup";
import { PgRowStore } from "@/server/db/pg-row-store";

const url = process.env.TEST_DATABASE_URL;

describe("splitPassword", () => {
  it("tách mật khẩu khỏi URL", () => {
    expect(splitPassword("postgres://u:p%40ss@h:5432/d")).toEqual({ url: "postgres://u@h:5432/d", password: "p@ss" });
  });
  it("giữ nguyên URL không có mật khẩu hoặc dạng socket", () => {
    expect(splitPassword("postgres://postgres@/db?host=/tmp&port=5544").password).toBeUndefined();
  });
});

describe.skipIf(!url)("sao lưu thật bằng pg_dump", () => {
  it("tạo bản đọc lại được và chỉ giữ số bản mới nhất", async () => {
    const s = new PgRowStore(url!); await s.reset(); await s.close();
    const dir = mkdtempSync(path.join(tmpdir(), "wsbk-"));
    for (const old of ["acme-20200101-0000.dump", "acme-20200102-0000.dump", "acme2-20200101-0000.dump"]) writeFileSync(path.join(dir, old), "x");
    const r = await backupOne({ name: "acme", url: url! }, dir, 2, new Date("2026-12-03T10:00:00Z"));
    expect(r.bytes).toBeGreaterThan(1000);
    expect(r.pruned).toBe(1);
    expect(readdirSync(dir).sort()).toEqual(["acme-20200102-0000.dump", "acme-20261203-1000.dump", "acme2-20200101-0000.dump"]);
  });
  it("lỗi kết nối thì không để lại tệp dở", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "wsbk-"));
    await expect(backupOne({ name: "x", url: "postgres://postgres@/khong_co?host=/tmp&port=5544" }, dir, 3)).rejects.toThrow(/Sao lưu x lỗi/);
    expect(readdirSync(dir)).toEqual([]);
  });
});
