import type { Metadata } from "next";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Về chúng tôi" };

export default function Page() {
  return <Html slug="about" />;
}
