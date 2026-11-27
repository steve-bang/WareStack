import type { ReactNode } from "react";

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";
const MARK: Record<Tone, string> = { neutral: "•", info: "i", success: "✓", warning: "!", danger: "✕" };

/** Trạng thái luôn có ký hiệu kèm màu, không dùng màu làm tín hiệu duy nhất. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className="ws-badge" data-tone={tone}>
      <i aria-hidden="true">{MARK[tone]}</i>
      {children}
    </span>
  );
}
