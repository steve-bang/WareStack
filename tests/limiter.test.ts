import { randomBytes } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { clientIp } from "@/server/security/client-ip";
import { MemoryLimiter, PgLimiter, type FailPolicy, type Limiter } from "@/server/security/limiter";

const MIN = 60_000;
const POLICY: FailPolicy = { max: 5, windowMs: 15 * MIN, blockMs: [MIN, 2 * MIN, 5 * MIN, 15 * MIN] };

describe("clientIp", () => {
  const h = (v: string | null) => ({ get: (n: string) => (n.toLowerCase() === "x-forwarded-for" ? v : null) });
  it("mặc định bỏ qua header vì kẻ xấu tự điền được", () => {
    expect(clientIp(h("6.6.6.6"), 0)).toBe("unknown");
    expect(clientIp(h("6.6.6.6"))).toBe("unknown");
  });
  it("lấy phần tử thứ N tính từ cuối theo số lớp proxy tin cậy", () => {
    expect(clientIp(h("1.2.3.4"), 1)).toBe("1.2.3.4");
    expect(clientIp(h("6.6.6.6, 1.2.3.4"), 1)).toBe("1.2.3.4"); // IP giả đứng đầu bị bỏ qua
    expect(clientIp(h("6.6.6.6, 1.2.3.4, 10.0.0.1"), 2)).toBe("1.2.3.4");
  });
  it("thiếu header, thiếu phần tử hoặc sai dạng thì là unknown", () => {
    expect(clientIp(h(null), 1)).toBe("unknown");
    expect(clientIp(h("1.2.3.4"), 2)).toBe("unknown");
    expect(clientIp(h("<script>"), 1)).toBe("unknown");
    expect(clientIp(h("2001:DB8::1"), 1)).toBe("2001:db8::1");
  });
});

/** Cùng một bộ kiểm tra hành vi cho bản bộ nhớ và bản Postgres. `advance` đẩy đồng hồ tới (bộ nhớ) hoặc chờ thật (Postgres, dùng cửa sổ ngắn). */
function behaviours(make: () => { l: Limiter; other?: Limiter; key: () => string }) {
  it("chặn sau 5 lần sai, rồi mở sau thời gian chờ", async () => {
    const { l, key } = make();
    const k = key();
    for (let i = 0; i < 4; i++) expect(await l.fail(k, POLICY)).toMatchObject({ blockedMs: 0, justBlocked: false });
    expect(await l.check(k)).toBe(0);
    const r = await l.fail(k, POLICY);
    expect(r).toMatchObject({ justBlocked: true, blockedMs: MIN });
    expect(await l.check(k)).toBeGreaterThan(MIN - 5000);
    expect(await l.check(k)).toBeLessThanOrEqual(MIN);
  });
  it("lần sai khi đang bị chặn không đếm thêm và không báo chặn mới", async () => {
    const { l, key } = make();
    const k = key();
    for (let i = 0; i < 5; i++) await l.fail(k, POLICY);
    const again = await l.fail(k, POLICY);
    expect(again.justBlocked).toBe(false);
    expect(again.blockedMs).toBeGreaterThan(0);
  });
  it("đăng nhập đúng thì xóa đếm", async () => {
    const { l, key } = make();
    const k = key();
    for (let i = 0; i < 5; i++) await l.fail(k, POLICY);
    expect(await l.check(k)).toBeGreaterThan(0);
    await l.clear(k);
    expect(await l.check(k)).toBe(0);
    expect(await l.fail(k, POLICY)).toMatchObject({ count: 1, justBlocked: false });
  });
  it("hai khóa khác nhau không ảnh hưởng nhau (cặp email và IP)", async () => {
    const { l, key } = make();
    const a = key(), b = key();
    for (let i = 0; i < 5; i++) await l.fail(a, POLICY);
    expect(await l.check(a)).toBeGreaterThan(0);
    expect(await l.check(b)).toBe(0);
  });
  it("hit: vượt ngưỡng thì từ chối", async () => {
    const { l, key } = make();
    const k = key();
    for (let i = 0; i < 3; i++) expect(await l.hit(k, 3, 60_000)).toBe(true);
    expect(await l.hit(k, 3, 60_000)).toBe(false);
  });
}

