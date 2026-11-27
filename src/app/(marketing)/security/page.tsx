import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Bảo mật dữ liệu" };

export default function Page() {
  return <Html slug="security" />;
}
