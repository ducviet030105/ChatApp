export class ForbiddenError extends Error {
  readonly code = "FORBIDDEN";
  constructor(message = "Bạn không có quyền thực hiện thao tác này") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends Error {
  readonly code = "NOT_FOUND";
  constructor(message = "Không tìm thấy") {
    super(message);
    this.name = "NotFoundError";
  }
}
