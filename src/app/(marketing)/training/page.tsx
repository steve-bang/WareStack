import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Đào tạo", description: "Các bài hướng dẫn ngắn theo đúng việc ở kho: nhận hàng, cất hàng, soạn hàng, kiểm kê, duyệt phiếu." };

export default function TrainingPage() {
  return <Html slug="training" />;
}
