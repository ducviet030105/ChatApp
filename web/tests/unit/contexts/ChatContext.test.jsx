import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------- Test double: AuthContext + chatSocket (không socket/mạng thật) ----------
const h = vi.hoisted(() => ({
  auth: {},
  handlers: {},
  socket: null,
  connectSocket: vi.fn(),
  disconnectSocket: vi.fn(),
  emit: vi.fn(),
  emitWithAck: vi.fn(),
  getSocket: vi.fn(),
  request: vi.fn(),
  responses: {},
}));

vi.mock("../../../src/contexts/authStore", () => ({ useAuth: () => h.auth }));
vi.mock("../../../src/lib/chatSocket", () => ({
  connectSocket: h.connectSocket,
  disconnectSocket: h.disconnectSocket,
  emit: h.emit,
  emitWithAck: h.emitWithAck,
  getSocket: h.getSocket,
  request: h.request,
}));

import { ChatProvider } from "../../../src/contexts/ChatContext";
import { useChat } from "../../../src/contexts/chatStore";
import { getCallSession } from "../../../src/lib/callState";

const ME = { _id: "me", id: "me", name: "Tôi", avatar: "http://img/me.png" };
const wrapper = ({ children }) => <ChatProvider>{children}</ChatProvider>;

const conv = (id, iso, extra = {}) => ({ _id: id, type: "direct", participants: [], updatedAt: iso, ...extra });
const msg = (id, cid, iso, extra = {}) => ({ id, conversationId: cid, content: `m-${id}`, createdAt: iso, ...extra });

/** Đăng nhập JWT, mount provider, đợi socket được tạo. */
async function mountChat(authOver = {}) {
  h.auth = { isSignedIn: true, isJwt: true, getToken: vi.fn().mockResolvedValue("jwt-1"), user: ME, updateToken: vi.fn(), ...authOver };
  const utils = renderHook(() => useChat(), { wrapper });
  if (h.auth.isSignedIn && h.auth.isJwt && (await h.auth.getToken()) !== null) {
    await waitFor(() => expect(h.connectSocket).toHaveBeenCalled());
  }
  return utils;
}
/** Giả lập server bắn event về client */
const serverSends = (event, payload) => act(async () => { h.handlers[event]?.(payload); });
const connect = () => act(async () => { h.handlers.connect(); });

beforeEach(() => {
  vi.clearAllMocks();
  h.handlers = {};
  h.responses = {};
  h.socket = { connected: false, on: vi.fn((e, fn) => (h.handlers[e] = fn)) };
  h.connectSocket.mockReturnValue(h.socket);
  h.getSocket.mockReturnValue(h.socket);
  h.request.mockImplementation(async (event) => h.responses[event] ?? { success: true, data: [] });
});

