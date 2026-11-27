import { approveReceipt } from "@/domain/commands/receiving";
import { api } from "@/server/api";
import { withCtx } from "@/server/actions/context";

export const dynamic = "force-dynamic";

export const POST = api("receipt.approve", async (_user, _req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const r = await withCtx("receipt.approve", (c) => approveReceipt(c, id));
  return { id: r.id, no: r.no, status: r.status };
});
