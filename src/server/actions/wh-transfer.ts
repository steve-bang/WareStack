"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelWhTransfer, closeWhTransferVariance, createWhTransfer, receiveWhTransfer, sendWhTransfer } from "@/domain/commands/wh-transfer";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function createWhTransferAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const lines: { lotId: string; qty: number }[] = [];
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("qty_")) continue;
    const qty = Number(String(v).trim() || 0);
    if (Number.isNaN(qty) || qty < 0) return { ok: false, error: "Số lượng chuyển phải là số không âm." };
    if (qty > 0) lines.push({ lotId: k.slice(4), qty });
  }
  let id = "";
  const r = await safe(() => withCtx("stock.transfer", (ctx) => {
    id = createWhTransfer(ctx, {
      fromWarehouseId: String(form.get("from") ?? ""), toWarehouseId: String(form.get("to") ?? ""),
      expectedAt: String(form.get("expectedAt") ?? "") || null, note: String(form.get("note") ?? ""), lines,
    }).id;
  }));
  if (!r.ok) return r;
  revalidatePath("/app", "layout");
  redirect(`/app/transfers/${id}`);
}

export async function sendWhTransferAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("stock.transfer", (ctx) => sendWhTransfer(ctx, id, String(form.get("vehicle") ?? ""), String(form.get("driver") ?? ""))));
  revalidatePath("/app", "layout");
  return r;
}

export async function cancelWhTransferAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("stock.transfer", (ctx) => cancelWhTransfer(ctx, id)));
  revalidatePath("/app", "layout");
  return r;
}

export async function receiveWhTransferAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const rows: { lotId: string; received: number; rejected: number }[] = [];
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("recv_")) continue;
    const lotId = k.slice(5);
    const raw = String(v).trim();
    if (raw === "") return { ok: false, error: "Nhập số thực nhận cho tất cả các dòng. Hàng không đến thì nhập 0." };
    rows.push({ lotId, received: Number(raw), rejected: Number(String(form.get(`rej_${lotId}`) ?? "0").trim() || 0) });
  }
  const r = await safe(() => withCtx("stock.transfer", (ctx) => { receiveWhTransfer(ctx, id, rows); }));
  revalidatePath("/app", "layout");
  return r;
}

export async function closeWhTransferAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("count.approve", (ctx) => closeWhTransferVariance(ctx, id, String(form.get("note") ?? ""))));
  revalidatePath("/app", "layout");
  return r;
}
