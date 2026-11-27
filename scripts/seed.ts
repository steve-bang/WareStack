/** Xóa dữ liệu và nạp lại dữ liệu mẫu: `npm run seed`. */
import fs from "node:fs";
import path from "node:path";
import { buildSeed } from "../src/server/db/seed";

const dir = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "warestack.json"), JSON.stringify(buildSeed()));
console.log(`Đã nạp dữ liệu mẫu vào ${path.join(dir, "warestack.json")}`);
