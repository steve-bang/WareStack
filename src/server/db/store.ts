import "server-only";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Db } from "@/domain/types";
import { PgRowStore } from "./pg-row-store";
import { PostgresStore } from "./postgres-store";
import { buildSeed } from "./seed";

/**
 * Cổng truy cập dữ liệu. Toàn bộ nghiệp vụ chỉ dùng giao diện này,
 * nên khi chuyển sang PostgreSQL chỉ cần viết một bản cài đặt mới.
 */
export interface DataStore {
  /** Ảnh chụp dữ liệu hiện tại. Chỉ đọc, không sửa trực tiếp. */
  read(): Promise<Readonly<Db>>;
  /** Chạy một giao dịch ghi. Nếu `fn` ném lỗi thì không lưu gì. Các giao dịch chạy lần lượt. */
  mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T>;
  /** Xóa dữ liệu, nạp lại dữ liệu mẫu. */
  reset(): Promise<void>;
}

const FILE_NAME = "warestack.json";

async function resolveDir(preferred: string): Promise<string> {
  for (const dir of [preferred, path.join(os.tmpdir(), "warestack-data")]) {
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.access(dir, fs.constants.W_OK);
      return dir;
    } catch {
      /* thử thư mục kế tiếp */
    }
  }
  throw new Error("Không có thư mục nào ghi được để lưu dữ liệu.");
}

/** Lưu toàn bộ dữ liệu vào một tệp JSON, ghi nguyên tử (ghi tệp tạm rồi đổi tên). Phù hợp demo, một tiến trình. */
export class JsonFileStore implements DataStore {
  private cache: Db | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private file: string | null = null;

  constructor(private readonly dataDir: string) {}

  private async load(): Promise<Db> {
    if (this.cache) return this.cache;
    const dir = await resolveDir(this.dataDir);
    this.file = path.join(dir, FILE_NAME);
    try {
      this.cache = JSON.parse(await fs.readFile(this.file, "utf8")) as Db;
      this.cache.leads ??= []; // tệp dữ liệu cũ chưa có các bảng mới
      this.cache.counts ??= [];
      this.cache.waves ??= [];
      this.cache.returns ??= [];
      this.cache.trips ??= [];
      this.cache.periods ??= [];
      this.cache.whTransfers ??= [];
      this.cache.handovers ??= [];
      this.cache.layouts ??= [];
      this.cache.roles ??= [];
      this.cache.recalls ??= [];
    } catch {
      this.cache = buildSeed();
      await this.persist(this.cache);
    }
    return this.cache;
  }

  private async persist(db: Db): Promise<void> {
    const file = this.file!;
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(db), "utf8");
    await fs.rename(tmp, file);
  }

  async read(): Promise<Readonly<Db>> {
    await this.queue;
    return this.load();
  }

  mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const current = await this.load();
      const draft = structuredClone(current);
      const result = await fn(draft);
      await this.persist(draft);
      this.cache = draft;
      return result;
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  async reset(): Promise<void> {
    await this.mutate((db) => {
      Object.assign(db, buildSeed());
    });
  }
}

const globalForStore = globalThis as unknown as { __wsStore?: DataStore };

/** Có DATABASE_URL thì dùng PostgreSQL (chạy được nhiều bản sao), không thì dùng tệp JSON (demo, một tiến trình). */
export function getStore(): DataStore {
  if (!globalForStore.__wsStore) {
    const url = process.env.DATABASE_URL;
    if (url) {
      // WS_STORE=blob giữ cách lưu cũ (một dòng JSONB) để quay lại khi cần; mặc định lưu theo bảng.
      globalForStore.__wsStore = process.env.WS_STORE === "blob" ? new PostgresStore(url) : new PgRowStore(url);
    } else {
      globalForStore.__wsStore = new JsonFileStore(process.env.DATA_DIR ?? path.join(process.cwd(), "data"));
    }
  }
  return globalForStore.__wsStore;
}
