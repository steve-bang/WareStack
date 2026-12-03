import "server-only";
import pg from "pg";
import type { Db } from "@/domain/types";
import { buildSeed } from "./seed";
import type { DataStore } from "./store";

const { Pool } = pg;
type Client = pg.PoolClient;
type Row = Record<string, unknown>;

/** [tên trong Db, tên bảng, cột khóa]. Tên bảng cố định trong mã nên ghép vào câu lệnh SQL là an toàn. */
const COLLECTIONS = [
  ["users", "ws_users", "id"], ["warehouses", "ws_warehouses", "id"], ["categories", "ws_categories", "id"], ["products", "ws_products", "id"],
  ["suppliers", "ws_suppliers", "id"], ["customers", "ws_customers", "id"], ["lots", "ws_lots", "id"], ["purchaseOrders", "ws_purchase_orders", "id"],
  ["receipts", "ws_receipts", "id"], ["salesOrders", "ws_sales_orders", "id"], ["issues", "ws_issues", "id"], ["movements", "ws_movements", "id"],
  ["audit", "ws_audit", "id"], ["leads", "ws_leads", "id"], ["counts", "ws_counts", "id"], ["waves", "ws_waves", "id"], ["returns", "ws_returns", "id"],
  ["trips", "ws_trips", "id"], ["periods", "ws_periods", "key"], ["whTransfers", "ws_wh_transfers", "id"], ["handovers", "ws_handovers", "id"],
  ["layouts", "ws_layouts", "id"], ["roles", "ws_roles", "id"], ["recalls", "ws_recalls", "id"],
] as const satisfies readonly (readonly [keyof Db, string, string])[];

/** Hai loại phình nhanh nhất và chỉ được thêm: trong giao dịch ghi chỉ có `push`; đọc được nhưng không sửa hay xóa được. */
const APPEND_ONLY = new Set<string>(["movements", "audit"]);
const CHUNK = 2000;

export interface WriteStats { inserted: number; updated: number; deleted: number; appended: number }

const MUTATORS = new Set(["pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin"]);

/**
 * Mảng chỉ-thêm trong giao dịch ghi: `push` đi vào `sink`, mọi cách đọc thấy cả dữ liệu cũ lẫn phần vừa thêm,
 * còn sửa hoặc xóa dòng đã có thì bị chặn (vì kho chỉ ghi thêm cho hai loại này).
 */
function appendOnly(name: string, base: readonly Row[], sink: Row[]): never[] {
  const deny = () => { throw new Error(`"${name}" chỉ được thêm bản ghi, không sửa hay xóa trong giao dịch ghi.`); };
  const view = (): readonly Row[] => (sink.length ? [...base, ...sink] : base);
  return new Proxy([] as unknown[], {
    get(_t, p) {
      if (p === "push") return (...items: Row[]) => sink.push(...items);
      if (typeof p === "string" && MUTATORS.has(p)) return deny;
      if (p === "length") return base.length + sink.length;
      const v = view();
      const val = Reflect.get(v, p) as unknown;
      return typeof val === "function" ? (val as (...a: unknown[]) => unknown).bind(v) : val;
    },
    set: deny, deleteProperty: deny, defineProperty: deny,
  }) as never[];
}

const coreOf = (db: Pick<Db, "schemaVersion" | "company" | "counters">) => JSON.stringify({ schemaVersion: db.schemaVersion, company: db.company, counters: db.counters });
const arr = (db: unknown, k: string) => (db as Record<string, Row[]>)[k]!;

/**
 * Kho PostgreSQL theo bảng: mỗi loại dữ liệu một bảng `ws_*` (id, pos, data JSONB).
 * Một giao dịch ghi chỉ ghi các dòng thật sự đổi; bản ghi biến động và nhật ký chỉ được thêm.
 * Vẫn khóa theo công ty khi ghi (SELECT … FOR UPDATE trên ws_meta) nên hành vi giống kho cũ.
 */
export class PgRowStore implements DataStore {
  private readonly pool: InstanceType<typeof Pool>;
  private ready: Promise<void> | null = null;
  private cache: { version: string; db: Db } | null = null;
  private snap: Map<string, Map<string, { s: string; pos: number }>> | null = null;
  lastWrite: WriteStats = { inserted: 0, updated: 0, deleted: 0, appended: 0 };

  /** `initial`: dữ liệu khởi tạo khi cơ sở dữ liệu còn trống (mặc định là dữ liệu mẫu). Công ty mới dùng bản trống. */
  constructor(url: string, private readonly opts: { initial?: () => Db; poolSize?: number } = {}) {
    this.pool = new Pool({ connectionString: url, max: opts.poolSize ?? 5 });
    // Kết nối nhàn rỗi bị máy chủ ngắt (khởi động lại, xóa cơ sở) không được làm sập tiến trình; lần truy vấn sau tự nối lại.
    this.pool.on("error", (e) => console.error("[pg-row-store] kết nối nhàn rỗi lỗi:", e.message));
  }

