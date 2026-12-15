import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Conversation from "../../src/modals/Conversation.js";
import Message from "../../src/modals/Message.js";
import { createDirect, createGroup, createMessage, createUser, makeFriends } from "../setup/factories.js";
import { emitAwait, startSocketServer, waitFor, type SocketTestServer } from "../setup/socketServer.js";

let server: SocketTestServer;
beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(async () => {
  await server.close();
});

const ids = (arr: any[]) => arr.map((x) => x.toString()).sort();
const reload = (id: any) => Conversation.findById(id).lean<any>();

/** Mỗi test tự tạo: leader + admin + 2 member + 1 người ngoài (Arrange độc lập) */
async function arrangeGroup() {
  const [leader, admin, m1, m2, outsider, admin2] = await Promise.all(
    ["Leader", "Admin", "Member1", "Member2", "Outsider", "Admin2"].map((name) => createUser({ name })),
  );
  const group = await createGroup({ leader, admins: [admin, admin2], members: [m1, m2] });
  return { leader, admin, admin2, m1, m2, outsider, group, gid: group._id.toString() };
}

describe("getConversationInfo", () => {
  it("GetConversationInfo_ThanhVien_TraVeLeaderAdminsVaParticipants", async () => {
    // Arrange
    const s = await arrangeGroup();
    const c = await server.connect(s.m1);

    // Act
    const res = await emitAwait(c, "getConversationInfo", { conversationId: s.gid });

    // Assert
    expect(res.data).toMatchObject({ id: s.gid, type: "group", createdBy: s.leader.id });
    expect(ids(res.data.admins)).toEqual(ids([s.admin.id, s.admin2.id]));
    expect(res.data.participants).toHaveLength(5);
  });

  it("GetConversationInfo_CoTinNhanAttachment_ChiTraVeCacFileAnh", async () => {
    const s = await arrangeGroup();
    await createMessage(s.gid, s.m1, "ảnh 1", { attachment: "http://img/a.PNG" });
    await createMessage(s.gid, s.m1, "file", { attachment: "http://cdn/doc.pdf" });
    await createMessage(s.gid, s.m1, "ảnh 2", { attachment: "http://img/b.jpg?x=1" });
    await createMessage(s.gid, s.m1, "chỉ chữ");
    const c = await server.connect(s.m1);

    const res = await emitAwait(c, "getConversationInfo", { conversationId: s.gid });

    expect(res.data.images.map((i: any) => i.url).sort()).toEqual(["http://img/a.PNG", "http://img/b.jpg?x=1"]);
  });

  it("GetConversationInfo_NguoiNgoaiNhom_BiTuChoi", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.outsider);
    const res = await emitAwait(c, "getConversationInfo", { conversationId: s.gid });
    expect(res).toMatchObject({ success: false, message: "Không thể tải thông tin" });
  });
});

describe("removeMember – ma trận phân quyền", () => {
  // [người thực hiện, mục tiêu, kỳ vọng được phép?]
  it.each([
    ["leader", "m1", true],
    ["leader", "admin", true],
    ["admin", "m1", true],
    ["admin", "leader", false],
    ["admin", "admin2", false],
    ["m1", "m2", false],
    ["m1", "admin", false],
    ["m1", "leader", false],
  ])("RemoveMember_%sXoa%s_DuocPhep=%s", async (actor, target, allowed) => {
    // Arrange
    const s: any = await arrangeGroup();
    const before = await reload(s.gid);
    const c = await server.connect(s[actor]);

    // Act
    const res = await emitAwait(c, "removeMember", { conversationId: s.gid, userId: s[target].id });

    // Assert
    const after = await reload(s.gid);
    if (allowed) {
      expect(res.success).toBe(true);
      expect(after.participants.map(String)).not.toContain(s[target].id);
      expect(after.admins.map(String)).not.toContain(s[target].id);
    } else {
      expect(res).toMatchObject({ success: false, message: "Bạn không có quyền thực hiện thao tác này" });
      expect(ids(after.participants)).toEqual(ids(before.participants));
      expect(ids(after.admins)).toEqual(ids(before.admins));
    }
  });

  it("RemoveMember_TuXoaChinhMinh_BiTuChoiPhaiDungLeaveGroup", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.m1);
    const res = await emitAwait(c, "removeMember", { conversationId: s.gid, userId: s.m1.id });
    expect(res.success).toBe(false);
  });

  it("RemoveMember_NguoiNgoaiNhom_BiTuChoi", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.outsider);
    const res = await emitAwait(c, "removeMember", { conversationId: s.gid, userId: s.m1.id });
    expect(res.success).toBe(false);
  });

  it("RemoveMember_ChatDirect_BiTuChoi", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const direct = await createDirect(a, b);
    const c = await server.connect(a);
    const res = await emitAwait(c, "removeMember", { conversationId: direct._id.toString(), userId: b.id });
    expect(res.success).toBe(false);
  });
});

