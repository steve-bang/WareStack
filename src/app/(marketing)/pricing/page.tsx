import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Giá" };

export default function Page() {
  return <Html slug="pricing" />;
}
