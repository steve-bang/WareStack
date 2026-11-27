"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setWarehouseAction } from "@/server/actions/warehouse";

export function WarehouseSwitch({ current, warehouses }: { current: string; warehouses: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="whsel" aria-busy={pending}>
      <span className="sr-only">Kho đang làm việc</span>
      <svg className="pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" /></svg>
      <select value={current} disabled={warehouses.length < 2 || pending} onChange={(e) => start(async () => { await setWarehouseAction(e.target.value); router.refresh(); })}>
        {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
    </label>
  );
}
