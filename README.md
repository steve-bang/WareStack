# WareStack

Phần mềm quản lý kho nhiều doanh nghiệp (multi-tenant) cho thị trường Việt Nam: nhập, xuất, tồn theo lô và hạn dùng (FEFO), duyệt theo hạn mức, nhật ký truy vết. Website giới thiệu và ứng dụng cùng một dự án Next.js.

## Chạy nhanh

```bash
npm install
cp .env.example .env.local     # đặt SESSION_SECRET
npm run dev                    # http://localhost:3000
```

Đăng nhập tại `/login`. Mọi tài khoản mẫu dùng mật khẩu `WareStack@2026`:

| Vai trò | Email |
|---|---|
| Chủ tài khoản | phuc@demo.warestack.vn |
| Giám đốc | bao@demo.warestack.vn |
| Quản lý kho | khoa@demo.warestack.vn |
| Kế toán | linh@demo.warestack.vn |
| Nhân viên kho | nam@demo.warestack.vn |

Kịch bản demo trọn vòng xuất kho: tạo đơn bán và xác nhận (hệ thống giữ hàng theo lô gần hết hạn nhất) → Đợt soạn hàng → Chuyến giao hàng (quét kiện, xe rời kho, xác nhận giao) → khách trả hàng → kế toán duyệt. Kịch bản nhập kho gợi ý: Khoa tạo PO trên 50 triệu, Bảo duyệt; Nam nhập phiếu nhận hàng, Khoa duyệt nhập kho; tạo đơn bán và xem hệ thống tự chọn lô hết hạn sớm nhất (FEFO), bỏ qua lô hết hạn hoặc đang giữ.

## Cấu trúc

```
src/domain      Nghiệp vụ thuần (kiểu dữ liệu, quyền, quy tắc FEFO/hạn dùng, lệnh nghiệp vụ). Không biết Next.js hay lưu trữ.
src/server      Tầng máy chủ: DataStore (JSON), xác thực, Server Actions, truy vấn đọc, wrapper REST.
src/app         Route. Trang là Server Component; (marketing) là website, app/ là ứng dụng, api/ là REST /api/v1.
src/components  ui (nền), layout, features (form tương tác = Client Component), marketing.
src/content     HTML tĩnh các trang giới thiệu (port từ bản thiết kế).
tests           Vitest: quy tắc, luồng nghiệp vụ, lead, rate limit.
```

Quy ước: Client Component chỉ cho form và tương tác; mọi ghi dữ liệu đi qua `withCtx(permission, command)` để kiểm quyền, chạy trong một giao dịch và ghi nhật ký.

## Dữ liệu ("local storage")

Hiện lưu một tệp JSON trên máy chủ (`DATA_DIR/warestack.json`), ghi nguyên tử, các giao dịch chạy tuần tự. Toàn bộ nghiệp vụ chỉ dùng giao diện `DataStore` (`src/server/db/store.ts`), nên chuyển sang PostgreSQL chỉ cần viết một bản cài đặt mới (kèm repository theo collection), không sửa `domain/`.

**PostgreSQL:** đặt `DATABASE_URL` thì ứng dụng tự dùng `PostgresStore` (`src/server/db/postgres-store.ts`): dữ liệu là một tài liệu JSONB, mỗi giao dịch ghi khóa dòng nên nhiều bản sao cùng chạy an toàn (đã kiểm tra bằng test song song hai kết nối: `TEST_DATABASE_URL=postgres://… npm test`). Chạy bằng Docker: `docker compose -f docker-compose.yml -f docker-compose.postgres.yml up -d --build` (cần `POSTGRES_PASSWORD` trong `.env`). Khi cần truy vấn/báo cáo nặng, tách từng collection ra bảng riêng sau cùng giao diện `DataStore`.

Giới hạn của chế độ tệp JSON: một tiến trình, một volume. Chưa dùng được khi chạy nhiều bản sao hoặc trên host chỉ đọc (khi đó dữ liệu rơi vào thư mục tạm và mất khi khởi động lại). Rate limit và khóa đăng nhập đang ở bộ nhớ từng tiến trình, cần Redis khi chạy nhiều bản sao.

## Triển khai production

```bash
echo "SESSION_SECRET=$(openssl rand -base64 48)" > .env
docker compose up -d --build   # http://localhost:3000, dữ liệu ở volume warestack-data
```

- `SESSION_SECRET` bắt buộc (≥ 32 ký tự), thiếu thì ứng dụng từ chối đăng nhập.
- Có HTTPS phía trước (Caddy, Nginx, Cloudflare) thì để mặc định. Demo qua HTTP thuần thì đặt `INSECURE_COOKIES=1`.
- Kiểm tra sống: `GET /api/health`.
- Đặt lại dữ liệu mẫu: `npm run seed` (hoặc xóa volume).
- Trước khi cho khách thật dùng: đổi mật khẩu tài khoản mẫu và dựng DB thật (xem trên).

## Lệnh

`npm run dev | build | start | lint | typecheck | test | seed`

## API

`/api/v1/products`, `products/[id]`, `stock`, `purchase-orders`, `receipts`, `receipts/[id]/approve`, `issues`. Dùng chung cookie phiên và kiểm quyền theo vai trò như giao diện.

## Tính năng kho bổ sung