describe("ChatProvider – kết nối", () => {
  it("Mount_ChuaDangNhap_NgatSocketVaStateRong", async () => {
    const { result } = await mountChat({ isSignedIn: false, isJwt: false });

    expect(h.disconnectSocket).toHaveBeenCalled();
    expect(h.connectSocket).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ connected: false, conversations: [], friends: [], requests: [], loadingConversations: false });
  });

  it("Mount_DaDangNhapNhungKhongCoJwt_KhongKetNoiVaBaoChatUnavailable", async () => {
    const { result } = await mountChat({ isSignedIn: true, isJwt: false });

    expect(h.connectSocket).not.toHaveBeenCalled();
    expect(result.current.chatUnavailable).toBe(true);
    expect(result.current.chatError).toContain("đăng nhập lại");
    expect(result.current.loadingConversations).toBe(false);
  });

  it("Mount_DangNhapJwt_KetNoiSocketVoiTokenCuaAuth", async () => {
    await mountChat();
    expect(h.connectSocket).toHaveBeenCalledWith("jwt-1");
  });

  it("Mount_KhongLayDuocToken_BaoLoiPhienDangNhapVaKhongKetNoi", async () => {
    const { result } = await mountChat({ getToken: vi.fn().mockResolvedValue(null) });

    await waitFor(() => expect(result.current.chatError).toBe("Không lấy được phiên đăng nhập"));
    expect(h.connectSocket).not.toHaveBeenCalled();
  });

  it("SuKienConnect_SauKhiKetNoi_ConnectedTrueVaTaiConversationsFriendsRequests", async () => {
    // Arrange
    h.responses.getConversations = { success: true, data: [conv("c1", "2026-01-01")] };
    h.responses.getFriends = { success: true, data: [{ id: "f1" }] };
    h.responses.getFriendRequests = { success: true, data: [{ requestId: "r1" }] };
    const { result } = await mountChat();

    // Act
    await connect();

    // Assert
    await waitFor(() => expect(result.current.conversations).toHaveLength(1));
    expect(result.current.connected).toBe(true);
    expect(result.current.friends).toEqual([{ id: "f1" }]);
    expect(result.current.requests).toEqual([{ requestId: "r1" }]);
    expect(result.current.loadingConversations).toBe(false);
  });

  it("SuKienConnect_DanhSachConversations_SapXepHoatDongGanNhatLenDau", async () => {
    h.responses.getConversations = {
      success: true,
      data: [
        conv("old", "2026-01-01"),
        conv("withLast", "2026-01-02", { lastMessage: { createdAt: "2026-06-01" } }),
        conv("mid", "2026-03-01"),
      ],
    };
    const { result } = await mountChat();

    await connect();

    await waitFor(() => expect(result.current.conversations).toHaveLength(3));
    expect(result.current.conversations.map((c) => c._id)).toEqual(["withLast", "mid", "old"]);
  });

  it("SuKienConnect_ServerBaoLoiKhiTaiConversations_HienChatError", async () => {
    h.request.mockImplementation(async (event) => {
      if (event === "getConversations") throw new Error("Hết thời gian chờ phản hồi");
      return { success: true, data: [] };
    });
    const { result } = await mountChat();

    await connect();

    await waitFor(() => expect(result.current.chatError).toBe("Hết thời gian chờ phản hồi"));
    expect(result.current.loadingConversations).toBe(false);
  });

  it("SuKienConnectError_MatKetNoi_ConnectedFalseVaHienLoi", async () => {
    const { result } = await mountChat();
    await connect();

    await serverSends("connect_error", new Error("Token không hợp lệ"));

    expect(result.current.connected).toBe(false);
    expect(result.current.chatError).toBe("Token không hợp lệ");
  });

  it("SuKienDisconnect_MatKetNoi_ConnectedFalse", async () => {
    const { result } = await mountChat();
    await connect();
    await serverSends("disconnect");
    expect(result.current.connected).toBe(false);
  });

  it("Unmount_DangKetNoi_NgatSocket", async () => {
    const { unmount } = await mountChat();
    h.disconnectSocket.mockClear();

    unmount();

    expect(h.disconnectSocket).toHaveBeenCalled();
  });
});

