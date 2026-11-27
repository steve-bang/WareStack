/** Danh sách bài đào tạo. Nội dung từng bài nằm ở src/content/marketing/training-<slug>.0.html. */
export const LESSONS = [
  { slug: "start", title: "Làm quen màn hình và việc của bạn" },
  { slug: "import", title: "Nhập sản phẩm và tồn đầu từ Excel" },
  { slug: "receive", title: "Nhận hàng theo đơn mua" },
  { slug: "putaway", title: "Cất hàng vào vị trí" },
  { slug: "pick", title: "Soạn hàng và đóng gói" },
  { slug: "deliver", title: "Giao hàng và nhận hàng khách trả" },
  { slug: "count", title: "Kiểm kê từng vị trí" },
  { slug: "approve", title: "Duyệt phiếu, đặt ngưỡng và khóa sổ" },
] as const;
