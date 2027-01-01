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
  const table = buildRoleTable(defs.length ? defs : DEFAULT_ROLES);
  cache = { table, at: Date.now() };
  return table;
}


export interface AuthContext {
  conv: any;
  role: string;
  permissions: Set<string>;
  can: (permission: PermissionCode) => boolean;
  outranks: (targetId: string) => boolean;
  roleOf: (userId: string) => string | null;
}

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
