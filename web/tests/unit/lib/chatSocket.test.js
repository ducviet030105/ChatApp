import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------- Mock socket.io-client (không kết nối mạng thật) ----------
const h = vi.hoisted(() => ({ ioMock: vi.fn() }));
vi.mock("socket.io-client", () => ({ io: h.ioMock }));

// Socket giả: EventEmitter + emit ghi nhận để Verify
function fakeSocket() {
  const ee = new EventEmitter();
  const s = {
    connected: true,
    on: vi.fn((e, fn) => ee.on(e, fn)),
    off: vi.fn((e, fn) => ee.off(e, fn)),
    emit: vi.fn(),
    removeAllListeners: vi.fn(() => ee.removeAllListeners()),
    disconnect: vi.fn(),
    // helper cho test: giả lập server gửi event về client
    serverSends: (event, payload) => ee.emit(event, payload),
  };
  return s;
}

let chatSocket;
let socket;

// request() xếp hàng bằng promise ⇒ đợi tới khi emit thật sự được gọi rồi mới giả lập server phản hồi
const untilEmitted = (n = 1) => vi.waitFor(() => expect(socket.emit).toHaveBeenCalledTimes(n));

beforeEach(async () => {
  vi.resetModules(); // module có biến `socket` toàn cục ⇒ nạp lại cho mỗi test (độc lập)
  socket = fakeSocket();
  h.ioMock.mockReset().mockReturnValue(socket);
  chatSocket = await import("../../../src/lib/chatSocket");
});

describe("connectSocket", () => {
  it("ConnectSocket_CoToken_KetNoiDungUrlAuthVaTransportWebsocket", () => {
    chatSocket.connectSocket("jwt-1");

    expect(h.ioMock).toHaveBeenCalledWith("http://socket.test", {
      auth: { token: "jwt-1" },
      transports: ["websocket"],
      autoConnect: true,
    });
    expect(chatSocket.getSocket()).toBe(socket);
  });

  it("ConnectSocket_DaCoKetNoiCu_NgatKetNoiCuTruocKhiTaoMoi", () => {
    const old = socket;
    chatSocket.connectSocket("t1");
    socket = fakeSocket();
    h.ioMock.mockReturnValue(socket);

    chatSocket.connectSocket("t2");

    expect(old.removeAllListeners).toHaveBeenCalledTimes(1);
    expect(old.disconnect).toHaveBeenCalledTimes(1);
    expect(chatSocket.getSocket()).toBe(socket);
  });
});

describe("disconnectSocket", () => {
  it("DisconnectSocket_DangKetNoi_GoListenerNgatKetNoiVaXoaSocket", () => {
    chatSocket.connectSocket("t");

    chatSocket.disconnectSocket();

    expect(socket.removeAllListeners).toHaveBeenCalled();
    expect(socket.disconnect).toHaveBeenCalled();
    expect(chatSocket.getSocket()).toBeNull();
  });

  it("DisconnectSocket_ChuaKetNoi_KhongNemLoi", () => {
    expect(() => chatSocket.disconnectSocket()).not.toThrow();
  });
});

