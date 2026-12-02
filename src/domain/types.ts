/** Mô hình dữ liệu miền nghiệp vụ. Tiền: VND, số nguyên. Ngày: chuỗi ISO yyyy-mm-dd, thời điểm: ISO 8601. */

export type BaseRole = "owner" | "director" | "warehouse_manager" | "accountant" | "warehouse_staff";
/** 5 vai trò mặc định hoặc vai trò riêng do chủ tài khoản tạo (mã bắt đầu bằng r_). */
export type Role = BaseRole | `r_${string}`;

export interface CustomRole {
  id: Role;
  name: string;
  permissions: string[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  active: boolean;
  initials: string;
  /** Tăng mỗi khi đổi mật khẩu, làm mọi phiên đang đăng nhập hết hiệu lực. */
  pwv?: number;
  lastLoginAt?: string;
  /** Lần cuối bấm "Đánh dấu đã đọc" ở Trung tâm thông báo. */
  notifSeenAt?: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string;
}

export interface Category {
  id: string;
  name: string;
}

export type ProductStatus = "active" | "stopped";

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  /** Đơn vị chính (hiển thị tồn). */
  unit: string;
  /** Đơn vị nhỏ bên trong, nếu có. */
  subUnit: string | null;
  /** Số đơn vị nhỏ trong 1 đơn vị chính. */
  perUnit: number;
  barcode: string;
  minStock: number;
  trackExpiry: boolean;
  /** Giá vốn bình quân, chỉ người có quyền xem mới thấy. */
  cost: number;
  status: ProductStatus;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  taxCode: string;
  paymentTermDays: number;
}

export interface Customer {
  id: string;
  name: string;
  contact: string;
  phone: string;
  address: string;
}

/** Một dòng tồn theo lô và vị trí. */
export interface Lot {
  id: string;
  productId: string;
  lotNo: string;
  warehouseId: string;
  locationCode: string;
  expiry: string | null;
  onHand: number;
  reserved: number;
  qualityHold: boolean;
  receivedAt: string;
}

export type PoStatus = "draft" | "pending_approval" | "approved" | "sent" | "partial" | "complete" | "cancelled";

export interface PoLine {
  productId: string;
  qty: number;
  unitCost: number;
  receivedQty: number;
}

export interface PurchaseOrder {
  id: string;
  no: string;
  supplierId: string;
  warehouseId: string;
  status: PoStatus;
  expectedDate: string | null;
  lines: PoLine[];
  createdBy: string;
  createdAt: string;
  approvedBy: string | null;
  note: string;
}

export type ReceiptStatus = "draft" | "pending_approval" | "posted" | "rejected";

export interface ReceiptLine {
  productId: string;
  ordered: number;
  delivered: number;
  rejected: number;
  rejectReason: string;
  lotNo: string;
  expiry: string | null;
  locationCode: string;
}

export interface Receipt {
  id: string;
  no: string;
  poId: string | null;
  supplierId: string;
  warehouseId: string;
  status: ReceiptStatus;
  lines: ReceiptLine[];
  createdBy: string;
  createdAt: string;
  submittedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string;
  note: string;
}

export type SoStatus = "draft" | "confirmed" | "cancelled";

export interface SoLine {
  productId: string;
  qty: number;
}

export interface SalesOrder {
  id: string;
  no: string;
  customerId: string;
  warehouseId: string;
  status: SoStatus;
  dueDate: string;
  lines: SoLine[];
  createdBy: string;
  createdAt: string;
  issueId: string | null;
}

export type IssueStatus = "picking" | "packed" | "delivered" | "cancelled";

export interface Allocation {
  lotId: string;
  qty: number;
}

export interface IssueLine {
  productId: string;
  qty: number;
  allocations: Allocation[];
  /** Số lượng chưa giữ được vì thiếu hàng. */
  short: number;
  picked: number;
}

export interface Issue {
  id: string;
  no: string;
  soId: string | null;
  customerId: string;
  warehouseId: string;
  status: IssueStatus;
  dueDate: string;
  lines: IssueLine[];
  createdBy: string;
  createdAt: string;
  deliveredAt: string | null;
}

export type WhTransferStatus = "packing" | "in_transit" | "received" | "variance" | "closed" | "cancelled";

export interface WhTransferLine {
  lotId: string;
  productId: string;
  qty: number;
  /** Thực nhận tại kho đích (gồm cả phần hỏng, từ chối). */
  receivedQty?: number;
  rejectedQty?: number;
}

/** Phiếu chuyển hàng giữa hai kho. Hàng rời kho gửi là đang vận chuyển, chỉ vào tồn kho nhận sau khi nhận. */
export interface WhTransfer {
  id: string;
  no: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  status: WhTransferStatus;
  lines: WhTransferLine[];
  expectedAt: string | null;
  note: string;
  vehicle?: string;
  driver?: string;
  createdBy: string;
  createdAt: string;
  sentBy?: string;
  sentAt?: string;
  receivedBy?: string;
  receivedAt?: string;
  closeNote?: string;
  closedBy?: string;
  closedAt?: string;
}

/** Bàn giao ca: ghi chú của người cuối ca kèm ảnh chụp tình hình kho, người ca sau xác nhận đã nhận. */
export interface Handover {
  id: string;
  no: string;
  warehouseId: string;
  fromUserId: string;
  createdAt: string;
  note: string;
  snapshot: { openIssues: number; lateIssues: number; pendingApprovals: number; inTransit: number; holds: number; expired: number };
  ackBy?: string;
  ackAt?: string;
}

