# Hệ thống giao diện WareStack

Tài liệu này là nguồn chuẩn cho giao diện. Giá trị trong các bảng màu được `tests/design-system.test.ts` đối chiếu với `src/styles/tokens.css`, nên bảng sai thì test báo lỗi. Muốn đổi màu, sửa `tokens.css` rồi cập nhật bảng ở đây.

Tệp liên quan:

| Tệp | Việc |
|---|---|
| `src/styles/tokens.css` | Mọi token: màu theo giao diện, thang chữ, khoảng cách, bo góc, kích thước |
| `src/styles/app.css` | Thành phần và bố cục của ứng dụng (một tệp, theo thứ tự cascade) |
| `src/app/globals.css` | Nạp hai tệp trên, đặt quy tắc nền và trang đăng nhập |
| `src/components/ui/*` | Thành phần React dùng các lớp CSS trên |
| `src/styles/marketing*.css` | Trang giới thiệu, hệ riêng, chưa dùng token màu của ứng dụng |

## Nguyên tắc

1. **Dùng token, không gõ giá trị.** Màu, cỡ chữ, bo góc, khoảng cách đều lấy từ `var(--...)`. Ngoại lệ có chủ đích: màu bản in (tem nhãn, chữ ký), hình minh họa SVG ở trang đăng nhập, màu trong data URI của mũi tên ô chọn.
2. **Màu không phải tín hiệu duy nhất.** Trạng thái luôn có ký hiệu hoặc chữ kèm theo (huy hiệu có ✓ ! ✕ i, dải hạn dùng có số ngày, quá hạn có vân chéo).
3. **Thao tác nhiều, đọc lâu.** Ứng dụng dùng ở kho: chữ không nhỏ hơn 12px, chữ thân 14px, vùng bấm tối thiểu 40px trên máy tính và 48px trên điện thoại, số căn phải và dùng chữ số cùng bề rộng (`.num`).
4. **Ba giao diện ngang hàng.** Mọi thành phần phải đọc được ở Sáng, Tối và Tương phản cao. Khi thêm màu mới, thêm đủ cho cả ba.
5. **Một cách làm cho một việc.** Cần nút thì dùng `Button` hoặc `.ws-btn`; cần thẻ thì dùng `Card`. Không tự viết lại.

## Giao diện (theme)

Gắn bằng thuộc tính `data-theme` trên phần tử gốc của trang (`.app`, `.auth`):

| Giá trị | Ý nghĩa |
|---|---|
| `system` (mặc định) | Theo máy: tối khi `prefers-color-scheme: dark`, tương phản cao khi `prefers-contrast: more`, còn lại sáng |
| `light` | Sáng |
| `dark` | Tối |
| `contrast` | Tương phản cao: nền trắng, chữ đen, viền đen |

Người dùng chọn ở Cài đặt, Hồ sơ; lựa chọn lưu trong cookie `ws_theme` (`src/lib/theme.ts`). Bộ màu của `system` là bản sao của `dark` và `contrast` đặt trong media query. Test kiểm hai bản khớp nhau, nên sửa màu tối thì sửa cả hai chỗ trong `tokens.css`. Quy tắc CSS riêng cho tối (hiện có hai: chip đang chọn và mũi tên ô chọn) cũng phải có bản `[data-theme=system]` trong `@media (prefers-color-scheme:dark)`.

Mỗi bộ màu khai báo `color-scheme` để thanh cuộn, ô chọn và hộp thoại gốc của trình duyệt đổi theo.

Trang giới thiệu (marketing) chưa có giao diện tối.

## Màu

