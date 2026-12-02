import type { Permission } from "@/domain/permissions";

export const PERMISSION_GROUPS: { title: string; items: [Permission, string][] }[] = [
  { title: "Nhập kho", items: [["po.create", "Lập đơn mua"], ["po.approve", "Duyệt đơn mua"], ["receipt.create", "Lập phiếu nhập"], ["receipt.approve", "Duyệt phiếu nhập"]] },
  { title: "Xuất kho", items: [["issue.create", "Tạo đơn bán"], ["issue.process", "Soạn, đóng gói, giao hàng"], ["return.create", "Nhận hàng khách trả"], ["return.approve", "Duyệt hàng khách trả"]] },
  { title: "Tồn kho", items: [["inventory.view", "Xem tồn kho"], ["stock.transfer", "Chuyển kho, chuyển vị trí"], ["stock.import", "Nhập tồn đầu"], ["stock.dispose", "Hủy hàng, tạm giữ chất lượng"], ["count.create", "Lập và đếm kiểm kê"], ["count.approve", "Duyệt kiểm kê, chốt chênh lệch chuyển kho"], ["layout.manage", "Cấu hình cấu trúc kho"], ["recall.manage", "Mở và xử lý đợt thu hồi lô hàng"]] },
  { title: "Danh mục và đối tác", items: [["catalog.manage", "Quản lý sản phẩm"], ["partner.manage", "Quản lý nhà cung cấp, khách hàng"], ["cost.view", "Xem giá vốn"], ["cost.edit", "Sửa giá vốn"]] },
  { title: "Báo cáo và hệ thống", items: [["report.view", "Xem báo cáo"], ["audit.view", "Xem nhật ký"], ["period.lock", "Khóa kỳ kế toán"], ["lead.view", "Xem khách đăng ký"], ["settings.manage", "Cài đặt, quản lý người dùng"]] },
];