describe("setAdmin", () => {
  it("SetAdmin_LeaderThangMemberLenAdmin_MemberVaoDanhSachAdmins", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.leader);

    const res = await emitAwait(c, "setAdmin", { conversationId: s.gid, userId: s.m1.id, isAdmin: true });

    expect(res.success).toBe(true);
    expect((await reload(s.gid)).admins.map(String)).toContain(s.m1.id);
  });

  it("SetAdmin_LeaderHaAdminXuongMember_RaKhoiDanhSachAdmins", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.leader);

    const res = await emitAwait(c, "setAdmin", { conversationId: s.gid, userId: s.admin.id, isAdmin: false });

    expect(res.success).toBe(true);
    expect((await reload(s.gid)).admins.map(String)).not.toContain(s.admin.id);
  });

  it("SetAdmin_ThangHaiLanCungNguoi_KhongBiTrungTrongDanhSach", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.leader);
    await emitAwait(c, "setAdmin", { conversationId: s.gid, userId: s.m1.id, isAdmin: true });

    await emitAwait(c, "setAdmin", { conversationId: s.gid, userId: s.m1.id, isAdmin: true });

    const admins = (await reload(s.gid)).admins.map(String);
    expect(admins.filter((x: string) => x === s.m1.id)).toHaveLength(1);
  });

  it("SetAdmin_DoiQuyen_ThanhVienKhacNhanConversationUpdated", async () => {
    const s = await arrangeGroup();
    const [cl, c2] = [await server.connect(s.leader), await server.connect(s.m2)];
    const updated = waitFor(c2, "conversationUpdated");

    await emitAwait(cl, "setAdmin", { conversationId: s.gid, userId: s.m1.id, isAdmin: true });

    expect((await updated).data.conversationId).toBe(s.gid);
  });

  it.each(["admin", "m1"])("SetAdmin_%sPhanQuyen_BiTuChoiChiLeaderDuocPhep", async (actor) => {
    // Arrange
    const s: any = await arrangeGroup();
    const c = await server.connect(s[actor]);

    // Act
    const res = await emitAwait(c, "setAdmin", { conversationId: s.gid, userId: s.m2.id, isAdmin: true });

    // Assert
    expect(res).toMatchObject({ success: false, message: "Chỉ trưởng nhóm mới có quyền phân quyền" });
    expect((await reload(s.gid)).admins.map(String)).not.toContain(s.m2.id);
  });

  it("SetAdmin_DoiQuyenCuaLeader_BiTuChoi", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.leader);
    const res = await emitAwait(c, "setAdmin", { conversationId: s.gid, userId: s.leader.id, isAdmin: false });
    expect(res.success).toBe(false);
  });

  it("SetAdmin_ThangNguoiNgoaiNhom_BiTuChoi", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.leader);
    const res = await emitAwait(c, "setAdmin", { conversationId: s.gid, userId: s.outsider.id, isAdmin: true });
    expect(res.success).toBe(false);
  });
});

describe("leaveGroup", () => {
  it("LeaveGroup_MemberRoiNhom_BiGoKhoiParticipants", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.m1);

    const res = await emitAwait(c, "leaveGroup", { conversationId: s.gid });

    expect(res).toMatchObject({ success: true, data: { conversationId: s.gid } });
    expect((await reload(s.gid)).participants.map(String)).not.toContain(s.m1.id);
  });

  it("LeaveGroup_AdminRoiNhom_BiGoKhoiAdminsVaLeaderGiuNguyen", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.admin);

    await emitAwait(c, "leaveGroup", { conversationId: s.gid });

    const g = await reload(s.gid);
    expect(g.admins.map(String)).not.toContain(s.admin.id);
    expect(String(g.createdBy)).toBe(s.leader.id);
  });

  it("LeaveGroup_LeaderRoiCoAdmin_QuyenChuyenChoAdminDauTien", async () => {
    // Arrange
    const s = await arrangeGroup();
    const c = await server.connect(s.leader);

    // Act
    await emitAwait(c, "leaveGroup", { conversationId: s.gid });

    // Assert: leader mới là 1 trong các admin cũ và không còn nằm trong admins
    const g = await reload(s.gid);
    expect([s.admin.id, s.admin2.id]).toContain(String(g.createdBy));
    expect(g.admins.map(String)).not.toContain(String(g.createdBy));
    expect(g.participants.map(String)).not.toContain(s.leader.id);
  });

  it("LeaveGroup_LeaderRoiKhongCoAdmin_QuyenChuyenChoThanhVienDauTienConLai", async () => {
    const [leader, m1, m2] = [await createUser(), await createUser(), await createUser()];
    const group = await createGroup({ leader, members: [m1, m2] });
    const c = await server.connect(leader);

    await emitAwait(c, "leaveGroup", { conversationId: group._id.toString() });

    expect(String((await reload(group._id)).createdBy)).toBe(m1.id);
  });

  it("LeaveGroup_NguoiCuoiCungRoi_XoaNhomVaToanBoTinNhan", async () => {
    // Arrange
    const leader = await createUser();
    const group = await createGroup({ leader });
    await createMessage(group._id, leader, "tin 1");
    await createMessage(group._id, leader, "tin 2");
    const c = await server.connect(leader);

    // Act
    const res = await emitAwait(c, "leaveGroup", { conversationId: group._id.toString() });

    // Assert
    expect(res.success).toBe(true);
    expect(await Conversation.findById(group._id)).toBeNull();
    expect(await Message.countDocuments({ conversationId: group._id })).toBe(0);
  });

  it("LeaveGroup_NguoiNgoaiNhom_TraSuccessFalse", async () => {
    const s = await arrangeGroup();
    const c = await server.connect(s.outsider);
    const res = await emitAwait(c, "leaveGroup", { conversationId: s.gid });
    expect(res).toMatchObject({ success: false, message: "Không thể rời nhóm" });
  });

  it("LeaveGroup_ChatDirect_TraSuccessFalse", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const direct = await createDirect(a, b);
    const c = await server.connect(a);
    const res = await emitAwait(c, "leaveGroup", { conversationId: direct._id.toString() });
    expect(res.success).toBe(false);
  });

  it("LeaveGroup_MotNguoiRoi_ThanhVienConLaiNhanConversationUpdated", async () => {
    const s = await arrangeGroup();
    const [c1, c2] = [await server.connect(s.m1), await server.connect(s.m2)];
    const updated = waitFor(c2, "conversationUpdated");

    await emitAwait(c1, "leaveGroup", { conversationId: s.gid });

    expect((await updated).data.conversationId).toBe(s.gid);
  });
});

