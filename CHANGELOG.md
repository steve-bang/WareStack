# Changelog

## 1.9.1

- Thêm `docs/design-system.md`: nguồn chuẩn cho giao diện (giao diện sáng, tối, tương phản và theo hệ thống; bảng màu và vai trò; thang chữ; khoảng cách, bo góc, kích thước; thành phần và cách dùng; truy cập; cách thêm token; giới hạn đã biết).
- Thêm `tests/design-system.test.ts`: bảng màu trong tài liệu phải khớp `tokens.css`; 15 cặp chữ và nền, viền và vòng focus phải đạt tương phản tối thiểu (4,5:1 và 3:1) ở cả ba giao diện.
- Các lớp chữ `.h1` đến `.scan-qty` trong `tokens.css` dùng token `--fs-*` (giá trị không đổi).
- Sửa nhãn thẻ KPI bị biểu tượng bên phải che (ví dụ "Lô sắp hết hạn (60 ngày)" ở màn hình 1280px): nhãn chừa chỗ cho biểu tượng và xuống dòng.

## 1.9.0

- Giao diện có thêm lựa chọn "Theo hệ thống" và là mặc định cho người chưa từng chọn: máy ở chế độ tối thì ứng dụng tối, máy bật tương phản cao (`prefers-contrast`) thì dùng bộ màu tương phản cao. Người đã chọn Sáng, Tối hoặc Tương phản cao vẫn giữ lựa chọn đó (lưu trong cookie `ws_theme`).
- Trang đăng nhập và quên mật khẩu theo cùng giao diện (trước đây luôn sáng).
- Mỗi bộ màu khai báo `color-scheme`, nên ô chọn, thanh cuộn và hộp thoại của trình duyệt cũng đổi theo ở giao diện tối.
- Thêm `tests/theme.test.ts`: bộ màu "theo hệ thống" phải khớp từng giá trị với bộ màu tối và tương phản, để hai bản không lệch nhau khi sửa token.
- Trang giới thiệu (marketing) chưa có giao diện tối; vẫn luôn sáng.

## 1.8.1

Dọn hệ thống giao diện. Đã so từng phần tử của 136 lượt xem (46 trang × 3 giao diện sáng, tối, tương phản; cộng 7 trang công khai): bước gộp không làm đổi gì, bước thang chữ chỉ đổi đúng những thứ nêu dưới.

- Gộp `components.css`, `app.css`, `ui.css` thành một `app.css`. Gỡ 182 khai báo bị ghi đè chắc chắn (cùng selector, khai báo sau thắng) và 142 selector không còn được dùng ở đâu (`.ws-steps`, `.ws-qty`, `.ws-sidebar`, `.x-*`, `.m-*`...; còn trong git nếu cần lại).
- Thang chữ 9 cỡ: `--fs-xs/sm/base/md/lg/xl/2xl/3xl/display` (12, 13, 14, 16, 18, 22, 28, 32, 40). Cỡ lẻ (12,5; 13,5; 14,5; 15; 16,5; 17; 19; 20; 23...) được đưa về cỡ gần nhất. Cỡ nền của ứng dụng từ 14,5 xuống 14.
- Bo góc theo token (`--radius-xs/sm/md/lg/xl/pill`); khoảng cách đúng bậc 4/8/12/16/24/32/48 dùng `--space-*`.
- Màu cố định thành token: `--on-brand`, `--on-brand-soft`, `--on-brand-muted`, `--brand-2`, `--scrim`, `--side-thumb`, `--shadow-up`, `--media-bg`. Màu bản in (tem nhãn, chữ ký) giữ nguyên có chủ đích.
- Định nghĩa `--font-mono` (trước đây được gọi mà chưa có). Bỏ `--touch-web`, `--touch-mobile` không dùng.

## 1.8.0

- Thêm `npm run tenant -- backup`: sao lưu mọi công ty bằng `pg_dump`, kiểm tra đọc lại được, giữ N bản mới nhất mỗi công ty, thoát mã 3 nếu có công ty lỗi. Hướng dẫn cron, đẩy ra ngoài máy chủ và khôi phục ở `docs/tenants.md`.
- Thêm test sao lưu: tách mật khẩu khỏi URL, giữ đúng số bản, không để tệp dở khi lỗi.

## 1.7.2

- Thêm Content-Security-Policy: chỉ nạp tài nguyên từ chính site (cộng Google Fonts), không plugin, không nhúng khung, form chỉ gửi về site, mạng chỉ gọi về site. Chưa dùng nonce nên vẫn cho script nội tuyến mà Next cần; siết thêm sau nếu muốn.

## 1.7.1

- Thêm lệnh `npm run tenant -- verify`: đối chiếu dữ liệu kho cũ (`ws_state`) với các bảng mới sau khi chuyển, theo số dòng và mã băm nội dung từng loại, cộng thông tin công ty và bộ đếm số chứng từ. Có lệch thì thoát với mã 2.
- Thêm `docs/migration-runbook.md`: sao lưu, thử trên bản sao, chuyển, đối chiếu, cho người dùng vào, cách quay lại (`WS_STORE=blob`, chỉ an toàn trước khi có ghi mới) và khi nào dọn `ws_state`.
- Thêm test đối chiếu: khớp ngay sau khi chuyển, lệch đúng hai loại dữ liệu khi có thay đổi.

