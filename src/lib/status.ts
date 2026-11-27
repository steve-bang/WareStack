import type { Tone } from "@/components/ui/badge";
import type { IssueStatus, PoStatus, ReceiptStatus, SoStatus } from "@/domain/types";

export const PO_STATUS: Record<PoStatus, { label: string; tone: Tone }> = {
  draft: { label: "Nháp", tone: "neutral" },
  pending_approval: { label: "Chờ giám đốc duyệt", tone: "warning" },
  approved: { label: "Đã duyệt, chưa gửi", tone: "warning" },
  sent: { label: "Đã duyệt, chờ hàng", tone: "info" },
  partial: { label: "Đã nhận một phần", tone: "info" },
  complete: { label: "Đã nhập đủ", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};

export const RECEIPT_STATUS: Record<ReceiptStatus, { label: string; tone: Tone }> = {
  draft: { label: "Nháp", tone: "neutral" },
  pending_approval: { label: "Chờ duyệt", tone: "info" },
  posted: { label: "Đã nhập kho", tone: "success" },
  rejected: { label: "Bị trả lại", tone: "danger" },
};

export const ISSUE_STATUS: Record<IssueStatus, { label: string; tone: Tone }> = {
  picking: { label: "Đang soạn", tone: "info" },
  packed: { label: "Đã đóng gói, chờ giao", tone: "info" },
  delivered: { label: "Đã giao", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};

export const SO_STATUS: Record<SoStatus, { label: string; tone: Tone }> = {
  draft: { label: "Nháp", tone: "neutral" },
  confirmed: { label: "Đã xác nhận", tone: "info" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};

import type { CountStatus, WaveStatus } from "@/domain/types";

export const COUNT_STATUS: Record<CountStatus, { label: string; tone: Tone }> = {
  counting: { label: "Đang đếm", tone: "info" },
  pending_approval: { label: "Chờ duyệt", tone: "warning" },
  posted: { label: "Đã điều chỉnh tồn", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};

export const WAVE_STATUS: Record<WaveStatus, { label: string; tone: Tone }> = {
  picking: { label: "Đang soạn", tone: "info" },
  done: { label: "Đã soạn xong", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};

import type { ReturnStatus } from "@/domain/types";

export const RETURN_STATUS: Record<ReturnStatus, { label: string; tone: Tone }> = {
  pending_approval: { label: "Chờ duyệt", tone: "warning" },
  posted: { label: "Đã nhập lại tồn", tone: "success" },
  rejected: { label: "Bị từ chối", tone: "danger" },
};

import type { TripStatus } from "@/domain/types";

export const TRIP_STATUS: Record<TripStatus, { label: string; tone: Tone }> = {
  loading: { label: "Đang lên xe", tone: "info" },
  on_road: { label: "Đang giao", tone: "warning" },
  completed: { label: "Đã đóng chuyến", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};

import type { WhTransferStatus } from "@/domain/types";

export const WH_TRANSFER_STATUS: Record<WhTransferStatus, { label: string; tone: Tone }> = {
  packing: { label: "Đang đóng hàng", tone: "info" },
  in_transit: { label: "Đang vận chuyển", tone: "info" },
  received: { label: "Đã nhận đủ", tone: "success" },
  variance: { label: "Nhận lệch", tone: "warning" },
  closed: { label: "Hoàn tất", tone: "neutral" },
  cancelled: { label: "Đã hủy", tone: "danger" },
};