- **Chuyển kho giữa hai kho** (`/app/transfers`): lập phiếu thì giữ chỗ ở kho gửi; xe rời kho thì trừ tồn (đang vận chuyển, chưa vào tồn kho nhận); kho nhận nhập số nhận được và hỏng, nhận đủ thì xong, thiếu hoặc hỏng thì sang Nhận lệch cho quản lý chốt kèm nguyên nhân. Hàng nhận nằm ở vị trí NHAN-CK, dùng Chuyển vị trí để cất.
- **Báo cáo** (`/app/reports`): Nhập xuất tồn theo tháng và kho (tồn cuối kỳ khớp tồn thực), Tồn thấp, Hạn dùng, Giá trị tồn, Hao hụt và hủy. Giá vốn chỉ hiện với người có quyền.
- **Cài đặt** (`/app/settings/*`): Công ty, Người dùng (thêm, đổi vai trò, vô hiệu hóa), Phân quyền (ma trận quyền; tạo, sửa, xóa vai trò riêng), Chính sách duyệt, Khóa kỳ, Nhật ký, Hồ sơ (đổi mật khẩu, giao diện sáng, tối, tương phản cao).
- **Chuyển vị trí trong một kho** (trang chi tiết lô): chuyển ngay, chỉ phần không đang giữ cho đơn xuất, tự tạo hoặc cộng dồn lô ở đích.
- **Kiểm kê** (`/app/inventory/counts`): chụp số hệ thống, nhân viên đếm, gửi duyệt, người khác duyệt thì tồn được điều chỉnh bằng bút toán.
- **Nhập tồn đầu** (`/app/inventory/import`): dán từ Excel hoặc tải CSV, kiểm tra toàn bộ rồi mới nhập (có lỗi thì không nhập dòng nào).
- **Người dùng**: chủ tài khoản thêm người dùng, đổi vai trò, đặt lại mật khẩu, vô hiệu hóa hoặc kích hoạt; đổi mật khẩu làm mọi phiên khác hết hiệu lực.
- **Quét mã** (`/app/scan`, hợp điện thoại): quét bằng máy quét cầm tay (như bàn phím) hoặc camera (Chrome Android), hoặc nhập mã vạch/SKU/số lô để xem vị trí, hạn dùng và lô cần lấy trước.
- **Đợt soạn hàng** (`/app/outbound/waves`): gom nhiều phiếu xuất cùng kho thành một lượt lấy hàng, số lượng gộp theo lô và xếp theo vị trí; lấy đủ các lô thì hoàn tất và các phiếu chuyển sang đã đóng gói. Phiếu còn thiếu hàng chưa gom được.
- **Hàng khách trả** (`/app/outbound/returns`): lập từ phiếu xuất đã giao; người khác duyệt (kế toán, quản lý kho, chủ tài khoản) thì hàng tốt nhập lại lô gốc, hàng hỏng vào vị trí HANG-TRA ở trạng thái tạm giữ.
- **Khóa kỳ** (`/app/settings/periods`): khóa theo tháng, chặn mọi biến động kho; còn phiếu chờ duyệt thì không khóa được; mở khóa cần chủ tài khoản và lý do ghi nhật ký.
- **Chuyến giao hàng** (`/app/outbound/trips`): gom phiếu đã đóng gói lên một xe, quét từng kiện (mỗi dòng hàng một kiện, mã dạng K-0412-1), đủ kiện mới cho xe rời kho; xác nhận đã giao thì mới trừ tồn, giao không thành thì phiếu quay về chờ giao và tồn giữ nguyên.
- **Cấu trúc kho** (`/app/warehouses`, nút Cấu hình cấu trúc): khai báo dãy, số kệ, số tầng và sức chứa mỗi vị trí; sơ đồ hiện % đầy. Dãy chưa khai báo vẫn hiện theo mã vị trí đang có hàng.
- **Bàn giao ca** (`/app/handover`) và **Thông báo** (`/app/notifications`).
- **In phiếu**: nút In trên các chứng từ, có giao diện in riêng.

## Website

Các trang giới thiệu nằm ở `src/app/(marketing)`, nội dung HTML ở `src/content/marketing`, ảnh bài đào tạo ở `public/img/training`. Có `sitemap.xml` và `robots.txt`; đặt `NEXT_PUBLIC_SITE_URL` là tên miền thật trước khi lên production. Ảnh trong các bài Đào tạo là ảnh màn hình thiết kế (một số màn là bản điện thoại), có thể khác nhẹ so với ứng dụng thật; nên chụp lại ảnh từ bản chạy thật trước khi công bố rộng.

## Chưa có trong bản này

2FA (chưa cần), sửa quyền của 5 vai trò mặc định (cố định, muốn khác thì tạo vai trò riêng), thông báo đẩy qua email hoặc điện thoại (hiện chỉ có trong ứng dụng), tiền thu hộ và công nợ, ứng dụng riêng cho tài xế, thanh toán, email tự động (quên mật khẩu hiện do chủ tài khoản xử lý). Các trang pháp lý còn chỗ trống `[điền]` cần luật sư và thông tin công ty.

## Tài liệu và thiết kế

Xem `docs/README.md` (hướng dẫn sử dụng, ảnh giao diện), `docs/design-next/` (thiết kế giai đoạn tiếp theo: truy xuất, thu hồi, kết nối sàn, vận chuyển, kế toán...) và thư mục `design/` (thiết kế gốc và mới).

Bản 1.4.0 đã làm thật phần Truy xuất lô và Thu hồi (`/app/inventory/trace`, `/app/inventory/recalls`). Các màn kết nối sàn, vận chuyển, kế toán mới chỉ có thiết kế.
