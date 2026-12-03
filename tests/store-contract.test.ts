import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { Db } from "@/domain/types";
import { PgRowStore } from "@/server/db/pg-row-store";
import { PostgresStore } from "@/server/db/postgres-store";
import { JsonFileStore, type DataStore } from "@/server/db/store";

/**
 * Bộ test chung cho mọi cách lưu dữ liệu. Kho mới (theo bảng, nhiều công ty) phải qua đúng bộ này
 * mà không sửa test. Chạy kho Postgres khi có TEST_DATABASE_URL.
 */
const url = process.env.TEST_DATABASE_URL;
const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const makers: { name: string; skip: boolean; make: () => DataStore; same: (a: DataStore) => DataStore }[] = [
  { name: "JsonFileStore", skip: false, make: () => { const d = mkdtempSync(path.join(os.tmpdir(), "ws-contract-")); dirs.push(d); return new JsonFileStore(d); }, same: () => { throw new Error("n/a"); } },
  { name: "PgRowStore", skip: !url, make: () => new PgRowStore(url!), same: () => new PgRowStore(url!) },
  { name: "PostgresStore", skip: !url, make: () => new PostgresStore(url!), same: () => new PostgresStore(url!) },
];

for (const m of makers) {
  describe.skipIf(m.skip)(`DataStore: ${m.name}`, () => {
    const fresh = async () => { const s = m.make(); await s.reset(); return s; };

    it("nạp dữ liệu mẫu và có đủ các loại dữ liệu", async () => {
      const db = await (await fresh()).read();
      expect(db.company.name).toBeTruthy();
      for (const k of ["users", "warehouses", "products", "lots", "movements", "audit", "recalls", "roles", "layouts"] as const) expect(Array.isArray(db[k]), k).toBe(true);
      expect(db.products.length).toBeGreaterThan(0);
    });

    it("giao dịch lỗi thì không lưu gì", async () => {
      const s = await fresh();
      const before = (await s.read()).lots.length;
      await expect(s.mutate((db) => { db.counters["X"] = 99; db.lots.pop(); throw new Error("hỏng giữa chừng"); })).rejects.toThrow("hỏng giữa chừng");
      const after = await s.read();
      expect(after.counters["X"]).toBeUndefined();
      expect(after.lots.length).toBe(before);
    });

    it("nhiều giao dịch chạy song song không mất cập nhật", async () => {
      const s = await fresh();
      await Promise.all(Array.from({ length: 25 }, () => s.mutate((db) => { db.counters["N"] = (db.counters["N"] ?? 0) + 1; })));
      expect((await s.read()).counters["N"]).toBe(25);
    });

    it("thêm, sửa, xóa ở nhiều loại dữ liệu đều được lưu", async () => {
      const s = await fresh();
      const m0 = (await s.read()).movements[0]!;
      await s.mutate((db) => {
        db.movements.push({ ...m0, id: "contract-m1" });
        db.products[0]!.name = "Tên đã sửa";
        db.lots.pop();
        db.counters["THH-2026"] = 7;
      });
      const db = await s.read();
      expect(db.movements.some((x) => x.id === "contract-m1")).toBe(true);
      expect(db.products[0]!.name).toBe("Tên đã sửa");
      expect(db.counters["THH-2026"]).toBe(7);
    });

    it("thứ tự các dòng được giữ nguyên", async () => {
      const s = await fresh();
      const ids = (await s.read()).products.map((p) => p.id);
      await s.mutate((db) => { db.counters["touch"] = 1; });
      expect((await s.read()).products.map((p) => p.id)).toEqual(ids);
    });

    it("đọc lại ra đúng dữ liệu đã ghi (không mất trường nào)", async () => {
      const s = await fresh();
      await s.mutate((db) => { db.counters["rt"] = 1; });
      const a = JSON.parse(JSON.stringify(await s.read())) as Db;
      if (m.name !== "JsonFileStore") {
        const other = m.same(s);
        expect(JSON.parse(JSON.stringify(await other.read()))).toEqual(a);
      } else {
        expect(a.counters["rt"]).toBe(1);
      }
    });

    it("đặt lại về dữ liệu mẫu", async () => {
      const s = await fresh();
      await s.mutate((db) => { db.counters["junk"] = 1; db.products.length = 0; });
      await s.reset();
      const db = await s.read();
      expect(db.counters["junk"]).toBeUndefined();
      expect(db.products.length).toBeGreaterThan(0);
    });
  });
}
