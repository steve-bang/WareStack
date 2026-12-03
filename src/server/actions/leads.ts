"use server";

import { headers } from "next/headers";
import { newId } from "@/domain/commands/context";
import { isOperatorSession, operatorStore } from "@/server/db/current";
import { clientIp, UNKNOWN_IP } from "@/server/security/client-ip";
import { allowHit } from "@/server/security/limiter";
import { requirePermission } from "@/server/auth/current-user";
import { leadSchema } from "@/domain/lead";
import { safe, type ActionResult } from "./result";

/** Nhận đăng ký dùng thử / đặt lịch xem thử từ website. Công khai, nên chống spam bằng honeypot và giới hạn tần suất. */
export async function submitLeadAction(source: string, _prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  if (String(form.get("website") ?? "") !== "") return { ok: true, message: "Đã nhận thông tin." }; // honeypot: bot điền ô ẩn
  const h = await headers();
  const ip = clientIp(h);
  // Không biết IP thì mọi khách chung một nhóm, nên nới ngưỡng để không chặn nhầm người thật.
  if (!(await allowHit(`lead:${ip}`, ip === UNKNOWN_IP ? 100 : 5, 10 * 60_000))) {
    return { ok: false, error: "Bạn gửi hơi nhiều lần. Chờ ít phút rồi thử lại, hoặc nhắn Zalo cho chúng tôi." };
  }
  const parsed = leadSchema.safeParse(Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === "string" && v === "" ? undefined : v])));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Thông tin chưa hợp lệ." };
  if (form.get("consent") === null && source === "contact") return { ok: false, error: "Hãy đồng ý để chúng tôi liên hệ về buổi xem thử." };
  const slot = String(form.get("slot") ?? "").slice(0, 60);
  const note = [slot && `Khung giờ: ${slot}`, parsed.data.note].filter(Boolean).join("\n") || undefined;
  try {
    await (await operatorStore()).mutate((db) => {
      db.leads.push({ id: newId("ld"), at: new Date().toISOString(), source, status: "new", ...parsed.data, note });
    });
  } catch (e) {
    console.error("[lead]", e);
    return { ok: false, error: "Chưa gửi được. Thử lại sau ít phút hoặc nhắn Zalo cho chúng tôi." };
  }
  return { ok: true, message: "Đã nhận thông tin. Chúng tôi sẽ liên hệ trong giờ làm việc." };
}

export async function setLeadStatusAction(id: string, status: "new" | "contacted" | "closed"): Promise<ActionResult> {
  return safe(async () => {
    await requirePermission("lead.view");
    if (!(await isOperatorSession())) throw new Error("Không có quyền.");
    await (await operatorStore()).mutate((db) => {
      const l = db.leads.find((x) => x.id === id);
      if (l) l.status = status;
    });
  });
}
