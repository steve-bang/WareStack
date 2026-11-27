import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppFrame } from "@/components/layout/app-frame";
import { CommandPalette, type PaletteItem } from "@/components/layout/command-palette";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { can } from "@/domain/permissions";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { requireUser } from "@/server/auth/current-user";
import { snapshot, workingWarehouse } from "@/server/queries/shared";
import { getTasks } from "@/server/queries/tasks";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const s = await snapshot();
  const tasks = await getTasks(user.role);
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const wh = await workingWarehouse(s);
  const r = user.role;
  const items: PaletteItem[] = [
    { id: "n-home", group: "Trang", label: "Tổng quan", href: "/app", icon: "home" },
    { id: "n-tasks", group: "Trang", label: "Việc cần xử lý", hint: `${tasks.length} việc đang chờ`, href: "/app/tasks", icon: "alert" },
    { id: "n-rcv", group: "Trang", label: "Nhập kho", hint: "Đơn mua, phiếu nhập", href: "/app/receiving", icon: "in" },
    { id: "n-out", group: "Trang", label: "Xuất kho", hint: "Đơn bán, phiếu xuất, soạn, giao", href: "/app/outbound", icon: "out" },
    { id: "n-trf", group: "Trang", label: "Chuyển kho", href: "/app/transfers", icon: "swap" },
    { id: "n-cnt", group: "Trang", label: "Kiểm kê", href: "/app/inventory/counts", icon: "check" },
    { id: "n-inv", group: "Trang", label: "Tồn kho theo lô", href: "/app/inventory", icon: "box" },
    { id: "n-scan", group: "Trang", label: "Quét mã", href: "/app/scan", icon: "search" },
    { id: "n-wh", group: "Trang", label: "Kho và vị trí", hint: "Sơ đồ kho", href: "/app/warehouses", icon: "pin" },
    { id: "n-ho", group: "Trang", label: "Bàn giao ca", href: "/app/handover", icon: "clock" },
    { id: "n-sup", group: "Trang", label: "Nhà cung cấp", href: "/app/suppliers", icon: "truck" },
    { id: "n-cus", group: "Trang", label: "Khách hàng", href: "/app/customers", icon: "users" },
    { id: "n-prod", group: "Trang", label: "Danh mục sản phẩm", href: "/app/products", icon: "book" },
    { id: "n-rep", group: "Trang", label: "Báo cáo", hint: "Nhập xuất tồn, tuổi tồn, năng suất", href: "/app/reports", icon: "chart" },
    { id: "n-noti", group: "Trang", label: "Thông báo", href: "/app/notifications", icon: "bell" },
    { id: "n-me", group: "Trang", label: "Hồ sơ và giao diện", hint: "Đổi mật khẩu, giao diện sáng tối", href: "/app/settings/profile", icon: "users" },
  ];
  const act = (perm: Parameters<typeof can>[1], id: string, label: string, href: string, icon: PaletteItem["icon"], hint?: string) => { if (can(r, perm)) items.push({ id, group: "Làm nhanh", label, href, icon, hint }); };
  act("po.create", "a-po", "Tạo đơn mua", "/app/receiving/po/new", "plus", "Gửi nhà cung cấp");
  act("receipt.create", "a-rc", "Nhập hàng không qua đơn mua", "/app/receiving/receipts/new", "in");
  act("issue.create", "a-so", "Tạo đơn bán", "/app/outbound/so/new", "plus", "Hệ thống giữ hàng theo FEFO");
  act("stock.transfer", "a-tf", "Tạo phiếu chuyển kho", "/app/transfers/new", "swap");
  act("count.create", "a-kk", "Mở phiếu kiểm kê", "/app/inventory/counts", "check");
  act("stock.import", "a-imp", "Nhập tồn đầu từ Excel", "/app/inventory/import", "layers");
  act("catalog.manage", "a-sp", "Thêm sản phẩm", "/app/products/new", "plus");
  if (can(r, "settings.manage")) { items.push({ id: "s-us", group: "Cài đặt", label: "Người dùng", href: "/app/settings/users", icon: "users" }, { id: "s-pm", group: "Cài đặt", label: "Phân quyền và vai trò riêng", href: "/app/settings/permissions", icon: "shield" }, { id: "s-ap", group: "Cài đặt", label: "Chính sách duyệt", href: "/app/settings/approval", icon: "check" }); }
  if (can(r, "period.lock")) items.push({ id: "s-pl", group: "Cài đặt", label: "Khóa kỳ kế toán", href: "/app/settings/periods", icon: "clock" });
  if (can(r, "audit.view")) items.push({ id: "s-au", group: "Cài đặt", label: "Nhật ký hoạt động", href: "/app/settings/audit", icon: "book" });
  for (const p of s.db.products.slice(0, 600)) items.push({ id: `p-${p.id}`, group: "Sản phẩm", label: p.name, hint: p.sku, href: `/app/products/${p.id}`, icon: "tag" });
  return (
    <AppFrame theme={theme}>
      <Sidebar taskCount={tasks.length} canSettings={can(r, "settings.manage") || can(r, "period.lock") || can(r, "audit.view")} company={s.db.company.name} />
      <div className="main">
        <Topbar user={user} warehouseId={wh.id} warehouses={s.db.warehouses.map((w) => ({ id: w.id, name: w.name }))} taskCount={tasks.length} />
        <main className="content" id="main">{children}</main>
      </div>
      <CommandPalette items={items} />
    </AppFrame>
  );
}