| Token | Sáng | Tối | Tương phản | Dùng cho |
|---|---|---|---|---|
| `--surface-100` | #f3f5f8 | #0a141f | #ffffff | Nền trang |
| `--surface-200` | #ffffff | #101e2c | #ffffff | Nền thẻ, bảng, ô nhập |
| `--surface-300` | #eaeff4 | #182a3b | #ededed | Nền phụ: tiêu đề cột, huy hiệu trung tính, vùng lõm |
| `--selection` | #e1f4ed | #10382f | #d9eaff | Nền mục đang chọn, rê chuột trên hàng |
| `--border` | #e2e8ef | #22384d | #5c5c5c | Đường kẻ phân cách (không phải đường viền điều khiển) |
| `--border-strong` | #8195aa | #7b92a9 | #000000 | Viền ô nhập, nút phụ, chip: đạt 3:1 so với nền |
| `--ink` | #0f1e2e | #e8eef4 | #000000 | Chữ chính |
| `--ink-muted` | #54677a | #9db0c2 | #333333 | Chữ phụ, mô tả |
| `--action` | #0b7a5e | #14c99c | #000000 | Nút chính, trạng thái đang bật |
| `--action-hover` | #086049 | #3ddcb2 | #262626 | Nút chính khi rê chuột |
| `--on-action` | #ffffff | #04261d | #ffffff | Chữ trên nền action |
| `--brand` | #0b2239 | #2a5e94 | #0a2540 | Màu thương hiệu: biểu tượng, avatar, chip đang chọn |
| `--accent` | #12c79a | #14c99c | #00c896 | Điểm nhấn (thanh đang chọn, biểu đồ nhập): chỉ trang trí, không dùng cho chữ |
| `--accent-text` | #00694f | #3eddb2 | #005640 | Điểm nhấn dùng cho chữ và liên kết |
| `--focus` | #2563eb | #8db8ff | #0030c0 | Vòng focus bàn phím |
| `--success-fg` | #0b6b4a | #6fe0b0 | #00424f | Chữ trạng thái thành công |
| `--success-bg` | #dcf3e9 | #0f3a2c | #e0f4f8 | Nền trạng thái thành công |
| `--warning-fg` | #7a4a00 | #f4c25e | #5a3500 | Chữ cảnh báo |
| `--warning-bg` | #fff1cc | #3a2d0b | #fff3d6 | Nền cảnh báo |
| `--danger-fg` | #b3261e | #ffa39b | #8a0000 | Chữ lỗi, quá hạn |
| `--danger-bg` | #fde7e4 | #45191b | #ffe6e3 | Nền lỗi |
| `--info-fg` | #0b57b0 | #92c3ff | #00428a | Chữ thông tin |
| `--info-bg` | #e3eefd | #12304f | #e3eeff | Nền thông tin |
| `--side-bg` | #0b1f33 | #07111b | = Sáng | Nền thanh bên (tối ở mọi giao diện sáng) |

Quy ước dùng:

- Chữ trên nền màu: dùng cặp `*-fg` trên `*-bg`; trên nút chính dùng `--on-action`.
- `--accent` chỉ để trang trí (thanh đang chọn, cột biểu đồ nhập, chấm trạng thái). Chữ hay liên kết màu xanh dùng `--accent-text`.
- `--border` là đường kẻ trang trí, không đạt 3:1. Viền của điều khiển bấm được phải là `--border-strong`.
- Màu cố định, không đổi theo giao diện: `--on-brand`, `--on-brand-soft`, `--on-brand-muted` (chữ trên nền thương hiệu tối ở trang đăng nhập và thanh bên), `--brand-2`, `--scrim` (lớp phủ sau hộp thoại), `--side-thumb`, `--shadow-up`, `--media-bg` (nền khung camera).

### Tương phản đã kiểm

Các cặp dưới đây được test kiểm tự động ở cả ba giao diện (chữ thường 4,5:1; viền điều khiển và vòng focus 3:1):

| Chữ / thành phần | Nền | Tối thiểu | Sáng | Tối | Tương phản |
|---|---|---|---|---|---|
| `--ink` | `--surface-200` | 4.5:1 | 16.9:1 | 14.4:1 | 21.0:1 |
| `--ink` | `--surface-100` | 4.5:1 | 15.4:1 | 15.9:1 | 21.0:1 |
| `--ink` | `--selection` | 4.5:1 | 14.7:1 | 11.0:1 | 17.2:1 |
| `--ink-muted` | `--surface-200` | 4.5:1 | 5.8:1 | 7.6:1 | 12.6:1 |
| `--ink-muted` | `--surface-300` | 4.5:1 | 5.0:1 | 6.6:1 | 10.8:1 |
| `--ink-muted` | `--surface-100` | 4.5:1 | 5.3:1 | 8.3:1 | 12.6:1 |
| `--on-action` | `--action` | 4.5:1 | 5.3:1 | 7.6:1 | 21.0:1 |
| `--accent-text` | `--surface-200` | 4.5:1 | 6.7:1 | 9.8:1 | 8.7:1 |
| `--success-fg` | `--success-bg` | 4.5:1 | 5.6:1 | 7.8:1 | 9.8:1 |
| `--warning-fg` | `--warning-bg` | 4.5:1 | 6.7:1 | 8.2:1 | 9.8:1 |
| `--danger-fg` | `--danger-bg` | 4.5:1 | 5.5:1 | 7.8:1 | 8.5:1 |
| `--info-fg` | `--info-bg` | 4.5:1 | 6.0:1 | 7.3:1 | 8.4:1 |
| `--border-strong` | `--surface-200` | 3:1 | 3.1:1 | 5.2:1 | 21.0:1 |
| `--focus` | `--surface-200` | 3:1 | 5.2:1 | 8.4:1 | 9.6:1 |
| `--focus` | `--surface-100` | 3:1 | 4.7:1 | 9.2:1 | 9.6:1 |