describe("ChatProvider – sự kiện realtime", () => {
  it("NewMessage_TinMoi_ThemVaoDanhSachTinVaCapNhatLastMessage", async () => {
    // Arrange
    h.responses.getConversations = { success: true, data: [conv("c1", "2026-01-01"), conv("c2", "2026-02-01")] };
    const { result } = await mountChat();
    await connect();
    await waitFor(() => expect(result.current.conversations).toHaveLength(2));

    // Act
    await serverSends("newMessage", { success: true, data: msg("m1", "c1", "2026-06-01T10:00:00Z") });

    // Assert
    expect(result.current.messagesByConv.c1.map((m) => m.id)).toEqual(["m1"]);
    expect(result.current.conversations[0]._id).toBe("c1"); // c1 vừa có tin ⇒ nổi lên đầu
    expect(result.current.conversations[0].lastMessage.content).toBe("m-m1");
  });

  it("NewMessage_TrungId_BiBoQuaKhongThemLan2", async () => {
    const { result } = await mountChat();
    await connect();
    const payload = { success: true, data: msg("m1", "c1", "2026-06-01") };

    await serverSends("newMessage", payload);
    await serverSends("newMessage", payload);

    expect(result.current.messagesByConv.c1).toHaveLength(1);
  });

  it.each([
    ["success=false", { success: false, data: msg("m1", "c1", "2026-06-01") }],
    ["thiếu data", { success: true }],
    ["undefined", undefined],
  ])("NewMessage_Payload%s_BiBoQua", async (_label, payload) => {
    const { result } = await mountChat();
    await connect();

    await serverSends("newMessage", payload);

    expect(result.current.messagesByConv).toEqual({});
  });

  it("NewConversation_HoiThoaiMoi_ThemLenDauDanhSach", async () => {
    h.responses.getConversations = { success: true, data: [conv("c1", "2026-01-01")] };
    const { result } = await mountChat();
    await connect();
    await waitFor(() => expect(result.current.conversations).toHaveLength(1));

    await serverSends("newConversation", { success: true, data: conv("c2", "2026-09-01") });

    expect(result.current.conversations.map((c) => c._id)).toEqual(["c2", "c1"]);
  });

  it("NewConversation_DaTonTai_GopThongTinKhongTaoTrung", async () => {
    h.responses.getConversations = { success: true, data: [conv("c1", "2026-01-01", { name: "Cũ" })] };
    const { result } = await mountChat();
    await connect();
    await waitFor(() => expect(result.current.conversations).toHaveLength(1));

    await serverSends("newConversation", { success: true, data: conv("c1", "2026-01-01", { name: "Mới" }) });

    expect(result.current.conversations).toHaveLength(1);
    expect(result.current.conversations[0].name).toBe("Mới");
  });

  it("RemovedFromConversation_BiXoaKhoiNhom_GoHoiThoaiVaTinNhan", async () => {
    // Arrange
    h.responses.getConversations = { success: true, data: [conv("c1", "2026-01-01"), conv("c2", "2026-02-01")] };
    const { result } = await mountChat();
    await connect();
    await waitFor(() => expect(result.current.conversations).toHaveLength(2));
    await serverSends("newMessage", { success: true, data: msg("m1", "c1", "2026-06-01") });

    // Act
    await serverSends("removedFromConversation", { success: true, data: { conversationId: "c1" } });

    // Assert
    expect(result.current.conversations.map((c) => c._id)).toEqual(["c2"]);
    expect(result.current.messagesByConv.c1).toBeUndefined();
  });

  it("FriendStatusChanged_TrangThaiMoi_LuuVaoFriendStatusesVaTaiLaiBanBe", async () => {
    const { result } = await mountChat();
    await connect();
    h.request.mockClear();

    await serverSends("friendStatusChanged", { success: true, data: { userId: "u2", status: "friend", requestId: "r9" } });

    expect(result.current.friendStatuses.u2).toEqual({ status: "friend", requestId: "r9" });
    await waitFor(() => {
      const events = h.request.mock.calls.map((c) => c[0]);
      expect(events).toEqual(expect.arrayContaining(["getFriends", "getFriendRequests"]));
    });
  });

  it("FriendRequestReceived_CoLoiMoiMoi_TaiLaiDanhSachLoiMoi", async () => {
    const { result } = await mountChat();
    await connect();
    h.responses.getFriendRequests = { success: true, data: [{ requestId: "rNew" }] };

    await serverSends("friendRequestReceived");

    await waitFor(() => expect(result.current.requests).toEqual([{ requestId: "rNew" }]));
  });

  it.each(["conversationUpdated", "addedToConversation"])("Event%s_TaiLaiDanhSachHoiThoaiVaTangVersion", async (event) => {
    const { result } = await mountChat();
    await connect();
    const before = result.current.conversationVersion;
    h.request.mockClear();

    await serverSends(event, {});

    await waitFor(() => expect(h.request).toHaveBeenCalledWith("getConversations"));
    expect(result.current.conversationVersion).toBeGreaterThan(before);
  });
});

