import { describe, it } from "vitest";
import { writeFileSync } from "node:fs";
import { PgRowStore } from "@/server/db/pg-row-store";
import { PostgresStore } from "@/server/db/postgres-store";
import type { DataStore } from "@/server/db/store";
import { buildSeed } from "@/server/db/seed";

// Đo tốc độ kho dữ liệu: BENCH_DATABASE_URL=postgres://... BENCH_SIZES=100000,500000 npx vitest run tests/store-bench.test.ts
const url = process.env.BENCH_DATABASE_URL;
const sizes = (process.env.BENCH_SIZES ?? "0,100000,500000").split(",").map(Number);
const out = process.env.BENCH_OUT;
const kind = process.env.BENCH_STORE ?? "rows"; // rows | blob
const mk = (): DataStore => (kind === "blob" ? new PostgresStore(url!) : new PgRowStore(url!));
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
const ms = (n: number) => `${n.toFixed(0)} ms`;

describe.skipIf(!url)("đo tốc độ kho dữ liệu", () => {
  it("báo cáo", async () => {
    const rows: string[] = ["| Số dòng chuyển động | Kích thước | Đọc lần đầu | Ghi nhỏ (trung vị) | Ghi nhỏ (chậm nhất) | 20 ghi song song |", "| --- | --- | --- | --- | --- | --- |"];
    for (const n of sizes) {
      const store = mk();
      await store.reset();
      const m0 = (await store.read()).movements[0]!;
      const a0 = (await store.read()).audit[0]!;
      await store.mutate((db) => {
        for (let i = 0; i < n; i++) { db.movements.push({ ...m0, id: `bm${i}` }); db.audit.push({ ...a0, id: `ba${i}` }); }
      });
      const mb = (await store.read().then((d) => JSON.stringify(d).length)) / 1e6;
      const fresh = mk();
      let t = performance.now();
      await fresh.read();
      const cold = performance.now() - t;
      const ts: number[] = [];
      for (let i = 0; i < 15; i++) {
        t = performance.now();
        await fresh.mutate((db) => { db.counters["BENCH"] = (db.counters["BENCH"] ?? 0) + 1; db.movements.push({ ...m0, id: `bw${i}` }); });
        ts.push(performance.now() - t);
      }
      t = performance.now();
      await Promise.all(Array.from({ length: 20 }, () => fresh.mutate((db) => { db.counters["BENCH"] = (db.counters["BENCH"] ?? 0) + 1; })));
      const par = performance.now() - t;
      rows.push(`| ${n.toLocaleString("vi-VN")} | ${mb.toFixed(1)} MB | ${ms(cold)} | ${ms(median(ts))} | ${ms(Math.max(...ts))} | ${ms(par)} |`);
      console.log(rows.at(-1));
    }
    await mk().reset();
    if (out) writeFileSync(out, rows.join("\n") + "\n");
  }, 600_000);
});
