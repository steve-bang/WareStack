import { describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { approveCount, saveCount, startCount, submitCount } from "@/domain/commands/counting";
import { importOpeningStock } from "@/domain/commands/opening";
import { transferStock } from "@/domain/commands/transfer";
import { DomainError } from "@/domain/errors";
import { parseDate, parseOpeningCsv } from "@/domain/import-opening";
import type { Db, Role } from "@/domain/types";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-11-27T05:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const total = (db: Db, pid: string) => db.lots.filter((l) => l.productId === pid).reduce((s, l) => s + l.onHand, 0);
const moveSum = (db: Db, lotId: string) => db.movements.filter((m) => m.lotId === lotId).reduce((s, m) => s + m.qty, 0);
const fails = (fn: () => unknown, re?: RegExp) => { try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); if (re) expect((e as Error).message).toMatch(re); return; } throw new Error("không ném lỗi"); };

describe("chuyển kho", () => {
  it("giữ nguyên tổng tồn, tạo lô đích và bút toán cân", () => {
    const db = buildSeed(NOW);
    const lot = db.lots.find((l) => l.onHand - l.reserved >= 10 && !l.qualityHold)!;
    const other = db.warehouses.find((w) => w.id !== lot.warehouseId)!;
    const before = total(db, lot.productId);
    transferStock(as(db, "u_khoa", "warehouse_manager"), { lotId: lot.id, toWarehouseId: other.id, toLocation: "b1-01-1", qty: 10 });
    expect(total(db, lot.productId)).toBe(before);
    const dest = db.lots.find((l) => l.warehouseId === other.id && l.locationCode === "B1-01-1" && l.lotNo === lot.lotNo)!;
    expect(dest.onHand).toBe(10);
    expect(dest.expiry).toBe(lot.expiry);
    for (const l of [lot, dest]) expect(moveSum(db, l.id)).toBe(l.onHand);
  });
  it("không chuyển phần đang giữ, lô tạm giữ, hoặc nhân viên kho", () => {
    const db = buildSeed(NOW);
    const lot = db.lots.find((l) => l.reserved > 0)!;
    const other = db.warehouses.find((w) => w.id !== lot.warehouseId)!;
    fails(() => transferStock(as(db, "u_khoa", "warehouse_manager"), { lotId: lot.id, toWarehouseId: other.id, toLocation: "X", qty: lot.onHand }), /tối đa/);
    fails(() => transferStock(as(db, "u_nam", "warehouse_staff"), { lotId: lot.id, toWarehouseId: other.id, toLocation: "X", qty: 1 }), /quyền/);
  });
});

describe("kiểm kê", () => {
  it("lệch được điều chỉnh sau khi người khác duyệt, người đếm không tự duyệt", () => {
    const db = buildSeed(NOW);
    const wh = db.warehouses[0]!;
    const c = startCount(as(db, "u_nam", "warehouse_staff"), wh.id);
    fails(() => submitCount(as(db, "u_nam", "warehouse_staff"), c.id), /chưa nhập/);
    const counted = Object.fromEntries(c.lines.map((l) => [l.lotId, l.expected]));
    const target = c.lines.find((l) => (db.lots.find((x) => x.id === l.lotId)!.reserved) === 0 && l.expected >= 3)!;
    counted[target.lotId] = target.expected - 3;
    saveCount(as(db, "u_nam", "warehouse_staff"), c.id, counted);
    submitCount(as(db, "u_nam", "warehouse_staff"), c.id);
    fails(() => approveCount(as(db, "u_nam", "warehouse_staff"), c.id), /quyền|không tự duyệt/);
    approveCount(as(db, "u_khoa", "warehouse_manager"), c.id);
    const lot = db.lots.find((l) => l.id === target.lotId)!;
    expect(lot.onHand).toBe(target.expected - 3);
    expect(moveSum(db, lot.id)).toBe(lot.onHand);
    expect(c.status).toBe("posted");
  });
  it("mỗi kho chỉ một phiếu đang mở", () => {
    const db = buildSeed(NOW);
    startCount(as(db, "u_khoa", "warehouse_manager"), db.warehouses[0]!.id);
    fails(() => startCount(as(db, "u_khoa", "warehouse_manager"), db.warehouses[0]!.id), /chưa xong/);
  });
});

