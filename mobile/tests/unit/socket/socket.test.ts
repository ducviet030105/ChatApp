import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "@/constants";

// ---------- Socket giả (không kết nối mạng thật) ----------
const mockHandlers: Record<string, (...a: any[]) => void> = {};
const mockSocket = {
  id: "sock-1",
  on: jest.fn((e: string, fn: any) => (mockHandlers[e] = fn)),
  off: jest.fn(),
  emit: jest.fn(),
  disconnect: jest.fn(),
};
const mockIo = jest.fn(() => mockSocket);
jest.mock("socket.io-client", () => ({ io: (...a: any[]) => (mockIo as any)(...a) }));

// module có biến `socket` toàn cục ⇒ nạp lại cho mỗi test để test độc lập
const loadModule = () => {
  let mod: typeof import("@/socket/socket");
  jest.isolateModules(() => {
    mod = require("@/socket/socket");
  });
  return mod!;
};
const untilListening = () => waitUntil(() => typeof mockHandlers.connect === "function");
const waitUntil = async (cond: () => boolean) => {
  for (let i = 0; i < 50 && !cond(); i++) await new Promise((r) => setTimeout(r, 5));
};

beforeEach(() => {
  Object.keys(mockHandlers).forEach((k) => delete mockHandlers[k]);
  mockIo.mockClear();
  Object.values(mockSocket).forEach((f) => typeof f === "function" && (f as jest.Mock).mockClear?.());
});

describe("connectSocket", () => {
  it("ConnectSocket_KhongCoToken_NemLoiVaKhongTaoSocket", async () => {
    const { connectSocket } = loadModule();

    await expect(connectSocket()).rejects.toThrow("No token found. User must login first");

    expect(mockIo).not.toHaveBeenCalled();
  });

  it("ConnectSocket_CoToken_KetNoiDungUrlVaGuiTokenTrongAuth", async () => {
    // Arrange
    await AsyncStorage.setItem("token", "jwt-1");
    const { connectSocket, getSocket } = loadModule();

    // Act
    const pending = connectSocket();
    await untilListening();
    mockHandlers.connect();
    const socket = await pending;

    // Assert
    expect(mockIo).toHaveBeenCalledWith(API_URL, { auth: { token: "jwt-1" } });
    expect(socket).toBe(mockSocket);
    expect(getSocket()).toBe(mockSocket);
  });

  it("ConnectSocket_GoiLanHai_DungLaiSocketCuKhongTaoMoi", async () => {
    await AsyncStorage.setItem("token", "jwt-1");
    const { connectSocket } = loadModule();
    const first = connectSocket();
    await untilListening();
    mockHandlers.connect();
    await first;

    const second = await connectSocket();

    expect(second).toBe(mockSocket);
    expect(mockIo).toHaveBeenCalledTimes(1);
  });

  it("ConnectSocket_DaKetNoi_DangKyListenerDisconnect", async () => {
    await AsyncStorage.setItem("token", "jwt-1");
    const { connectSocket } = loadModule();
    const pending = connectSocket();
    await untilListening();
    mockHandlers.connect();
    await pending;

    expect(mockSocket.on).toHaveBeenCalledWith("disconnect", expect.any(Function));
  });
});

describe("disconnectSocket / getSocket", () => {
  it("GetSocket_ChuaKetNoi_TraNull", () => {
    expect(loadModule().getSocket()).toBeNull();
  });

  it("DisconnectSocket_DangKetNoi_NgatKetNoiVaXoaSocket", async () => {
    await AsyncStorage.setItem("token", "jwt-1");
    const { connectSocket, disconnectSocket, getSocket } = loadModule();
    const pending = connectSocket();
    await untilListening();
    mockHandlers.connect();
    await pending;

    disconnectSocket();

    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
    expect(getSocket()).toBeNull();
  });

  it("DisconnectSocket_ChuaKetNoi_KhongNemLoiKhongGoiDisconnect", () => {
    const { disconnectSocket } = loadModule();
    expect(() => disconnectSocket()).not.toThrow();
    expect(mockSocket.disconnect).not.toHaveBeenCalled();
  });

  it("ConnectSocket_SauKhiDisconnect_TaoSocketMoiVoiTokenMoi", async () => {
    await AsyncStorage.setItem("token", "old");
    const { connectSocket, disconnectSocket } = loadModule();
    const first = connectSocket();
    await untilListening();
    mockHandlers.connect();
    await first;
    disconnectSocket();
    delete mockHandlers.connect;
    await AsyncStorage.setItem("token", "new");

    const second = connectSocket();
    await untilListening();
    mockHandlers.connect();
    await second;

    expect(mockIo).toHaveBeenCalledTimes(2);
    expect(mockIo).toHaveBeenLastCalledWith(API_URL, { auth: { token: "new" } });
  });
});
