import { expiryInfo } from "@/domain/rules";
import { api } from "@/server/api";
import { snapshot } from "@/server/queries/shared";

export const dynamic = "force-dynamic";

/** Tồn theo lô, hết hạn gần nhất trước. */
export const GET = api("inventory.view", async () => {
  const s = await snapshot();
  return s.db.lots
    .filter((l) => l.onHand > 0)
    .sort((a, b) => (a.expiry ?? "9999").localeCompare(b.expiry ?? "9999"))
    .map((l) => ({ ...l, sku: s.product(l.productId).sku, expiry_status: expiryInfo(l.expiry, s.today, s.db.company.policy.expiryWarnDays).tone }));
});
