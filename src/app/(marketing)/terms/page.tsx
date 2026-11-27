import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Điều khoản sử dụng" };

export default function Page() {
  return <Html slug="terms" />;
}
