import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { Empty } from "@/components/ui/page";

export const metadata: Metadata = { title: "Không có quyền" };

export default function ForbiddenPage() {
  return (
    <Empty title="Bạn không có quyền xem trang này.">
      <p style={{ margin: "0 0 12px" }}>Vai trò hiện tại của bạn chưa được cấp quyền. Nhờ chủ tài khoản cấp thêm nếu bạn cần.</p>
      <LinkButton variant="secondary" href="/app">Về tổng quan</LinkButton>
    </Empty>
  );
}
