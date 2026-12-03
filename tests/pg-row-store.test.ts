import { afterAll, describe, expect, it } from "vitest";
import pg from "pg";
import type { Ctx } from "@/domain/commands/context";
import { createRecall } from "@/domain/commands/recalls";
import type { Db } from "@/domain/types";
import { PgRowStore } from "@/server/db/pg-row-store";

// Chạy khi có PostgreSQL: TEST_DATABASE_URL=postgres://... npx vitest run tests/pg-row-store.test.ts
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("PgRowStore", () => {
  const store = new PgRowStore(url!);
  afterAll(async () => { await store.reset(); });

  it("chỉ ghi dòng thật sự đổi", async () => {
    await store.reset();
    await store.read();
    await store.mutate((db) => { db.products[0]!.name = "Đổi tên 1"; });
    expect(store.lastWrite).toMatchObject({ inserted: 0, updated: 1, deleted: 0, appended: 0 });
    await store.mutate(() => undefined);
    expect(store.lastWrite).toMatchObject({ inserted: 0, updated: 0, deleted: 0, appended: 0 });
  });

  it("ghi nhận thêm, sửa, xóa và thêm bản ghi chỉ-thêm", async () => {
    await store.reset();
    const db0 = await store.read();
    const lot = db0.lots[0]!;
    const mv = db0.movements[0]!;
    const au = db0.audit[0]!;
    const before = { lots: db0.lots.length, mv: db0.movements.length, au: db0.audit.length };
    await store.mutate((db) => {
      db.lots.push({ ...lot, id: "row-test-lot" });
      db.lots[0]!.onHand += 1;
      db.suppliers.pop();
      db.movements.push({ ...mv, id: "row-test-mv" });
      db.audit.push({ ...au, id: "row-test-au" });
    });
    expect(store.lastWrite).toMatchObject({ inserted: 1, updated: 1, deleted: 1, appended: 2 });
    const other = new PgRowStore(url!);
    const db = await other.read();
    expect(db.lots.length).toBe(before.lots + 1);
    expect(db.movements.length).toBe(before.mv + 1);
    expect(db.audit.length).toBe(before.au + 1);
    expect(db.movements.at(-1)!.id).toBe("row-test-mv");
  });

  it("đọc được bản ghi chỉ-thêm trong giao dịch, thấy cả phần vừa thêm; sửa hoặc xóa thì bị chặn", async () => {
    await store.reset();
    const db0 = await store.read();
    const n = db0.movements.length;
    const mv = db0.movements[0]!;
    await store.mutate((db) => {
      expect(db.movements.length).toBe(n);
      expect(db.movements.some((m) => m.id === mv.id)).toBe(true);
      db.movements.push({ ...mv, id: "read-after-push" });
      expect(db.movements.length).toBe(n + 1);
      expect(db.movements.some((m) => m.id === "read-after-push")).toBe(true);
      expect(db.movements.at(-1)!.id).toBe("read-after-push");
    });
    await expect(store.mutate((db) => { db.movements.pop(); })).rejects.toThrow(/chỉ được thêm/);
    await expect(store.mutate((db) => { (db.audit as unknown[])[0] = {}; })).rejects.toThrow(/chỉ được thêm/);
    await expect(store.mutate((db) => { db.movements.length = 0; })).rejects.toThrow();
    expect((await store.read()).movements.length).toBe(n + 1);
  });

  it("chạy lệnh nghiệp vụ thật (mở đợt thu hồi) trên kho theo bảng và lưu đủ", async () => {
    await store.reset();
    const db0 = await store.read();
    const lot = db0.lots.find((l) => l.onHand > 0 && !l.qualityHold)!;
    const ctx = (db: Db): Ctx => ({ db, actor: { id: "u_khoa", role: "warehouse_manager" }, now: new Date("2026-12-02T01:00:00Z") });
    const rec = await store.mutate((db) => createRecall(ctx(db), { productId: lot.productId, lotNo: lot.lotNo, reason: "Kiểm thử kho theo bảng" }));
    expect(store.lastWrite.inserted).toBeGreaterThanOrEqual(1);
    const other = new PgRowStore(url!);
    const db = await other.read();
    expect(db.recalls.find((r) => r.id === rec.id)?.lotNo).toBe(lot.lotNo);
    expect(db.lots.filter((l) => l.productId === lot.productId && l.lotNo === lot.lotNo).every((l) => l.qualityHold)).toBe(true);
    expect(db.audit.some((a) => a.action.startsWith("recall."))).toBe(true);
  });

  it("thêm trùng id bản ghi chỉ-thêm thì cả giao dịch bị hủy", async () => {
    await store.reset();
    const db0 = await store.read();
    const mv = db0.movements[0]!;
    await expect(store.mutate((db) => { db.counters["DUP"] = 1; db.movements.push({ ...mv }); })).rejects.toThrow();
    expect((await store.read()).counters["DUP"]).toBeUndefined();
  });

  it("đổi thứ tự dòng thì thứ tự mới được lưu", async () => {
    await store.reset();
    await store.mutate((db) => { db.products.reverse(); });
    const ids = (await store.read()).products.map((p) => p.id);
    const other = new PgRowStore(url!);
    expect((await other.read()).products.map((p) => p.id)).toEqual(ids);
  });

  it("hai tiến trình ghi xen kẽ vẫn thấy dữ liệu của nhau", async () => {
    await store.reset();
    const other = new PgRowStore(url!);
    await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? store : other).mutate((db) => {
      db.counters["M"] = (db.counters["M"] ?? 0) + 1;
      db.movements.push({ id: `x${i}` } as never);
    })));
    expect((await other.read()).counters["M"]).toBe(20);
    expect((await store.read()).movements.filter((m) => m.id.startsWith("x")).length).toBe(20);
  });

  it("tự chuyển dữ liệu từ kho cũ (một dòng JSONB) khi bảng mới chưa có", async () => {
    const admin = new pg.Pool({ connectionString: url! });
    const legacy = await store.read();
    const doc = JSON.parse(JSON.stringify(legacy));
    doc.products[0].name = "Từ kho cũ";
    await admin.query(`DROP TABLE IF EXISTS ws_meta, ws_users, ws_warehouses, ws_categories, ws_products, ws_suppliers, ws_customers, ws_lots, ws_purchase_orders, ws_receipts, ws_sales_orders, ws_issues, ws_movements, ws_audit, ws_leads, ws_counts, ws_waves, ws_returns, ws_trips, ws_periods, ws_wh_transfers, ws_handovers, ws_layouts, ws_roles, ws_recalls`);
    await admin.query(`CREATE TABLE IF NOT EXISTS ws_state (id int PRIMARY KEY, version bigint NOT NULL DEFAULT 1, data jsonb NOT NULL)`);
    await admin.query(`INSERT INTO ws_state (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`, [JSON.stringify(doc)]);
    const migrated = new PgRowStore(url!);
    const db = await migrated.read();
    expect(db.products[0]!.name).toBe("Từ kho cũ");
    expect(db.products.length).toBe(legacy.products.length);
    expect(db.movements.length).toBe(legacy.movements.length);
    await admin.query(`DROP TABLE ws_state`);
    await admin.end();
  });
});

