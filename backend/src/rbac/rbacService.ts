import { Types } from "mongoose";
import Conversation from "../modals/Conversation.js";
import Permission from "../modals/Permission.js";
import Role from "../modals/Role.js";
import {
  DEFAULT_ROLES,
  PERMISSION_DESCRIPTIONS,
  type PermissionCode,
} from "./permissions.js";
import {
  buildRoleTable,
  effectivePermissions,
  resolveConversationRole,
  roleRank,
  type RoleDef,
  type RoleTable,
} from "./rbacCore.js";
import { ForbiddenError, NotFoundError } from "./errors.js";

/* ----------------------------- Seed dữ liệu ----------------------------- */

/**
 * Seed Permission + Role mặc định (mục 5.2), idempotent -> gọi mỗi lần khởi động server.
 * - Permission: upsert theo code.
 * - Role: chỉ tạo khi CHƯA có ($setOnInsert) để không ghi đè phần quyền đã chỉnh trong DB.
 */
export async function seedRbac(): Promise<void> {
  await Permission.bulkWrite(
    Object.entries(PERMISSION_DESCRIPTIONS).map(([code, description]) => ({
      updateOne: {
        filter: { code },
        update: { $set: { description } },
        upsert: true,
      },
    })),
  );
  await Role.bulkWrite(
    DEFAULT_ROLES.map((r) => ({
      updateOne: {
        filter: { name: r.name },
        update: {
          $setOnInsert: {
            description: r.description,
            parent: r.parent,
            permissions: r.permissions,
          },
        },
        upsert: true,
      },
    })),
  );
  invalidateRbacCache();
}

/* ------------------------------- Cache role ------------------------------ */

const CACHE_TTL_MS = 30_000;
let cache: { table: RoleTable; at: number } | null = null;

export function invalidateRbacCache() {
  cache = null;
}

async function getRoleTable(): Promise<RoleTable> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.table;
  const roles = await Role.find().lean();
  const defs: RoleDef[] = roles.map((r: any) => ({
    name: r.name,
    parent: r.parent ?? null,
    permissions: r.permissions ?? [],
  }));
  // DB trống (chưa seed) -> dùng mặc định trong code để không khoá toàn bộ hệ thống.
  const table = buildRoleTable(defs.length ? defs : DEFAULT_ROLES);
  cache = { table, at: Date.now() };
  return table;
}

/* ------------------------------ API kiểm quyền --------------------------- */

export interface AuthContext {
  /** Cuộc trò chuyện đã nạp (lean) */
  conv: any;
  /** Role của user trong cuộc trò chuyện này */
  role: string;
  permissions: Set<string>;
  can: (permission: PermissionCode) => boolean;
  /** Role của actor có CAO HƠN role của user `targetId` trong cùng cuộc trò chuyện không */
  outranks: (targetId: string) => boolean;
  roleOf: (userId: string) => string | null;
}

/**
 * "Policy handler" của hệ thống: nạp cuộc trò chuyện, xác định role của user,
 * và (nếu truyền `permission`) bắt buộc role đó có quyền tương ứng.
 * Ném ForbiddenError / NotFoundError nếu không đạt. Luôn kiểm ở SERVER.
 */
export async function authorizeConversation(
  conversationId: string,
  userId: string,
  permission?: PermissionCode,
): Promise<AuthContext> {
  if (!conversationId || !Types.ObjectId.isValid(conversationId)) {
    throw new NotFoundError("Conversation not found");
  }
  const conv: any = await Conversation.findById(conversationId).lean();
  if (!conv) throw new NotFoundError("Conversation not found");

  const table = await getRoleTable();
  const role = resolveConversationRole(conv, userId);
  if (!role) throw new ForbiddenError("Not a participant");

  const permissions = effectivePermissions(table, role);
  if (permission && !permissions.has(permission)) {
    throw new ForbiddenError(`Missing permission: ${permission}`);
  }

  const roleOf = (uid: string) => resolveConversationRole(conv, uid);
  return {
    conv,
    role,
    permissions,
    can: (p) => permissions.has(p),
    roleOf,
    outranks: (targetId) =>
      roleRank(table, role) > roleRank(table, roleOf(targetId)),
  };
}