/** Cấu hình một dãy kệ: số kệ, số tầng và sức chứa mỗi vị trí (tính theo đơn vị tồn). */
export interface RowSpec {
  id: string;
  warehouseId: string;
  row: string;
  shelves: number;
  levels: number;
  slotCapacity: number;
}

export type MovementType = "receipt" | "issue" | "dispose" | "adjust" | "opening" | "transfer_in" | "transfer_out" | "return";

export interface Movement {
  id: string;
  at: string;
  type: MovementType;
  productId: string;
  lotId: string;
  /** Dương: nhập, âm: xuất. */
  qty: number;
  refNo: string;
  userId: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  userId: string;
  action: string;
  ref: string;
  detail: string;
}

export interface ApprovalPolicy {
  /** Đơn mua trên ngưỡng này cần Giám đốc duyệt. */
  poThreshold: number;
  poApprovalEnabled: boolean;
  receiptApprovalEnabled: boolean;
  /** Cảnh báo lô sắp hết hạn trước bao nhiêu ngày. */
  expiryWarnDays: number;
}

export interface Company {
  id: string;
  name: string;
  policy: ApprovalPolicy;
}

export interface CountLine {
  lotId: string;
  /** Số hệ thống tại thời điểm tạo phiếu. */
  expected: number;
  counted: number | null;
}

export type CountStatus = "counting" | "pending_approval" | "posted" | "cancelled";

export interface StockCount {
  id: string;
  no: string;
  warehouseId: string;
  status: CountStatus;
  lines: CountLine[];
  createdBy: string;
  createdAt: string;
  submittedBy?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export type WaveStatus = "picking" | "done" | "cancelled";

/** Đợt soạn hàng: gom nhiều phiếu xuất cùng kho thành một lượt đi lấy hàng. */
export interface PickWave {
  id: string;
  no: string;
  warehouseId: string;
  status: WaveStatus;
  issueIds: string[];
  /** Các lô đã lấy xong. */
  picked: string[];
  createdBy: string;
  createdAt: string;
  doneAt?: string;
}

export type ReturnStatus = "pending_approval" | "posted" | "rejected";

export interface ReturnLine {
  lotId: string;
  productId: string;
  qty: number;
  /** good: nhập lại tồn bán được. damaged: vào kho với trạng thái tạm giữ chất lượng. */
  condition: "good" | "damaged";
}

/** Phiếu khách trả hàng, lập từ một phiếu xuất đã giao. */
export interface CustomerReturn {
  id: string;
  no: string;
  issueId: string;
  customerId: string;
  warehouseId: string;
  status: ReturnStatus;
  lines: ReturnLine[];
  reason: string;
  createdBy: string;
  createdAt: string;
  decidedBy?: string;
  decidedAt?: string;
  rejectReason?: string;
}

/** Kỳ kế toán theo tháng. Kỳ đã khóa thì không ghi thêm biến động kho. */
export interface Period {
  key: string;
  status: "open" | "locked";
  lockedBy?: string;
  lockedAt?: string;
  /** Lý do của lần mở khóa gần nhất. */
  reopenReason?: string;
}

export type TripStatus = "loading" | "on_road" | "completed" | "cancelled";

export interface TripStop {
  issueId: string;
  /** Mã kiện, mỗi dòng hàng của phiếu xuất là một kiện. */
  packages: string[];
  loaded: string[];
  outcome: "pending" | "delivered" | "failed";
  receiver?: string;
  failReason?: string;
}

/** Chuyến giao hàng: gom các phiếu xuất đã đóng gói lên một xe. */
export interface Trip {
  id: string;
  no: string;
  warehouseId: string;
  driver: string;
  vehicle: string;
  status: TripStatus;
  stops: TripStop[];
  createdBy: string;
  createdAt: string;
  departedAt?: string;
  completedAt?: string;
}

export interface Lead {
  id: string;
  at: string;
  business: string;
  name?: string;
  email: string;
  phone: string;
  warehouses: string;
  note?: string;
  source: string;
  status: "new" | "contacted" | "closed";
}

export type RecallStatus = "open" | "closed";

/** Thông báo thu hồi gửi cho một khách đã nhận hàng của lô. */
export interface RecallNotice {
  customerId: string;
  /** Số lượng khách còn giữ tại thời điểm mở đợt (đã trừ hàng khách trả trước đó). */
  delivered: number;
  issueNos: string[];
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  /** Đã nhận lại vào kho qua đợt thu hồi này. */
  returned: number;
  note: string;
}

/** Đợt thu hồi một lô hàng (sản phẩm và số lô). */
export interface Recall {
  id: string;
  no: string;
  productId: string;
  lotNo: string;
  reason: string;
  status: RecallStatus;
  notices: RecallNotice[];
  createdBy: string;
  createdAt: string;
  closedBy?: string;
  closedAt?: string;
  closeNote?: string;
}

export interface Db {
  schemaVersion: number;
  company: Company;
  users: User[];
  warehouses: Warehouse[];
  categories: Category[];
  products: Product[];
  suppliers: Supplier[];
  customers: Customer[];
  lots: Lot[];
  purchaseOrders: PurchaseOrder[];
  receipts: Receipt[];
  salesOrders: SalesOrder[];
  issues: Issue[];
  movements: Movement[];
  audit: AuditEntry[];
  /** Bộ đếm số chứng từ theo tiền tố + năm. */
  counters: Record<string, number>;
  leads: Lead[];
  counts: StockCount[];
  waves: PickWave[];
  returns: CustomerReturn[];
  trips: Trip[];
  periods: Period[];
  whTransfers: WhTransfer[];
  handovers: Handover[];
  layouts: RowSpec[];
  roles: CustomRole[];
  recalls: Recall[];
}
