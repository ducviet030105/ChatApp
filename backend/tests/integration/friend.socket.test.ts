import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Friendship from "../../src/modals/Friendship.js";
import { createPendingRequest, createUser, makeFriends } from "../setup/factories.js";
import { emitAwait, startSocketServer, type SocketTestServer } from "../setup/socketServer.js";

let server: SocketTestServer;
beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(async () => {
  await server.close();
});

const UNKNOWN_ID = "507f1f77bcf86cd799439011";

describe("searchUserByEmail", () => {
  it("SearchUserByEmail_EmailRong_BaoVuiLongNhapEmail", async () => {
    const c = await server.connect(await createUser());
    const res = await emitAwait(c, "searchUserByEmail", { email: "   " });
    expect(res).toMatchObject({ success: false, message: "Vui lòng nhập email" });
  });

  it("SearchUserByEmail_EmailKhongTonTai_BaoKhongTimThay", async () => {
    const c = await server.connect(await createUser());
    const res = await emitAwait(c, "searchUserByEmail", { email: "nobody@test.com" });
    expect(res).toMatchObject({ success: false, message: "Không tìm thấy người dùng" });
  });

  it("SearchUserByEmail_TimChinhMinh_BiTuChoi", async () => {
    const me = await createUser();
    const c = await server.connect(me);
    const res = await emitAwait(c, "searchUserByEmail", { email: me.email });
    expect(res).toMatchObject({ success: false, message: "Không thể tìm kiếm chính mình" });
  });

  it("SearchUserByEmail_EmailHoaThuongVaKhoangTrang_VanTimThayVoiStatusNone", async () => {
    // Arrange
    const [me, other] = [await createUser(), await createUser({ email: "target@test.com" })];
    const c = await server.connect(me);

    // Act
    const res = await emitAwait(c, "searchUserByEmail", { email: "  TARGET@Test.com " });

    // Assert
    expect(res.data).toMatchObject({ id: other.id, email: "target@test.com", status: "none" });
  });

  it.each([
    ["sent", async (me: any, o: any) => createPendingRequest(me, o)],
    ["received", async (me: any, o: any) => createPendingRequest(o, me)],
    ["friend", async (me: any, o: any) => makeFriends(me, o)],
  ])("SearchUserByEmail_QuanHe%s_TraVeDungStatus", async (expected, arrange) => {
    // Arrange
    const [me, other] = [await createUser(), await createUser()];
    await arrange(me, other);
    const c = await server.connect(me);

    // Act
    const res = await emitAwait(c, "searchUserByEmail", { email: other.email });

    // Assert
    expect(res.data.status).toBe(expected);
  });
});

describe("searchFriendByEmail", () => {
  it("SearchFriendByEmail_LaBanBe_TraVeStatusFriendRequestIdNull", async () => {
    const [me, friend] = [await createUser(), await createUser()];
    await makeFriends(me, friend);
    const c = await server.connect(me);

    const res = await emitAwait(c, "searchFriendByEmail", { email: friend.email });

    expect(res.data).toMatchObject({ id: friend.id, status: "friend", requestId: null });
  });

  it("SearchFriendByEmail_ChuaLaBanBe_BiTuChoi", async () => {
    const [me, stranger] = [await createUser(), await createUser()];
    const c = await server.connect(me);

    const res = await emitAwait(c, "searchFriendByEmail", { email: stranger.email });

    expect(res).toMatchObject({ success: false, message: "Người dùng này chưa phải bạn bè của bạn" });
  });

  it.each([["email rỗng", ""], ["email không tồn tại", "x@y.z"]])(
    "SearchFriendByEmail_%s_TraSuccessFalse",
    async (_label, email) => {
      const c = await server.connect(await createUser());
      expect((await emitAwait(c, "searchFriendByEmail", { email })).success).toBe(false);
    },
  );

  it("SearchFriendByEmail_TimChinhMinh_BiTuChoi", async () => {
    const me = await createUser();
    const c = await server.connect(me);
    const res = await emitAwait(c, "searchFriendByEmail", { email: me.email });
    expect(res.message).toBe("Không thể tìm kiếm chính mình");
  });
});

