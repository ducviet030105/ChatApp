/**
 * LỖI ĐÃ PHÁT HIỆN TRONG SOURCE (src/) – mỗi test mô tả HÀNH VI ĐÚNG.
 *
 * BUG #1–#4 đã được vá (xem backend/RBAC.md) ⇒ các test này giờ là test hồi quy bình thường (`it`).
 * BUG #5 (updateProfile không validate) CHƯA được sửa ⇒ vẫn dùng `it.fails`:
 * test được tính là PASS khi code vẫn còn lỗi (assertion fail như dự kiến).
 * Khi sửa xong BUG #5, test sẽ báo FAIL kiểu "Expect test to fail" ⇒
 * chỉ cần đổi `it.fails(` thành `it(` để trở thành test hồi quy bình thường.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Message from "../../src/modals/Message.js";
import User from "../../src/modals/User.js";
import { createDirect, createGroup, createMessage, createUser, makeFriends } from "../setup/factories.js";
import { emitAwait, expectNoEvent, startSocketServer, waitFor, type SocketTestServer } from "../setup/socketServer.js";

let server: SocketTestServer;
beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(async () => {
  await server.close();
});

const SHORT = 700; // ms – thời gian tối đa chờ server phát event (chỉ test "mong đợi fail" mới phải chờ hết)

describe("BUG #1: không socket nào join room `user:<id>` ⇒ event gửi riêng cho user bị mất", () => {
  it("SendFriendRequest_NguoiNhanDangOnline_NhanFriendRequestReceived", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const [ca, cb] = [await server.connect(a), await server.connect(b)];
    const received = waitFor(cb, "friendRequestReceived", SHORT);

    // Act
    await emitAwait(ca, "sendFriendRequest", { userId: b.id });

    // Assert
    expect(await received).toBeTruthy();
  });

  it("Unfriend_DoiPhuongDangOnline_NhanFriendStatusChangedNone", async () => {
    const [a, b] = [await createUser(), await createUser()];
    await makeFriends(a, b);
    const [ca, cb] = [await server.connect(a), await server.connect(b)];
    const received = waitFor(cb, "friendStatusChanged", SHORT);

    await emitAwait(ca, "unfriend", { userId: b.id });

    expect((await received).data.status).toBe("none");
  });

  it("DeleteMessage_NguoiKhacTrongPhong_NhanMessageDeleted", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const msg = await createMessage(conv._id, a, "sẽ thu hồi");
    const [ca, cb] = [await server.connect(a), await server.connect(b)];
    const received = waitFor(cb, "messageDeleted", SHORT);

    await emitAwait(ca, "deleteMessage", { messageId: msg._id.toString() });

    expect((await received).data.messageId).toBe(msg._id.toString());
  });

  it("AddMembers_NguoiVuaDuocThem_NhanAddedToConversation", async () => {
    const [leader, f] = [await createUser(), await createUser()];
    const group = await createGroup({ leader });
    await makeFriends(leader, f);
    const [cl, cf] = [await server.connect(leader), await server.connect(f)];
    const received = waitFor(cf, "addedToConversation", SHORT);

    await emitAwait(cl, "addMembers", { conversationId: group._id.toString(), userIds: [f.id] });

    expect(await received).toBeTruthy();
  });

  it("RemoveMember_NguoiBiXoa_NhanRemovedFromConversation", async () => {
    const [leader, m] = [await createUser(), await createUser()];
    const group = await createGroup({ leader, members: [m] });
    const [cl, cm] = [await server.connect(leader), await server.connect(m)];
    const received = waitFor(cm, "removedFromConversation", SHORT);

    await emitAwait(cl, "removeMember", { conversationId: group._id.toString(), userId: m.id });

    expect(await received).toBeTruthy();
  });
});

describe("BUG #2: thêm/xóa thành viên không cập nhật room socket (cùng nguyên nhân #1)", () => {
  it("RemoveMember_NguoiBiXoa_KhongConNhanTinNhanMoiCuaNhom", async () => {
    // Arrange
    const [leader, m] = [await createUser(), await createUser()];
    const group = await createGroup({ leader, members: [m] });
    const gid = group._id.toString();
    const [cl, cm] = [await server.connect(leader), await server.connect(m)];
    await emitAwait(cl, "removeMember", { conversationId: gid, userId: m.id });
    const noMsg = expectNoEvent(cm, "newMessage", SHORT);

    // Act
    await emitAwait(cl, "newMessage", {
      conversationId: gid,
      sender: { id: leader.id, name: leader.name, avatar: "" },
      content: "bí mật của nhóm",
    });

    // Assert
    await noMsg;
  });

  it("AddMembers_NguoiVuaDuocThem_NhanTinNhanMoiKhongCanKetNoiLai", async () => {
    const [leader, f] = [await createUser(), await createUser()];
    const group = await createGroup({ leader });
    const gid = group._id.toString();
    await makeFriends(leader, f);
    const [cl, cf] = [await server.connect(leader), await server.connect(f)];
    await emitAwait(cl, "addMembers", { conversationId: gid, userIds: [f.id] });
    const received = waitFor(cf, "newMessage", SHORT);

    await emitAwait(cl, "newMessage", {
      conversationId: gid,
      sender: { id: leader.id, name: leader.name, avatar: "" },
      content: "chào người mới",
    });

    expect((await received).data.content).toBe("chào người mới");
  });
});

describe("BUG #3: newMessage tin vào `data.sender.id` do client gửi (giả mạo người gửi)", () => {
  it("NewMessage_ClientKhaiSenderLaNguoiKhac_SenderLaNguoiDangDangNhap", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const ca = await server.connect(a);

    // Act: A giả danh B
    const res = await emitAwait(ca, "newMessage", {
      conversationId: conv._id.toString(),
      sender: { id: b.id, name: b.name, avatar: "" },
      content: "tôi là B",
    });

    // Assert
    expect(res.data.sender.id).toBe(a.id);
  });
});

describe("BUG #4: không kiểm tra thành viên khi gửi/đọc tin nhắn", () => {
  it("NewMessage_NguoiNgoaiCuocTroChuyen_KhongDuocLuuDB", async () => {
    // Arrange
    const [a, b, outsider] = [await createUser(), await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    const co = await server.connect(outsider);

    // Act
    co.emit("newMessage", {
      conversationId: conv._id.toString(),
      sender: { id: outsider.id, name: outsider.name, avatar: "" },
      content: "chen ngang",
    });
    await new Promise((r) => setTimeout(r, 400));

    // Assert
    expect(await Message.countDocuments({ conversationId: conv._id })).toBe(0);
  });

  it("GetMessages_NguoiNgoaiCuocTroChuyen_BiTuChoi", async () => {
    const [a, b, outsider] = [await createUser(), await createUser(), await createUser()];
    const conv = await createDirect(a, b);
    await createMessage(conv._id, a, "riêng tư");
    const co = await server.connect(outsider);

    const res = await emitAwait(co, "getMessages", { conversationId: conv._id.toString() });

    expect(res.success).toBe(false);
  });
});

describe("BUG #5: updateProfile không validate dữ liệu", () => {
  it.fails("UpdateProfile_TenRong_KhongGhiDeTenHienTai", async () => {
    // Arrange
    const u = await createUser({ name: "Giữ nguyên" });
    const client = await server.connect(u);

    // Act
    await emitAwait(client, "updateProfile", { name: "" });

    // Assert
    expect((await User.findById(u.id))!.name).toBe("Giữ nguyên");
  });
});
