import { DomainError } from "../errors";
import type { ApprovalPolicy } from "../types";
import { assertCan, audit, type Ctx } from "./context";

/** Chính sách duyệt áp dụng cho toàn công ty, không đặt riêng từng kho. */
export function updatePolicy(ctx: Ctx, input: ApprovalPolicy): ApprovalPolicy {
  assertCan(ctx, "settings.manage");
  if (!Number.isInteger(input.poThreshold) || input.poThreshold < 0) throw new DomainError("Ngưỡng duyệt phải là số nguyên không âm.");
  if (!Number.isInteger(input.expiryWarnDays) || input.expiryWarnDays < 1 || input.expiryWarnDays > 365) {
    throw new DomainError("Số ngày cảnh báo hết hạn phải từ 1 đến 365.");
  }
  ctx.db.company.policy = { ...input };
  audit(ctx, "policy.update", "Chính sách duyệt", "Đổi chính sách duyệt, áp dụng toàn công ty");
  return ctx.db.company.policy;
}