describe("ChatProvider – cuộc gọi", () => {
  const callPayload = (over = {}) => ({
    callId: "call-1",
    conversationId: "c1",
    conversationType: "direct",
    conversationName: "",
    url: "https://jitsi.riot.im/TaMi-call-1",
    video: true,
    state: "connecting",
    caller: { id: "u2", name: "Bình", avatar: "" },
    conversation: { id: "c1", type: "direct", name: "" },
    targets: [],
    ...over,
  });

  beforeEach(() => {
    localStorage.removeItem("tami:call-sessions");
  });

  it("CallIncoming_LuuIncomingCallVaLuuPhienDangKetNoi", async () => {
    const { result } = await mountChat();
    await connect();
    const events = [];
    let unsubscribe = () => {};
    act(() => {
      unsubscribe = result.current.subscribeCallEvents((event) =>
        events.push(event),
      );
    });

    await serverSends("call:incoming", {
      success: true,
      data: callPayload(),
    });

    expect(result.current.incomingCall).toMatchObject({
      callId: "call-1",
      url: "https://jitsi.riot.im/TaMi-call-1",
    });
    expect(
      getCallSession({ url: "https://jitsi.riot.im/TaMi-call-1" })?.status,
    ).toBe("connecting");
    expect(events[0]).toMatchObject({ type: "incoming", callId: "call-1" });
    act(() => unsubscribe());
  });

  it("StartCall_GoiEmitWithAckVaCapNhatTrangThaiPhien", async () => {
    const url = "https://jitsi.riot.im/TaMi-start";
    h.emitWithAck.mockResolvedValue({
      success: true,
      data: callPayload({ callId: "call-2", url, state: "ringing" }),
    });
    const { result } = await mountChat();

    let data;
    await act(async () => {
      data = await result.current.startCall({
        conversationId: "c1",
        url,
        video: true,
      });
    });

    expect(h.emitWithAck).toHaveBeenCalledWith("call:start", {
      conversationId: "c1",
      url,
      video: true,
    });
    expect(data.callId).toBe("call-2");
    expect(getCallSession({ url })?.status).toBe("ringing");
  });

  it("CallStatusRinging_RoiCallEndedCancelled_CapNhatDungTrangThaiVaDongIncoming", async () => {
    const url = "https://jitsi.riot.im/TaMi-cancelled";
    const { result } = await mountChat();
    await connect();

    await serverSends("call:incoming", {
      success: true,
      data: callPayload({ callId: "call-3", url }),
    });
    await serverSends("call:status", {
      success: true,
      data: {
        callId: "call-3",
        conversationId: "c1",
        url,
        state: "ringing",
        callerId: "u2",
      },
    });
    expect(getCallSession({ url })?.status).toBe("ringing");

    await serverSends("call:ended", {
      success: true,
      data: {
        callId: "call-3",
        conversationId: "c1",
        url,
        reason: "cancelled",
        callerId: "u2",
        targets: [],
      },
    });

    expect(getCallSession({ url })?.status).toBe("missed");
    expect(result.current.incomingCall).toBeNull();
  });

  it("CallEndedSauKhiDaOngoing_ChuyenThanhCompletedDeHienMauBinhThuong", async () => {
    const url = "https://jitsi.riot.im/TaMi-completed";
    const { result } = await mountChat();
    await connect();

    await serverSends("call:incoming", {
      success: true,
      data: callPayload({ callId: "call-6", url }),
    });
    await serverSends("call:accepted", {
      success: true,
      data: callPayload({
        callId: "call-6",
        url,
        state: "ongoing",
        userId: "me",
      }),
    });
    expect(getCallSession({ url })?.status).toBe("ongoing");

    await serverSends("call:ended", {
      success: true,
      data: {
        callId: "call-6",
        conversationId: "c1",
        url,
        reason: "ended",
        callerId: "u2",
        targets: [],
      },
    });

    expect(getCallSession({ url })?.status).toBe("completed");
    expect(result.current.incomingCall).toBeNull();
  });

  it("CallEndedMuonCuaNhom_KhongGhiDeTrangThaiMissedDaChot", async () => {
    const url = "https://jitsi.riot.im/TaMi-group-missed";
    const { result } = await mountChat();
    await connect();

    await serverSends("call:incoming", {
      success: true,
      data: callPayload({
        callId: "call-7",
        url,
        conversationType: "group",
        conversation: { id: "g1", type: "group", name: "Nhóm" },
      }),
    });
    await serverSends("call:ended", {
      success: true,
      data: {
        callId: "call-7",
        conversationId: "g1",
        url,
        reason: "timeout",
        callerId: "u2",
        forTarget: true,
        targets: [],
      },
    });
    expect(getCallSession({ url })?.status).toBe("missed");

    await serverSends("call:ended", {
      success: true,
      data: {
        callId: "call-7",
        conversationId: "g1",
        url,
        reason: "ended",
        callerId: "u2",
        targets: [],
      },
    });

    expect(getCallSession({ url })?.status).toBe("missed");
    expect(result.current.incomingCall).toBeNull();
  });

  it("AcceptCall_GoiAckXoaIncomingVaDanhDauOngoing", async () => {
    const url = "https://jitsi.riot.im/TaMi-accept";
    h.emitWithAck.mockResolvedValue({
      success: true,
      data: callPayload({ callId: "call-4", url, state: "ongoing" }),
    });
    const { result } = await mountChat();
    await connect();
    await serverSends("call:incoming", {
      success: true,
      data: callPayload({ callId: "call-4", url }),
    });

    let data;
    await act(async () => {
      data = await result.current.acceptCall("call-4");
    });

    expect(data.state).toBe("ongoing");
    expect(h.emitWithAck).toHaveBeenCalledWith("call:accept", {
      callId: "call-4",
    });
    expect(result.current.incomingCall).toBeNull();
    expect(getCallSession({ url })?.status).toBe("ongoing");
  });

  it("DeclineCall_XoaIncomingVaGoiAckKemLyDo", async () => {
    const { result } = await mountChat();
    await connect();

    await act(async () => {
      await result.current.declineCall("call-5", "busy");
    });

    expect(h.emitWithAck).toHaveBeenCalledWith("call:decline", {
      callId: "call-5",
      reason: "busy",
    });
  });
});

