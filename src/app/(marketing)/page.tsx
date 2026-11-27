import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = {
  title: { absolute: "WareStack: phần mềm quản lý kho theo lô và hạn dùng" },
  description: "Quản lý nhập, xuất, tồn theo từng lô và hạn dùng. Thủ kho làm trên điện thoại, chủ doanh nghiệp xem số liệu đúng trên máy tính.",
};

export default function Home() {
  return <Html slug="home" />;
}
