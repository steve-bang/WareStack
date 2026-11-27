/** Lỗi nghiệp vụ: có thông điệp tiếng Việt hiển thị thẳng cho người dùng. */
export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code: "validation" | "forbidden" | "not_found" | "conflict" | "unauthorized" = "validation",
  ) {
    super(message);
    this.name = "DomainError";
  }
}
