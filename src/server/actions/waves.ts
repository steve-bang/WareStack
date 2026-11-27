"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelWave, completeWave, createWave, setLotPicked } from "@/domain/commands/waves";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function createWaveAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const warehouseId = String(form.get("warehouseId") ?? "");
  const ids = form.getAll("issueId").map(String);
  let id = "";
  const r = await safe(() => withCtx("issue.process", (ctx) => { id = createWave(ctx, warehouseId, ids).id; }));
  if (!r.ok) return r;
  revalidatePath("/app/outbound", "layout");
  redirect(`/app/outbound/waves/${id}`);
}

export async function pickLotAction(waveId: string, lotId: string, picked: boolean): Promise<ActionResult> {
  const r = await safe(() => withCtx("issue.process", (ctx) => setLotPicked(ctx, waveId, lotId, picked)));
  revalidatePath(`/app/outbound/waves/${waveId}`);
  return r;
}

export async function completeWaveAction(waveId: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("issue.process", (ctx) => completeWave(ctx, waveId)));
  revalidatePath("/app/outbound", "layout");
  return r;
}

export async function cancelWaveAction(waveId: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("issue.process", (ctx) => cancelWave(ctx, waveId)));
  revalidatePath("/app/outbound", "layout");
  return r;
}
