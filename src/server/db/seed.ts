import "server-only";
import { createCustomer, createProduct } from "@/domain/commands/catalog";
import type { Ctx } from "@/domain/commands/context";
import { approvePurchaseOrder, cancelPurchaseOrder, createPurchaseOrder, sendPurchaseOrder, submitPurchaseOrder } from "@/domain/commands/purchase";
import { approveReceipt, saveReceiptDraft, submitReceipt } from "@/domain/commands/receiving";
import { cancelSalesOrder, confirmSalesOrder, createSalesOrder, deliverIssue, packIssue } from "@/domain/commands/sales";
import { createWhTransfer, sendWhTransfer } from "@/domain/commands/wh-transfer";
import { setQualityHold } from "@/domain/commands/stock";
import { addDays, vnToday } from "@/domain/rules";
import type { Db, Lot, Role, User } from "@/domain/types";
import { hashPassword } from "@/server/auth/password";

export const DEMO_PASSWORD = "WareStack@2026";

const emptyDb = (): Db => ({
  schemaVersion: 1,
  company: {
    id: "co_1",
    name: "Công ty TNHH Phân phối Bình Dương",
    policy: { poThreshold: 50_000_000, poApprovalEnabled: true, receiptApprovalEnabled: true, expiryWarnDays: 60 },
  },
  users: [], warehouses: [], categories: [], products: [], suppliers: [], customers: [], lots: [],
  purchaseOrders: [], receipts: [], salesOrders: [], issues: [], movements: [], audit: [], counters: {}, leads: [], counts: [], waves: [], returns: [], trips: [], periods: [], whTransfers: [], handovers: [], layouts: [], roles: [], recalls: [],
});

