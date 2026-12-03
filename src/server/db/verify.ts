import "server-only";
import { createHash } from "node:crypto";
import pg from "pg";
import type { Db } from "@/domain/types";
import { PgRowStore } from "./pg-row-store";

const { Pool } = pg;

export interface CollectionCheck { name: string; legacy: number; migrated: number; same: boolean }
export interface VerifyReport { ok: boolean; hasLegacy: boolean; checks: CollectionCheck[] }

const KEYS = ["users", "warehouses", "categories", "products", "suppliers", "customers", "lots", "purchaseOrders", "receipts", "salesOrders", "issues", "movements", "audit", "leads", "counts", "waves", "returns", "trips", "periods", "whTransfers", "handovers", "layouts", "roles", "recalls"] as const;

const hashOf = (rows: unknown[]) => createHash("sha256").update(rows.map((r) => JSON.stringify(r)).join("\n")).digest("hex");

/**
 * Đối chiếu dữ liệu kho cũ (một dòng JSONB `ws_state`) với các bảng mới của cùng cơ sở dữ liệu:
 * số dòng và mã băm nội dung từng loại, cộng thông tin công ty và bộ đếm số chứng từ.
 * Kho cũ không bị sửa. Sau khi đã ghi dữ liệu mới vào bảng mới thì hai bên khác nhau là bình thường.
 */
export async function verifyAgainstLegacy(url: string): Promise<VerifyReport> {
  const pool = new Pool({ connectionString: url, max: 1 });
  const store = new PgRowStore(url, { poolSize: 2 });
  try {
    const t = await pool.query<{ r: string | null }>(`SELECT to_regclass('ws_state')::text AS r`);
    if (!t.rows[0]!.r) return { ok: false, hasLegacy: false, checks: [] };
    const old = await pool.query<{ data: Db }>(`SELECT data FROM ws_state WHERE id = 1`);
    if (!old.rows[0]) return { ok: false, hasLegacy: false, checks: [] };
    const legacy = old.rows[0].data as unknown as Record<string, unknown[]>;
    const now = (await store.read()) as unknown as Record<string, unknown[]>;
    const checks: CollectionCheck[] = KEYS.map((k) => {
      const a = legacy[k] ?? [], b = now[k] ?? [];
      return { name: k, legacy: a.length, migrated: b.length, same: a.length === b.length && hashOf(a) === hashOf(b) };
    });
    const core = (d: Record<string, unknown>) => hashOf([d.schemaVersion, d.company, d.counters]);
    checks.push({ name: "company+counters", legacy: 1, migrated: 1, same: core(legacy as never) === core(now as never) });
    return { ok: checks.every((c) => c.same), hasLegacy: true, checks };
  } finally {
    await store.close().catch(() => undefined);
    await pool.end();
  }
}
