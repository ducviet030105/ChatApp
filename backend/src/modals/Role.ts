import { Schema, model } from "mongoose";

// Bảng Roles + RolePermissions (mục 3.1). Trong MongoDB, quan hệ nhiều-nhiều
// Role <-> Permission được nhúng thành mảng `permissions` (mã quyền) ngay trong Role.
// `parent` = role cha để kế thừa quyền (Hierarchical RBAC, mục 6.1).
// Sửa document này trong DB là đổi quyền được ngay, KHÔNG cần sửa code / build lại (mục 4.4).
const RoleSchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  description: { type: String, default: "" },
  parent: { type: String, default: null },
  permissions: [{ type: String }],
});

export default model("Role", RoleSchema);