describe("getFriends", () => {
  it("GetFriends_BanBeOCaHaiChieu_TraVeDayDu", async () => {
    // Arrange
    const [me, f1, f2] = [await createUser(), await createUser(), await createUser()];
    await makeFriends(me, f1); // me là requester
    await makeFriends(f2, me); // me là recipient
    const c = await server.connect(me);

    // Act
    const res = await emitAwait(c, "getFriends");

    // Assert
    expect(res.data.map((f: any) => f.id).sort()).toEqual([f1.id, f2.id].sort());
  });

  it("GetFriends_CoLoiMoiDangCho_KhongTinhLaBanBe", async () => {
    const [me, pending] = [await createUser(), await createUser()];
    await createPendingRequest(me, pending);
    const c = await server.connect(me);

    expect(await emitAwait(c, "getFriends")).toEqual({ success: true, data: [] });
  });
});

describe("sendFriendRequest", () => {
  it("SendFriendRequest_NguoiLa_LuuPendingVaTraStatusSent", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const c = await server.connect(a);

    // Act
    const res = await emitAwait(c, "sendFriendRequest", { userId: b.id });

    // Assert
    expect(res.data).toMatchObject({ userId: b.id, status: "sent" });
    const fr = await Friendship.findOne({ requester: a.id, recipient: b.id });
    expect(fr).toMatchObject({ status: "pending" });
    expect(fr!._id.toString()).toBe(res.data.requestId);
  });

  it("SendFriendRequest_GuiLapLai_KhongTaoThemBanGhi", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const c = await server.connect(a);
    await emitAwait(c, "sendFriendRequest", { userId: b.id });

    const again = await emitAwait(c, "sendFriendRequest", { userId: b.id });

    expect(again.data.status).toBe("sent");
    expect(await Friendship.countDocuments()).toBe(1);
  });

  it("SendFriendRequest_DoiPhuongDaGuiTruoc_TuDongThanhBanBe", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const fr = await createPendingRequest(b, a);
    const c = await server.connect(a);

    // Act
    const res = await emitAwait(c, "sendFriendRequest", { userId: b.id });

    // Assert
    expect(res.data.status).toBe("friend");
    expect((await Friendship.findById(fr._id))!.status).toBe("accepted");
    expect(await Friendship.countDocuments()).toBe(1);
  });

  it("SendFriendRequest_DaLaBanBe_GiuNguyenStatusFriend", async () => {
    const [a, b] = [await createUser(), await createUser()];
    await makeFriends(a, b);
    const c = await server.connect(a);
    expect((await emitAwait(c, "sendFriendRequest", { userId: b.id })).data.status).toBe("friend");
  });

  it.each([
    ["chính mình", (me: string) => me],
    ["user không tồn tại", () => UNKNOWN_ID],
    ["id sai định dạng", () => "abc"],
    ["thiếu userId", () => undefined],
  ])("SendFriendRequest_Gui%s_TraSuccessFalseVaKhongLuuDB", async (_label, pick) => {
    const a = await createUser();
    const c = await server.connect(a);

    const res = await emitAwait(c, "sendFriendRequest", { userId: pick(a.id) });

    expect(res).toMatchObject({ success: false, message: "Không thể gửi lời mời" });
    expect(await Friendship.countDocuments()).toBe(0);
  });
});

describe("respondFriendRequest", () => {
  it("RespondFriendRequest_NguoiNhanChapNhan_StatusThanhAccepted", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const fr = await createPendingRequest(a, b);
    const cb = await server.connect(b);

    const res = await emitAwait(cb, "respondFriendRequest", { requestId: fr._id.toString(), accept: true });

    expect(res).toMatchObject({ success: true, data: { accepted: true } });
    expect((await Friendship.findById(fr._id))!.status).toBe("accepted");
  });

  it("RespondFriendRequest_NguoiNhanTuChoi_XoaBanGhiLoiMoi", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const fr = await createPendingRequest(a, b);
    const cb = await server.connect(b);

    const res = await emitAwait(cb, "respondFriendRequest", { requestId: fr._id.toString(), accept: false });

    expect(res.data.accepted).toBe(false);
    expect(await Friendship.findById(fr._id)).toBeNull();
  });

  it("RespondFriendRequest_NguoiGuiTuChapNhan_BiTuChoiVaVanPending", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const fr = await createPendingRequest(a, b);
    const ca = await server.connect(a);

    const res = await emitAwait(ca, "respondFriendRequest", { requestId: fr._id.toString(), accept: true });

    expect(res.success).toBe(false);
    expect((await Friendship.findById(fr._id))!.status).toBe("pending");
  });

  it("RespondFriendRequest_LoiMoiKhongTonTai_TraSuccessFalse", async () => {
    const cb = await server.connect(await createUser());
    const res = await emitAwait(cb, "respondFriendRequest", { requestId: UNKNOWN_ID, accept: true });
    expect(res.success).toBe(false);
  });

  it("RespondFriendRequest_LoiMoiDaXuLy_TraSuccessFalseVaGiuBanGhi", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const done = await makeFriends(a, b);
    const cb = await server.connect(b);

    const res = await emitAwait(cb, "respondFriendRequest", { requestId: done._id.toString(), accept: false });

    expect(res.success).toBe(false);
    expect(await Friendship.findById(done._id)).not.toBeNull();
  });
});

