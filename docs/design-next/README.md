# Thiết kế giai đoạn 1: tuân thủ và tích hợp

5 bảng mới trong `design/`, dựng theo kết quả đánh giá thiết kế ngày 29/11/2026. Dữ liệu trong bảng là dữ liệu mẫu.

| Bảng | Mục đích |
| --- | --- |
| Traceability | Truy xuất lô: nguồn gốc, lô, khách đã nhận |
| Recall | Đợt thu hồi: tiến độ theo khách, nhật ký, việc tiếp theo |
| Marketplaces | Kết nối Shopee, TikTok Shop, Lazada, ghép mã sản phẩm |
| Carriers | Hãng vận chuyển, vận đơn, đối soát COD |
| AccountingExport | Xuất bút toán sang phần mềm kế toán |

Cách kết nối với từng sàn, hãng và hệ thống truy xuất của nhà nước cần xác nhận khi triển khai.

## Đợt 2 (02/12/2026)

| Bảng | Mục đích |
| --- | --- |
| MobileTrace | Truy xuất lô khi quét tem tại kho |
| MobileRecall | Nhận lại hàng thu hồi, ghi số lượng và lý do |
| Forecast | Dự báo, đề xuất đặt hàng, phân loại ABC, tồn chết |
| ApiWebhooks | Khóa API và webhook cho phần mềm khác |
| AiDocs | AI đọc chứng từ nhà cung cấp, người dùng kiểm tra trước khi lưu |

## Đợt 3: mở rộng theo ngành

| Bảng | Mục đích |
| --- | --- |
| Serial | Tra serial: nguồn nhập, khách mua, bảo hành |
| Portal | Cổng nhà cung cấp: xác nhận đơn, hẹn giao, nộp chứng từ |
| Entities | Nhiều pháp nhân và đăng nhập một lần (SSO) |
| ThreePL | Kho nhiều chủ hàng: tồn và phí dịch vụ tách riêng |

## Đợt 4: hoàn thiện

| Bảng | Mục đích |
| --- | --- |
| ScheduledReports | Báo cáo tự gửi qua email, bộ lọc đã lưu |
| StatesIntegrations | Trạng thái rỗng, đang tải và lỗi của các màn kết nối |
| MarketplaceConnect | Các bước kết nối gian hàng sàn lần đầu |
| MobileSerial | Tra serial và bảo hành trên điện thoại |

## Đợt 5: bản in

| Bảng | Mục đích |
| --- | --- |
| PrintTrace | Hồ sơ truy xuất lô: nguồn gốc và khách đã nhận |
| PrintRecall | Biên bản thu hồi, khách ký xác nhận |
| PrintQuarantine | Tem dán hàng thu hồi ở khu biệt trữ |

## Đợt 6: nối vào menu và tổng quan

- Menu bên trái của 168 bảng có thêm "Truy xuất và thu hồi" và "Dự báo và đặt hàng".
- Màn Tổng quan có việc "Thu hồi" ở đầu danh sách cần xử lý (ảnh: Main-moi.png).
