import { Schema, model } from "mongoose";

// Bảng Permissions (tài liệu RBAC mục 3.1): danh mục quyền, mã dạng "tainguyen.hanhdong".
const PermissionSchema = new Schema({
  code: { type: String, required: true, unique: true, trim: true },
  description: { type: String, default: "" },
});

export default model("Permission", PermissionSchema);