`--border-strong` ở giao diện Sáng chỉ vừa đạt (3,1:1). Không làm nó nhạt hơn.

## Chữ

Phông: Be Vietnam Pro (Google Fonts), dự phòng `system-ui`. Chữ cố định rộng dùng `--font-mono` (ô dán Excel, mã lô khi cần).

| Token | Cỡ | Dùng cho |
|---|---|---|
| `--fs-xs` | 12px | Nhãn nhỏ: đầu cột bảng, huy hiệu, nhóm trong thanh bên, phím tắt, ô bản đồ kho. Không dùng cho nội dung cần đọc |
| `--fs-sm` | 13px | Chú thích, mô tả phụ, nhãn thẻ KPI, ghi chú dưới ô |
| `--fs-base` | 14px | Chữ thân, ô nhập, nút, bảng |
| `--fs-md` | 16px | Tiêu đề thẻ và phần, chữ thân lớn (điện thoại) |
| `--fs-lg` | 18px | Tiêu đề hộp thoại, chữ logo |
| `--fs-xl` | 22px | Tiêu đề trang trên điện thoại, số lớn trong thẻ tóm tắt |
| `--fs-2xl` | 28px | Tiêu đề trang |
| `--fs-3xl` | 32px | Số KPI, lời chào ở Tổng quan, tiêu đề đăng nhập |
| `--fs-display` | 40px | Số lượng khổ lớn khi quét (lớp `.scan-qty`) |

Độ đậm: 400 chữ thân, 600 nhãn và tiêu đề nhỏ, 700 tiêu đề trang và số lớn. Chiều cao dòng đặt kèm trong `font:` (ví dụ `font:600 var(--fs-md)/24px var(--font-sans)`): thân 22px, tiêu đề phụ 26 đến 30px, tiêu đề trang 36px. Số trong bảng và thẻ dùng `font-variant-numeric:tabular-nums`.

## Khoảng cách, bo góc, kích thước

| Token | Giá trị | Ghi chú |
|---|---|---|
| `--space-1` đến `--space-7` | 4, 8, 12, 16, 24, 32, 48px | Dùng cho `padding`, `margin`, `gap` |
| `--radius-xs` | 4px | Thanh nhỏ, ô chú giải |
| `--radius-sm` | 6px | Huy hiệu vuông, phím tắt |
| `--radius-md` | 10px | Nút, ô nhập, chip chữ nhật, mục menu |
| `--radius-lg` | 14px | Thẻ, bảng, khối KPI |
| `--radius-xl` | 16px | Hộp thoại, bảng lệnh |
| `--radius-pill` | 999px | Chip, huy hiệu tròn, thanh tiến độ |
| `--control-web` / `--control-mobile` | 40 / 48px | Chiều cao tối thiểu của điều khiển |
| `--touch-primary` | 56px | Nút chính trên điện thoại |
| `--row-compact/standard/comfortable` | 32 / 40 / 48px | Chiều cao hàng bảng theo mật độ |
| `--side-w` | 248px (76px khi thu gọn) | Bề rộng thanh bên |
| `--shadow-sm/md/raised/up` | | Thẻ và nút / thẻ nổi khi rê chuột / hộp thoại / thanh lưu dính đáy |

Còn một số giá trị khoảng cách lẻ (6, 10, 14, 18, 20, 28px) trong bố cục trang và thanh bên, chưa có token. Khi thêm chỗ mới, ưu tiên bậc `--space-*`.

## Thành phần

Thành phần React nằm ở `src/components/ui`; lớp CSS ở `src/styles/app.css`.

