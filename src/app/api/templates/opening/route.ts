import { OPENING_HEADER } from "@/domain/import-opening";

export function GET() {
  const body = `﻿${OPENING_HEADER}\r\nSUA-1L,L2406A,12/03/2027,1040,BD,A1-02-3\r\n`;
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="mau-ton-dau.csv"' } });
}