describe("openConversation", () => {
  it("OpenConversation_LanDau_TaiTinVaDaoThanhCuNhatTruocMoiNhatSau", async () => {
    // Arrange: backend trả mới nhất trước
    h.responses.getMessages = {
      success: true,
      data: [msg("m3", "c1", "2026-01-03"), msg("m2", "c1", "2026-01-02"), msg("m1", "c1", "2026-01-01")],
    };
    const { result } = await mountChat();

    // Act
    await act(async () => { await result.current.openConversation("c1"); });

    // Assert
    expect(result.current.messagesByConv.c1.map((m) => m.id)).toEqual(["m1", "m2", "m3"]);
    expect(result.current.messagesLoading.c1).toBe(false);
  });

  it("OpenConversation_MoLaiDaTai_KhongGoiServerLan2", async () => {
    const { result } = await mountChat();
    await act(async () => { await result.current.openConversation("c1"); });
    h.request.mockClear();

    await act(async () => { await result.current.openConversation("c1"); });

    expect(h.request).not.toHaveBeenCalled();
  });

  it("OpenConversation_Force_TaiLaiDuLieu", async () => {
    const { result } = await mountChat();
    await act(async () => { await result.current.openConversation("c1"); });
    h.request.mockClear();

    await act(async () => { await result.current.openConversation("c1", true); });

    expect(h.request).toHaveBeenCalledWith("getMessages", { conversationId: "c1" });
  });

  it("OpenConversation_TinRealtimeDenTruocKhiTaiXong_GopKhongTrungLap", async () => {
    // Arrange: m2 đã đến qua realtime, rồi fetch trả m1 + m2
    h.responses.getMessages = { success: true, data: [msg("m2", "c1", "2026-01-02"), msg("m1", "c1", "2026-01-01")] };
    const { result } = await mountChat();
    await connect();
    await serverSends("newMessage", { success: true, data: msg("m2", "c1", "2026-01-02") });

    // Act
    await act(async () => { await result.current.openConversation("c1"); });

    // Assert
    expect(result.current.messagesByConv.c1.map((m) => m.id)).toEqual(["m1", "m2"]);
  });

  it("OpenConversation_ServerLoi_ChoPhepThuLaiLanSau", async () => {
    const { result } = await mountChat();
    h.request.mockRejectedValueOnce(new Error("timeout"));
    await act(async () => { await result.current.openConversation("c1"); });
    expect(result.current.messagesByConv.c1).toEqual([]);
    h.request.mockClear();

    await act(async () => { await result.current.openConversation("c1"); });

    expect(h.request).toHaveBeenCalledWith("getMessages", { conversationId: "c1" });
  });

  it.each([[null], [undefined], [""]])("OpenConversation_IdRong(%s)_KhongLamGi", async (id) => {
    const { result } = await mountChat();
    h.request.mockClear();
    await act(async () => { await result.current.openConversation(id); });
    expect(h.request).not.toHaveBeenCalled();
  });
});

