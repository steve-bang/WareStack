import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Giải pháp cho dòng chảy hàng hóa rõ ràng" };

export default function Page() {
  return <Html slug="solutions" />;
}
