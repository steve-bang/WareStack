import { z } from "zod";

const phone = z.string().trim().regex(/^(\+84|0)[\d\s.-]{8,12}$/, "Số điện thoại chưa đúng, ví dụ 0901 234 567.");

/** Dữ liệu một lead gửi từ website. Dùng chung cho server action và test. */
export const leadSchema = z.object({
  business: z.string().trim().min(2, "Nhập tên doanh nghiệp.").max(120),
  name: z.string().trim().max(80).optional(),
  email: z.string().trim().toLowerCase().email("Email chưa đúng, ví dụ ban@congty.vn.").max(120),
  phone,
  warehouses: z.string().trim().max(40).default("1 kho"),
  note: z.string().trim().max(1000).optional(),
});

