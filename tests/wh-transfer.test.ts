import { describe, expect, it } from "vitest";
import type { Ctx } from "@/domain/commands/context";
import { cancelWhTransfer, closeWhTransferVariance, createWhTransfer, receiveWhTransfer, sendWhTransfer } from "@/domain/commands/wh-transfer";
import { DomainError } from "@/domain/errors";
import type { Db, Role } from "@/domain/types";
import { buildSeed } from "@/server/db/seed";

const NOW = new Date("2026-11-27T05:00:00Z");
const as = (db: Db, id: string, role: Role): Ctx => ({ db, actor: { id, role }, now: NOW });
const fails = (fn: () => unknown, re?: RegExp) => { try { fn(); } catch (e) { expect(e).toBeInstanceOf(DomainError); if (re) expect((e as Error).message).toMatch(re); return; } throw new Error("không ném lỗi"); };
const sum = (db: Db, pid: string) => db.lots.filter((l) => l.productId === pid).reduce((s, l) => s + l.onHand, 0);

function setup() {
  const db = buildSeed(NOW);
  const lot = db.lots.find((l) => l.onHand - l.reserved >= 20 && !l.qualityHold && (!l.expiry || l.expiry > "2026-12-31"))!;
  const to = db.warehouses.find((w) => w.id !== lot.warehouseId)!;
  const khoa = as(db, "u_khoa", "warehouse_manager");
  return { db, lot, to, khoa };
}

describe("chuyển kho giữa hai kho", () => {
  it("không chuyển lô đã hết hạn sang kho khác", () => {
    const db = buildSeed(NOW);
    const lot = db.lots.find((l) => l.expiry && l.expiry < "2026-11-27" && l.onHand > 0)!;
    const to = db.warehouses.find((w) => w.id !== lot.warehouseId)!;
    fails(() => createWhTransfer(as(db, "u_khoa", "warehouse_manager"), { fromWarehouseId: lot.warehouseId, toWarehouseId: to.id, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: 1 }] }), /hết hạn/);
  });
  it("giữ chỗ khi lập, trừ tồn khi xe rời kho, cộng tồn kho nhận sau khi nhận đủ", () => {
    const { db, lot, to, khoa } = setup();
    const before = sum(db, lot.productId), onHand = lot.onHand, reserved = lot.reserved;
    const t = createWhTransfer(khoa, { fromWarehouseId: lot.warehouseId, toWarehouseId: to.id, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: 20 }] });
    expect(lot.reserved).toBe(reserved + 20);
    expect(lot.onHand).toBe(onHand);
    sendWhTransfer(khoa, t.id, "61C-123.45", "Tài");
    expect(lot.onHand).toBe(onHand - 20);
    expect(lot.reserved).toBe(reserved);
    expect(sum(db, lot.productId)).toBe(before - 20); // đang vận chuyển, chưa vào tồn
    expect(receiveWhTransfer(khoa, t.id, [{ lotId: lot.id, received: 20, rejected: 0 }])).toBe("received");
    expect(sum(db, lot.productId)).toBe(before);
    const dest = db.lots.find((l) => l.warehouseId === to.id && l.locationCode === "NHAN-CK" && l.lotNo === lot.lotNo)!;
    expect(dest.onHand).toBe(20);
    expect(dest.expiry).toBe(lot.expiry);
  });
  it("nhận thiếu hoặc hỏng thì sang Nhận lệch, chốt cần quyền duyệt và ghi lý do", () => {
    const { db, lot, to, khoa } = setup();
    const t = createWhTransfer(khoa, { fromWarehouseId: lot.warehouseId, toWarehouseId: to.id, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: 20 }] });
    sendWhTransfer(khoa, t.id, "61C", "");
    expect(receiveWhTransfer(khoa, t.id, [{ lotId: lot.id, received: 16, rejected: 2 }])).toBe("variance");
    expect(db.lots.find((l) => l.warehouseId === to.id && l.locationCode === "NHAN-CK")!.onHand).toBe(14);
    fails(() => closeWhTransferVariance(as(db, "u_nam", "warehouse_staff"), t.id, "x"), /quyền/);
    fails(() => closeWhTransferVariance(khoa, t.id, " "), /nguyên nhân/);
    closeWhTransferVariance(khoa, t.id, "Xe giao thiếu 4");
    expect(t.status).toBe("closed");
  });
  it("chặn: cùng kho, quá phần chuyển được, nhận hơn số gửi, hủy sau khi đã gửi, nhân viên kho", () => {
    const { db, lot, to, khoa } = setup();
    fails(() => createWhTransfer(khoa, { fromWarehouseId: lot.warehouseId, toWarehouseId: lot.warehouseId, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: 1 }] }), /khác nhau/);
    fails(() => createWhTransfer(khoa, { fromWarehouseId: lot.warehouseId, toWarehouseId: to.id, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: lot.onHand + 1 }] }), /tối đa/);
    fails(() => createWhTransfer(as(db, "u_nam", "warehouse_staff"), { fromWarehouseId: lot.warehouseId, toWarehouseId: to.id, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: 1 }] }), /quyền/);
    const t = createWhTransfer(khoa, { fromWarehouseId: lot.warehouseId, toWarehouseId: to.id, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: 5 }] });
    sendWhTransfer(khoa, t.id, "61C", "");
    fails(() => cancelWhTransfer(khoa, t.id), /đóng hàng/);
    fails(() => receiveWhTransfer(khoa, t.id, [{ lotId: lot.id, received: 6, rejected: 0 }]), /nhiều hơn/);
  });
  it("hủy phiếu đang đóng hàng trả lại phần giữ chỗ", () => {
    const { lot, to, khoa } = setup();
    const reserved = lot.reserved;
    const t = createWhTransfer(khoa, { fromWarehouseId: lot.warehouseId, toWarehouseId: to.id, expectedAt: null, note: "", lines: [{ lotId: lot.id, qty: 5 }] });
    cancelWhTransfer(khoa, t.id);
    expect(lot.reserved).toBe(reserved);
  });
});
