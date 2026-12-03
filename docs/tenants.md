# Nhiều công ty trên một hệ thống (mỗi công ty một cơ sở dữ liệu)

Từ phiên bản 1.6.0, khi chạy với `DATABASE_URL` (PostgreSQL), mỗi công ty khách hàng có **một cơ sở dữ liệu riêng** trên cùng máy chủ Postgres. Không có `company_id` trộn chung: dữ liệu công ty này nằm ở nơi công ty khác không với tới được. Chạy bằng tệp JSON (không có `DATABASE_URL`) vẫn chỉ có một công ty.

## Cách hoạt động

- Danh sách công ty nằm ở bảng `ws_tenants` trong cơ sở dữ liệu của `DATABASE_URL`. Công ty `default` dùng chính cơ sở dữ liệu đó (bản đang chạy hiện nay thành công ty `default`, không phải chuyển gì). Công ty mới có cơ sở `ws_t_<mã>`.
- Đăng nhập: khi hệ thống có nhiều hơn một công ty đang hoạt động, form đăng nhập có thêm ô **Mã công ty**. Để trống là vào công ty `default`. Email chỉ cần không trùng trong cùng một công ty.
- Phiên đăng nhập có ký, mang mã công ty bên trong, nên người dùng không đổi sang công ty khác được. Mọi trang, thao tác ghi và API đều dùng cơ sở dữ liệu của công ty trong phiên.
- Tạm dừng một công ty: người dùng đang đăng nhập bị thoát trong tối đa 15 giây và không đăng nhập lại được, dữ liệu giữ nguyên.
- Khách đăng ký từ website (`/app/leads`) thuộc công ty `default` (bên vận hành WareStack). Công ty khách không thấy trang này.
- Tối đa 40 công ty mở kết nối cùng lúc (đổi bằng `WS_MAX_OPEN_TENANTS`); công ty lâu không dùng nhất được đóng kết nối và mở lại khi cần.

## Việc cần làm một lần

Tài khoản trong `DATABASE_URL` cần quyền tạo cơ sở dữ liệu:

    ALTER ROLE ten_tai_khoan CREATEDB;

## Quản lý công ty

    npm run tenant -- list
    npm run tenant -- create acme --name "ACME Logistics" --owner-name "Trần An" --owner-email an@acme.vn
    npm run tenant -- suspend acme
    npm run tenant -- activate acme
    npm run tenant -- migrate
    npm run tenant -- destroy acme --yes

`create` tạo cơ sở dữ liệu, bảng, một chủ tài khoản và một kho trống (không có dữ liệu mẫu). Không có `--password` thì in ra mật khẩu tạm; hãy gửi cho chủ công ty và yêu cầu đổi ngay. Lỗi giữa chừng thì cơ sở dữ liệu vừa tạo được xóa; cơ sở có sẵn trùng tên không bao giờ bị xóa. `destroy` xóa hẳn và không hoàn tác được.

`migrate` nên chạy sau mỗi lần nâng cấp phiên bản. Bảng của một công ty cũng tự được tạo thêm khi công ty đó được dùng lần đầu sau nâng cấp.

## Sao lưu

Sao lưu theo từng công ty, nên khôi phục một công ty không đụng tới công ty khác:

    pg_dump -Fc -d ws_t_acme -f acme-$(date +%F).dump
    pg_restore -d ws_t_acme --clean --if-exists acme-2026-12-03.dump

Nhớ sao lưu cả cơ sở dữ liệu chính (chứa `ws_tenants` và công ty `default`).

## Giới hạn hiện tại

- Chưa có trang quản trị trên web để tạo công ty; dùng lệnh `npm run tenant`.
- Chưa tách theo tên miền phụ (acme.warestack.vn). Hiện chọn công ty bằng ô mã công ty.
- Quên mật khẩu và các thư thông báo chưa gửi email thật.

## Giới hạn đăng nhập sai

Khi có `DATABASE_URL`, bộ đếm nằm ở bảng `ws_rate` trong cơ sở dữ liệu chính và dùng chung cho mọi bản sao (không có `DATABASE_URL` thì đếm trong bộ nhớ).

- Theo cặp công ty, email và IP: 5 lần sai trong 15 phút thì phải chờ 1 phút, rồi 2, 5 và 15 phút nếu tiếp tục sai. Người ở IP khác vẫn đăng nhập được vào cùng tài khoản đó.
- Theo IP: 30 lần sai trong 15 phút (mọi email cộng lại) thì IP đó chờ 15 phút.
- Khi một cặp bắt đầu bị chặn, nhật ký của công ty có một dòng `auth.locked`. Không ghi từng lần sai.
- Form khách đăng ký và tra cứu cũng dùng bộ đếm này. Nếu bảng đếm lỗi, hai chỗ này cho qua (có ghi log); đăng nhập báo "Hệ thống đang bận".

### Đặt TRUSTED_PROXY_HOPS khi chạy sau proxy

IP người dùng lấy từ header `X-Forwarded-For`, nhưng chỉ tin theo số lớp proxy của bạn, vì header này kẻ xấu tự điền được. Đặt `TRUSTED_PROXY_HOPS` bằng số lớp proxy tin cậy đứng trước ứng dụng:

- Nginx hoặc một load balancer: `TRUSTED_PROXY_HOPS=1`.
- Cloudflare rồi Nginx: `TRUSTED_PROXY_HOPS=2`.
- Không có proxy, hoặc không đặt: ứng dụng bỏ qua header và coi mọi người dùng là một IP không rõ. Khi đó chỉ còn giới hạn theo cặp công ty và email (không còn giới hạn theo IP), và người ngoài có thể cố ý đăng nhập sai để khóa tài khoản của người khác trong vài phút.

Proxy của bạn phải nối IP máy gọi vào cuối `X-Forwarded-For` (Nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`).
