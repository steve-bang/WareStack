import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PickList, WaveActions, type PickRow } from "@/components/features/wave-forms";
import { Badge } from "@/components/ui/badge";
import { DocHeader } from "@/components/ui/page";
import { buildPickList } from "@/domain/commands/waves";
import { can } from "@/domain/permissions";
import { fmtDateTime } from "@/lib/format";
import { WAVE_STATUS } from "@/lib/status";
import { requireUser } from "@/server/auth/current-user";
import { snapshot } from "@/server/queries/shared";

export const metadata: Metadata = { title: "Đợt soạn hàng" };

export default async function WavePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const s = await snapshot();
  const w = s.db.waves.find((x) => x.id === id);
  if (!w) notFound();
  const rows: PickRow[] = buildPickList(s.db, w).map((l) => {
    const p = s.product(l.productId);
    const wh = s.db.warehouses.find((x) => x.id === w.warehouseId);
    return { lotId: l.lotId, where: `${wh?.code ?? ""} · ${l.location}`, label: `${p.sku} ${p.name} · lô ${l.lotNo}`, expiry: l.expiry?.split("-").reverse().join("/") ?? "—", qty: l.qty, unit: p.unit, picked: l.picked, forIssues: l.forIssues.map((f) => `${f.no} (${f.qty})`).join(", ") };
  });
  const st = WAVE_STATUS[w.status];
  const canAct = w.status === "picking" && can(user.role, "issue.process");
  return (
    <>
      <DocHeader crumbs={[{ label: "Xuất kho", href: "/app/outbound" }, { label: "Đợt soạn hàng", href: "/app/outbound/waves" }, { label: w.no }]} title={w.no}
        status={<Badge tone={st.tone}>{st.label}</Badge>} actions={canAct ? <WaveActions id={w.id} /> : null} />
      <dl className="doc-sum">
        <div><dt>Kho</dt><dd>{s.warehouseName(w.warehouseId)}</dd></div>
        <div><dt>Tạo lúc</dt><dd>{fmtDateTime(w.createdAt)}, {s.userName(w.createdBy)}</dd></div>
        <div><dt>Phiếu xuất</dt><dd>{w.issueIds.map((i) => { const is = s.db.issues.find((x) => x.id === i); return is ? <span key={i}><Link className="link" href={`/app/outbound/issues/${i}`}>{is.no}</Link>{" "}</span> : null; })}</dd></div>
      </dl>
      <PickList waveId={w.id} rows={rows} editable={canAct} />
    </>
  );
}
