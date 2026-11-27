import { api } from "@/server/api";
import { snapshot } from "@/server/queries/shared";

export const dynamic = "force-dynamic";

export const GET = api("inventory.view", async () => (await snapshot()).db.receipts);
