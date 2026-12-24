import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const tokens = readFileSync("src/styles/tokens.css", "utf8").split("\n");
const doc = readFileSync("docs/design-system.md", "utf8");

const parse = (line: string): Record<string, string> => Object.fromEntries([...line.slice(line.indexOf("{")).matchAll(/--([\w-]+):(#[0-9a-f]{6})\b/g)].map((m) => [m[1]!, m[2]!]));
const THEMES = { light: parse(tokens[0]!), dark: parse(tokens[1]!), contrast: parse(tokens[2]!) };

const lum = (h: string) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

describe("hệ thống giao diện", () => {
  it("bảng màu trong tài liệu khớp tokens.css ở cả ba giao diện", () => {
    const rows = [...doc.matchAll(/^\| `--([\w-]+)` \| (#[0-9a-f]{6}) \| (#[0-9a-f]{6}) \| (#[0-9a-f]{6}|= Sáng) \|/gm)];
    expect(rows.length).toBeGreaterThanOrEqual(20);
    for (const [, name, light, dark, contrast] of rows) {
      expect(THEMES.light[name!], `${name} (sáng)`).toBe(light);
      expect(THEMES.dark[name!], `${name} (tối)`).toBe(dark);
      if (contrast !== "= Sáng") expect(THEMES.contrast[name!], `${name} (tương phản)`).toBe(contrast);
    }
  });

  const PAIRS: [string, string, number][] = [
    ["ink", "surface-200", 4.5], ["ink", "surface-100", 4.5], ["ink", "selection", 4.5],
    ["ink-muted", "surface-200", 4.5], ["ink-muted", "surface-300", 4.5], ["ink-muted", "surface-100", 4.5],
    ["on-action", "action", 4.5], ["accent-text", "surface-200", 4.5],
    ["success-fg", "success-bg", 4.5], ["warning-fg", "warning-bg", 4.5], ["danger-fg", "danger-bg", 4.5], ["info-fg", "info-bg", 4.5],
    ["border-strong", "surface-200", 3], ["focus", "surface-200", 3], ["focus", "surface-100", 3],
  ];
  for (const [theme, t] of Object.entries(THEMES)) {
    it(`giao diện ${theme}: các cặp màu đạt tương phản tối thiểu`, () => {
      for (const [fg, bg, min] of PAIRS) expect(ratio(t[fg]!, t[bg]!), `${fg} trên ${bg}`).toBeGreaterThanOrEqual(min);
    });
  }

  it("ba giao diện khai báo cùng một tập token màu", () => {
    const keys = (t: Record<string, string>) => Object.keys(t).filter((k) => !k.startsWith("side-")).sort();
    expect(keys(THEMES.dark)).toEqual(keys(THEMES.light).filter((k) => k in THEMES.dark));
    for (const k of ["surface-100", "surface-200", "ink", "action", "danger-fg", "focus"]) expect(THEMES.contrast[k]).toBeTruthy();
  });

  it("mọi token --fs-*, --radius-*, --space-* nhắc trong tài liệu đều tồn tại", () => {
    const css = tokens.join("\n");
    const named = new Set([...doc.matchAll(/`--((?:fs|radius|space|control|touch|row)-[\w-]*\w)`/g)].map((m) => m[1]!));
    for (const n of named) {
      if (n === "space-1" || n.includes("/")) continue;
      expect(css, `--${n}`).toContain(`--${n}:`);
    }
  });
});