describe("getFriendRequests", () => {
  it("GetFriendRequests_CoNhieuLoiMoi_MoiNhatTruocKemThongTinNguoiGui", async () => {
    // Arrange
    const [me, r1, r2] = [await createUser(), await createUser({ name: "Cũ" }), await createUser({ name: "Mới" })];
    const old = await createPendingRequest(r1, me);
    await Friendship.updateOne({ _id: old._id }, { createdAt: new Date("2026-01-01") });
    await createPendingRequest(r2, me);
    const c = await server.connect(me);

    // Act
    const res = await emitAwait(c, "getFriendRequests");

    // Assert
    expect(res.data.map((x: any) => x.user.name)).toEqual(["Mới", "Cũ"]);
    expect(res.data[0]).toMatchObject({ requestId: expect.any(String), user: { email: expect.any(String) } });
  });

  it("GetFriendRequests_LoiMoiMinhGuiDiVaDaAccepted_KhongTinh", async () => {
    const [me, to, friend] = [await createUser(), await createUser(), await createUser()];
    await createPendingRequest(me, to);
    await makeFriends(friend, me);
    const c = await server.connect(me);

    expect(await emitAwait(c, "getFriendRequests")).toEqual({ success: true, data: [] });
  });
});

describe("getFriendStatus", () => {
  it.each([
    ["self", async () => null],
    ["none", async () => null],
    ["sent", async (me: any, o: any) => createPendingRequest(me, o)],
    ["received", async (me: any, o: any) => createPendingRequest(o, me)],
    ["friend", async (me: any, o: any) => makeFriends(me, o)],
  ])("GetFriendStatus_QuanHe%s_TraVeDungStatus", async (expected, arrange) => {
    // Arrange
    const [me, other] = [await createUser(), await createUser()];
    await arrange(me, other);
    const c = await server.connect(me);

    // Act
    const res = await emitAwait(c, "getFriendStatus", { userId: expected === "self" ? me.id : other.id });

    // Assert
    expect(res.data.status).toBe(expected);
  });
});

describe("unfriend", () => {
  it("Unfriend_NguoiNhanHuyKetBan_XoaFriendship", async () => {
    const [a, b] = [await createUser(), await createUser()];
    await makeFriends(a, b);
    const cb = await server.connect(b); // b là recipient vẫn hủy được

    const res = await emitAwait(cb, "unfriend", { userId: a.id });

    expect(res).toMatchObject({ success: true, data: { userId: a.id } });
    expect(await Friendship.countDocuments()).toBe(0);
  });

  it.each([
    ["người lạ", async (_a: any, _b: any, s: any) => s.id],
    ["chính mình", async (a: any) => a.id],
    ["lời mời đang chờ", async (_a: any, b: any) => b.id],
  ])("Unfriend_%s_TraSuccessFalseVaGiuDuLieu", async (_label, target) => {
    // Arrange
    const [a, b, stranger] = [await createUser(), await createUser(), await createUser()];
    await createPendingRequest(a, b);
    const ca = await server.connect(a);

    // Act
    const res = await emitAwait(ca, "unfriend", { userId: await target(a, b, stranger) });

    // Assert
    expect(res).toMatchObject({ success: false, message: "Không thể hủy kết bạn" });
    expect(await Friendship.countDocuments()).toBe(1);
  });
});
