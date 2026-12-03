# Chuyển từ kho cũ (một dòng JSONB) sang kho theo bảng

Áp dụng khi bạn đã chạy WareStack với `DATABASE_URL` từ phiên bản trước 1.5.0. Nếu chưa có khách chạy thật thì không cần các bước này.

Kho mới tự chuyển dữ liệu ở lần chạy đầu và **không sửa hay xóa** bảng cũ `ws_state`, nên có thể đối chiếu và quay lại.

## Các bước

1. **Sao lưu trước:** `pg_dump -Fc -d <cơ_sở_dữ_liệu> -f truoc-khi-chuyen.dump`. Chạy lúc ít người dùng; báo trước cho khách.
2. **Thử trên bản sao** (nên làm): khôi phục bản sao lưu vào một cơ sở dữ liệu tạm, trỏ `DATABASE_URL` vào đó, chạy bước 3 và 4 ở đó trước.
3. **Chạy bản mới** (1.5.0 trở lên). Lần truy cập đầu tiên sẽ tạo bảng `ws_*` và sao chép dữ liệu từ `ws_state`. Có thể ép chạy ngay bằng `npm run tenant -- migrate`.
4. **Đối chiếu:** `npm run tenant -- verify`. Mỗi loại dữ liệu in `KHỚP` hoặc `LỆCH` kèm số dòng cũ và mới (so cả mã băm nội dung, không chỉ số dòng). Phải thấy "Tất cả khớp." trước khi cho người dùng vào ghi dữ liệu.
5. **Cho người dùng vào.** Từ lúc có ghi mới, bảng mới sẽ khác `ws_state`, và `verify` báo lệch là bình thường.

## Quay lại

- **Trước khi có ghi mới vào bảng mới:** đặt `WS_STORE=blob` rồi khởi động lại. Ứng dụng đọc lại `ws_state`, không mất gì.
- **Sau khi đã có ghi mới:** `ws_state` không có các thay đổi đó. Quay lại bằng `WS_STORE=blob` sẽ mất phần ghi mới. Muốn giữ thì khôi phục từ sao lưu hoặc xuất dữ liệu bảng mới trước.

## Khi nào dọn `ws_state`

Sau ít nhất một chu kỳ báo cáo (ví dụ một tháng) chạy ổn, và đã có sao lưu đầy đủ sau khi chuyển. Xóa bằng `DROP TABLE ws_state;`. Khi đã xóa, `WS_STORE=blob` không còn dùng được.
