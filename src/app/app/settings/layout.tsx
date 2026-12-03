import type { ReactNode } from "react";
import { SettingsNav } from "@/components/layout/settings-nav";
import { can } from "@/domain/permissions";
import { requireUser } from "@/server/auth/current-user";
import { isOperatorSession } from "@/server/db/current";

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const admin = can(user.role, "settings.manage");
  const company = [
    ...(admin ? [{ href: "/app/settings", label: "Công ty" }, { href: "/app/warehouses", label: "Kho" }, { href: "/app/settings/users", label: "Người dùng" }, { href: "/app/settings/permissions", label: "Phân quyền" }, { href: "/app/settings/approval", label: "Chính sách duyệt" }] : []),
    ...(can(user.role, "period.lock") ? [{ href: "/app/settings/periods", label: "Khóa kỳ" }] : []),
    ...(can(user.role, "audit.view") ? [{ href: "/app/settings/audit", label: "Nhật ký" }] : []),
    ...(can(user.role, "lead.view") && (await isOperatorSession()) ? [{ href: "/app/leads", label: "Khách đăng ký" }] : []),
  ];
  return (
    <div className="set-wrap">
      <SettingsNav groups={[{ title: "Cài đặt công ty", items: company }, { title: "Của tôi", items: [{ href: "/app/settings/profile", label: "Hồ sơ" }, { href: "/app/notifications", label: "Thông báo" }] }]} />
      <div className="set-body">{children}</div>
    </div>
  );
}
