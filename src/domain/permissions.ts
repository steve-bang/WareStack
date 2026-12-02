import type { BaseRole, CustomRole, Role } from "./types";

export type Permission =
  | "inventory.view"
  | "cost.view"
  | "cost.edit"
  | "catalog.manage"
  | "partner.manage"
  | "po.create"
  | "po.approve"
  | "receipt.create"
  | "receipt.approve"
  | "issue.create"
  | "issue.process"
  | "stock.dispose"
  | "settings.manage"
  | "audit.view"
  | "report.view"
  | "lead.view"
  | "stock.transfer"
  | "stock.import"
  | "count.create"
  | "count.approve"
  | "return.create"
  | "return.approve"
  | "period.lock"
  | "layout.manage"
  | "recall.manage";

const ALL: Permission[] = [
  "inventory.view", "cost.view", "cost.edit", "catalog.manage", "partner.manage", "po.create", "po.approve",
  "receipt.create", "receipt.approve", "issue.create", "issue.process", "stock.dispose", "settings.manage",
  "audit.view", "report.view", "lead.view",
  "stock.transfer", "stock.import", "count.create", "count.approve",
  "return.create", "return.approve", "period.lock", "layout.manage", "recall.manage",
];

/** Ma trận quyền theo 5 vai trò mặc định (khớp màn Phân quyền theo vai trò). */
export const ROLE_PERMISSIONS: Record<BaseRole, ReadonlySet<Permission>> = {
  owner: new Set(ALL),
  director: new Set<Permission>(["inventory.view", "cost.view", "po.approve", "report.view", "audit.view", "count.approve"]),
  warehouse_manager: new Set<Permission>([
    "inventory.view", "catalog.manage", "partner.manage", "po.create", "receipt.create", "receipt.approve",
    "issue.create", "issue.process", "stock.dispose", "audit.view", "report.view",
    "stock.transfer", "stock.import", "count.create", "count.approve", "return.create", "return.approve", "layout.manage", "recall.manage",
  ]),
  accountant: new Set<Permission>(["inventory.view", "cost.view", "cost.edit", "catalog.manage", "partner.manage", "report.view", "audit.view", "return.approve", "period.lock"]),
  warehouse_staff: new Set<Permission>(["inventory.view", "receipt.create", "issue.process", "count.create", "return.create"]),
};

export const ROLE_LABEL: Record<BaseRole, string> = {
  owner: "Chủ tài khoản",
  director: "Giám đốc",
  warehouse_manager: "Quản lý kho",
  accountant: "Kế toán",
  warehouse_staff: "Nhân viên kho",
};

export const ALL_PERMISSIONS: readonly Permission[] = ALL;
/** Quyền chỉ chủ tài khoản có, không gán được cho vai trò riêng. */
export const OWNER_ONLY: readonly Permission[] = ["settings.manage"];

// Vai trò riêng được nạp từ dữ liệu ở đầu mỗi request (xem setCustomRoles), vì can() chỉ nhận mã vai trò.
let customRoles = new Map<string, CustomRole>();
export function setCustomRoles(list: readonly CustomRole[]): void {
  customRoles = new Map(list.map((r) => [r.id, r]));
}

export const isBaseRole = (role: string): role is BaseRole => role in ROLE_PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  if (isBaseRole(role)) return ROLE_PERMISSIONS[role].has(permission);
  return customRoles.get(role)?.permissions.includes(permission) ?? false;
}

export function roleLabel(role: Role): string {
  return isBaseRole(role) ? ROLE_LABEL[role] : customRoles.get(role)?.name ?? "Vai trò đã xóa";
}

export const BASE_ROLES = Object.keys(ROLE_LABEL) as BaseRole[];
