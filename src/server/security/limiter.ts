import "server-only";
import pg from "pg";
import { rateLimit } from "./rate-limit";

const { Pool } = pg;

export interface FailPolicy {
  /** Số lần sai trong `windowMs` thì bắt đầu chặn. */
  max: number;
  windowMs: number;
  /** Thời gian chặn tăng dần theo từng đợt chặn liên tiếp; đợt sau cùng lặp lại mãi. */
  blockMs: readonly number[];
}

export interface FailResult { count: number; blockedMs: number; justBlocked: boolean }

/** Bộ giới hạn tần suất. Bản Postgres dùng chung giữa mọi bản sao; bản bộ nhớ chỉ cho một tiến trình. */
export interface Limiter {
  /** Tính một lần gọi trong cửa sổ cố định. `false` nếu vượt `max`. */
  hit(key: string, max: number, windowMs: number): Promise<boolean>;
  /** Số mili giây còn bị chặn (0 nếu không bị chặn). */
  check(key: string): Promise<number>;
  /** Ghi một lần sai. Đủ `max` lần thì bắt đầu chặn. */
  fail(key: string, policy: FailPolicy): Promise<FailResult>;
  /** Xóa đếm (đăng nhập đúng). */
  clear(key: string): Promise<void>;
}

interface Entry { n: number; level: number; windowStart: number; blockedUntil: number }
const HOUR = 3_600_000;

export class MemoryLimiter implements Limiter {
  private readonly map = new Map<string, Entry>();
  constructor(private readonly clock: () => number = Date.now) {}

  async hit(key: string, max: number, windowMs: number): Promise<boolean> {
    return rateLimit(`h:${key}`, max, windowMs, this.clock());
  }

  async check(key: string): Promise<number> {
    return Math.max(0, (this.map.get(key)?.blockedUntil ?? 0) - this.clock());
  }

  async fail(key: string, p: FailPolicy): Promise<FailResult> {
    const now = this.clock();
    if (this.map.size > 5000) for (const [k, e] of this.map) if (e.blockedUntil < now && e.windowStart < now - HOUR) this.map.delete(k);
    const e = this.map.get(key) ?? { n: 0, level: 0, windowStart: now, blockedUntil: 0 };
    if (e.blockedUntil > now) return { count: e.n, blockedMs: e.blockedUntil - now, justBlocked: false };
    if (e.windowStart < now - p.windowMs) { e.n = 0; e.windowStart = now; if (e.blockedUntil < now - HOUR) e.level = 0; }
    e.n += 1;
    this.map.set(key, e);
    if (e.n < p.max) return { count: e.n, blockedMs: 0, justBlocked: false };
    const ms = p.blockMs.at(Math.min(e.level, p.blockMs.length - 1))!;
    e.blockedUntil = now + ms;
    e.level += 1;
    e.n = 0;
    return { count: p.max, blockedMs: ms, justBlocked: true };
  }

  async clear(key: string): Promise<void> {
    this.map.delete(key);
  }
}

export class PgLimiter implements Limiter {
  private readonly pool: InstanceType<typeof Pool>;
  private ready: Promise<void> | null = null;

  constructor(url: string) {
    this.pool = new Pool({ connectionString: url, max: 3 });
    this.pool.on("error", (e) => console.error("[limiter] kết nối nhàn rỗi lỗi:", e.message));
  }

  private init(): Promise<void> {
    this.ready ??= this.pool
      .query(`CREATE TABLE IF NOT EXISTS ws_rate (key text PRIMARY KEY, n int NOT NULL, level int NOT NULL DEFAULT 0, window_start timestamptz NOT NULL, blocked_until timestamptz)`)
      .then(() => undefined)
      .catch((e) => { this.ready = null; throw e; });
    return this.ready;
  }

  private async sweep(): Promise<void> {
    if (Math.random() < 0.01) await this.pool.query(`DELETE FROM ws_rate WHERE (blocked_until IS NULL OR blocked_until < now()) AND window_start < now() - interval '2 hours'`).catch(() => undefined);
  }

