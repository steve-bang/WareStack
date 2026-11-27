import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Những vấn đề kho thường gặp" };

export default function Page() {
  return <Html slug="problems" />;
}