describe("nhập tồn đầu", () => {
  const sku = (db: Db) => db.products.find((p) => p.trackExpiry)!.sku;
  it("đọc ngày dd/mm/yyyy và từ chối ngày không có thật", () => {
    expect(parseDate("05/01/2027")).toBe("2027-01-05");
    expect(parseDate("31/02/2027")).toBeNull();
  });
  it("đọc dữ liệu dán từ Excel (tab) và CSV chấm phẩy", () => {
    expect(parseOpeningCsv("sku\tso_lo\than_dung\tso_luong\tma_kho\tvi_tri\nA\tL1\t01/02/2027\t1.000\tkbd\ta1").rows[0]).toMatchObject({ qty: 1000, warehouseCode: "KBD", location: "A1" });
    expect(parseOpeningCsv("A;L1;2027-02-01;5;kbd;").rows[0]).toMatchObject({ qty: 5, location: "CHUA-XEP" });
  });
  it("nhập đủ thì tạo lô và bút toán, có lỗi thì không nhập dòng nào", () => {
    const db = buildSeed(NOW);
    const wh = db.warehouses[0]!;
    const lots = db.lots.length;
    const r = importOpeningStock(as(db, "u_khoa", "warehouse_manager"), `${sku(db)},NEW-1,01/06/2027,40,${wh.code},Z1`);
    expect(r).toEqual({ lots: 1, units: 40 });
    expect(db.lots.length).toBe(lots + 1);
    const lot = db.lots.at(-1)!;
    expect(moveSum(db, lot.id)).toBe(40);
    fails(() => importOpeningStock(as(db, "u_khoa", "warehouse_manager"), `${sku(db)},NEW-2,01/06/2027,5,${wh.code},Z1\nKHONGCO,L,01/06/2027,5,${wh.code},Z1`), /không có sản phẩm/);
    expect(db.lots.length).toBe(lots + 1);
    fails(() => importOpeningStock(as(db, "u_khoa", "warehouse_manager"), `${sku(db)},NEW-1,01/06/2027,5,${wh.code},Z1`), /đã có/);
    fails(() => importOpeningStock(as(db, "u_nam", "warehouse_staff"), "x"), /quyền/);
  });
});

import { resetUserPassword, setUserActive } from "@/domain/commands/users";
describe("người dùng", () => {
  it("đặt lại mật khẩu tăng phiên bản, không tự khóa mình hay chủ tài khoản cuối", () => {
    const db = buildSeed(NOW);
    const owner = as(db, "u_phuc", "owner");
    resetUserPassword(owner, "u_nam", "hash-moi");
    const nam = db.users.find((u) => u.id === "u_nam")!;
    expect(nam.passwordHash).toBe("hash-moi");
    expect(nam.pwv).toBe(1);
    fails(() => setUserActive(owner, "u_phuc", false), /tự vô hiệu/);
    fails(() => resetUserPassword(as(db, "u_khoa", "warehouse_manager"), "u_nam", "x"), /quyền/);
    setUserActive(owner, "u_nam", false);
    expect(nam.active).toBe(false);
  });
});

import { findByCode } from "@/domain/lookup";
describe("tra mã quét", () => {
  it("tìm theo mã vạch, SKU và số lô; chỉ ra lô lấy trước và bỏ qua lô hết hạn", () => {
    const db = buildSeed(NOW);
    const p = db.products.find((x) => db.lots.filter((l) => l.productId === x.id && l.onHand > 0).length >= 2)!;
    const byBarcode = findByCode(db, p.barcode, "2026-11-27");
    const bySku = findByCode(db, p.sku.toLowerCase(), "2026-11-27");
    expect(byBarcode[0]!.productId).toBe(p.id);
    expect(bySku[0]!.productId).toBe(p.id);
    const lotNo = db.lots.find((l) => l.productId === p.id && l.onHand > 0)!.lotNo;
    expect(findByCode(db, lotNo, "2026-11-27").some((h) => h.productId === p.id)).toBe(true);
    const hit = byBarcode[0]!;
    const first = hit.lots.find((l) => l.lotNo === hit.pickFirst);
    if (first) expect(first.tone).not.toBe("expired");
    expect(findByCode(db, "khong-co-ma", "2026-11-27")).toEqual([]);
  });
});