describe.skipIf(!url)("đối chiếu dữ liệu sau khi chuyển từ kho cũ", () => {
  it("khớp ngay sau khi chuyển; lệch đúng loại dữ liệu khi có thay đổi", async () => {
    const { verifyAgainstLegacy } = await import("@/server/db/verify");
    const admin = new pg.Pool({ connectionString: url! });
    const seeded = new PgRowStore(url!);
    await seeded.reset();
    const doc = JSON.parse(JSON.stringify(await seeded.read()));
    await seeded.close();
    await admin.query(`DROP TABLE IF EXISTS ws_meta, ws_users, ws_warehouses, ws_categories, ws_products, ws_suppliers, ws_customers, ws_lots, ws_purchase_orders, ws_receipts, ws_sales_orders, ws_issues, ws_movements, ws_audit, ws_leads, ws_counts, ws_waves, ws_returns, ws_trips, ws_periods, ws_wh_transfers, ws_handovers, ws_layouts, ws_roles, ws_recalls`);
    await admin.query(`CREATE TABLE IF NOT EXISTS ws_state (id int PRIMARY KEY, version bigint NOT NULL DEFAULT 1, data jsonb NOT NULL)`);
    await admin.query(`INSERT INTO ws_state (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`, [JSON.stringify(doc)]);

    const first = await verifyAgainstLegacy(url!); // lần đọc đầu tự chuyển dữ liệu
    expect(first.hasLegacy).toBe(true);
    expect(first.ok).toBe(true);
    expect(first.checks.every((c) => c.same)).toBe(true);
    expect(first.checks.find((c) => c.name === "products")!.legacy).toBe(doc.products.length);

    const s = new PgRowStore(url!);
    await s.mutate((db) => { db.products[0]!.name = "Đã đổi sau khi chuyển"; db.movements.push({ ...doc.movements[0], id: "verify-extra" }); });
    await s.close();
    const after = await verifyAgainstLegacy(url!);
    expect(after.ok).toBe(false);
    expect(after.checks.filter((c) => !c.same).map((c) => c.name).sort()).toEqual(["movements", "products"]);

    await admin.query(`DROP TABLE ws_state`);
    expect((await verifyAgainstLegacy(url!)).hasLegacy).toBe(false);
    await admin.end();
    await new PgRowStore(url!).reset();
  });
});
