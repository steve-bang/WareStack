import { can } from "@/domain/permissions";
import { traceLot } from "@/domain/trace";
import { csvResponse, dmy } from "@/lib/csv";
import { getCurrentUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Chưa đăng nhập", { status: 401 });
  if (!can(user.role, "inventory.view")) return new Response("Không có quyền", { status: 403 });
  const u = new URL(req.url).searchParams;
  const s = await snapshot();
  const t = traceLot(s.db, u.get("p") ?? "", u.get("lot") ?? "");
  if (!t) return new Response("Không tìm thấy lô", { status: 404 });
  const p = s.product(t.productId);
  const rows: (string | number)[][] = [
    ["HỒ SƠ TRUY XUẤT LÔ"], ["Công ty", s.db.company.name], ["Sản phẩm", `${p.sku} ${p.name}`], ["Số lô", t.lotNo], ["Hạn dùng", dmy(t.expiry)], ["Xuất hồ sơ ngày", dmy(s.today)], [],
    ["1. NGUỒN GỐC"], ["Phiếu nhập", "Nhà cung cấp", "Ngày nhập", "Số lượng", "ĐVT"],
    ...t.receipts.map(({ receipt, qty }) => [receipt.no, s.supplierName(receipt.supplierId), dmy(receipt.decidedAt), qty, p.unit]),
    ...(t.receipts.length === 0 ? [[t.hasOpening ? "Tồn đầu kỳ, không có phiếu nhập gốc" : "Không có phiếu nhập đã duyệt"]] : []), [],
    ["2. ĐANG Ở KHO"], ["Kho", "Vị trí", "Tồn", "Trạng thái"],
    ...t.lots.map((l) => [s.warehouseName(l.warehouseId), l.locationCode, l.onHand, l.qualityHold ? "Tạm giữ" : "Bán được"]), [],
    ["3. ĐÃ GIAO CHO"], ["Khách hàng", "Phiếu xuất", "Đã giao", "Đã trả", "Khách còn giữ"],
    ...t.customers.map((c) => [s.customerName(c.customerId), c.issues.map((i) => i.no).join(" "), c.shipped, c.returned, c.holding]),
    ...(t.customers.length === 0 ? [["Chưa giao cho khách nào"]] : []),
  ];
  return csvResponse(rows, `truy-xuat-${t.lotNo}-${s.today}.csv`);
}
