/**
 * Quản lý công ty (mỗi công ty một cơ sở dữ liệu riêng). Cần DATABASE_URL trỏ tới PostgreSQL, tài khoản có quyền CREATEDB.
 *
 *   npm run tenant -- list
 *   npm run tenant -- create <ma> --name "Tên công ty" --owner-name "Họ tên" --owner-email a@b.vn [--password <mật khẩu>]
 *   npm run tenant -- suspend <ma>      tạm dừng: người dùng không đăng nhập được, dữ liệu giữ nguyên
 *   npm run tenant -- activate <ma>
 *   npm run tenant -- migrate           chạy nâng cấp bảng cho mọi công ty
 *   npm run tenant -- destroy <ma> --yes   xóa hẳn công ty và cơ sở dữ liệu của nó
 */
import { randomBytes } from "node:crypto";
import { PgRowStore } from "../src/server/db/pg-row-store";
import { ControlPlane, tenantUrl } from "../src/server/db/tenants";

const url = process.env.DATABASE_URL;
if (!url) { console.error("Thiếu DATABASE_URL."); process.exit(1); }
process.env.WS_STORE = process.env.WS_STORE === "blob" ? "" : process.env.WS_STORE;

const [cmd, ...rest] = process.argv.slice(2);
const flag = (name: string): string | undefined => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : undefined; };
const slug = rest.find((a) => !a.startsWith("--") && rest[rest.indexOf(a) - 1]?.startsWith("--") === false || rest.indexOf(a) === 0);

const cp = new ControlPlane(url);
try {
  switch (cmd) {
    case "list": {
      for (const t of await cp.list()) console.log(`${t.slug.padEnd(24)} ${t.status.padEnd(10)} ${(t.database ?? "(cơ sở chính)").padEnd(28)} ${t.name}`);
      break;
    }
    case "create": {
      if (!slug) throw new Error("Thiếu mã công ty.");
      const password = flag("password") ?? randomBytes(9).toString("base64url");
      const t = await cp.provision({ slug, name: flag("name") ?? "", ownerName: flag("owner-name") ?? "", ownerEmail: flag("owner-email") ?? "", ownerPassword: password });
      console.log(`Đã tạo công ty "${t.name}" (mã ${t.slug}), cơ sở dữ liệu ${t.database}.`);
      console.log(`Chủ tài khoản: ${flag("owner-email")}${flag("password") ? "" : `\nMật khẩu tạm: ${password}\nHãy yêu cầu đổi mật khẩu ở lần đăng nhập đầu.`}`);
      break;
    }
    case "suspend": case "activate": {
      if (!slug) throw new Error("Thiếu mã công ty.");
      await cp.setStatus(slug, cmd === "suspend" ? "suspended" : "active");
      console.log(cmd === "suspend" ? `Đã tạm dừng ${slug}.` : `Đã mở lại ${slug}.`);
      break;
    }
    case "migrate": {
      for (const t of await cp.list()) {
        const s = new PgRowStore(tenantUrl(t), { poolSize: 1 });
        await s.read();
        await s.close();
        console.log(`Đã nâng cấp ${t.slug}`);
      }
      break;
    }
    case "destroy": {
      if (!slug) throw new Error("Thiếu mã công ty.");
      if (!rest.includes("--yes")) throw new Error("Xóa công ty không hoàn tác được. Thêm --yes để xác nhận.");
      await cp.destroy(slug);
      console.log(`Đã xóa ${slug}.`);
      break;
    }
    default:
      console.log("Lệnh: list | create | suspend | activate | migrate | destroy. Xem đầu tệp scripts/tenant.ts.");
  }
} catch (e) {
  console.error(`Lỗi: ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await cp.close();
}
