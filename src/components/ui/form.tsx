"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/server/actions/result";
import { Notice } from "./page";

export function SubmitButton({ children, variant, pendingLabel, name, value }: { children: ReactNode; variant?: "secondary" | "danger" | "ghost"; pendingLabel?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="ws-btn" data-variant={variant} type="submit" name={name} value={value} disabled={pending} aria-busy={pending}>
      {pending ? <span className="ws-spin" aria-hidden="true" /> : null}
      {pending ? (pendingLabel ?? "Đang lưu…") : children}
    </button>
  );
}

/** Form dùng Server Action: hiện lỗi nghiệp vụ ngay trên form, giữ nguyên dữ liệu đã nhập. */
export function ActionForm({
  action, children, className, resetOnSuccess,
}: {
  action: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, run] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={run} className={className} style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      {state && !state.ok ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      {children}
    </form>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/** Nút hành động nhanh trên một chứng từ (duyệt, gửi, giao…). Gọi Server Action và hiện lỗi dưới nút. Có `confirm` thì hỏi lại bằng hộp thoại trong trang. */
export function QuickAction({
  action, children, variant, confirm,
}: {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  variant?: "secondary" | "danger" | "ghost";
  confirm?: string;
}) {
  const [state, run] = useActionState(async () => action(), null);
  const [asking, setAsking] = useState(false);
  const ok = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!asking) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAsking(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking]);
  return (
    <form
      ref={form}
      action={run}
      onSubmit={(e) => {
        if (confirm && !ok.current) { e.preventDefault(); setAsking(true); return; }
        ok.current = false;
      }}
      style={{ display: "inline-flex", flexDirection: "column", gap: "var(--space-1)", alignItems: "flex-end" }}
    >
      <SubmitButton variant={variant}>{children}</SubmitButton>
      {state && !state.ok ? <span role="alert" style={{ color: "var(--danger-fg)", maxWidth: 320, textAlign: "right" }}>{state.error}</span> : null}
      {asking ? (
        <div className="confirm" role="alertdialog" aria-modal="true" aria-label="Xác nhận" onMouseDown={(e) => { if (e.target === e.currentTarget) setAsking(false); }}>
          <div>
            <h2>Bạn chắc chắn chứ?</h2>
            <p>{confirm}</p>
            <div className="acts">
              <button type="button" className="ws-btn" data-variant="secondary" onClick={() => setAsking(false)}>Quay lại</button>
              <button type="button" className="ws-btn" data-variant={variant === "danger" ? "danger" : undefined} autoFocus onClick={() => { ok.current = true; setAsking(false); form.current?.requestSubmit(); }}>Xác nhận</button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
