"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { approveReturn, createReturn, rejectReturn } from "@/domain/commands/returns";
import { lockPeriod, reopenPeriod } from "@/domain/commands/periods";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function createReturnAction(issueId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const lines: { lotId: string; qty: number; condition: "good" | "damaged" }[] = [];
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("qty_")) continue;
    const lotId = k.slice(4);
    const qty = Number(String(v).trim() || 0);
    if (Number.isNaN(qty) || qty < 0) return { ok: false, error: "Số lượng trả phải là số không âm." };
    if (qty > 0) lines.push({ lotId, qty, condition: form.get(`cond_${lotId}`) === "damaged" ? "damaged" : "good" });
  }
  let id = "";
  const r = await safe(() => withCtx("return.create", (ctx) => { id = createReturn(ctx, issueId, lines, String(form.get("reason") ?? "")).id; }));
  if (!r.ok) return r;
  revalidatePath("/app/outbound", "layout");
  redirect(`/app/outbound/returns/${id}`);
}

export async function approveReturnAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("return.approve", (ctx) => approveReturn(ctx, id)));
  revalidatePath("/app", "layout");
  return r;
}

export async function rejectReturnAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("return.approve", (ctx) => rejectReturn(ctx, id, String(form.get("reason") ?? ""))));
  revalidatePath("/app", "layout");
  return r;
}

export async function lockPeriodAction(key: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("period.lock", (ctx) => lockPeriod(ctx, key)));
  revalidatePath("/app", "layout");
  return r;
}

export async function reopenPeriodAction(key: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("settings.manage", (ctx) => reopenPeriod(ctx, key, String(form.get("reason") ?? ""))));
  revalidatePath("/app", "layout");
  return r;
}
