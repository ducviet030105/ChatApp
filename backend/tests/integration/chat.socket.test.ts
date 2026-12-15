import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import Conversation from "../../src/modals/Conversation.js";
import Message from "../../src/modals/Message.js";
import { createDirect, createGroup, createMessage, createUser, makeFriends, setUpdatedAt } from "../setup/factories.js";
import { emitAwait, startSocketServer, waitFor, type SocketTestServer } from "../setup/socketServer.js";

let server: SocketTestServer;
beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(async () => {
  await server.close();
});

const send = (client: any, conversationId: string, sender: any, extra: object = { content: "hi" }) =>
  emitAwait(client, "newMessage", {
    conversationId,
    sender: { id: sender.id, name: sender.name, avatar: "" },
    ...extra,
  });

describe("newConversation", () => {
  it("NewConversation_DirectMoi_NguoiTaoNhanIsNewTrueKemParticipantsDaPopulate", async () => {
    // Arrange
    const [a, b] = [await createUser({ name: "An" }), await createUser({ name: "Bình" })];
    const ca = await server.connect(a);

    // Act
    const res = await emitAwait(ca, "newConversation", { type: "direct", participants: [a.id, b.id] });

    // Assert
    expect(res.success).toBe(true);
    expect(res.data.isNew).toBe(true);
    expect(res.data.participants.map((p: any) => p.name).sort()).toEqual(["An", "Bình"]);
    expect(await Conversation.countDocuments()).toBe(1);
  });

  it("NewConversation_DirectMoi_NguoiConLaiDangOnlineCungNhanDuocEvent", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const [ca, cb] = [await server.connect(a), await server.connect(b)];
    const forB = waitFor(cb, "newConversation");

    const resA = await emitAwait(ca, "newConversation", { type: "direct", participants: [a.id, b.id] });

    expect((await forB).data._id).toBe(resA.data._id);
  });

  it.each([
    ["thứ tự gốc", (a: string, b: string) => [a, b]],
    ["thứ tự đảo", (a: string, b: string) => [b, a]],
  ])("NewConversation_DirectDaTonTai(%s)_TraLaiCuocCuIsNewFalse", async (_label, order) => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const existing = await createDirect(a, b);
    const ca = await server.connect(a);

    // Act
    const res = await emitAwait(ca, "newConversation", { type: "direct", participants: order(a.id, b.id) });

    // Assert
    expect(res.data).toMatchObject({ isNew: false, _id: existing._id.toString() });
    expect(await Conversation.countDocuments()).toBe(1);
  });

  it("NewConversation_Group_LuuTenCreatedByLaNguoiTaoVaAdminsRong", async () => {
    const [a, b, c] = [await createUser(), await createUser(), await createUser()];
    await makeFriends(a, b); // tạo nhóm chỉ được kéo bạn bè của người tạo
    await makeFriends(a, c);
    const ca = await server.connect(a);

    const res = await emitAwait(ca, "newConversation", {
      type: "group",
      name: "Nhóm 25",
      participants: [a.id, b.id, c.id],
    });

    expect(res.data).toMatchObject({ name: "Nhóm 25", admins: [] });
    expect(String(res.data.createdBy)).toBe(a.id);
    expect(res.data.participants).toHaveLength(3);
  });

  it("NewConversation_NguoiDangOnline_TuJoinRoomCuaCuocTroChuyenMoi", async () => {
    const [a, b] = [await createUser(), await createUser()];
    await makeFriends(a, b);
    const [ca, cb] = [await server.connect(a), await server.connect(b)];

    const res = await emitAwait(ca, "newConversation", { type: "group", name: "G", participants: [a.id, b.id] });

    expect(server.io.sockets.sockets.get(cb.id!)!.rooms.has(res.data._id)).toBe(true);
  });

  it("NewConversation_Group_CoNguoiKhongPhaiBanBe_BiTuChoiVaKhongLuuDB", async () => {
    // Arrange: a chỉ là bạn của b, KHÔNG phải bạn của c
    const [a, b, c] = [await createUser(), await createUser(), await createUser()];
    await makeFriends(a, b);
    const ca = await server.connect(a);

    // Act
    const res = await emitAwait(ca, "newConversation", {
      type: "group",
      name: "Nhóm có người lạ",
      participants: [a.id, b.id, c.id],
    });

    // Assert
    expect(res).toMatchObject({ success: false, message: "Chỉ có thể thêm bạn bè vào nhóm" });
    expect(await Conversation.countDocuments()).toBe(0);
  });

  it("NewConversation_TypeKhongHopLe_TraSuccessFalseVaKhongLuuDB", async () => {
    const a = await createUser();
    const ca = await server.connect(a);

    const res = await emitAwait(ca, "newConversation", { type: "channel", participants: [a.id] });

    expect(res.success).toBe(false);
    expect(await Conversation.countDocuments()).toBe(0);
  });
});

