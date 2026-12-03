import "server-only";
import pg from "pg";
import { buildBlank } from "./seed";
import { PgRowStore } from "./pg-row-store";

const { Pool } = pg;

/**
 * Mỗi công ty (tenant) một cơ sở dữ liệu riêng. Danh sách công ty nằm ở bảng `ws_tenants` trong cơ sở dữ liệu
 * của DATABASE_URL. Công ty `default` dùng chính cơ sở dữ liệu đó; công ty mới nhận cơ sở `ws_t_<mã>` trên cùng máy chủ.
 */
export interface Tenant { id: string; slug: string; name: string; database: string | null; status: "active" | "suspended"; createdAt: string }
export const DEFAULT_TENANT = "default";

const SLUG = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
const RESERVED = new Set(["default", "admin", "api", "app", "www", "login", "root", "system", "postgres", "template0", "template1"]);

export const isMultiTenant = (): boolean => !!process.env.DATABASE_URL && process.env.WS_STORE !== "blob";

export function validateSlug(slug: string): string | null {
  if (!SLUG.test(slug)) return "Mã công ty gồm 3 đến 32 ký tự: chữ thường, số và dấu gạch ngang, không bắt đầu hoặc kết thúc bằng dấu gạch.";
  if (RESERVED.has(slug)) return "Mã công ty này đã được hệ thống giữ.";
  return null;
}

export const databaseNameOf = (slug: string): string => `ws_t_${slug.replace(/-/g, "_")}`;

