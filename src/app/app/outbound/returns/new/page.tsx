import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReturnForm, type ReturnableRow } from "@/components/features/return-forms";
import { Card, DocHeader, Notice } from "@/components/ui/page";
import { returnableQty } from "@/domain/commands/returns";
import { requirePageAccess } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Nhận hàng khách trả" };

export default async function NewReturnPage({ searchParams }: { searchParams: Promise<{ issue?: string }> }) {
  await requirePageAccess("return.create");
  const { issue: issueId = "" } = await searchParams;
  const s = await snapshot();
  const is = s.db.issues.find((i) => i.id === issueId);
  if (!is) notFound();
  const lotIds = [...new Set(is.lines.flatMap((l) => l.allocations.map((a) => a.lotId)))];
  const rows: ReturnableRow[] = lotIds.map((lotId) => {
    const lot = s.db.lots.find((l) => l.id === lotId)!;
    const p = s.product(lot.productId);
    return { lotId, lotNo: lot.lotNo, label: `${p.sku} ${p.name} · lô ${lot.lotNo}`, max: returnableQty(s.db, is.id, lotId), unit: p.unit };
  }).filter((r) => r.max > 0);
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: is.no, href: `/app/outbound/issues/${is.id}` }, { label: "Nhận hàng khách trả" }]} title={`Khách ${s.customerName(is.customerId)} trả hàng`} />
      {is.status !== "delivered" ? <Notice tone="danger">Chỉ nhận hàng trả cho phiếu xuất đã giao.</Notice> : rows.length === 0 ? <Notice tone="info">Phiếu này đã trả hết số lượng có thể trả.</Notice> : (
        <Card title="Số lượng khách trả" sub="Nhập số thực nhận, đừng sửa số cho khớp. Hàng còn dùng được nhập lại lô gốc; hàng hỏng vào vị trí HANG-TRA ở trạng thái tạm giữ.">
          <ReturnForm issueId={is.id} rows={rows} />
        </Card>
      )}
    </>
  );
}
