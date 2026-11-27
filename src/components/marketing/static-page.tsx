import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "src/content/marketing");
const cache = new Map<string, string>();

/**
 * Nội dung tĩnh của trang giới thiệu: HTML do nhóm viết, nằm trong repo (không nhận từ người dùng).
 * Phần tương tác (form) là React, được dựng riêng giữa các đoạn.
 */
export function Html({ slug, part = 0 }: { slug: string; part?: number }) {
  const key = `${slug}.${part}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = readFileSync(path.join(DIR, `${key}.html`), "utf8");
    cache.set(key, html);
  }
  return <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: html }} />;
}