/** Thay tên cơ sở dữ liệu trong URL kết nối. Xử lý chuỗi trực tiếp vì URL kiểu socket (không có máy chủ) không đọc được bằng `URL`. */
export function urlWithDatabase(baseUrl: string, database: string): string {
  const m = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]*)(\/[^?#]*)?(.*)$/i.exec(baseUrl);
  if (!m) throw new Error("DATABASE_URL không đúng dạng postgres://...");
  return `${m[1]}/${database}${m[3]}`;
}

export const tenantUrl = (t: Tenant): string => (t.database ? urlWithDatabase(process.env.DATABASE_URL!, t.database) : process.env.DATABASE_URL!);

const rowOf = (r: { id: string; slug: string; name: string; database: string | null; status: string; created_at: Date }): Tenant => ({
  id: r.id, slug: r.slug, name: r.name, database: r.database, status: r.status === "suspended" ? "suspended" : "active", createdAt: r.created_at.toISOString(),
});

export class ControlPlane {
  private readonly pool: InstanceType<typeof Pool>;
  private ready: Promise<void> | null = null;
  private cached = new Map<string, { at: number; t: Tenant | null }>();

  constructor(url: string) {
    this.pool = new Pool({ connectionString: url, max: 3 });
    this.pool.on("error", (e) => console.error("[control-plane] kết nối nhàn rỗi lỗi:", e.message));
  }

  private init(): Promise<void> {
    this.ready ??= (async () => {
      await this.pool.query(`CREATE TABLE IF NOT EXISTS ws_tenants (id text PRIMARY KEY, slug text UNIQUE NOT NULL, name text NOT NULL, database text, status text NOT NULL DEFAULT 'active', created_at timestamptz NOT NULL DEFAULT now())`);
      await this.pool.query(`INSERT INTO ws_tenants (id, slug, name, database) VALUES ($1, $1, 'Công ty mặc định', NULL) ON CONFLICT DO NOTHING`, [DEFAULT_TENANT]);
    })().catch((e) => { this.ready = null; throw e; });
    return this.ready;
  }

  async list(): Promise<Tenant[]> {
    await this.init();
    return (await this.pool.query(`SELECT * FROM ws_tenants ORDER BY created_at, id`)).rows.map(rowOf);
  }

  async countActive(): Promise<number> {
    await this.init();
    return Number((await this.pool.query(`SELECT count(*) AS n FROM ws_tenants WHERE status = 'active'`)).rows[0].n);
  }

  async bySlug(slug: string): Promise<Tenant | null> {
    await this.init();
    const r = await this.pool.query(`SELECT * FROM ws_tenants WHERE slug = $1`, [slug]);
    return r.rows[0] ? rowOf(r.rows[0]) : null;
  }

  /** Tra theo mã nội bộ, nhớ 15 giây để mỗi request không phải hỏi cơ sở dữ liệu. */
  async byId(id: string): Promise<Tenant | null> {
    const hit = this.cached.get(id);
    if (hit && Date.now() - hit.at < 15_000) return hit.t;
    await this.init();
    const r = await this.pool.query(`SELECT * FROM ws_tenants WHERE id = $1`, [id]);
    const t = r.rows[0] ? rowOf(r.rows[0]) : null;
    this.cached.set(id, { at: Date.now(), t });
    return t;
  }

  async setStatus(slug: string, status: Tenant["status"]): Promise<void> {
    await this.init();
    const r = await this.pool.query(`UPDATE ws_tenants SET status = $2 WHERE slug = $1`, [slug, status]);
    if (r.rowCount === 0) throw new Error(`Không có công ty "${slug}".`);
    this.cached.clear();
  }

  /**
   * Tạo công ty mới: cơ sở dữ liệu riêng, bảng, chủ tài khoản và một kho. Lỗi giữa chừng thì xóa cơ sở dữ liệu vừa tạo.
   * Cần quyền CREATEDB cho tài khoản trong DATABASE_URL.
   */
  async provision(input: { slug: string; name: string; ownerName: string; ownerEmail: string; ownerPassword: string }): Promise<Tenant> {
    const bad = validateSlug(input.slug);
    if (bad) throw new Error(bad);
    if (!input.name.trim()) throw new Error("Nhập tên công ty.");
    if (!/^\S+@\S+\.\S+$/.test(input.ownerEmail)) throw new Error("Email chủ tài khoản chưa hợp lệ.");
    if (input.ownerPassword.length < 10) throw new Error("Mật khẩu chủ tài khoản cần ít nhất 10 ký tự.");
    await this.init();
    if (await this.bySlug(input.slug)) throw new Error(`Mã công ty "${input.slug}" đã có.`);
    const database = databaseNameOf(input.slug);
    await this.pool.query(`CREATE DATABASE "${database}"`); // lỗi ở đây (đã có cơ sở trùng tên) thì chưa tạo gì để dọn
    const t: Tenant = { id: `t_${input.slug}`, slug: input.slug, name: input.name.trim(), database, status: "active", createdAt: new Date().toISOString() };
    let store: PgRowStore | null = null;
    try {
      store = new PgRowStore(tenantUrl(t), { initial: () => buildBlank({ companyName: input.name, ownerName: input.ownerName, ownerEmail: input.ownerEmail, ownerPassword: input.ownerPassword }), poolSize: 2 });
      await store.read(); // tạo bảng và nạp dữ liệu khởi tạo
      await store.close();
      await this.pool.query(`INSERT INTO ws_tenants (id, slug, name, database) VALUES ($1, $2, $3, $4)`, [t.id, t.slug, t.name, database]);
    } catch (e) {
      await store?.close().catch(() => undefined);
      await this.pool.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`).catch(() => undefined);
      throw e;
    }
    this.cached.clear();
    return (await this.bySlug(t.slug))!;
  }

  /** Xóa hẳn một công ty và cơ sở dữ liệu của nó. Không hoàn tác được. */
  async destroy(slug: string): Promise<void> {
    const t = await this.bySlug(slug);
    if (!t) throw new Error(`Không có công ty "${slug}".`);
    if (!t.database) throw new Error("Không xóa được công ty mặc định.");
    await this.pool.query(`DELETE FROM ws_tenants WHERE id = $1`, [t.id]);
    await this.pool.query(`DROP DATABASE IF EXISTS "${t.database}" WITH (FORCE)`);
    this.cached.clear();
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

const g = globalThis as unknown as { __wsControl?: ControlPlane };

/** Bảng điều khiển công ty. Null khi chạy chế độ tệp JSON (chỉ một công ty). */
export function controlPlane(): ControlPlane | null {
  if (!isMultiTenant()) return null;
  g.__wsControl ??= new ControlPlane(process.env.DATABASE_URL!);
  return g.__wsControl;
}

export async function resetControlPlaneForTests(): Promise<void> {
  await g.__wsControl?.close().catch(() => undefined);
  g.__wsControl = undefined;
}
