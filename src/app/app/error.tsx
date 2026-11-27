"use client";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="ws-empty" role="alert" style={{ marginTop: 40 }}>
      <strong>Trang này chưa tải được.</strong>
      <div>Thử tải lại. Nếu vẫn lỗi, gửi mã {error.digest ?? "không có"} cho quản trị viên.</div>
      <div className="empty-act"><button className="ws-btn" type="button" onClick={reset}>Tải lại trang</button></div>
    </div>
  );
}
