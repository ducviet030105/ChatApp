import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRoleTable,
  effectivePermissions,
  resolveConversationRole,
  roleRank,
} from "./rbacCore.js";
import { DEFAULT_ROLES, PERMISSIONS } from "./permissions.js";

const table = buildRoleTable(DEFAULT_ROLES);
const can = (role: string, p: string) => effectivePermissions(table, role).has(p);

// Nhóm: leader=L, admin=A, member=M, người ngoài=X
const group = {
  type: "group" as const,
  participants: ["L", "A", "M"],
  createdBy: "L",
  admins: ["A"],
};
const direct = { type: "direct" as const, participants: ["L", "M"], createdBy: "L", admins: [] };

test("xác định role theo ngữ cảnh cuộc trò chuyện", () => {
  assert.equal(resolveConversationRole(group, "L"), "Leader");
  assert.equal(resolveConversationRole(group, "A"), "Admin");
  assert.equal(resolveConversationRole(group, "M"), "Member");
  assert.equal(resolveConversationRole(group, "X"), null); // không phải thành viên
  // chat 1-1: người tạo KHÔNG phải Leader
  assert.equal(resolveConversationRole(direct, "L"), "Member");
});

test("Member: chat được nhưng không quản lý nhóm", () => {
  assert.ok(can("Member", PERMISSIONS.MESSAGE_SEND));
  assert.ok(can("Member", PERMISSIONS.MESSAGE_READ));
  assert.ok(can("Member", PERMISSIONS.GROUP_LEAVE));
  assert.ok(!can("Member", PERMISSIONS.MEMBER_ADD));
  assert.ok(!can("Member", PERMISSIONS.MEMBER_REMOVE));
  assert.ok(!can("Member", PERMISSIONS.MEMBER_SET_ADMIN));
});

test("Admin kế thừa Member, thêm quyền thêm/xoá thành viên, KHÔNG được phân quyền", () => {
  assert.ok(can("Admin", PERMISSIONS.MESSAGE_SEND)); // kế thừa
  assert.ok(can("Admin", PERMISSIONS.MEMBER_ADD));
  assert.ok(can("Admin", PERMISSIONS.MEMBER_REMOVE));
  assert.ok(!can("Admin", PERMISSIONS.MEMBER_SET_ADMIN));
});

test("Leader có toàn bộ quyền", () => {
  for (const p of Object.values(PERMISSIONS)) assert.ok(can("Leader", p), p);
});

test("người ngoài nhóm / role lạ không có quyền nào", () => {
  assert.equal(effectivePermissions(table, "Hacker").size, 0);
});

test("cấp bậc: Leader > Admin > Member, chặn xoá ngang cấp / cấp trên", () => {
  const r = (n: string | null) => roleRank(table, n);
  assert.ok(r("Leader") > r("Admin"));
  assert.ok(r("Admin") > r("Member"));
  assert.ok(r("Member") > r(null)); // người ngoài thấp nhất
  assert.ok(!(r("Admin") > r("Admin"))); // admin không xoá được admin
  assert.ok(!(r("Leader") > r("Leader")));
});

test("sửa quyền role trong DB có hiệu lực ngay (không cần đổi code)", () => {
  const custom = buildRoleTable([
    { name: "Member", parent: null, permissions: ["message.read"] }, // bỏ message.send
  ]);
  assert.ok(!effectivePermissions(custom, "Member").has("message.send"));
});

test("role cha trỏ vòng tròn không gây treo", () => {
  const loop = buildRoleTable([
    { name: "A", parent: "B", permissions: ["x"] },
    { name: "B", parent: "A", permissions: ["y"] },
  ]);
  assert.deepEqual([...effectivePermissions(loop, "A")].sort(), ["x", "y"]);
});
