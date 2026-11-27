"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { submitLeadAction } from "@/server/actions/leads";
import type { ActionResult } from "@/server/actions/result";

function Submit({ children }: { children: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="ws-btn" type="submit" disabled={pending} aria-busy={pending} style={{ justifySelf: "start" }}>
      {pending ? "Đang gửi…" : children}
    </button>
  );
}

function Result({ state }: { state: ActionResult | null }) {
  if (!state) return null;
  return state.ok ? null : <p role="alert" className="l-err">{state.error}</p>;
}

function Done({ message }: { message: string }) {
  return (
    <div className="l-done" role="status">
      <b>Cảm ơn bạn.</b>
      <p>{message} Nếu cần gấp, nhắn Zalo cho chúng tôi.</p>
    </div>
  );
}

/** Form ngắn ở cuối trang: đăng ký dùng thử. */
export function TrialForm({ source = "trial" }: { source?: string }) {
  const [state, run] = useActionState(submitLeadAction.bind(null, source), null);
  if (state?.ok) return <Done message={state.message ?? ""} />;
  return (
    <form className="l-form" aria-label="Đăng ký dùng thử" action={run}>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
      <label>Tên doanh nghiệp<input className="ws-input" name="business" required placeholder="Công ty TNHH Phân phối An Phát" autoComplete="organization" /></label>
      <div className="l-two">
        <label>Email công việc<input className="ws-input" name="email" type="email" required placeholder="ban@congty.vn" autoComplete="email" /></label>
        <label>Số điện thoại<input className="ws-input" name="phone" type="tel" required placeholder="0901 234 567" autoComplete="tel" /></label>
      </div>
      <label>Số kho hiện có
        <select className="ws-input" name="warehouses"><option>1 kho</option><option>2 đến 3 kho</option><option>4 kho trở lên</option></select>
      </label>
      <Result state={state} />
      <Submit>Đăng ký dùng thử</Submit>
      <p className="l-fine">Chúng tôi chỉ dùng thông tin này để liên hệ về WareStack. Xem <Link href="/privacy">Chính sách bảo mật</Link>.</p>
    </form>
  );
}

/** Form đặt lịch xem thử ở trang Liên hệ. */
export function DemoForm() {
  const [state, run] = useActionState(submitLeadAction.bind(null, "contact"), null);
  if (state?.ok) return <Done message={state.message ?? ""} />;
  return (
    <form className="l3-form" action={run}>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
      <div className="l3-r">
        <div><label htmlFor="c-biz">Tên doanh nghiệp</label><input id="c-biz" className="input" name="business" required placeholder="Công ty TNHH Phân phối An Phát" autoComplete="organization" /></div>
        <div><label htmlFor="c-name">Tên của bạn</label><input id="c-name" className="input" name="name" placeholder="Họ và tên" autoComplete="name" /></div>
      </div>
      <div className="l3-r">
        <div><label htmlFor="c-phone">Số điện thoại</label><input id="c-phone" className="input" name="phone" type="tel" required placeholder="0901 234 567" autoComplete="tel" /></div>
        <div><label htmlFor="c-mail">Email công việc</label><input id="c-mail" className="input" name="email" type="email" required placeholder="ban@congty.vn" autoComplete="email" /></div>
      </div>
      <div className="l3-r">
        <div><label htmlFor="c-wh">Số kho hiện có</label><select id="c-wh" className="input" name="warehouses"><option>1 kho</option><option>2 đến 3 kho</option><option>4 kho trở lên</option></select></div>
        <div><label htmlFor="c-slot">Khung giờ mong muốn</label><select id="c-slot" className="input" name="slot"><option>Sáng, 08:30 đến 11:30</option><option>Chiều, 13:00 đến 17:00</option></select></div>
      </div>
      <div><label htmlFor="c-note">Điều bạn muốn xem (không bắt buộc)</label><textarea id="c-note" className="input" name="note" maxLength={1000} /></div>
      <label className="l3-chk"><input type="checkbox" name="consent" required /> <span>Tôi đồng ý để WareStack liên hệ về buổi xem thử. Xem <Link href="/privacy" style={{ color: "var(--accent-text)", fontWeight: 600 }}>Chính sách bảo mật</Link>.</span></label>
      <Result state={state} />
      <Submit>Đặt lịch xem thử</Submit>
    </form>
  );
}