describe("sendMessage", () => {
  it("SendMessage_DaDangNhap_EmitNewMessageKemSenderLaMinh", async () => {
    h.emit.mockReturnValue(true);
    const { result } = await mountChat();

    const ok = result.current.sendMessage("c1", "xin chào", "http://img/x.png");

    expect(ok).toBe(true);
    expect(h.emit).toHaveBeenCalledWith("newMessage", {
      conversationId: "c1",
      sender: { id: "me", name: "Tôi", avatar: "http://img/me.png" },
      content: "xin chào",
      attachment: "http://img/x.png",
    });
  });

  it("SendMessage_KhongCoNoiDungVaAttachment_GuiChuoiRongVaNull", async () => {
    const { result } = await mountChat();
    result.current.sendMessage("c1");
    expect(h.emit.mock.calls[0][1]).toMatchObject({ content: "", attachment: null });
  });

  it("SendMessage_EmitThatBai_TraFalse", async () => {
    h.emit.mockReturnValue(false);
    const { result } = await mountChat();
    expect(result.current.sendMessage("c1", "hi")).toBe(false);
  });

  it("SendMessage_ThieuConversationId_TraFalseVaKhongEmit", async () => {
    const { result } = await mountChat();
    expect(result.current.sendMessage("", "hi")).toBe(false);
    expect(h.emit).not.toHaveBeenCalled();
  });
});

describe("createDirectConversation", () => {
  it("CreateDirect_DaCoHoiThoai1Vs1_DungLaiKhongGoiServer", async () => {
    // Arrange
    const existing = conv("c1", "2026-01-01", { type: "direct", participants: [{ _id: "me" }, { _id: "u2" }] });
    h.responses.getConversations = { success: true, data: [existing] };
    const { result } = await mountChat();
    await connect();
    await waitFor(() => expect(result.current.conversations).toHaveLength(1));
    h.request.mockClear();

    // Act
    const found = await result.current.createDirectConversation("u2");

    // Assert
    expect(found._id).toBe("c1");
    expect(h.request).not.toHaveBeenCalled();
  });

  it("CreateDirect_ChuaCo_GoiNewConversationVoiHaiThanhVien", async () => {
    h.responses.newConversation = { success: true, data: conv("cNew", "2026-01-01") };
    const { result } = await mountChat();

    const created = await result.current.createDirectConversation("u2");

    expect(h.request).toHaveBeenCalledWith("newConversation", { type: "direct", participants: ["me", "u2"], name: "", avatar: "" });
    expect(created._id).toBe("cNew");
  });

  it("CreateDirect_ChuaDangNhap_NemLoi", async () => {
    const { result } = await mountChat({ user: null });
    await expect(result.current.createDirectConversation("u2")).rejects.toThrow("Bạn chưa đăng nhập");
  });
});

