import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { signSession, verifySession } from "@/lib/session-token";
import { PgRowStore } from "@/server/db/pg-row-store";
import { ControlPlane, databaseNameOf, tenantUrl, urlWithDatabase, validateSlug } from "@/server/db/tenants";

describe("mã công ty và URL cơ sở dữ liệu", () => {
  it("kiểm tra mã công ty", () => {
    expect(validateSlug("acme")).toBeNull();
    expect(validateSlug("cong-ty-abc-1")).toBeNull();
    for (const bad of ["a", "ab", "-abc", "abc-", "ABC", "a b", "a_b", "x".repeat(40), "default", "admin", "a;drop"]) expect(validateSlug(bad), bad).not.toBeNull();
  });
  it("đặt tên cơ sở dữ liệu từ mã công ty", () => {
    expect(databaseNameOf("cong-ty-abc")).toBe("ws_t_cong_ty_abc");
  });
  it("thay tên cơ sở trong mọi dạng URL", () => {
    expect(urlWithDatabase("postgres://u:p@db.example.com:5432/warestack", "ws_t_a")).toBe("postgres://u:p@db.example.com:5432/ws_t_a");
    expect(urlWithDatabase("postgres://u:p@db.example.com/warestack?sslmode=require", "ws_t_a")).toBe("postgres://u:p@db.example.com/ws_t_a?sslmode=require");
    expect(urlWithDatabase("postgres://u@/warestack?host=/tmp&port=5544", "ws_t_a")).toBe("postgres://u@/ws_t_a?host=/tmp&port=5544");
    expect(urlWithDatabase("postgres://u:p@h:5432", "ws_t_a")).toBe("postgres://u:p@h:5432/ws_t_a");
  });
  it("phiên đăng nhập mang mã công ty và không sửa được", async () => {
    const tok = await signSession({ uid: "u1", exp: Date.now() + 60_000, tid: "t_acme" });
    expect((await verifySession(tok))?.tid).toBe("t_acme");
    const [body, sig] = tok.split(".");
    const forged = Buffer.from(JSON.stringify({ uid: "u1", exp: Date.now() + 60_000, tid: "t_other" })).toString("base64url");
    expect(await verifySession(`${forged}.${sig}`)).toBeNull();
    expect(body).toBeTruthy();
  });
});

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("mỗi công ty một cơ sở dữ liệu", () => {
  const prev = process.env.DATABASE_URL;
  const suffix = randomBytes(3).toString("hex");
  const a = `ta-${suffix}`, b = `tb-${suffix}`;
  let cp: ControlPlane;
  const owner = (n: string) => ({ ownerName: `Chủ ${n}`, ownerEmail: `chu@${n}.vn`, ownerPassword: "MatKhau-12345" });

  beforeAll(() => { process.env.DATABASE_URL = url!; cp = new ControlPlane(url!); });
  afterAll(async () => {
    for (const s of [a, b]) await cp.destroy(s).catch(() => undefined);
    await cp.close();
    process.env.DATABASE_URL = prev;
  });

  it("tạo công ty mới có cơ sở dữ liệu riêng, một chủ tài khoản và một kho, chưa có hàng", async () => {
    const t = await cp.provision({ slug: a, name: "Công ty A", ...owner("a") });
    expect(t.database).toBe(databaseNameOf(a));
    const st = new PgRowStore(tenantUrl(t), { poolSize: 1 });
    const db = await st.read();
    await st.close();
    expect(db.company.name).toBe("Công ty A");
    expect(db.users.map((u) => u.email)).toEqual(["chu@a.vn"]);
    expect(db.users[0]!.role).toBe("owner");
    expect(db.users[0]!.passwordHash).not.toContain("MatKhau");
    expect(db.warehouses.length).toBe(1);
    expect(db.products.length + db.lots.length + db.movements.length).toBe(0);
  });

  it("dữ liệu công ty này không lọt sang công ty khác", async () => {
    const ta = (await cp.bySlug(a))!;
    const tb = await cp.provision({ slug: b, name: "Công ty B", ...owner("b") });
    const sa = new PgRowStore(tenantUrl(ta), { poolSize: 1 });
    const sb = new PgRowStore(tenantUrl(tb), { poolSize: 1 });
    await sa.mutate((db) => { db.customers.push({ id: "c-only-a", name: "Khách riêng của A" } as never); db.counters["PO-2026"] = 7; });
    const dbA = await sa.read(), dbB = await sb.read();
    expect(dbA.customers.some((c) => c.id === "c-only-a")).toBe(true);
    expect(dbB.customers.some((c) => c.id === "c-only-a")).toBe(false);
    expect(dbB.counters["PO-2026"]).toBeUndefined();
    expect(dbB.users[0]!.email).toBe("chu@b.vn");
    expect(dbB.company.name).toBe("Công ty B");
    await sa.close();
    await sb.close();
  });

  it("từ chối mã trùng, mã sai, email sai, mật khẩu ngắn", async () => {
    await expect(cp.provision({ slug: a, name: "Trùng", ...owner("x") })).rejects.toThrow(/đã có/);
    await expect(cp.provision({ slug: "Sai Ma", name: "x", ...owner("x") })).rejects.toThrow(/Mã công ty/);
    await expect(cp.provision({ slug: `tc-${suffix}`, name: "x", ownerName: "x", ownerEmail: "khong-phai-email", ownerPassword: "MatKhau-12345" })).rejects.toThrow(/Email/);
    await expect(cp.provision({ slug: `tc-${suffix}`, name: "x", ownerName: "x", ownerEmail: "a@b.vn", ownerPassword: "ngan" })).rejects.toThrow(/10 ký tự/);
    expect(await cp.bySlug(`tc-${suffix}`)).toBeNull();
  });

  it("cơ sở dữ liệu có sẵn trùng tên không bị xóa khi tạo lỗi", async () => {
    const slug = `td-${suffix}`;
    const admin = new pg.Pool({ connectionString: url! });
    await admin.query(`CREATE DATABASE "${databaseNameOf(slug)}"`);
    try {
      await expect(cp.provision({ slug, name: "x", ...owner("d") })).rejects.toThrow(/already exists|đã có/);
      const r = await admin.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [databaseNameOf(slug)]);
      expect(r.rowCount).toBe(1);
      expect(await cp.bySlug(slug)).toBeNull();
    } finally {
      await admin.query(`DROP DATABASE IF EXISTS "${databaseNameOf(slug)}" WITH (FORCE)`);
      await admin.end();
    }
  });

  it("tạm dừng và mở lại", async () => {
    await cp.setStatus(a, "suspended");
    expect((await cp.bySlug(a))!.status).toBe("suspended");
    expect((await cp.byId(`t_${a}`))!.status).toBe("suspended");
    await cp.setStatus(a, "active");
    expect((await cp.bySlug(a))!.status).toBe("active");
    await expect(cp.setStatus("khong-co", "suspended")).rejects.toThrow();
  });

  it("danh sách luôn có công ty mặc định; xóa công ty thì cơ sở dữ liệu mất, mặc định không xóa được", async () => {
    expect((await cp.list()).some((t) => t.slug === "default")).toBe(true);
    await expect(cp.destroy("default")).rejects.toThrow(/mặc định/);
    await cp.destroy(b);
    expect(await cp.bySlug(b)).toBeNull();
    const admin = new pg.Pool({ connectionString: url! });
    expect((await admin.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [databaseNameOf(b)])).rowCount).toBe(0);
    await admin.end();
  });
});