import { buildPickList, cancelWave, completeWave, createWave, setLotPicked } from "@/domain/commands/waves";
describe("đợt soạn hàng", () => {
  it("gom phiếu, lấy đủ các lô thì đóng gói tất cả phiếu", () => {
    const db = buildSeed(NOW);
    const ok = db.issues.filter((i) => i.status === "picking" && i.lines.every((l) => l.short === 0));
    expect(ok.length).toBeGreaterThan(0);
    const ctx = as(db, "u_nam", "warehouse_staff");
    const wh = ok[0]!.warehouseId;
    const ids = ok.filter((i) => i.warehouseId === wh).map((i) => i.id);
    const w = createWave(ctx, wh, ids);
    fails(() => createWave(ctx, wh, ids), /đã nằm trong/);
    const list = buildPickList(db, w);
    const expectedQty = db.issues.filter((i) => ids.includes(i.id)).flatMap((i) => i.lines).reduce((s, l) => s + l.allocations.reduce((t, a) => t + a.qty, 0), 0);
    expect(list.reduce((s, l) => s + l.qty, 0)).toBe(expectedQty);
    expect([...list].map((l) => l.location)).toEqual([...list.map((l) => l.location)].sort());
    fails(() => completeWave(ctx, w.id), /chưa lấy/);
    for (const l of list) setLotPicked(ctx, w.id, l.lotId, true);
    completeWave(ctx, w.id);
    expect(w.status).toBe("done");
    for (const id of ids) expect(db.issues.find((i) => i.id === id)!.status).toBe("packed");
  });
  it("không gom phiếu thiếu hàng; hủy đợt thì phiếu gom lại được", () => {
    const db = buildSeed(NOW);
    const ctx = as(db, "u_khoa", "warehouse_manager");
    const short = db.issues.find((i) => i.status === "picking" && i.lines.some((l) => l.short > 0))!;
    fails(() => createWave(ctx, short.warehouseId, [short.id]), /thiếu hàng/);
    const good = db.issues.find((i) => i.status === "picking" && i.lines.every((l) => l.short === 0))!;
    const w = createWave(ctx, good.warehouseId, [good.id]);
    cancelWave(ctx, w.id);
    expect(createWave(ctx, good.warehouseId, [good.id]).status).toBe("picking");
  });
});

import { approveReturn, createReturn, rejectReturn, returnableQty } from "@/domain/commands/returns";
import { lockPeriod, reopenPeriod } from "@/domain/commands/periods";
describe("khách trả hàng", () => {
  const delivered = (db: Db) => db.issues.find((i) => i.status === "delivered" && i.lines.some((l) => l.allocations.length))!;
  it("hàng tốt nhập lại lô gốc, hàng hỏng vào lô tạm giữ, người lập không tự duyệt", () => {
    const db = buildSeed(NOW);
    const is = delivered(db);
    const a = is.lines.flatMap((l) => l.allocations)[0]!;
    const lot = db.lots.find((l) => l.id === a.lotId)!;
    const before = lot.onHand;
    const ret = createReturn(as(db, "u_nam", "warehouse_staff"), is.id, [{ lotId: a.lotId, qty: 2, condition: "good" as const }], "Móp thùng");
    fails(() => createReturn(as(db, "u_nam", "warehouse_staff"), is.id, [{ lotId: a.lotId, qty: a.qty, condition: "good" }], "x"), /tối đa/);
    fails(() => approveReturn(as(db, "u_nam", "warehouse_staff"), ret.id), /quyền|không tự duyệt/);
    approveReturn(as(db, "u_linh", "accountant"), ret.id);
    expect(lot.onHand).toBe(before + 2);
    expect(moveSum(db, lot.id)).toBe(lot.onHand);
    expect(returnableQty(db, is.id, a.lotId)).toBe(a.qty - 2);
    const r2 = createReturn(as(db, "u_khoa", "warehouse_manager"), is.id, [{ lotId: a.lotId, qty: 1, condition: "damaged" }], "Hỏng");
    approveReturn(as(db, "u_linh", "accountant"), r2.id);
    const held = db.lots.find((l) => l.locationCode === "HANG-TRA" && l.lotNo === lot.lotNo)!;
    expect(held.qualityHold).toBe(true);
    expect(held.onHand).toBe(1);
  });
  it("từ chối cần lý do và không đổi tồn", () => {
    const db = buildSeed(NOW);
    const is = delivered(db); const a = is.lines.flatMap((l) => l.allocations)[0]!;
    const ret = createReturn(as(db, "u_nam", "warehouse_staff"), is.id, [{ lotId: a.lotId, qty: 1, condition: "good" }], "");
    fails(() => rejectReturn(as(db, "u_linh", "accountant"), ret.id, ""), /lý do/);
    rejectReturn(as(db, "u_linh", "accountant"), ret.id, "Sai số lượng");
    expect(ret.status).toBe("rejected");
    expect(returnableQty(db, is.id, a.lotId)).toBe(a.qty);
  });
});

