import { LinkButton } from "@/components/ui/button";
import { Empty } from "@/components/ui/page";

export default function NotFound() {
  return (
    <Empty title="Không tìm thấy trang hoặc chứng từ này.">
      <p style={{ margin: "0 0 12px" }}>Đường dẫn có thể đã cũ, hoặc chứng từ đã bị xóa.</p>
      <LinkButton variant="secondary" href="/app">Về tổng quan</LinkButton>
    </Empty>
  );
}
