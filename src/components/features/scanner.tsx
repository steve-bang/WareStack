"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import type { CodeHit } from "@/domain/lookup";
import { lookupCodeAction } from "@/server/actions/lookup";

const TONE = { none: "neutral", ok: "success", warn: "warning", danger: "danger", expired: "danger" } as const;

interface DetectorLike { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> }

/**
 * Màn quét cho thủ kho. Máy quét cầm tay hoạt động như bàn phím nên chỉ cần ô nhập luôn được chọn sẵn;
 * camera dùng BarcodeDetector khi trình duyệt hỗ trợ (Chrome trên Android), còn lại nhập tay.
 */
export function Scanner() {
  const [code, setCode] = useState("");
  const [hits, setHits] = useState<CodeHit[] | null>(null);
  const [error, setError] = useState("");
  const [camera, setCamera] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canCamera = typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;

  const search = useCallback((value: string) => {
    const v = value.trim();
    if (!v) return;
    start(async () => {
      const r = await lookupCodeAction(v);
      if (r.ok) { setHits(r.hits); setError(""); } else { setHits(null); setError(r.error); }
      setCode("");
      input.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!camera) return;
    let stop = false;
    let stream: MediaStream | undefined;
    (async () => {
      try {
        const Detector = (window as unknown as { BarcodeDetector: new (o?: object) => DetectorLike }).BarcodeDetector;
        const det = new Detector({ formats: ["ean_13", "ean_8", "code_128", "qr_code", "upc_a"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (video.current) { video.current.srcObject = stream; await video.current.play(); }
        while (!stop) {
          const found = video.current ? await det.detect(video.current).catch(() => []) : [];
          if (found[0]) { setCamera(false); search(found[0].rawValue); return; }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch {
        setError("Không mở được camera. Cho phép truy cập camera hoặc nhập mã bằng tay.");
        setCamera(false);
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [camera, search]);

  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <form onSubmit={(e) => { e.preventDefault(); search(code); }} className="row-gap" role="search">
        <label style={{ flex: "1 1 220px" }}>
          <span className="sr-only">Mã vạch, SKU hoặc số lô</span>
          <input ref={input} autoFocus className="input" style={{ minHeight: 52, fontSize: 18 }} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Quét hoặc nhập mã vạch, SKU, số lô" inputMode="text" autoComplete="off" />
        </label>
        <button className="ws-btn" type="submit" disabled={pending} style={{ minHeight: 52 }}>{pending ? "Đang tra…" : "Tra cứu"}</button>
        {canCamera ? <button className="ws-btn" data-variant="secondary" type="button" style={{ minHeight: 52 }} onClick={() => setCamera((v) => !v)}>{camera ? "Tắt camera" : "Quét bằng camera"}</button> : null}
      </form>
      {camera ? <video ref={video} playsInline muted style={{ width: "100%", borderRadius: 12, background: "var(--media-bg)" }} /> : null}
      {error ? <p role="alert" style={{ color: "var(--danger-fg)", margin: 0 }}>{error}</p> : null}
      <div aria-live="polite" className="stack">
        {hits?.length === 0 ? <p className="ws-muted">Không có sản phẩm hoặc lô nào khớp mã này. Kiểm tra lại mã, hoặc sản phẩm chưa có trong Danh mục.</p> : null}
        {hits?.map((h) => (
          <section key={h.productId} className="card">
            <h2 style={{ margin: 0 }}><Link className="link" href={`/app/products/${h.productId}`}>{h.sku}</Link> {h.name}</h2>
            <p className="ws-muted" style={{ margin: "4px 0 12px" }}>
              Khả dụng <b>{h.totalAvailable.toLocaleString("vi-VN")}</b> {h.unit}{h.pickFirst ? <> · Lấy trước lô <b>{h.pickFirst}</b></> : " · Không có lô nào lấy được"}
            </p>
            <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Lô</th><th>Vị trí</th><th>Hạn dùng</th><th className="num">Khả dụng</th></tr></thead>
              <tbody>{h.lots.map((l) => (
                <tr key={l.lotId}>
                  <td><Link className="link" href={`/app/inventory/${l.lotId}`}>{l.lotNo}</Link>{l.lotNo === h.pickFirst ? <> <Badge tone="info">Lấy trước</Badge></> : null}{l.hold ? <> <Badge tone="warning">Tạm giữ</Badge></> : null}</td>
                  <td>{l.where}</td><td><Badge tone={TONE[l.tone]}>{l.expiryLabel}</Badge></td><td className="num">{l.available.toLocaleString("vi-VN")}</td>
                </tr>
              ))}</tbody></table></div>
          </section>
        ))}
      </div>
    </div>
  );
}
