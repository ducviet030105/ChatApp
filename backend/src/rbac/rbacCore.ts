/**
 * Lõi RBAC thuần (không phụ thuộc DB) -> dễ viết unit test.
 * Gồm: tính quyền hiệu lực có kế thừa role, xác định role của user trong 1 cuộc trò chuyện,
 * và so sánh cấp bậc.
 */

export interface RoleDef {
  name: string;
  parent: string | null;
  permissions: string[];
}

export type RoleTable = Map<string, RoleDef>;

export function buildRoleTable(roles: RoleDef[]): RoleTable {
  return new Map(roles.map((r) => [r.name, r]));
}

/** Chuỗi role từ thấp đến cao tính theo cha: [role, parent, grandparent...] (chống vòng lặp). */
function ancestry(table: RoleTable, roleName: string): RoleDef[] {
  const chain: RoleDef[] = [];
  const seen = new Set<string>();
  let cur = table.get(roleName);
  while (cur && !seen.has(cur.name)) {
    seen.add(cur.name);
    chain.push(cur);
    cur = cur.parent ? table.get(cur.parent) : undefined;
  }
  return chain;
}

/** Quyền hiệu lực = quyền của role + quyền của mọi role cha. */
export function effectivePermissions(
  table: RoleTable,
  roleName: string,
): Set<string> {
  const out = new Set<string>();
  for (const r of ancestry(table, roleName)) r.permissions.forEach((p) => out.add(p));
  return out;
}

/** Cấp bậc = số role cha mà nó kế thừa (Member 0, Admin 1, Leader 2). Role lạ = -1. */
export function roleRank(table: RoleTable, roleName: string | null): number {
  if (!roleName || !table.has(roleName)) return -1;
  return ancestry(table, roleName).length - 1;
}

export interface ConversationLike {
  type: "direct" | "group";
  participants: unknown[];
  createdBy?: unknown;
  admins?: unknown[];
}

const idOf = (v: any): string | undefined => (v?._id ?? v)?.toString();

/**
 * Xác định role của user TRONG cuộc trò chuyện (role theo ngữ cảnh, giống
 * "role theo tenant" ở mục 6.3). Không phải thành viên -> null (không có quyền gì).
 * Dữ liệu gán role chính là createdBy / admins / participants có sẵn, nên
 * không cần migrate dữ liệu.
 */
export function resolveConversationRole(
  conv: ConversationLike,
  userId: string,
): string | null {
  const isMember = (conv.participants || []).some((p) => idOf(p) === userId);
  if (!isMember) return null;
  if (conv.type === "group") {
    if (idOf(conv.createdBy) === userId) return "Leader";
    if ((conv.admins || []).some((a) => idOf(a) === userId)) return "Admin";
  }
  return "Member";
}