describe("khóa kỳ", () => {
  it("kỳ khóa chặn mọi biến động kho, mở khóa cần chủ tài khoản và lý do", () => {
    const db = buildSeed(NOW);
    const lot = db.lots.find((l) => l.onHand - l.reserved >= 5 && !l.qualityHold)!;
    // dọn các chứng từ chờ trong tháng để khóa được
    for (const r of db.receipts) if (r.status === "pending_approval") r.status = "rejected";
    for (const p of db.purchaseOrders) if (p.status === "pending_approval") p.status = "cancelled";
    lockPeriod(as(db, "u_linh", "accountant"), "2026-11");
    fails(() => lockPeriod(as(db, "u_linh", "accountant"), "2026-11"), /đã khóa/);
    fails(() => lockPeriod(as(db, "u_linh", "accountant"), "2027-05"), /tương lai/);
    const other = db.warehouses.find((w) => w.id !== lot.warehouseId)!;
    fails(() => transferStock(as(db, "u_khoa", "warehouse_manager"), { lotId: lot.id, toWarehouseId: other.id, toLocation: "K1", qty: 1 }), /đã khóa/);
    fails(() => reopenPeriod(as(db, "u_linh", "accountant"), "2026-11", "x"), /quyền/);
    fails(() => reopenPeriod(as(db, "u_phuc", "owner"), "2026-11", " "), /lý do/);
    reopenPeriod(as(db, "u_phuc", "owner"), "2026-11", "Sửa số liệu");
    transferStock(as(db, "u_khoa", "warehouse_manager"), { lotId: lot.id, toWarehouseId: other.id, toLocation: "K1", qty: 1 });
  });
  it("còn phiếu chờ duyệt trong kỳ thì không khóa được", () => {
    const db = buildSeed(NOW);
    fails(() => lockPeriod(as(db, "u_linh", "accountant"), "2026-11"), /Còn \d+ việc/);
  });
});

import { cancelTrip, confirmDelivery, createTrip, departTrip, eligibleForTrip, failDelivery, scanPackage } from "@/domain/commands/trips";
describe("chuyến giao hàng", () => {
  function packedDb() {
    const db = buildSeed(NOW);
    const i = db.issues.find((x) => x.status === "picking" && x.lines.every((l) => l.short === 0))!;
    for (const l of i.lines) l.picked = l.qty;
    i.status = "packed";
    return { db, issue: i };
  }
  it("quét đủ kiện mới rời kho, giao xong thì xuất kho và đóng chuyến", () => {
    const { db, issue } = packedDb();
    const ctx = as(db, "u_nam", "warehouse_staff");
    expect(eligibleForTrip(db).some((x) => x.id === issue.id)).toBe(true);
    const t = createTrip(ctx, issue.warehouseId, [issue.id], "Trần Văn Tài", "51c-123.45");
    expect(eligibleForTrip(db).some((x) => x.id === issue.id)).toBe(false);
    fails(() => departTrip(ctx, t.id), /chưa quét/);
    fails(() => scanPackage(ctx, t.id, "K-9999-1"), /không thuộc chuyến/);
    const codes = t.stops[0]!.packages;
    scanPackage(ctx, t.id, codes[0]!.toLowerCase());
    fails(() => scanPackage(ctx, t.id, codes[0]!), /đã quét/);
    for (const c of codes.slice(1)) scanPackage(ctx, t.id, c);
    fails(() => confirmDelivery(ctx, t.id, issue.id, "A"), /chưa rời kho/);
    departTrip(ctx, t.id);
    fails(() => confirmDelivery(ctx, t.id, issue.id, " "), /người nhận/);
    const onHand = db.lots.reduce((s, l) => s + l.onHand, 0);
    confirmDelivery(ctx, t.id, issue.id, "Chị Hạnh");
    expect(db.issues.find((x) => x.id === issue.id)!.status).toBe("delivered");
    expect(db.lots.reduce((s, l) => s + l.onHand, 0)).toBeLessThan(onHand);
    expect(t.status).toBe("completed");
  });
  it("giao không thành giữ phiếu ở đã đóng gói và không đổi tồn; hủy chuyến trả phiếu về", () => {
    const { db, issue } = packedDb();
    const ctx = as(db, "u_nam", "warehouse_staff");
    const t = createTrip(ctx, issue.warehouseId, [issue.id], "Tài", "");
    for (const c of t.stops[0]!.packages) scanPackage(ctx, t.id, c);
    departTrip(ctx, t.id);
    const onHand = db.lots.reduce((s, l) => s + l.onHand, 0);
    fails(() => failDelivery(ctx, t.id, issue.id, ""), /lý do/);
    failDelivery(ctx, t.id, issue.id, "Khách vắng nhà");
    expect(t.status).toBe("completed");
    expect(db.issues.find((x) => x.id === issue.id)!.status).toBe("packed");
    expect(db.lots.reduce((s, l) => s + l.onHand, 0)).toBe(onHand);
    const t2 = createTrip(ctx, issue.warehouseId, [issue.id], "Tài", "");
    cancelTrip(ctx, t2.id);
    expect(eligibleForTrip(db).some((x) => x.id === issue.id)).toBe(true);
  });
});
