"use client";

import { useTransition } from "react";
import { setLeadStatusAction } from "@/server/actions/leads";

const LABEL = { new: "Mới", contacted: "Đã liên hệ", closed: "Đã chốt" } as const;

export function LeadStatus({ id, status }: { id: string; status: keyof typeof LABEL }) {
  const [pending, start] = useTransition();
  return (
    <select className="sel-native" aria-label="Trạng thái" value={status} disabled={pending}
      onChange={(e) => start(async () => { await setLeadStatusAction(id, e.target.value as keyof typeof LABEL); })}>
      {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
}
