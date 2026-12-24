import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_THEME, THEMES, THEME_LABEL, parseTheme } from "@/lib/theme";

const tokens = readFileSync("src/styles/tokens.css", "utf8");
const block = (re: RegExp) => { const m = tokens.match(re); if (!m) throw new Error(`không thấy khối ${re}`); return m[1]!; };

describe("giao diện", () => {
  it("mặc định theo hệ thống; giá trị lạ về mặc định; lựa chọn cũ giữ nguyên", () => {
    expect(DEFAULT_THEME).toBe("system");
    expect(parseTheme(undefined)).toBe("system");
    expect(parseTheme("rác")).toBe("system");
    for (const t of ["light", "dark", "contrast", "system"]) expect(parseTheme(t)).toBe(t);
  });
  it("mỗi giao diện có nhãn", () => {
    for (const t of THEMES) expect(THEME_LABEL[t]).toBeTruthy();
  });
  it("bộ màu 'theo hệ thống' khớp đúng bộ màu tối và tương phản", () => {
    const dark = block(/\[data-theme="dark"\]\{([^}]*)\}/);
    const contrast = block(/\[data-theme="contrast"\]\{([^}]*)\}/);
    expect(block(/prefers-color-scheme:dark\)\{\[data-theme="system"\]\{([^}]*)\}\}/)).toBe(dark);
    expect(block(/prefers-contrast:more\)\{\[data-theme="system"\]\{([^}]*)\}\}/)).toBe(contrast);
  });
  it("mỗi bộ màu khai báo color-scheme để ô chọn và thanh cuộn hệ thống đổi theo", () => {
    expect(block(/\[data-theme="dark"\]\{([^}]*)\}/)).toContain("color-scheme:dark");
    expect(block(/:root,\[data-theme="light"\]\{([^}]*)\}/)).toContain("color-scheme:light");
  });
  it("quy tắc riêng cho tối có đủ bản 'theo hệ thống'", () => {
    const app = readFileSync("src/styles/app.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const count = (needle: string) => app.split(needle).length - 1;
    expect(count("[data-theme=dark]")).toBeGreaterThan(0);
    expect(count("[data-theme=system]")).toBe(count("[data-theme=dark]"));
  });
});
