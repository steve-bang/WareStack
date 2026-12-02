import { describe, expect, it } from "vitest";
import { csvBody, csvCell, dmy } from "@/lib/csv";

describe("csv", () => {
  it("chặn công thức và escape nháy kép", () => {
    expect(csvCell("=1+1")).toBe(`"'=1+1"`);
    expect(csvCell('a"b')).toBe(`"a""b"`);
    expect(csvCell(5)).toBe(`"5"`);
  });
  it("có BOM và xuống dòng CRLF", () => {
    const b = csvBody([["a", "b"], ["c", 1]]);
    expect(b.startsWith("﻿")).toBe(true);
    expect(b).toContain('"a","b"\r\n"c","1"');
  });
  it("đổi ngày ISO sang dd/mm/yyyy", () => {
    expect(dmy("2026-12-02T10:00:00Z")).toBe("02/12/2026");
    expect(dmy(null)).toBe("");
  });
});
