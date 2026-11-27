import type { Metadata } from "next";
import { Scanner } from "@/components/features/scanner";
import { PageHeader } from "@/components/ui/page";
import { requirePageAccess } from "@/server/auth/current-user";

export const metadata: Metadata = { title: "Quét mã" };

export default async function ScanPage() {
  await requirePageAccess("inventory.view");
  return (
    <>
      <PageHeader title="Quét mã" subtitle="Quét mã vạch hoặc nhập SKU, số lô để xem hàng đang ở đâu và lô nào cần lấy trước." />
      <Scanner />
    </>
  );
}
