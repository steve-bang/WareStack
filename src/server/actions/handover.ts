"use server";

import { revalidatePath } from "next/cache";
import { acknowledgeHandover, createHandover, markNotificationsSeen } from "@/domain/commands/handover";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

export async function createHandoverAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("inventory.view", (ctx) => { createHandover(ctx, String(form.get("warehouseId") ?? ""), String(form.get("note") ?? "")); }), "Đã lưu bàn giao ca. Người nhận ca bấm xác nhận khi đã đọc.");
  revalidatePath("/app", "layout");
  return r;
}

export async function acknowledgeHandoverAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("inventory.view", (ctx) => acknowledgeHandover(ctx, id)));
  revalidatePath("/app", "layout");
  return r;
}

export async function markNotificationsSeenAction(): Promise<ActionResult> {
  const r = await safe(() => withCtx("inventory.view", (ctx) => markNotificationsSeen(ctx)));
  revalidatePath("/app", "layout");
  return r;
}