## 1.7.0

- Giới hạn đăng nhập sai dùng chung giữa các bản sao (bảng `ws_rate` trong cơ sở dữ liệu chính). Trước đây mỗi bản sao đếm riêng.
- Khóa theo cặp công ty, email và IP: 5 lần sai trong 15 phút thì chờ 1, 2, 5 rồi 15 phút. Người ở IP khác không bị khóa theo. Thêm giới hạn theo IP: 30 lần sai trong 15 phút.
- IP chỉ lấy từ `X-Forwarded-For` theo số lớp proxy tin cậy (`TRUSTED_PROXY_HOPS`). Trước đây form khách đăng ký tin giá trị đầu tiên của header, kẻ xấu tự điền được.
- Ghi `auth.locked` vào nhật ký công ty khi một cặp bắt đầu bị chặn (không ghi từng lần sai).
- Form khách đăng ký và tra cứu dùng chung bộ giới hạn mới; bảng đếm lỗi thì hai chỗ này cho qua và ghi log.
- Thêm 20 test: IP giả, thời gian chờ tăng dần, hai bản sao dùng chung bộ đếm, 20 lần sai đồng thời chỉ báo đúng một đợt chặn.

## 1.6.0

- Mỗi công ty một cơ sở dữ liệu riêng (PostgreSQL): bảng `ws_tenants` giữ danh sách công ty, công ty mới nhận cơ sở `ws_t_<mã>`. Xem `docs/tenants.md`.
- Đăng nhập có ô Mã công ty khi hệ thống có nhiều công ty. Phiên đăng nhập mang mã công ty (có ký). Giới hạn đăng nhập sai tính theo từng công ty.
- Lệnh `npm run tenant` để tạo, liệt kê, tạm dừng, mở lại, nâng cấp và xóa công ty. Tạo công ty mới là một cơ sở trống có một chủ tài khoản và một kho.
- Công ty bị tạm dừng: người dùng bị thoát trong tối đa 15 giây và không đăng nhập lại được.
- Khách đăng ký từ website chỉ hiện ở công ty mặc định (bên vận hành), công ty khách không thấy.
- Kết nối nhàn rỗi bị máy chủ ngắt không còn làm sập tiến trình.
- Thêm 10 test (mã công ty, URL, cách ly dữ liệu giữa hai công ty, tạo lỗi không xóa nhầm, tạm dừng, xóa).

## 1.5.0

- Kho PostgreSQL mới lưu theo bảng (`ws_users`, `ws_products`, `ws_lots`, `ws_movements`, ...): mỗi giao dịch chỉ ghi các dòng đã đổi thay vì ghi lại toàn bộ dữ liệu. Ở 250.000 dòng chuyển động, ghi nhỏ từ 3,9 giây xuống 5 ms.
- Dữ liệu cũ (một dòng JSONB trong `ws_state`) tự chuyển sang bảng mới ở lần chạy đầu và giữ nguyên bảng cũ. Đặt `WS_STORE=blob` để quay về cách lưu cũ.
- Bản ghi chuyển động kho và nhật ký kiểm toán chỉ được thêm trong giao dịch ghi (đọc được, không sửa hoặc xóa được).
- Trong cùng một tiến trình, các giao dịch ghi xếp hàng để bộ nhớ đệm luôn khớp.
- Thêm 15 test cho kho theo bảng, gồm chuyển dữ liệu từ kho cũ, hai tiến trình ghi xen kẽ và chạy lệnh thu hồi thật.

## 1.4.2

- Giai đoạn 0 của kế hoạch tách dữ liệu: đo tốc độ kho hiện tại (`docs/perf/README.md`) và thêm bộ test chung `tests/store-contract.test.ts` cho mọi cách lưu dữ liệu.
- Số đo gốc: ở 100.000 dòng chuyển động và 100.000 dòng nhật ký, mỗi lần ghi mất khoảng 1,25 giây; ở 250.000 dòng mất khoảng 4 giây.

## 1.4.1

- Xuất hồ sơ truy xuất lô và biên bản thu hồi ra CSV (Excel mở đúng tiếng Việt, chặn công thức độc hại): `/api/export/trace`, `/api/export/recall`, cần quyền xem tồn kho.
- Bản in PDF của hai trang này có tên công ty, ngày in và ô ký (Người lập, Thủ kho, Giám đốc).
- Gom hàm CSV dùng chung vào `src/lib/csv.ts`.

## 1.4.0 (2026-12-02) - Truy xuất và thu hồi lô hàng