  /** Đóng các kết nối. Dùng khi bỏ một kho khỏi bộ nhớ đệm. */
  async close(): Promise<void> {
    await this.queue.catch(() => undefined);
    await this.pool.end();
  }

  private init(): Promise<void> {
    this.ready ??= (async () => {
      const c = await this.pool.connect();
      try {
        await c.query("BEGIN");
        await c.query("SELECT pg_advisory_xact_lock(727001)");
        await c.query(`CREATE TABLE IF NOT EXISTS ws_meta (key text PRIMARY KEY, data jsonb NOT NULL, version bigint NOT NULL DEFAULT 1)`);
        for (const [, t] of COLLECTIONS) {
          await c.query(`CREATE TABLE IF NOT EXISTS ${t} (id text PRIMARY KEY, pos bigint NOT NULL, data jsonb NOT NULL)`);
          await c.query(`CREATE INDEX IF NOT EXISTS ${t}_pos ON ${t} (pos)`);
        }
        const has = await c.query(`SELECT 1 FROM ws_meta WHERE key = 'core'`);
        if (has.rowCount === 0) {
          let db: Db | null = null;
          const legacy = await c.query<{ r: string | null }>(`SELECT to_regclass('ws_state')::text AS r`);
          if (legacy.rows[0]!.r) {
            const old = await c.query<{ data: Db }>(`SELECT data FROM ws_state WHERE id = 1`);
            if (old.rows[0]) {
              db = old.rows[0].data;
              for (const [k] of COLLECTIONS) (db as unknown as Record<string, unknown>)[k] ??= [];
            }
          }
          db ??= (this.opts.initial ?? buildSeed)();
          await this.writeAll(c, db);
          await c.query(`INSERT INTO ws_meta (key, data, version) VALUES ('core', $1, 1)`, [coreOf(db)]);
        }
        await c.query("COMMIT");
      } catch (e) {
        await c.query("ROLLBACK").catch(() => undefined);
        this.ready = null;
        throw e;
      } finally {
        c.release();
      }
    })();
    return this.ready;
  }

  private async writeAll(c: Client, db: Db): Promise<void> {
    for (const [k, t] of COLLECTIONS) await this.insertRows(c, t, arr(db, k).map((row, i) => ({ id: String(row[k === "periods" ? "key" : "id"]), pos: i, json: JSON.stringify(row) })), false);
  }

  private async insertRows(c: Client, table: string, rows: { id: string; pos: number; json: string }[], upsert: boolean): Promise<void> {
    const tail = upsert ? ` ON CONFLICT (id) DO UPDATE SET pos = EXCLUDED.pos, data = EXCLUDED.data` : "";
    for (let i = 0; i < rows.length; i += CHUNK) {
      const ch = rows.slice(i, i + CHUNK);
      await c.query(`INSERT INTO ${table} (id, pos, data) SELECT a, b, d::jsonb FROM unnest($1::text[], $2::bigint[], $3::text[]) AS t(a, b, d)${tail}`, [ch.map((r) => r.id), ch.map((r) => r.pos), ch.map((r) => r.json)]);
    }
  }

  private async loadAll(q: Pick<Client, "query">): Promise<{ version: string; db: Db }> {
    const core = await q.query<{ data: Pick<Db, "schemaVersion" | "company" | "counters">; version: string }>(`SELECT data, version FROM ws_meta WHERE key = 'core'`);
    const parts = await Promise.all(COLLECTIONS.map(([, t]) => q.query<{ data: Row }>(`SELECT data FROM ${t} ORDER BY pos`)));
    const db: Record<string, unknown> = { ...core.rows[0]!.data };
    COLLECTIONS.forEach(([k], i) => { db[k] = parts[i]!.rows.map((r) => r.data); });
    return { version: String(core.rows[0]!.version), db: db as unknown as Db };
  }

  async read(): Promise<Readonly<Db>> {
    await this.init();
    const v = await this.pool.query<{ version: string }>(`SELECT version FROM ws_meta WHERE key = 'core'`);
    const version = String(v.rows[0]!.version);
    if (this.cache?.version === version) return this.cache.db;
    this.cache = await this.loadAll(this.pool);
    this.snap = null;
    return this.cache.db;
  }

  private snapshotOf(base: Db): Map<string, Map<string, { s: string; pos: number }>> {
    if (this.snap) return this.snap;
    const snap = new Map<string, Map<string, { s: string; pos: number }>>();
    for (const [k, , key] of COLLECTIONS) {
      if (APPEND_ONLY.has(k)) continue;
      const m = new Map<string, { s: string; pos: number }>();
      arr(base, k).forEach((row, i) => m.set(String(row[key]), { s: JSON.stringify(row), pos: i }));
      snap.set(k, m);
    }
    return (this.snap = snap);
  }

