/** Thông tin công khai của sản phẩm. Sửa ở đây, không rải trong giao diện. */
export const SITE = {
  name: "WareStack",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  description: "Phần mềm quản lý kho theo lô và hạn dùng cho doanh nghiệp phân phối Việt Nam.",
  nav: [
    { href: "/problems", label: "Vấn đề" },
    { href: "/solutions", label: "Giải pháp" },
    { href: "/training", label: "Đào tạo" },
    { href: "/pricing", label: "Giá" },
    { href: "/about", label: "Về chúng tôi" },
    { href: "/contact", label: "Liên hệ" },
  ],
  footer: [
    { href: "/terms", label: "Điều khoản sử dụng" },
    { href: "/privacy", label: "Chính sách bảo mật" },
    { href: "/security", label: "Bảo mật dữ liệu" },
    { href: "/contact", label: "Liên hệ" },
  ],
} as const;
