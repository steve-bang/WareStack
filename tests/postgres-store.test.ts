import { afterAll, describe, expect, it } from "vitest";
import { PostgresStore } from "@/server/db/postgres-store";

// Chạy khi có PostgreSQL: TEST_DATABASE_URL=postgres://... npm test
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("PostgresStore", () => {
  const store = new PostgresStore(url!);
  afterAll(async () => { await store.reset(); });

  it("nạp dữ liệu mẫu lần đầu", async () => {
    await store.reset();
    const db = await store.read();
    expect(db.products.length).toBeGreaterThan(0);
    expect(db.leads).toEqual([]);
  });

  it("giao dịch lỗi thì không lưu gì", async () => {
    const before = (await store.read()).counters["X"] ?? 0;
    await expect(store.mutate((db) => { db.counters["X"] = 99; throw new Error("hỏng giữa chừng"); })).rejects.toThrow();
    expect((await store.read()).counters["X"] ?? 0).toBe(before);
  });

  it("nhiều giao dịch song song không làm mất cập nhật", async () => {
    await Promise.all(Array.from({ length: 25 }, () => store.mutate((db) => { db.counters["N"] = (db.counters["N"] ?? 0) + 1; })));
    expect((await store.read()).counters["N"]).toBe(25);
  });

  it("hai tiến trình (hai kết nối) cùng ghi vẫn nhất quán", async () => {
    const other = new PostgresStore(url!);
    await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? store : other).mutate((db) => { db.counters["M"] = (db.counters["M"] ?? 0) + 1; })));
    expect((await other.read()).counters["M"]).toBe(20);
    expect((await store.read()).counters["M"]).toBe(20);
  });
});