describe("addMembers", () => {
  it.each(["leader", "admin"])("AddMembers_%sThemBanBe_ThanhCongTraSoNguoiDaThem", async (actor) => {
    // Arrange
    const s: any = await arrangeGroup();
    const [f1, f2] = [await createUser(), await createUser()];
    await makeFriends(s[actor], f1); // chiều requester
    await makeFriends(f2, s[actor]); // chiều recipient
    const c = await server.connect(s[actor]);

    // Act
    const res = await emitAwait(c, "addMembers", { conversationId: s.gid, userIds: [f1.id, f2.id] });

    // Assert
    expect(res).toMatchObject({ success: true, data: { added: 2 } });
    expect((await reload(s.gid)).participants.map(String)).toEqual(expect.arrayContaining([f1.id, f2.id]));
  });

  it("AddMembers_MemberThuong_KhongCoQuyen", async () => {
    const s = await arrangeGroup();
    const f = await createUser();
    await makeFriends(s.m1, f);
    const c = await server.connect(s.m1);

    const res = await emitAwait(c, "addMembers", { conversationId: s.gid, userIds: [f.id] });

    expect(res).toMatchObject({ success: false, message: "Bạn không có quyền thêm thành viên" });
  });

  it("AddMembers_CoNguoiKhongPhaiBanBe_ThatBaiToanBoKhongAiDuocThem", async () => {
    // Arrange
    const s = await arrangeGroup();
    const [friend, stranger] = [await createUser(), await createUser()];
    await makeFriends(s.leader, friend);
    const c = await server.connect(s.leader);

    // Act
    const res = await emitAwait(c, "addMembers", { conversationId: s.gid, userIds: [friend.id, stranger.id] });

    // Assert
    expect(res).toMatchObject({ success: false, message: "Chỉ có thể thêm bạn bè vào nhóm" });
    expect((await reload(s.gid)).participants.map(String)).not.toContain(friend.id);
  });

  it.each([
    ["người đã trong nhóm", (s: any) => [s.m1.id]],
    ["danh sách rỗng", () => []],
  ])("AddMembers_%s_BaoKhongCoThanhVienMoi", async (_label, pick) => {
    const s = await arrangeGroup();
    const c = await server.connect(s.leader);
    const res = await emitAwait(c, "addMembers", { conversationId: s.gid, userIds: pick(s) });
    expect(res.message).toBe("Không có thành viên mới để thêm");
  });

  it("AddMembers_UserIdsTrungLap_ChiThemMotLan", async () => {
    const s = await arrangeGroup();
    const f = await createUser();
    await makeFriends(s.leader, f);
    const c = await server.connect(s.leader);

    const res = await emitAwait(c, "addMembers", { conversationId: s.gid, userIds: [f.id, f.id] });

    expect(res.data.added).toBe(1);
    expect((await reload(s.gid)).participants.map(String).filter((x: string) => x === f.id)).toHaveLength(1);
  });

  it("AddMembers_ChatDirect_BiTuChoiVaKhongThemAi", async () => {
    // Arrange: trong chat 1-1 cả hai đều là Member ⇒ RBAC từ chối (member.add) trước khi kiểm tra loại cuộc trò chuyện
    const [a, b, f] = [await createUser(), await createUser(), await createUser()];
    await makeFriends(a, f);
    const direct = await createDirect(a, b);
    const c = await server.connect(a);

    // Act
    const res = await emitAwait(c, "addMembers", { conversationId: direct._id.toString(), userIds: [f.id] });

    // Assert
    expect(res).toMatchObject({ success: false, message: "Bạn không có quyền thêm thành viên" });
    expect((await reload(direct._id)).participants).toHaveLength(2);
  });
});