describe("MemoryLimiter", () => {
  let now = 1_000_000;
  const mk = () => { const l = new MemoryLimiter(() => now); return { l, key: () => `k${Math.random()}` }; };
  behaviours(mk);
  it("thời gian chờ tăng dần 1, 2, 5, 15 phút rồi giữ 15", async () => {
    const { l } = mk();
    const waits: number[] = [];
    for (let round = 0; round < 6; round++) {
      let r;
      for (let i = 0; i < 5; i++) r = await l.fail("esc", POLICY);
      waits.push(r!.blockedMs);
      now += r!.blockedMs + 1;
    }
    expect(waits).toEqual([MIN, 2 * MIN, 5 * MIN, 15 * MIN, 15 * MIN, 15 * MIN]);
  });
  it("hết cửa sổ thì đếm lại từ đầu; im lặng hơn 1 giờ thì về mức chặn đầu", async () => {
    const { l } = mk();
    for (let i = 0; i < 4; i++) await l.fail("w", POLICY);
    now += 16 * MIN;
    expect(await l.fail("w", POLICY)).toMatchObject({ count: 1 });
    for (let i = 0; i < 4; i++) await l.fail("w", POLICY);
    now += 3 * 60 * MIN;
    for (let i = 0; i < 4; i++) await l.fail("w", POLICY);
    const r = await l.fail("w", POLICY);
    expect(r.blockedMs).toBe(MIN);
  });
});

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("PgLimiter", () => {
  const a = new PgLimiter(url!), b = new PgLimiter(url!);
  const pre = randomBytes(4).toString("hex");
  let n = 0;
  afterAll(async () => { await a.close(); await b.close(); });
  behaviours(() => ({ l: a, key: () => `t-${pre}-${n++}` }));

  it("hai bản sao dùng chung bộ đếm: sai ở bản 1 thì bản 2 cũng chặn", async () => {
    const k = `t-${pre}-shared`;
    for (let i = 0; i < 3; i++) await a.fail(k, POLICY);
    for (let i = 0; i < 2; i++) await b.fail(k, POLICY);
    expect(await a.check(k)).toBeGreaterThan(0);
    expect(await b.check(k)).toBeGreaterThan(0);
  });
  it("20 lần sai đồng thời từ hai bản sao: đúng một đợt chặn mới được báo", async () => {
    const k = `t-${pre}-race`;
    const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? a : b).fail(k, POLICY)));
    expect(rs.filter((r) => r.justBlocked).length).toBe(1);
    expect(await a.check(k)).toBeGreaterThan(0);
  });
  it("hết cửa sổ thì đếm lại (cửa sổ ngắn)", async () => {
    const k = `t-${pre}-window`;
    const short: FailPolicy = { max: 3, windowMs: 400, blockMs: [200] };
    await a.fail(k, short); await a.fail(k, short);
    await new Promise((r) => setTimeout(r, 500));
    expect(await a.fail(k, short)).toMatchObject({ count: 1, justBlocked: false });
  });
  it("hết thời gian chặn thì đăng nhập lại được (chặn ngắn)", async () => {
    const k = `t-${pre}-unblock`;
    const short: FailPolicy = { max: 2, windowMs: 60_000, blockMs: [300, 600] };
    await a.fail(k, short);
    expect((await a.fail(k, short)).justBlocked).toBe(true);
    await new Promise((r) => setTimeout(r, 450));
    expect(await a.check(k)).toBe(0);
    await a.fail(k, short);
    const second = await a.fail(k, short);
    expect(second).toMatchObject({ justBlocked: true, blockedMs: 600 }); // đợt thứ hai chờ lâu hơn
  });
  it("hit dùng chung giữa hai bản sao", async () => {
    const k = `t-${pre}-hit`;
    expect(await a.hit(k, 2, 60_000)).toBe(true);
    expect(await b.hit(k, 2, 60_000)).toBe(true);
    expect(await a.hit(k, 2, 60_000)).toBe(false);
  });
});
