import { recallProgress } from "@/domain/commands/recalls";
import { can } from "@/domain/permissions";
import { csvResponse, dmy } from "@/lib/csv";
import { getCurrentUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Chưa đăng nhập", { status: 401 });
  if (!can(user.role, "inventory.view")) return new Response("Không có quyền", { status: 403 });
  const s = await snapshot();
  const r = s.db.recalls.find((x) => x.id === new URL(req.url).searchParams.get("id"));
  if (!r) return new Response("Không tìm thấy đợt thu hồi", { status: 404 });
  const p = s.product(r.productId);
  const pr = recallProgress(r);
  const rows: (string | number)[][] = [
    ["BIÊN BẢN THU HỒI"], ["Công ty", s.db.company.name], ["Đợt", r.no], ["Sản phẩm", `${p.sku} ${p.name}`], ["Số lô", r.lotNo], ["Lý do", r.reason],
    ["Mở lúc", `${dmy(r.createdAt)} ${s.userName(r.createdBy)}`], ["Trạng thái", r.status === "open" ? "Đang thu hồi" : `Đã đóng ${dmy(r.closedAt)}. ${r.closeNote ?? ""}`],
    ["Đã giao ra thị trường", pr.shipped], ["Đã nhận lại", pr.returned], ["Chưa thu hồi", pr.outstanding], [],
    ["Khách hàng", "Phiếu xuất", "Khách giữ", "Đã trả", "Chưa thu hồi", "Xác nhận đã nhận thông báo", "Ghi chú"],
    ...r.notices.map((n) => [s.customerName(n.customerId), n.issueNos.join(" "), n.delivered, n.returned, n.delivered - n.returned, n.acknowledgedAt ? `${dmy(n.acknowledgedAt)} ${s.userName(n.acknowledgedBy ?? "")}` : "Chưa", n.note]),
  ];
  return csvResponse(rows, `thu-hoi-${r.no}.csv`);
}