describe("getConversations", () => {
  it("GetConversations_NhieuCuoc_MoiCapNhatNhatLenDauKemLastMessage", async () => {
    // Arrange
    const [a, b, c] = [await createUser(), await createUser(), await createUser()];
    const old = await createDirect(a, b);
    const recent = await createGroup({ leader: a, members: [c] });
    await setUpdatedAt(old._id, new Date("2026-01-01"));
    await setUpdatedAt(recent._id, new Date("2026-06-01"));
    const msg = await createMessage(recent._id, c, "tin mới nhất");
    await Conversation.updateOne({ _id: recent._id }, { lastMessage: msg._id });
    const ca = await server.connect(a);

    // Act
    const res = await emitAwait(ca, "getConversations");

    // Assert
    expect(res.data.map((x: any) => x._id)).toEqual([recent._id.toString(), old._id.toString()]);
    expect(res.data[0].lastMessage.content).toBe("tin mới nhất");
  });

  it("GetConversations_CuocCuaNguoiKhac_KhongXuatHien", async () => {
    const [a, b, c] = [await createUser(), await createUser(), await createUser()];
    const notMine = await createDirect(b, c);
    const ca = await server.connect(a);

    const res = await emitAwait(ca, "getConversations");

    expect(res.data.map((x: any) => x._id)).not.toContain(notMine._id.toString());
  });

  it("GetConversations_ChuaCoCuocNao_TraVeMangRong", async () => {
    const ca = await server.connect(await createUser());
    expect(await emitAwait(ca, "getConversations")).toEqual({ success: true, data: [] });
  });
});

describe("newMessage", () => {
  it("NewMessage_NguoiGuiHopLe_LuuDBVaTraVeDungCauTruc", async () => {
    // Arrange
    const [a, b] = [await createUser({ name: "An" }), await createUser()];
    const conv = await createDirect(a, b);
    const ca = await server.connect(a);

    // Act
    const res = await send(ca, conv._id.toString(), a, { content: "xin chào" });

    // Assert
    expect(res.success).toBe(true);
    expect(res.data).toMatchObject({
      content: "xin chào",
      conversationId: conv._id.toString(),
      sender: { id: a.id, name: "An", avatar: "" },
    });
    expect(await Message.findById(res.data.id)).toMatchObject({ content: "xin chào", deleted: false });
  });

  it("NewMessage_MotNguoiGui_NguoiKiaCungPhongNhanDuocTin", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const [ca, cb] = [await server.connect(a), await server.connect(b)];
    const forB = waitFor(cb, "newMessage");

    await send(ca, conv._id.toString(), a, { content: "alo" });

    expect((await forB).data.content).toBe("alo");
  });

  it("NewMessage_GuiThanhCong_CapNhatLastMessageCuaCuocTroChuyen", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const ca = await server.connect(a);

    const res = await send(ca, conv._id.toString(), a, { content: "m1" });

    await vi.waitFor(async () => {
      expect((await Conversation.findById(conv._id))!.lastMessage!.toString()).toBe(String(res.data.id));
    });
  });

  it("NewMessage_CoAttachment_LuuVaPhatKemAttachment", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const ca = await server.connect(a);

    const res = await send(ca, conv._id.toString(), a, { attachment: "http://img/photo.png" });

    expect(res.data.attachment).toBe("http://img/photo.png");
    expect((await Message.findById(res.data.id))!.attachment).toBe("http://img/photo.png");
  });

  it("NewMessage_NguoiNgoaiCuocTroChuyen_KhongNamTrongRoomNenKhongNhanTin", async () => {
    // Arrange
    const [a, b, outsider] = [await createUser(), await createUser(), await createUser()];
    const conv = await createDirect(a, b);

    // Act
    const co = await server.connect(outsider);

    // Assert (kiểm tra cơ chế định tuyến, không phụ thuộc thời gian chờ)
    expect(server.io.sockets.sockets.get(co.id!)!.rooms.has(conv._id.toString())).toBe(false);
  });

  it("NewMessage_ConversationIdSaiDinhDang_TraSuccessFalse", async () => {
    const a = await createUser();
    const ca = await server.connect(a);

    const res = await send(ca, "không-phải-objectid", a, { content: "x" });

    expect(res).toMatchObject({ success: false, message: "Không thể gửi tin nhắn" });
  });
});

