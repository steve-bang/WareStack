import "server-only";
import pg from "pg";

const { Pool } = pg;
import type { Db } from "@/domain/types";
import { buildSeed } from "./seed";
import type { DataStore } from "./store";

/**
 * Bản cài đặt DataStore trên PostgreSQL: toàn bộ dữ liệu là một tài liệu JSONB trong bảng `ws_state`.
 * Giao dịch ghi khóa dòng (SELECT … FOR UPDATE) nên nhiều tiến trình/bản sao cùng chạy an toàn.
 * Đây là bước đệm: khi cần truy vấn theo bảng, tách từng collection ra bảng riêng sau cùng giao diện DataStore.
 */
export class PostgresStore implements DataStore {
  private readonly pool: InstanceType<typeof Pool>;
  private ready: Promise<void> | null = null;
  private cache: { version: string; db: Db } | null = null;

  constructor(url: string) {
    this.pool = new Pool({ connectionString: url, max: 5 });
  }

  private init(): Promise<void> {
    this.ready ??= (async () => {
      await this.pool.query(`CREATE TABLE IF NOT EXISTS ws_state (id int PRIMARY KEY, version bigint NOT NULL DEFAULT 1, data jsonb NOT NULL)`);
      await this.pool.query(`INSERT INTO ws_state (id, data) VALUES (1, $1) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(buildSeed())]);
    })();
    return this.ready;
  }

  private static migrate(db: Db): Db {
    db.leads ??= [];
    db.counts ??= [];
    db.waves ??= [];
    db.returns ??= [];
    db.trips ??= [];
    db.periods ??= [];
    db.whTransfers ??= [];
    db.handovers ??= [];
    db.layouts ??= [];
    db.roles ??= [];
    db.recalls ??= [];
    return db;
  }

  async read(): Promise<Readonly<Db>> {
    await this.init();
    const v = await this.pool.query<{ version: string }>(`SELECT version FROM ws_state WHERE id = 1`);
    const version = v.rows[0]!.version;
    if (this.cache?.version === version) return this.cache.db;
    const r = await this.pool.query<{ version: string; data: Db }>(`SELECT version, data FROM ws_state WHERE id = 1`);
    const row = r.rows[0]!;
    this.cache = { version: row.version, db: PostgresStore.migrate(row.data) };
    return this.cache.db;
  }

  async mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
    await this.init();
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const r = await client.query<{ data: Db }>(`SELECT data FROM ws_state WHERE id = 1 FOR UPDATE`);
      const draft = PostgresStore.migrate(structuredClone(r.rows[0]!.data));
      const result = await fn(draft);
      const u = await client.query<{ version: string }>(`UPDATE ws_state SET data = $1, version = version + 1 WHERE id = 1 RETURNING version`, [JSON.stringify(draft)]);
      await client.query("COMMIT");
      this.cache = { version: u.rows[0]!.version, db: draft };
      return result;
    } catch (e) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw e;
    } finally {
      client.release();
    }
  }

  async reset(): Promise<void> {
    await this.mutate((db) => {
      Object.assign(db, buildSeed());
    });
  }
}