  async hit(key: string, max: number, windowMs: number): Promise<boolean> {
    await this.init();
    const r = await this.pool.query<{ n: number }>(
      `INSERT INTO ws_rate (key, n, window_start) VALUES ($1, 1, now())
       ON CONFLICT (key) DO UPDATE SET
         n = CASE WHEN ws_rate.window_start < now() - make_interval(secs => $2::float8 / 1000) THEN 1 ELSE ws_rate.n + 1 END,
         window_start = CASE WHEN ws_rate.window_start < now() - make_interval(secs => $2::float8 / 1000) THEN now() ELSE ws_rate.window_start END
       RETURNING n`, [`h:${key}`, windowMs]);
    await this.sweep();
    return r.rows[0]!.n <= max;
  }

  async check(key: string): Promise<number> {
    await this.init();
    const r = await this.pool.query<{ ms: number | null }>(`SELECT GREATEST(0, EXTRACT(EPOCH FROM (blocked_until - now())) * 1000)::float8 AS ms FROM ws_rate WHERE key = $1`, [key]);
    return Math.ceil(r.rows[0]?.ms ?? 0);
  }

  async fail(key: string, p: FailPolicy): Promise<FailResult> {
    await this.init();
    const expired = `ws_rate.window_start < now() - make_interval(secs => $2::float8 / 1000)`;
    const r = await this.pool.query<{ n: number; blocked_ms: number }>(
      `INSERT INTO ws_rate (key, n, level, window_start) VALUES ($1, 1, 0, now())
       ON CONFLICT (key) DO UPDATE SET
         n = CASE WHEN ws_rate.blocked_until > now() THEN ws_rate.n WHEN ${expired} THEN 1 ELSE ws_rate.n + 1 END,
         level = CASE WHEN ws_rate.blocked_until > now() THEN ws_rate.level WHEN ${expired} AND (ws_rate.blocked_until IS NULL OR ws_rate.blocked_until < now() - interval '1 hour') THEN 0 ELSE ws_rate.level END,
         window_start = CASE WHEN ws_rate.blocked_until > now() THEN ws_rate.window_start WHEN ${expired} THEN now() ELSE ws_rate.window_start END
       RETURNING n, GREATEST(0, EXTRACT(EPOCH FROM (blocked_until - now())) * 1000)::float8 AS blocked_ms`, [key, p.windowMs]);
    const row = r.rows[0]!;
    await this.sweep();
    if (row.blocked_ms > 0) return { count: row.n, blockedMs: Math.ceil(row.blocked_ms), justBlocked: false };
    if (row.n < p.max) return { count: row.n, blockedMs: 0, justBlocked: false };
    // Chỉ một lệnh thắng khi nhiều tiến trình cùng chạm ngưỡng: điều kiện kiểm lại n và blocked_until trên dòng đã khóa.
    const steps = `ARRAY[${p.blockMs.map((x) => Math.round(x)).join(",")}]::bigint[]`;
    const b = await this.pool.query<{ ms: number }>(
      `UPDATE ws_rate SET blocked_until = now() + make_interval(secs => (${steps})[LEAST(level + 1, ${p.blockMs.length})]::float8 / 1000), level = level + 1, n = 0
       WHERE key = $1 AND n >= $2 AND (blocked_until IS NULL OR blocked_until <= now())
       RETURNING (${steps})[LEAST(level, ${p.blockMs.length})]::float8 AS ms`, [key, p.max]);
    if (b.rows[0]) return { count: p.max, blockedMs: Math.round(b.rows[0].ms), justBlocked: true };
    return { count: row.n, blockedMs: await this.check(key), justBlocked: false };
  }

  async clear(key: string): Promise<void> {
    await this.init();
    await this.pool.query(`DELETE FROM ws_rate WHERE key = $1`, [key]);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

const g = globalThis as unknown as { __wsLimiter?: Limiter };

/** Có DATABASE_URL thì dùng chung qua Postgres (nhiều bản sao), không thì dùng bộ nhớ. */
export function getLimiter(): Limiter {
  g.__wsLimiter ??= process.env.DATABASE_URL ? new PgLimiter(process.env.DATABASE_URL) : new MemoryLimiter();
  return g.__wsLimiter;
}

/** Cho các chỗ ít rủi ro (form công khai, tra cứu): bảng đếm lỗi thì cho qua và ghi log, không chặn người dùng thật. */
export async function allowHit(key: string, max: number, windowMs: number): Promise<boolean> {
  try {
    return await getLimiter().hit(key, max, windowMs);
  } catch (e) {
    console.error("[limiter] bỏ qua giới hạn vì lỗi:", (e as Error).message);
    return true;
  }
}
