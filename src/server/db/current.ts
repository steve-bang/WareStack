import "server-only";
import { cookies } from "next/headers";
import { DomainError } from "@/domain/errors";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";
import { PgRowStore } from "./pg-row-store";
import { getStore, type DataStore } from "./store";
import { controlPlane, DEFAULT_TENANT, tenantUrl, type Tenant } from "./tenants";

const MAX_OPEN = Number(process.env.WS_MAX_OPEN_TENANTS ?? 40);
const g = globalThis as unknown as { __wsTenantStores?: Map<string, PgRowStore> };

/** Kho dữ liệu của một công ty. Giữ tối đa MAX_OPEN kho mở; kho lâu không dùng nhất được đóng. */
export function storeForTenant(t: Tenant): DataStore {
  if (!controlPlane()) return getStore();
  const cache = (g.__wsTenantStores ??= new Map());
  const hit = cache.get(t.id);
  if (hit) { cache.delete(t.id); cache.set(t.id, hit); return hit; }
  const store = new PgRowStore(tenantUrl(t), { poolSize: 3 });
  cache.set(t.id, store);
  while (cache.size > MAX_OPEN) {
    const [oldId, old] = cache.entries().next().value as [string, PgRowStore];
    cache.delete(oldId);
    void old.close().catch(() => undefined);
  }
  return store;
}

/** Mã công ty của phiên hiện tại (đã ký, không giả được). Thiếu nghĩa là công ty mặc định. */
export async function currentTenantId(): Promise<string> {
  const payload = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  return payload?.tid ?? DEFAULT_TENANT;
}

/** Kho dữ liệu của công ty đang đăng nhập. Ném lỗi nếu công ty không còn hoặc đang tạm dừng. */
export async function currentStore(): Promise<DataStore> {
  const cp = controlPlane();
  if (!cp) return getStore();
  const t = await cp.byId(await currentTenantId());
  if (!t || t.status !== "active") throw new DomainError("Công ty không tồn tại hoặc đang tạm dừng.", "unauthorized");
  return storeForTenant(t);
}

/** Kho của bên vận hành WareStack (công ty mặc định): nơi nhận khách đăng ký từ website. */
export async function operatorStore(): Promise<DataStore> {
  const cp = controlPlane();
  if (!cp) return getStore();
  return storeForTenant((await cp.byId(DEFAULT_TENANT))!);
}

export async function isOperatorSession(): Promise<boolean> {
  return !controlPlane() || (await currentTenantId()) === DEFAULT_TENANT;
}
