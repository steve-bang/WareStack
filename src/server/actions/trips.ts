"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelTrip, confirmDelivery, createTrip, departTrip, failDelivery, scanPackage } from "@/domain/commands/trips";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function createTripAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let id = "";
  const r = await safe(() => withCtx("issue.process", (ctx) => {
    id = createTrip(ctx, String(form.get("warehouseId") ?? ""), form.getAll("issueId").map(String), String(form.get("driver") ?? ""), String(form.get("vehicle") ?? "")).id;
  }));
  if (!r.ok) return r;
  revalidatePath("/app/outbound", "layout");
  redirect(`/app/outbound/trips/${id}`);
}

export async function scanPackageAction(tripId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  let left = 0;
  let code = "";
  const r = await safe(() => withCtx("issue.process", (ctx) => { const s = scanPackage(ctx, tripId, String(form.get("code") ?? "")); left = s.left; code = s.code; }));
  revalidatePath(`/app/outbound/trips/${tripId}`);
  return r.ok ? { ok: true, message: left === 0 ? `Đã quét ${code}. Đủ kiện, có thể cho xe rời kho.` : `Đã quét ${code}. Còn ${left} kiện.` } : r;
}

export async function tripStepAction(tripId: string, step: "depart" | "cancel"): Promise<ActionResult> {
  const r = await safe(() => withCtx("issue.process", (ctx) => (step === "depart" ? departTrip(ctx, tripId) : cancelTrip(ctx, tripId))));
  revalidatePath("/app/outbound", "layout");
  return r;
}

export async function confirmDeliveryAction(tripId: string, issueId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("issue.process", (ctx) => confirmDelivery(ctx, tripId, issueId, String(form.get("receiver") ?? ""))), "Đã xác nhận giao.");
  revalidatePath("/app", "layout");
  return r;
}

export async function failDeliveryAction(tripId: string, issueId: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("issue.process", (ctx) => failDelivery(ctx, tripId, issueId, String(form.get("reason") ?? ""))));
  revalidatePath("/app", "layout");
  return r;
}
