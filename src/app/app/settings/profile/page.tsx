import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ChangePasswordForm, ThemePicker } from "@/components/features/settings-forms";
import { Card, PageHeader } from "@/components/ui/page";
import { roleLabel } from "@/domain/permissions";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { requireUser } from "@/server/auth/current-user";

export const metadata: Metadata = { title: "Hồ sơ" };

export default async function ProfilePage() {
  const me = await requireUser();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <>
      <PageHeader title="Hồ sơ" subtitle="Tài khoản của bạn và cách giao diện hiển thị." />
      <Card title="Tài khoản"><dl className="doc-sum"><div><dt>Họ tên</dt><dd>{me.name}</dd></div><div><dt>Email đăng nhập</dt><dd>{me.email}</dd></div><div><dt>Vai trò</dt><dd>{roleLabel(me.role)}</dd></div></dl></Card>
      <Card title="Giao diện" sub="Lưu trên trình duyệt này."><ThemePicker current={theme} /></Card>
      <Card title="Đổi mật khẩu" sub="Sau khi đổi, các thiết bị khác phải đăng nhập lại."><ChangePasswordForm /></Card>
    </>
  );
}