describe("createGroup", () => {
  it("CreateGroup_DuLieuHopLe_ThanhVienGomMinhVaNhungNguoiDuocChon", async () => {
    h.responses.newConversation = { success: true, data: conv("g1", "2026-01-01", { type: "group" }) };
    const { result } = await mountChat();

    const g = await result.current.createGroup({ name: "Nhóm 25", participantIds: ["u2", "u3"] });

    expect(h.request).toHaveBeenCalledWith("newConversation", { type: "group", participants: ["me", "u2", "u3"], name: "Nhóm 25", avatar: "" });
    expect(g._id).toBe("g1");
  });

  it("CreateGroup_ChuaDangNhap_NemLoi", async () => {
    const { result } = await mountChat({ user: null });
    await expect(result.current.createGroup({ name: "G", participantIds: [] })).rejects.toThrow("Bạn chưa đăng nhập");
  });
});

describe("kết bạn", () => {
  it("SendFriendRequest_ThanhCong_LuuTrangThaiSentChoUserDo", async () => {
    h.responses.sendFriendRequest = { success: true, data: { status: "sent", requestId: "r1" } };
    const { result } = await mountChat();

    await act(async () => { await result.current.sendFriendRequest("u2"); });

    expect(result.current.friendStatuses.u2).toEqual({ status: "sent", requestId: "r1" });
  });

  it("SendFriendRequest_ServerTuChoi_NemLoiVaKhongDoiTrangThai", async () => {
    h.request.mockRejectedValueOnce(new Error("Không thể gửi lời mời"));
    const { result } = await mountChat();

    await act(async () => {
      await expect(result.current.sendFriendRequest("u2")).rejects.toThrow("Không thể gửi lời mời");
    });

    expect(result.current.friendStatuses).toEqual({});
  });

  it("RespondFriendRequest_ChapNhan_GoiServerRoiTaiLaiBanBeVaLoiMoi", async () => {
    const { result } = await mountChat();
    h.request.mockClear();

    await act(async () => { await result.current.respondFriendRequest("r1", true); });

    expect(h.request).toHaveBeenCalledWith("respondFriendRequest", { requestId: "r1", accept: true });
    await waitFor(() => {
      const events = h.request.mock.calls.map((c) => c[0]);
      expect(events).toEqual(expect.arrayContaining(["getFriends", "getFriendRequests"]));
    });
  });

  it("FetchFriendStatus_ThanhCong_LuuVaTraVeTrangThai", async () => {
    h.responses.getFriendStatus = { success: true, data: { status: "received", requestId: "r2" } };
    const { result } = await mountChat();

    let data;
    await act(async () => { data = await result.current.fetchFriendStatus("u2"); });

    expect(data.status).toBe("received");
    expect(result.current.friendStatuses.u2.status).toBe("received");
  });

  it("FetchFriendStatus_ServerLoi_TraNullVaGiuNguyenTrangThaiDaBiet", async () => {
    // Arrange: đã biết u2 là bạn bè, sau đó lần hỏi lại bị timeout
    h.responses.getFriendStatus = { success: true, data: { status: "friend" } };
    const { result } = await mountChat();
    await act(async () => { await result.current.fetchFriendStatus("u2"); });
    h.request.mockRejectedValueOnce(new Error("timeout"));

    // Act
    let data;
    await act(async () => { data = await result.current.fetchFriendStatus("u2"); });

    // Assert: không gán "none" oan khiến người đang là bạn bị chặn nhắn tin
    expect(data).toBeNull();
    expect(result.current.friendStatuses.u2.status).toBe("friend");
  });

  it("FetchFriendStatus_ServerLoiKhiChuaBietTrangThai_TraNullVaKhongGhiTrangThai", async () => {
    h.request.mockRejectedValueOnce(new Error("timeout"));
    const { result } = await mountChat();

    let data;
    await act(async () => { data = await result.current.fetchFriendStatus("u2"); });

    expect(data).toBeNull();
    expect(result.current.friendStatuses.u2).toBeUndefined();
  });

  it("FetchFriendStatus_KhongCoUserId_TraNullKhongGoiServer", async () => {
    const { result } = await mountChat();
    h.request.mockClear();
    expect(await result.current.fetchFriendStatus("")).toBeNull();
    expect(h.request).not.toHaveBeenCalled();
  });

  it.each([
    ["searchUserByEmail", (r) => r.searchUserByEmail("a@test.com"), { email: "a@test.com" }],
    ["searchFriendByEmail", (r) => r.searchFriendByEmail("a@test.com"), { email: "a@test.com" }],
  ])("%s_GoiServerVaTraVeData", async (event, call, payload) => {
    h.responses[event] = { success: true, data: { id: "u9" } };
    const { result } = await mountChat();

    const data = await call(result.current);

    expect(h.request).toHaveBeenCalledWith(event, payload);
    expect(data).toEqual({ id: "u9" });
  });
});

