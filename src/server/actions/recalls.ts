"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { acknowledgeNotice, closeRecall, createRecall, receiveRecalled } from "@/domain/commands/recalls";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function createRecallAction(productId: string, lotNo: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let id = "";
  const r = await safe(() => withCtx("recall.manage", (ctx) => { id = createRecall(ctx, { productId, lotNo, reason: String(form.get("reason") ?? "") }).id; }));
  if (!r.ok) return r;
  revalidatePath("/app", "layout");
  redirect(`/app/inventory/recalls/${id}`);
}

export async function acknowledgeNoticeAction(id: string, customerId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("recall.manage", (ctx) => acknowledgeNotice(ctx, id, customerId, String(form.get("note") ?? ""))), "Đã ghi nhận khách xác nhận.");
  revalidatePath("/app/inventory/recalls", "layout");
  return r;
}

export async function receiveRecalledAction(id: string, customerId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const qty = Number(String(form.get("qty") ?? "").trim());
  if (Number.isNaN(qty)) return { ok: false, error: "Số lượng phải là số." };
  const r = await safe(() => withCtx("recall.manage", (ctx) => receiveRecalled(ctx, id, customerId, qty)), "Đã nhận lại hàng vào khu biệt trữ.");
  revalidatePath("/app", "layout");
  return r;
}

export async function closeRecallAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("recall.manage", (ctx) => closeRecall(ctx, id, String(form.get("note") ?? ""))), "Đã đóng đợt thu hồi.");
  revalidatePath("/app/inventory/recalls", "layout");
  return r;
}