describe("emit", () => {
  it("Emit_ChuaCoSocket_TraFalse", () => {
    expect(chatSocket.emit("newMessage", {})).toBe(false);
  });

  it("Emit_SocketMatKetNoi_TraFalseVaKhongGui", () => {
    chatSocket.connectSocket("t");
    socket.connected = false;

    expect(chatSocket.emit("newMessage", { a: 1 })).toBe(false);
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it("Emit_DangKetNoi_GuiEventKemPayloadVaTraTrue", () => {
    chatSocket.connectSocket("t");

    expect(chatSocket.emit("newMessage", { a: 1 })).toBe(true);
    expect(socket.emit).toHaveBeenCalledWith("newMessage", { a: 1 });
  });
});

describe("emitWithAck", () => {
  it("EmitWithAck_ChuaCoSocket_TuChoiVoiThongBaoChuaKetNoi", async () => {
    await expect(chatSocket.emitWithAck("call:start", {})).rejects.toThrow(
      "Socket chưa kết nối",
    );
  });

  it("EmitWithAck_ServerAckThanhCong_ResolveDuLieu", async () => {
    chatSocket.connectSocket("t");
    socket.emit.mockImplementation((event, payload, ack) => {
      ack({ success: true, data: { callId: "call-1" } });
    });

    const res = await chatSocket.emitWithAck("call:start", { a: 1 });

    expect(socket.emit).toHaveBeenCalledWith(
      "call:start",
      { a: 1 },
      expect.any(Function),
    );
    expect(res).toEqual({ success: true, data: { callId: "call-1" } });
  });

  it("EmitWithAck_ServerAckThatBai_TuChoiVoiMessage", async () => {
    chatSocket.connectSocket("t");
    socket.emit.mockImplementation((event, payload, ack) => {
      ack({ success: false, message: "Cuộc gọi đã kết thúc" });
    });

    await expect(
      chatSocket.emitWithAck("call:accept", { callId: "c1" }),
    ).rejects.toThrow("Cuộc gọi đã kết thúc");
  });

  it("EmitWithAck_KhongCoAck_QuaTimeout_TuChoi", async () => {
    vi.useFakeTimers();
    chatSocket.connectSocket("t");
    socket.emit.mockImplementation(() => {});

    const promise = chatSocket.emitWithAck("call:start", {}, 1000);
    const assertion = expect(promise).rejects.toThrow(
      "Hết thời gian chờ phản hồi",
    );
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    vi.useRealTimers();
  });
});

describe("request", () => {
  it("Request_ChuaCoSocket_TuChoiVoiThongBaoChuaKetNoi", async () => {
    await expect(chatSocket.request("getFriends")).rejects.toThrow("Socket chưa kết nối");
  });

  it("Request_ServerPhanHoiThanhCong_ResolveVoiResponseVaGoListener", async () => {
    // Arrange
    chatSocket.connectSocket("t");

    // Act
    const promise = chatSocket.request("getFriends", { x: 1 });
    await untilEmitted();
    socket.serverSends("getFriends", { success: true, data: [1, 2] });

    // Assert
    await expect(promise).resolves.toEqual({ success: true, data: [1, 2] });
    expect(socket.emit).toHaveBeenCalledWith("getFriends", { x: 1 });
    expect(socket.off).toHaveBeenCalledWith("getFriends", expect.any(Function));
  });

  it("Request_ServerBaoSuccessFalse_TuChoiVoiMessageCuaServer", async () => {
    chatSocket.connectSocket("t");

    const promise = chatSocket.request("sendFriendRequest", {});
    await untilEmitted();
    socket.serverSends("sendFriendRequest", { success: false, message: "Không thể gửi lời mời" });

    await expect(promise).rejects.toThrow("Không thể gửi lời mời");
  });

  it("Request_SuccessFalseKhongCoMessage_TuChoiVoiThongBaoMacDinh", async () => {
    chatSocket.connectSocket("t");
    const promise = chatSocket.request("x", {});
    await untilEmitted();
    socket.serverSends("x", { success: false });
    await expect(promise).rejects.toThrow("Yêu cầu thất bại");
  });

  it("Request_ServerKhongPhanHoiQuaTimeout_TuChoiVaGoListener", async () => {
    // Arrange
    vi.useFakeTimers();
    chatSocket.connectSocket("t");

    // Act
    const promise = chatSocket.request("getMessages", {}, 5000);
    const assertion = expect(promise).rejects.toThrow("Hết thời gian chờ phản hồi");
    await vi.advanceTimersByTimeAsync(0); // cho request đăng ký listener + timer
    await vi.advanceTimersByTimeAsync(5000);

    // Assert
    await assertion;
    expect(socket.off).toHaveBeenCalledWith("getMessages", expect.any(Function));
  });

  it("Request_PhanHoiDenSauTimeout_BiBoQuaKhongResolveLai", async () => {
    vi.useFakeTimers();
    chatSocket.connectSocket("t");
    const promise = chatSocket.request("a", {}, 1000);
    const assertion = expect(promise).rejects.toThrow("Hết thời gian");
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;

    expect(() => socket.serverSends("a", { success: true })).not.toThrow();
  });

  it("Request_HaiRequestCungEvent_XepHangDeKhongNhamResponse", async () => {
    // Arrange
    chatSocket.connectSocket("t");

    // Act: gửi 2 request cùng event liên tiếp
    const first = chatSocket.request("getMessages", { id: "A" });
    const second = chatSocket.request("getMessages", { id: "B" });
    await untilEmitted(1);

    // Assert: mới chỉ request đầu được emit
    expect(socket.emit).toHaveBeenCalledTimes(1);
    expect(socket.emit).toHaveBeenLastCalledWith("getMessages", { id: "A" });

    socket.serverSends("getMessages", { success: true, data: "A" });
    await expect(first).resolves.toMatchObject({ data: "A" });
    await untilEmitted(2);
    expect(socket.emit).toHaveBeenLastCalledWith("getMessages", { id: "B" });

    socket.serverSends("getMessages", { success: true, data: "B" });
    await expect(second).resolves.toMatchObject({ data: "B" });
  });

  it("Request_RequestTruocBiLoi_RequestSauVanDuocGui", async () => {
    chatSocket.connectSocket("t");
    const first = chatSocket.request("e", {});
    const firstAssertion = expect(first).rejects.toThrow("lỗi 1");
    const second = chatSocket.request("e", { n: 2 });
    await untilEmitted(1);
    socket.serverSends("e", { success: false, message: "lỗi 1" });
    await firstAssertion;

    await untilEmitted(2);
    socket.serverSends("e", { success: true, data: 2 });
    await expect(second).resolves.toMatchObject({ data: 2 });
  });
});