/** Dữ liệu khởi tạo cho một công ty mới: một chủ tài khoản, một kho, chưa có hàng hay chứng từ. */
export function buildBlank(input: { companyName: string; ownerName: string; ownerEmail: string; ownerPassword: string }): Db {
  const db = emptyDb();
  db.company.name = input.companyName.trim();
  const initials = input.ownerName.trim().split(/\s+/).slice(-2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "CH";
  db.users = [{ id: "u_owner", name: input.ownerName.trim(), email: input.ownerEmail.trim().toLowerCase(), role: "owner", initials, passwordHash: hashPassword(input.ownerPassword), active: true }];
  db.warehouses = [{ id: "wh_1", code: "KC", name: "Kho chính", address: "" }];
  return db;
}

/** Dữ liệu mẫu cho demo. Ngày hết hạn tính từ hôm nay để cảnh báo luôn có ý nghĩa. */
export function buildSeed(now: Date = new Date()): Db {
  const db = emptyDb();
  const year = vnToday(now).slice(0, 4);
  Object.assign(db.counters, { [`PO-${year}`]: 180, [`PNK-${year}`]: 408, [`SO-${year}`]: 495, [`PX-${year}`]: 403 });
  const today = vnToday(now);
  const at = (days: number) => addDays(today, days);
  const hash = hashPassword(DEMO_PASSWORD);

  const users: [string, string, string, Role, string][] = [
    ["u_phuc", "Nguyễn Văn Phúc", "phuc@demo.warestack.vn", "owner", "NP"],
    ["u_bao", "Phạm Quốc Bảo", "bao@demo.warestack.vn", "director", "PB"],
    ["u_khoa", "Lê Minh Khoa", "khoa@demo.warestack.vn", "warehouse_manager", "LK"],
    ["u_linh", "Trần Mỹ Linh", "linh@demo.warestack.vn", "accountant", "TL"],
    ["u_nam", "Hoàng Văn Nam", "nam@demo.warestack.vn", "warehouse_staff", "HN"],
  ];
  db.users = users.map(([id, name, email, role, initials]): User => ({ id, name, email, role, initials, passwordHash: hash, active: true }));

  db.warehouses = [
    { id: "wh_bd", code: "BD", name: "Kho Bình Dương", address: "KCN Sóng Thần, Dĩ An, Bình Dương" },
    { id: "wh_la", code: "LA", name: "Kho Long An", address: "KCN Thịnh Phát, Bến Lức, Long An" },
  ];
  db.categories = ["Sữa", "Gia vị", "Thực phẩm khô", "Dầu ăn", "Gạo", "Đường", "Hóa phẩm", "Đồ uống", "Bánh kẹo"].map((name, i) => ({ id: `ca_${i + 1}`, name }));
  const cat = (name: string) => db.categories.find((c) => c.name === name)!.id;

  const sys = (id: string, role: Role, minutesAgo = 0): Ctx => ({ db, actor: { id, role }, now: new Date(now.getTime() - minutesAgo * 60_000) });
  const khoa = (m = 0) => sys("u_khoa", "warehouse_manager", m);
  const nam = (m = 0) => sys("u_nam", "warehouse_staff", m);
  const owner = (m = 0) => sys("u_phuc", "owner", m);

  // Danh mục
  const P = (sku: string, name: string, category: string, unit: string, subUnit: string | null, perUnit: number, minStock: number, trackExpiry: boolean, cost: number, barcode: string) => {
    const p = createProduct(owner(60 * 24 * 60), { sku, name, categoryId: cat(category), unit, subUnit, perUnit, minStock, trackExpiry, barcode });
    p.cost = cost;
    return p;
  };
  const sua = P("SKU-0412", "Sữa tươi tiệt trùng 1L", "Sữa", "Thùng", "Hộp", 12, 800, true, 312_000, "8934673000412");
  const tuong = P("SKU-0418", "Nước tương đậu nành 500ml, chai thủy tinh, nắp vặn loại lớn", "Gia vị", "Thùng", "Chai", 12, 70, true, 186_000, "8934673000418");
  const mi = P("SKU-0533", "Mì gói tôm chua cay 75g", "Thực phẩm khô", "Thùng", "Gói", 30, 300, true, 108_000, "8934673000533");
  const dau = P("SKU-0601", "Dầu ăn thực vật 2L", "Dầu ăn", "Chai", null, 1, 100, true, 98_000, "8934673000601");
  const gao = P("SKU-0722", "Gạo thơm ST25 5kg", "Gạo", "Bao", null, 1, 500, true, 118_000, "8934673000722");
  const mam = P("SKU-0815", "Nước mắm cá cơm 650ml", "Gia vị", "Thùng", "Chai", 12, 200, true, 420_000, "8934673000815");
  const duong = P("SKU-0903", "Đường tinh luyện 1kg", "Đường", "Thùng", "Gói", 20, 600, true, 380_000, "8934673000903");
  const botgiat = P("SKU-0977", "Bột giặt hương hoa 3kg", "Hóa phẩm", "Túi", null, 1, 100, false, 92_000, "8934673000977");
  const tra = P("SKU-1002", "Trà xanh không độ 455ml", "Đồ uống", "Thùng", "Chai", 24, 150, true, 168_000, "8934673001002");
  const banh = P("SKU-1010", "Bánh quy bơ 400g", "Bánh kẹo", "Thùng", "Hộp", 20, 80, true, 540_000, "8934673001010");
  const rua = P("SKU-1105", "Nước rửa chén 750ml", "Hóa phẩm", "Chai", null, 1, 120, false, 31_000, "8934673001105");
  const muoi = P("SKU-1120", "Muối i-ốt 500g", "Gia vị", "Thùng", "Gói", 40, 60, true, 96_000, "8934673001120");
  

  // Đối tác
  const sp = (id: string, name: string, contact: string, phone: string, term: number) =>
    db.suppliers.push({ id, name, contact, phone, email: `lienhe@${id}.vn`, taxCode: `03${Math.floor(10_000_000 + Math.abs(name.length * 7_654_321) % 89_999_999)}`, paymentTermDays: term });
  sp("sp_vnm", "Vinamilk Miền Nam", "Chị Đặng Thu Trang", "0283 812 3456", 30);
  sp("sp_hl", "Nhà phân phối Hoàng Long", "Anh Hoàng Long", "0909 221 334", 15);
  sp("sp_ta", "Công ty TNHH Dầu ăn Tâm An", "Chị Lâm Tâm An", "0918 552 901", 30);
  sp("sp_vh", "Công ty CP Thực phẩm Việt Hương", "Anh Phan Việt", "0283 977 1020", 45);
  sp("sp_cl", "Gạo Cửu Long", "Chú Sáu Tâm", "0292 384 7788", 7);
  const cu = (name: string, contact: string, phone: string, address: string) => createCustomer(owner(60 * 24 * 60), { name, contact, phone, address });
  const minhphat = cu("Siêu thị Minh Phát", "Chị Vũ Minh Phát", "0903 114 225", "112 Nguyễn Trãi, Q.1, TP.HCM");
  const bhx = cu("Cửa hàng Bách Hóa Xanh Thủ Đức", "Anh Trịnh Quang", "0937 665 442", "45 Võ Văn Ngân, TP. Thủ Đức");
  const thanhcong = cu("Đại lý Thành Công", "Chị Lý Thành", "0988 321 456", "88 QL1A, Dĩ An, Bình Dương");
  const hoabinh = cu("Đại lý Hòa Bình", "Anh Hòa", "0912 778 990", "14 Lê Hồng Phong, Biên Hòa");
  const ngoclan = cu("Tạp hóa Ngọc Lan", "Cô Ngọc Lan", "0976 112 330", "7 Chợ Lái Thiêu, Thuận An");

  // Tồn đầu: nạp trực tiếp (ghi bút toán "opening")
  const lot = (p: { id: string }, lotNo: string, loc: string, expiryDays: number | null, onHand: number, wh = "wh_bd"): Lot => {
    const l: Lot = {
      id: `lot_${db.lots.length + 1}`, productId: p.id, lotNo, warehouseId: wh, locationCode: loc, expiry: expiryDays === null ? null : at(expiryDays),
      onHand, reserved: 0, qualityHold: false, receivedAt: new Date(now.getTime() - 40 * 86_400_000).toISOString(),
    };
    db.lots.push(l);
    db.movements.push({ id: `mv_open_${l.id}`, at: l.receivedAt, type: "opening", productId: p.id, lotId: l.id, qty: onHand, refNo: "TON-DAU", userId: "u_khoa" });
    return l;
  };
  lot(mi, "L2501B", "A2-03-1", -100, 412);
  lot(tuong, "L2405C", "B1-07-2", 34, 86);
  lot(gao, "L2503F", "A3-04-2", 98, 930);
  lot(sua, "L2406A", "A1-02-3", 105, 1240);
  lot(mam, "L2408B", "B1-02-1", 200, 274);
  const dauHold = lot(dau, "L2409D", "B2-01-1", 280, 58);
  lot(duong, "L2507A", "A3-01-1", 340, 1560);
  lot(botgiat, "L2412C", "C1-05-2", null, 198);
  lot(tra, "L2510T", "A4-02-1", 150, 320);
  lot(tra, "L2511T", "A4-02-2", 22, 40);
  lot(muoi, "L2509M", "B3-01-1", 420, 90);
  lot(banh, "L2510B", "C2-01-1", 190, 140);
  lot(rua, "L2509R", "C1-06-1", null, 260);
  lot(sua, "L2408X", "A1-02-1", 15, 60, "wh_la");
  lot(gao, "L2506G", "A1-01-1", 220, 400, "wh_la");
  setQualityHold(khoa(), dauHold.id, true, "Nắp chai có dấu hiệu rò rỉ, chờ QC kiểm tra");

  // Đơn mua
  const PO = (supplier: string, expected: string | null, lines: { p: { id: string }; qty: number; cost: number }[], minutesAgo: number) =>
    createPurchaseOrder(khoa(minutesAgo), { supplierId: supplier, warehouseId: "wh_bd", expectedDate: expected, lines: lines.map((l) => ({ productId: l.p.id, qty: l.qty, unitCost: l.cost })) });

  const po181 = PO("sp_ta", null, [{ p: dau, qty: 150, cost: 98_000 }], 60 * 24 * 6);
  void po181;
  const po182 = PO("sp_hl", null, [{ p: tuong, qty: 60, cost: 186_000 }], 60 * 24 * 12);
  submitPurchaseOrder(khoa(60 * 24 * 12), po182.id);
  cancelPurchaseOrder(khoa(60 * 24 * 11), po182.id);

  const poDone = (supplier: string, lines: { p: { id: string }; qty: number; cost: number }[], lotNo: string, days: number, age: number) => {
    const po = PO(supplier, at(-age), lines, 60 * 24 * (age + 2));
    submitPurchaseOrder(khoa(60 * 24 * (age + 2)), po.id);
    if (po.status === "pending_approval") approvePurchaseOrder(sys("u_bao", "director", 60 * 24 * (age + 1)), po.id);
    sendPurchaseOrder(khoa(60 * 24 * (age + 1)), po.id);
    const r = saveReceiptDraft(nam(60 * 24 * age), {
      poId: po.id, lines: lines.map((l) => ({ productId: l.p.id, delivered: l.qty, lotNo, expiry: at(days), locationCode: "A3-02-1" })),
    });
    submitReceipt(nam(60 * 24 * age), r.id);
    approveReceipt(khoa(60 * 24 * age - 30), r.id);
    return po;
  };
  poDone("sp_cl", [{ p: gao, qty: 330, cost: 118_000 }], "L2511G", 300, 8);
  poDone("sp_vh", [{ p: mi, qty: 480, cost: 108_000 }, { p: muoi, qty: 60, cost: 96_000 }], "L2511V", 360, 5);

  const po185 = PO("sp_ta", at(1), [{ p: dau, qty: 450, cost: 98_000 }], 60 * 24 * 4);
  submitPurchaseOrder(khoa(60 * 24 * 4), po185.id);
  if (po185.status === "pending_approval") approvePurchaseOrder(sys("u_bao", "director", 60 * 24 * 3), po185.id);
  sendPurchaseOrder(khoa(60 * 24 * 3), po185.id);
  const r185 = saveReceiptDraft(nam(60 * 24 * 2), { poId: po185.id, lines: [{ productId: dau.id, delivered: 300, lotNo: "L2611D", expiry: at(330), locationCode: "B2-02-1" }] });
  submitReceipt(nam(60 * 24 * 2), r185.id);
  approveReceipt(khoa(60 * 24 * 2 - 40), r185.id);

  const po186 = PO("sp_hl", at(-2), [{ p: duong, qty: 50, cost: 380_000 }, { p: dau, qty: 20, cost: 98_000 }], 60 * 24 * 5);
  submitPurchaseOrder(khoa(60 * 24 * 5), po186.id);
  sendPurchaseOrder(khoa(60 * 24 * 4), po186.id);

  const po187 = PO("sp_vnm", at(0), [{ p: sua, qty: 230, cost: 312_000 }], 60 * 24 * 3);
  submitPurchaseOrder(khoa(60 * 24 * 3), po187.id);
  if (po187.status === "pending_approval") approvePurchaseOrder(sys("u_bao", "director", 60 * 24 * 3 - 20), po187.id);
  sendPurchaseOrder(khoa(60 * 24 * 2), po187.id);
  const r412 = saveReceiptDraft(nam(95), { poId: po187.id, lines: [{ productId: sua.id, delivered: 120, rejected: 2, rejectReason: "Thùng móp, 2 hộp rách", lotNo: "L2611A", expiry: at(180), locationCode: "A1-03-1" }] });
  submitReceipt(nam(90), r412.id);

  const po194 = PO("sp_hl", at(4), [{ p: tuong, qty: 50, cost: 186_000 }], 60 * 8);
  submitPurchaseOrder(khoa(60 * 8), po194.id);
  const po193 = PO("sp_vnm", at(5), [{ p: sua, qty: 230, cost: 312_000 }], 60 * 6);
  submitPurchaseOrder(khoa(60 * 6), po193.id);

  // Đơn bán và phiếu xuất
  const SO = (c: { id: string }, due: number, lines: { p: { id: string }; qty: number }[], minutesAgo: number) =>
    createSalesOrder(khoa(minutesAgo), { customerId: c.id, warehouseId: "wh_bd", dueDate: at(due), lines: lines.map((l) => ({ productId: l.p.id, qty: l.qty })) });

  const so507 = SO(hoabinh, -12, [{ p: gao, qty: 100 }, { p: duong, qty: 40 }], 60 * 24 * 14);
  const is404 = confirmSalesOrder(khoa(60 * 24 * 14), so507.id);
  packIssue(nam(60 * 24 * 13), is404.id);
  deliverIssue(nam(60 * 24 * 12), is404.id);

  const so497 = SO(minhphat, 0, [{ p: sua, qty: 80 }, { p: tra, qty: 20 }], 60 * 30);
  const is409 = confirmSalesOrder(khoa(60 * 30), so497.id);
  packIssue(nam(60 * 10), is409.id);

  const so509 = SO(thanhcong, 0, [{ p: mi, qty: 120 }, { p: mam, qty: 24 }], 60 * 26);
  const is410 = confirmSalesOrder(khoa(60 * 26), so509.id);
  packIssue(nam(60 * 5), is410.id);

  const so508 = SO(minhphat, 0, [{ p: gao, qty: 200 }, { p: duong, qty: 60 }, { p: mi, qty: 100 }, { p: tuong, qty: 20 }], 60 * 4);
  confirmSalesOrder(khoa(60 * 4), so508.id);

  const so511 = SO(bhx, -1, [{ p: dau, qty: 340 }, { p: muoi, qty: 20 }], 60 * 28);
  confirmSalesOrder(khoa(60 * 28), so511.id);

  const so512 = SO(ngoclan, 3, [{ p: botgiat, qty: 30 }, { p: tra, qty: 10 }], 60);
  void so512;
  const so513 = SO(thanhcong, 6, [{ p: mi, qty: 50 }], 30);
  cancelSalesOrder(khoa(20), so513.id);

  // Một phiếu chuyển kho đang trên đường sang Kho Long An, để demo luồng nhận hàng.
  const lotSua = db.lots.find((l) => l.lotNo === "L2406A" && l.warehouseId === "wh_bd")!;
  const lotGao = db.lots.find((l) => l.lotNo === "L2503F" && l.warehouseId === "wh_bd")!;
  const ck = createWhTransfer(khoa(60 * 20), { fromWarehouseId: "wh_bd", toWarehouseId: "wh_la", expectedAt: addDays(vnToday(now), 1), note: "Bổ sung hàng cho kho Long An", lines: [{ lotId: lotSua.id, qty: 50 }, { lotId: lotGao.id, qty: 30 }] });
  sendWhTransfer(khoa(60 * 18), ck.id, "61C-123.45", "Lê Văn Tài");

  // Cấu trúc kho mẫu: các dãy của Kho Bình Dương, mỗi dãy 6 kệ, 4 tầng, sức chứa 450 mỗi vị trí.
  for (const row of ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "C1", "C2"]) db.layouts.push({ id: `ly_bd_${row}`, warehouseId: "wh_bd", row, shelves: 6, levels: 4, slotCapacity: 450 });

  return db;
}
