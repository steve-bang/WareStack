"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { approvePurchaseOrder, cancelPurchaseOrder, createPurchaseOrder, sendPurchaseOrder, submitPurchaseOrder } from "@/domain/commands/purchase";
import { approveReceipt, rejectReceipt, saveReceiptDraft, submitReceipt } from "@/domain/commands/receiving";
import { cancelSalesOrder, confirmSalesOrder, createSalesOrder, deliverIssue, packIssue, retryAllocation } from "@/domain/commands/sales";
import { withCtx } from "./context";
import { safe, type ActionResult } from "./result";

const refresh = () => revalidatePath("/app", "layout");
const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Dữ liệu chưa hợp lệ.";
const posInt = z.coerce.number().int("Số lượng phải là số nguyên.");

function parseLines<T extends z.ZodTypeAny>(raw: FormDataEntryValue | null, item: T): z.infer<T>[] | string {
  try {
    const r = z.array(item).safeParse(JSON.parse(String(raw ?? "[]")));
    return r.success ? r.data : firstError(r.error);
  } catch {
    return "Danh sách dòng hàng không hợp lệ.";
  }
}

/* ---------- Đơn mua ---------- */
const PoLine = z.object({ productId: z.string().min(1, "Chọn sản phẩm."), qty: posInt.min(1, "Số lượng phải lớn hơn 0."), unitCost: posInt.min(0, "Đơn giá không được âm.") });

export async function createPoAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const lines = parseLines(form.get("lines"), PoLine);
  if (typeof lines === "string") return { ok: false, error: lines };
  const head = z.object({ supplierId: z.string().min(1, "Chọn nhà cung cấp."), warehouseId: z.string().min(1), expectedDate: z.string().optional(), note: z.string().optional() }).safeParse(Object.fromEntries(form));
  if (!head.success) return { ok: false, error: firstError(head.error) };
  let id = "";
  const r = await safe(() =>
    withCtx("po.create", (ctx) => {
      const po = createPurchaseOrder(ctx, { ...head.data, expectedDate: head.data.expectedDate || null, lines });
      submitPurchaseOrder(ctx, po.id);
      id = po.id;
    }),
  );
  if (!r.ok) return r;
  refresh();
  redirect(`/app/receiving/po/${id}`);
}

export async function poStepAction(id: string, step: "approve" | "send" | "cancel"): Promise<ActionResult> {
  const r = await safe(() =>
    step === "approve" ? withCtx("po.approve", (c) => void approvePurchaseOrder(c, id))
    : step === "send" ? withCtx("po.create", (c) => void sendPurchaseOrder(c, id))
    : withCtx("po.create", (c) => void cancelPurchaseOrder(c, id)),
  );
  refresh();
  return r;
}

/* ---------- Phiếu nhập ---------- */
const RcLine = z.object({
  productId: z.string().min(1),
  ordered: posInt.min(0).optional(),
  delivered: posInt.min(0, "Số lượng giao không được âm."),
  rejected: posInt.min(0, "Số lượng từ chối không được âm.").optional(),
  rejectReason: z.string().optional(),
  lotNo: z.string().optional(),
  expiry: z.string().nullable().optional(),
  locationCode: z.string().optional(),
});

export async function saveReceiptAction(receiptId: string | null, poId: string | null, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const submit = form.get("intent") === "submit";
  const lines = parseLines(form.get("lines"), RcLine);
  if (typeof lines === "string") return { ok: false, error: lines };
  const head = z.object({ supplierId: z.string().optional(), warehouseId: z.string().optional(), note: z.string().optional() }).safeParse(Object.fromEntries(form));
  if (!head.success) return { ok: false, error: firstError(head.error) };
  let id = receiptId ?? "";
  const r = await safe(() =>
    withCtx("receipt.create", (ctx) => {
      const rc = saveReceiptDraft(ctx, { receiptId: receiptId ?? undefined, poId, ...head.data, lines });
      id = rc.id;
      if (submit) submitReceipt(ctx, rc.id);
    }),
  );
  if (!r.ok) return r;
  refresh();
  redirect(`/app/receiving/receipts/${id}`);
}

export async function submitReceiptAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("receipt.create", (c) => void submitReceipt(c, id)));
  refresh();
  return r;
}
export async function approveReceiptAction(id: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("receipt.approve", (c) => void approveReceipt(c, id)));
  refresh();
  return r;
}
export async function rejectReceiptAction(id: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const r = await safe(() => withCtx("receipt.approve", (c) => void rejectReceipt(c, id, String(form.get("note") ?? ""))), "Đã trả phiếu lại cho người lập.");
  refresh();
  return r;
}

/* ---------- Đơn bán và phiếu xuất ---------- */
const SoLine = z.object({ productId: z.string().min(1, "Chọn sản phẩm."), qty: posInt.min(1, "Số lượng phải lớn hơn 0.") });

export async function createSoAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const lines = parseLines(form.get("lines"), SoLine);
  if (typeof lines === "string") return { ok: false, error: lines };
  const head = z.object({ customerId: z.string().min(1, "Chọn khách hàng."), warehouseId: z.string().min(1), dueDate: z.string().min(1, "Chọn ngày giao dự kiến.") }).safeParse(Object.fromEntries(form));
  if (!head.success) return { ok: false, error: firstError(head.error) };
  let issueId = "";
  const r = await safe(() =>
    withCtx("issue.create", (ctx) => {
      const so = createSalesOrder(ctx, { ...head.data, lines });
      issueId = confirmSalesOrder(ctx, so.id).id;
    }),
  );
  if (!r.ok) return r;
  refresh();
  redirect(`/app/outbound/issues/${issueId}`);
}

export async function issueStepAction(id: string, step: "pack" | "deliver" | "retry"): Promise<ActionResult> {
  const r = await safe(() =>
    withCtx("issue.process", (c) => void (step === "pack" ? packIssue(c, id) : step === "deliver" ? deliverIssue(c, id) : retryAllocation(c, id))),
  );
  refresh();
  return r;
}

export async function cancelSoAction(soId: string): Promise<ActionResult> {
  const r = await safe(() => withCtx("issue.create", (c) => void cancelSalesOrder(c, soId)));
  refresh();
  return r;
}
