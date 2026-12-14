/**
 * Danh mục Permission (quy ước "tainguyen.hanhdong" theo tài liệu RBAC, mục 3.3).
 * Đây là NGUỒN DUY NHẤT của các mã quyền: code không được gõ chuỗi quyền rải rác.
 */
export const PERMISSIONS = {
  CONVERSATION_VIEW: "conversation.view",
  MESSAGE_READ: "message.read",
  MESSAGE_SEND: "message.send",
  MESSAGE_DELETE_OWN: "message.delete_own",
  MEMBER_ADD: "member.add",
  MEMBER_REMOVE: "member.remove",
  MEMBER_SET_ADMIN: "member.set_admin",
  GROUP_LEAVE: "group.leave",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DESCRIPTIONS: Record<PermissionCode, string> = {
  "conversation.view": "Xem thông tin cuộc trò chuyện / nhóm",
  "message.read": "Đọc tin nhắn trong cuộc trò chuyện",
  "message.send": "Gửi tin nhắn",
  "message.delete_own": "Thu hồi tin nhắn của chính mình",
  "member.add": "Thêm thành viên vào nhóm",
  "member.remove": "Xoá thành viên khỏi nhóm (chỉ người có cấp thấp hơn)",
  "member.set_admin": "Cấp / thu hồi quyền phó nhóm (admin)",
  "group.leave": "Rời nhóm",
};

export const ROLE_NAMES = {
  MEMBER: "Member",
  ADMIN: "Admin",
  LEADER: "Leader",
} as const;

export type RoleName = (typeof ROLE_NAMES)[keyof typeof ROLE_NAMES];

export interface RoleSeed {
  name: string;
  description: string;
  /** Role cha: kế thừa toàn bộ quyền (Hierarchical RBAC, mục 6.1) */
  parent: string | null;
  /** Quyền gán TRỰC TIẾP cho role (chưa tính quyền kế thừa) */
  permissions: PermissionCode[];
}

/** Role mặc định. Leader -> Admin -> Member (kế thừa dần). */
export const DEFAULT_ROLES: RoleSeed[] = [
  {
    name: ROLE_NAMES.MEMBER,
    description: "Thành viên: chat bình thường",
    parent: null,
    permissions: [
      PERMISSIONS.CONVERSATION_VIEW,
      PERMISSIONS.MESSAGE_READ,
      PERMISSIONS.MESSAGE_SEND,
      PERMISSIONS.MESSAGE_DELETE_OWN,
      PERMISSIONS.GROUP_LEAVE,
    ],
  },
  {
    name: ROLE_NAMES.ADMIN,
    description: "Phó nhóm: thêm / xoá thành viên",
    parent: ROLE_NAMES.MEMBER,
    permissions: [PERMISSIONS.MEMBER_ADD, PERMISSIONS.MEMBER_REMOVE],
  },
  {
    name: ROLE_NAMES.LEADER,
    description: "Trưởng nhóm: toàn quyền, được phân quyền admin",
    parent: ROLE_NAMES.ADMIN,
    permissions: [PERMISSIONS.MEMBER_SET_ADMIN],
  },
];