| Thành phần | Dùng khi | Ghi chú |
|---|---|---|
| `Button`, `LinkButton`, `SubmitButton` (`.ws-btn`) | Mọi nút | `variant`: chính (mặc định, màu `--action`), `secondary`, `ghost`, `danger` (viền đỏ, nền trắng). Một màn hình chỉ nên có một nút chính. `SubmitButton` tự khóa và hiện vòng xoay khi đang gửi |
| `Badge` (`.ws-badge`) | Trạng thái chứng từ, lô | `tone`: neutral, info, success, warning, danger. Luôn có ký hiệu đứng trước |
| `Kpi` (`.ws-kpi`) | Con số cần nhìn nhanh | Có `href` thì cả thẻ là liên kết. `icon` và `tone` tùy chọn. Nhãn tự chừa chỗ cho biểu tượng |
| `Card` | Nhóm nội dung | Tiêu đề, mô tả, nút hành động ở góc |
| Bảng (`.ws-table` trong `.ws-table-wrap`) | Danh sách | Đầu cột dính, số căn phải (`.num`), `data-density="compact"` cho bảng dày, thao tác hàng hiện khi rê chuột (`.row-act`) |
| `Empty` (`.ws-empty`) | Chưa có dữ liệu | Nói việc cần làm, kèm nút hành động |
| `Notice` | Thông báo trên trang | `tone`: warning, danger, info, success |
| `Field` + `.input` / `.sel-native` | Biểu mẫu | Nhãn trên ô, gợi ý dưới ô. Ô lỗi: viền `--danger-fg` và chữ gợi ý đậm đỏ |
| `.chip`, `Tabs` | Bộ lọc, chuyển tab | `aria-pressed` cho chip lọc; `role="tablist"` cho tab |
| `PageHeader`, `DocHeader` | Đầu trang danh sách, đầu trang chứng từ | `DocHeader` có đường dẫn, trạng thái và nút hành động |
| `LifeBar` (`.life`) | Hạn dùng còn lại | Thanh và số ngày; quá hạn có vân chéo |
| `Icon` | Biểu tượng | Bộ nét 1,75px, kế thừa màu chữ (`currentColor`) |
| Hộp xác nhận (`.confirm`), bảng lệnh (`.pal`) | Hỏi lại trước thao tác nguy hiểm; Ctrl K | Lớp phủ dùng `--scrim` |

## Truy cập

- **Focus:** mọi phần tử bấm được có vòng 2px `--focus` khi dùng bàn phím (`:focus-visible`). Không dùng `outline:0` mà không thay bằng dấu hiệu khác.
- **Mục đang chọn:** chip lọc đang chọn đổi sang nền `--brand` (tối: `--action`); mục thanh bên đang chọn có nền `--side-active` và vạch `--accent` bên trái; mục menu cài đặt có vạch bên trái. Luôn kèm `aria-current` hoặc `aria-pressed`, không chỉ đổi màu.
- **Chuyển động:** `globals.css` rút mọi hiệu ứng xuống gần 0 khi máy bật giảm chuyển động.
- **In:** chứng từ có bản in; thanh bên và thanh trên ẩn. Màu tem nhãn và chữ ký bản in cố định (trắng, đen).
- **Vùng bấm:** tối thiểu 40px trên máy tính; điện thoại 48px, nút quét 56px.

## Thêm hoặc sửa

1. **Token mới:** thêm vào `tokens.css`. Màu theo giao diện phải có đủ trong Sáng, Tối, Tương phản, và bản `system` (hai khối media query). Chạy `npx vitest run tests/theme.test.ts tests/design-system.test.ts`.
2. **Thành phần mới:** thêm lớp vào `app.css` (cuối phần liên quan), chỉ dùng token, kiểm ở cả ba giao diện. Đừng thêm tệp CSS mới cho ứng dụng.
3. **Cỡ chữ mới:** chọn bậc có sẵn. Cần bậc mới thì thêm token, không gõ số.
4. **Trước khi sửa lớn:** chụp ảnh và so kiểu hiển thị từng phần tử trước và sau (cách đã dùng ở bản 1.8.1: đăng nhập, duyệt mọi trang ở ba giao diện, dump `getComputedStyle`, so hai lần).

## Giới hạn đã biết

- Trang giới thiệu dùng `marketing.css` riêng, nhiều màu cố định, chưa có giao diện tối.
- Hai khối màu của `system` lặp lại bộ màu tối và tương phản (test giữ khớp, nhưng vẫn là hai nơi cần sửa).
- Quy tắc CSS ở `app.css` vẫn xếp lớp bằng độ ưu tiên selector ở vài chỗ (ví dụ `.nav a[aria-current=page]` và `.side .nav a[aria-current=page]`), chưa gộp hết.
- Khoảng cách lẻ chưa có token (xem phần trên).
- Hai kiểu ô nhập cùng tồn tại: `.input` (ứng dụng) và `.ws-input` (form khách đăng ký ở trang giới thiệu).