  private queue: Promise<unknown> = Promise.resolve();

  /** Trong một tiến trình các giao dịch ghi xếp hàng, để bộ nhớ đệm kịp cập nhật trước giao dịch kế tiếp. Giữa các tiến trình vẫn dùng khóa của Postgres. */
  mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
    const run = () => this.mutateNow(fn);
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async mutateNow<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
    await this.init();
    const c = await this.pool.connect();
    try {
      await c.query("BEGIN");
      const lock = await c.query<{ version: string }>(`SELECT version FROM ws_meta WHERE key = 'core' FOR UPDATE`);
      const version = String(lock.rows[0]!.version);
      if (this.cache?.version !== version) { this.cache = await this.loadAll(c); this.snap = null; }
      const base = this.cache!.db;
      const oldSnap = this.snapshotOf(base);

      const draft: Record<string, unknown> = { schemaVersion: base.schemaVersion, company: structuredClone(base.company), counters: { ...base.counters } };
      const appended: Record<string, Row[]> = {};
      for (const [k] of COLLECTIONS) {
        if (APPEND_ONLY.has(k)) { appended[k] = []; draft[k] = appendOnly(k, arr(base, k), appended[k]!); } else draft[k] = structuredClone(arr(base, k));
      }
      const result = await fn(draft as unknown as Db);

      const stats: WriteStats = { inserted: 0, updated: 0, deleted: 0, appended: 0 };
      const nextSnap = new Map(oldSnap);
      let touched = 0;
      for (const [k, t, key] of COLLECTIONS) {
        if (APPEND_ONLY.has(k)) {
          const items = appended[k]!;
          if (items.length === 0) continue;
          const next = Number((await c.query<{ n: string }>(`SELECT COALESCE(MAX(pos), -1) + 1 AS n FROM ${t}`)).rows[0]!.n);
          await this.insertRows(c, t, items.map((row, i) => ({ id: String(row.id), pos: next + i, json: JSON.stringify(row) })), false);
          stats.appended += items.length;
          continue;
        }
        const old = oldSnap.get(k)!;
        const next = new Map<string, { s: string; pos: number }>();
        const ups: { id: string; pos: number; json: string }[] = [];
        arr(draft, k).forEach((row, i) => {
          const id = String(row[key]);
          if (next.has(id)) throw new Error(`Trùng khóa "${id}" trong ${k}.`);
          const s = JSON.stringify(row);
          next.set(id, { s, pos: i });
          const o = old.get(id);
          if (o && o.s === s && o.pos === i) return;
          if (!o) stats.inserted++; else if (o.s !== s) stats.updated++;
          ups.push({ id, pos: i, json: s });
        });
        const dels = [...old.keys()].filter((id) => !next.has(id));
        touched += ups.length;
        if (ups.length) await this.insertRows(c, t, ups, true);
        touched += dels.length;
        if (dels.length) { await c.query(`DELETE FROM ${t} WHERE id = ANY($1::text[])`, [dels]); stats.deleted += dels.length; }
        nextSnap.set(k, next);
      }

      const core = coreOf(draft as unknown as Db);
      const coreChanged = core !== coreOf(base);
      const changed = coreChanged || touched + stats.appended > 0;
      if (!changed) { await c.query("COMMIT"); this.lastWrite = stats; return result; }
      const u = await c.query<{ version: string }>(`UPDATE ws_meta SET data = $1::jsonb, version = version + 1 WHERE key = 'core' RETURNING version`, [core]);
      await c.query("COMMIT");

      const merged: Record<string, unknown> = { schemaVersion: draft.schemaVersion, company: draft.company, counters: draft.counters };
      for (const [k] of COLLECTIONS) merged[k] = APPEND_ONLY.has(k) ? [...arr(base, k), ...appended[k]!] : draft[k];
      this.cache = { version: String(u.rows[0]!.version), db: merged as unknown as Db };
      this.snap = nextSnap;
      this.lastWrite = stats;
      return result;
    } catch (e) {
      await c.query("ROLLBACK").catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }

  async reset(): Promise<void> {
    await this.init();
    const c = await this.pool.connect();
    try {
      await c.query("BEGIN");
      await c.query(`SELECT version FROM ws_meta WHERE key = 'core' FOR UPDATE`);
      await c.query(`TRUNCATE ${COLLECTIONS.map(([, t]) => t).join(", ")}`);
      const seed = buildSeed();
      await this.writeAll(c, seed);
      await c.query(`UPDATE ws_meta SET data = $1::jsonb, version = version + 1 WHERE key = 'core'`, [coreOf(seed)]);
      await c.query("COMMIT");
      this.cache = null;
      this.snap = null;
    } catch (e) {
      await c.query("ROLLBACK").catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }
}