describe("getMessages", () => {
  it("GetMessages_CoNhieuTin_SapXepMoiNhatTruoc", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    await createMessage(conv._id, a, "một", { createdAt: new Date("2026-01-01") });
    await createMessage(conv._id, b, "hai", { createdAt: new Date("2026-01-02") });
    await createMessage(conv._id, a, "ba", { createdAt: new Date("2026-01-03") });
    const ca = await server.connect(a);

    // Act
    const res = await emitAwait(ca, "getMessages", { conversationId: conv._id.toString() });

    // Assert
    expect(res.data.map((m: any) => m.content)).toEqual(["ba", "hai", "một"]);
  });

  it("GetMessages_MoiTin_CoIdVaSenderDayDu", async () => {
    const [a, b] = [await createUser({ name: "An" }), await createUser({ name: "Bình" })];
    const conv = await createDirect(a, b);
    await createMessage(conv._id, b, "hi");
    const ca = await server.connect(a);

    const res = await emitAwait(ca, "getMessages", { conversationId: conv._id.toString() });

    expect(res.data[0]).toMatchObject({ id: expect.any(String), sender: { id: b.id, name: "Bình" } });
  });

  it("GetMessages_TinCuaPhongKhac_KhongXuatHien", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const other = await createDirect(a, await createUser());
    await createMessage(other._id, a, "khác phòng");
    const ca = await server.connect(a);

    const res = await emitAwait(ca, "getMessages", { conversationId: conv._id.toString() });

    expect(res.data).toEqual([]);
  });
});

describe("deleteMessage", () => {
  it("DeleteMessage_ChuTinNhan_DanhDauDeletedVaXoaContentAttachment", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const msg = await createMessage(conv._id, a, "nhầm rồi", { attachment: "http://img/x.png" });
    const ca = await server.connect(a);

    // Act
    const res = await emitAwait(ca, "deleteMessage", { messageId: msg._id.toString() });

    // Assert
    expect(res).toMatchObject({
      success: true,
      data: { messageId: msg._id.toString(), conversationId: conv._id.toString() },
    });
    const saved = await Message.findById(msg._id);
    expect(saved).toMatchObject({ deleted: true, content: "" });
    expect(saved!.attachment).toBeNull();
  });

  it("DeleteMessage_NguoiKhacThuHoi_BiTuChoiVaTinGiuNguyen", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const msg = await createMessage(conv._id, a, "của An");
    const cb = await server.connect(b);

    // Act
    const res = await emitAwait(cb, "deleteMessage", { messageId: msg._id.toString() });

    // Assert
    expect(res).toMatchObject({ success: false, message: "Không thể thu hồi tin nhắn" });
    expect((await Message.findById(msg._id))!.deleted).toBe(false);
  });

  it.each([
    ["tin không tồn tại", { messageId: "507f1f77bcf86cd799439011" }],
    ["thiếu messageId", {}],
  ])("DeleteMessage_%s_TraSuccessFalse", async (_label, payload) => {
    const ca = await server.connect(await createUser());
    const res = await emitAwait(ca, "deleteMessage", payload);
    expect(res.success).toBe(false);
  });
});