describe("quản lý nhóm", () => {
  it("LeaveGroup_ThanhCong_GoNhomVaTinNhanNgayTrenClient", async () => {
    // Arrange
    h.responses.getConversations = { success: true, data: [conv("g1", "2026-01-01"), conv("c2", "2026-02-01")] };
    const { result } = await mountChat();
    await connect();
    await waitFor(() => expect(result.current.conversations).toHaveLength(2));
    await serverSends("newMessage", { success: true, data: msg("m1", "g1", "2026-06-01") });
    h.responses.getConversations = { success: true, data: [conv("c2", "2026-02-01")] };

    // Act
    await act(async () => { await result.current.leaveGroup("g1"); });

    // Assert
    expect(h.request).toHaveBeenCalledWith("leaveGroup", { conversationId: "g1" });
    expect(result.current.conversations.map((c) => c._id)).toEqual(["c2"]);
    expect(result.current.messagesByConv.g1).toBeUndefined();
  });

  it.each([
    ["addMembers", (r) => r.addMembers("g1", ["u2"]), "addMembers", { conversationId: "g1", userIds: ["u2"] }],
    ["removeMember", (r) => r.removeMember("g1", "u2"), "removeMember", { conversationId: "g1", userId: "u2" }],
    ["setAdmin", (r) => r.setAdmin("g1", "u2", true), "setAdmin", { conversationId: "g1", userId: "u2", isAdmin: true }],
    ["getConversationInfo", (r) => r.getConversationInfo("g1"), "getConversationInfo", { conversationId: "g1" }],
  ])("%s_GoiServerDungEventVaPayload", async (_name, call, event, payload) => {
    const { result } = await mountChat();

    await act(async () => { await call(result.current); });

    expect(h.request).toHaveBeenCalledWith(event, payload);
  });

  it("RemoveMember_ThanhCong_TangConversationVersionDeUITaiLai", async () => {
    const { result } = await mountChat();
    const before = result.current.conversationVersion;

    await act(async () => { await result.current.removeMember("g1", "u2"); });

    expect(result.current.conversationVersion).toBeGreaterThan(before);
  });
});

describe("updateProfile", () => {
  it("UpdateProfile_ServerTraTokenMoi_CapNhatTokenChoAuth", async () => {
    h.responses.updateProfile = { success: true, data: { token: "new-jwt" } };
    const { result } = await mountChat();

    await act(async () => { await result.current.updateProfile({ name: "Mới", avatar: "http://img/n.png" }); });

    expect(h.request).toHaveBeenCalledWith("updateProfile", { name: "Mới", avatar: "http://img/n.png" });
    expect(h.auth.updateToken).toHaveBeenCalledWith("new-jwt");
  });

  it("UpdateProfile_ServerKhongTraToken_KhongCapNhatToken", async () => {
    h.responses.updateProfile = { success: true, data: {} };
    const { result } = await mountChat();
    await act(async () => { await result.current.updateProfile({ name: "X" }); });
    expect(h.auth.updateToken).not.toHaveBeenCalled();
  });
});

describe("useChat", () => {
  it("UseChat_NgoaiChatProvider_NemLoi", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useChat())).toThrow("useChat must be used within <ChatProvider>");
  });

  it("MeId_UserDaDangNhap_TraVeIdCuaUser", async () => {
    const { result } = await mountChat();
    expect(result.current.meId).toBe("me");
  });
});