- Truy xuất lô (`/app/inventory/trace`): tìm theo số lô, SKU hoặc tên sản phẩm, xem lô nhận từ nhà cung cấp nào, đang ở vị trí nào, đã giao cho khách nào (trừ hàng khách đã trả).
- Thu hồi lô hàng (`/app/inventory/recalls`): mở đợt thu hồi từ hồ sơ truy xuất, lô tự tạm giữ, lập danh sách khách cần thông báo, ghi nhận khách xác nhận, nhận lại hàng vào khu biệt trữ `BIET-TRU`, đóng đợt khi mọi khách đã xác nhận. Mã đợt dạng `THH-2026-0001`.
- Quyền mới `recall.manage` (chủ tài khoản và quản lý kho), có trong màn Phân quyền.
- Đợt thu hồi đang mở hiện ở đầu danh sách "Cần xử lý ngay".
- Đóng gói và giao phiếu xuất bị chặn khi hàng giữ nằm ở lô đang tạm giữ chất lượng hoặc thu hồi.

## 1.3.0 - Nâng cấp giao diện và trải nghiệm

- Design system mới: bảng màu xanh lục - xanh navy, token đổ bóng và bo góc, sidebar tối, thanh trên mờ kính, nút/ô nhập/bảng/chip đồng bộ (src/styles/ui.css).
- Bố cục mới: sidebar thu gọn được, ngăn kéo menu trên điện thoại, chọn kho làm việc (cookie ws_wh), bảng lệnh Ctrl/Cmd+K.
- Tổng quan viết lại: lời chào, lối tắt theo vai trò, KPI có biểu tượng, khối "Cần xử lý ngay", lô sắp hết hạn, sức chứa kho, nhật ký tiếng Việt đầy đủ.
- Đăng nhập có khung thương hiệu; trạng thái tải (skeleton) và lỗi có nút thử lại; hộp xác nhận trong trang thay cho confirm của trình duyệt.

## 1.2.0 (2026-11-27)

- Vai trò riêng: tạo, sửa quyền, xóa vai trò, gán cho người dùng; quyền áp dụng ngay. Quyền Cài đặt chỉ chủ tài khoản có. 5 vai trò mặc định giữ nguyên.
- Cấu trúc kho: cấu hình dãy, số kệ, số tầng, sức chứa mỗi vị trí; sơ đồ và cây cấu trúc hiện % sức chứa, thêm chỉ số Mức sử dụng sức chứa. Quyền mới `layout.manage` (chủ tài khoản, quản lý kho).
- Báo cáo: thêm Tuổi tồn (nhóm 30/60/90 ngày) và Năng suất theo người.
- Trung tâm thông báo (`/app/notifications`): việc cần xử lý và hoạt động của đồng nghiệp, có đánh dấu đã đọc. Chuông trên thanh trên mở trang này.
- Bàn giao ca (`/app/handover`): ghi chú cho ca sau kèm ảnh chụp tình hình kho, người nhận ca xác nhận (người lập không tự xác nhận).

## 1.1.0 (2026-11-27)

Rà soát bám sát thiết kế.

- Chuyển kho giữa hai kho: lập phiếu (giữ chỗ), xe rời kho (trừ tồn, đang vận chuyển), nhận hàng (nhận được, hỏng, từ chối), nhận lệch và chốt chênh lệch. Hàng đang vận chuyển hiện ở banner trang Tồn kho và trong Việc cần xử lý.
- Báo cáo: tab Nhập xuất tồn theo tháng và kho (kèm giá vốn nếu có quyền), Tồn thấp, Hạn dùng, Giá trị tồn, Hao hụt và hủy.
- Cài đặt tách mục có menu trái: Công ty, Người dùng (thêm người dùng, đổi vai trò, lọc, đăng nhập cuối), Phân quyền (ma trận quyền), Chính sách duyệt, Khóa kỳ, Nhật ký, Hồ sơ (đổi mật khẩu, giao diện sáng, tối, tương phản cao).
- Kho và vị trí: sơ đồ dãy, kệ, tầng với bộ lọc trạng thái, cây cấu trúc và chi tiết vị trí.
- Tồn kho: xuất Excel (CSV), phân trang, chuyển kho. Xuất kho: thanh bước và bộ lọc có số đếm. Thanh trên: ô tìm Ctrl K, mở Hồ sơ từ tên người dùng. Sidebar thêm Chuyển kho và Kiểm kê.
- Dữ liệu mẫu có sẵn một phiếu chuyển kho đang vận chuyển.

## 1.0.0 (2026-11-27)

Phiên bản đầu tiên để demo và chạy production.

- Website giới thiệu (14 trang gồm 8 bài Đào tạo), form đăng ký dùng thử lưu lead, sitemap, robots.
- Ứng dụng: tổng quan, việc cần xử lý, danh mục, tồn kho theo lô và hạn dùng (FEFO), nhập kho (đơn mua, duyệt theo hạn mức, phiếu nhận hàng, duyệt nhập), xuất kho (đơn bán, giữ hàng, đợt soạn, chuyến giao hàng, khách trả hàng), chuyển kho, kiểm kê, nhập tồn đầu, quét mã, báo cáo, nhật ký, cài đặt, người dùng, khóa kỳ.
- Lưu trữ: tệp JSON (demo) hoặc PostgreSQL qua `DATABASE_URL`, cùng giao diện `DataStore`.
- REST `/api/v1/*`, `/api/health`; Dockerfile và docker-compose (có bản kèm PostgreSQL).
