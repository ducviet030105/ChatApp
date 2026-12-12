/**
 * LỖI/VẤN ĐỀ ĐÃ PHÁT HIỆN Ở MOBILE – mỗi test mô tả HÀNH VI ĐÚNG.
 *
 * Jest không có `it.fails` chuẩn như Vitest nên dùng `itKnownBug` (tests/setup/knownBug.ts):
 * test PASS khi lỗi còn tồn tại (assertion fail như dự kiến); sau khi sửa code nó sẽ
 * FAIL với thông báo "đã được sửa" ⇒ đổi `itKnownBug(` thành `it(` để thành test hồi quy.
 * (ISSUE #3 về authContext.signUp nằm ở contexts/authContext.signUp.known-issue.test.tsx)
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import axios from "axios";
import React from "react";
import { Alert } from "react-native";
import { itKnownBug } from "../setup/knownBug";
import "../setup/mocks";

// ---------- mock chung ----------
jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockSignIn = jest.fn();
const mockSignUp = jest.fn();
const mockHandlers: Record<string, (...a: any[]) => void> = {};
const mockSocket = { on: jest.fn((e: string, fn: any) => (mockHandlers[e] = fn)), off: jest.fn(), emit: jest.fn(), disconnect: jest.fn() };
jest.mock("socket.io-client", () => ({ io: () => mockSocket }));
// Không dùng requireActual: nó nạp thư viện Clerk thật (tạo MessagePort không đóng ⇒ Jest không thoát được)
jest.mock("@/contexts/authContext", () => ({ useAuth: () => ({ signIn: mockSignIn, signUp: mockSignUp }) }));

import LoginScreen from "@/app/(auth)/login";
import { loginWithGoogle, register, login } from "@/services/authServices";

beforeEach(() => {
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockSignIn.mockResolvedValue(undefined);
  Object.keys(mockHandlers).forEach((k) => delete mockHandlers[k]);
});

describe("ISSUE #1: authServices – thông báo lỗi sai/typo", () => {
  itKnownBug("LoginWithGoogle_BackendTuChoi_HienMessageCuaBackendKhongPhaiMacDinh", async () => {
    // Backend trả { success:false, message:"Token Clerk không hợp lệ" } nhưng code đọc `data.msg`
    (global as any).fetch = jest.fn().mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ success: false, message: "Token Clerk không hợp lệ" }),
    });
    await expect(loginWithGoogle("bad")).rejects.toThrow("Token Clerk không hợp lệ");
  });

  itKnownBug("Login_MatMang_ThongBaoMacDinhDungChinhTaLoginFailed", async () => {
    mockedAxios.post.mockRejectedValue(new Error("Network Error"));
    await expect(login("a@test.com", "1")).rejects.toThrow("Login failed"); // code đang là "Login faided"
  });

  itKnownBug("Register_MatMang_ThongBaoMacDinhLaDangKyKhongPhaiLogin", async () => {
    mockedAxios.post.mockRejectedValue(new Error("Network Error"));
    await expect(register("a@test.com", "1", "An")).rejects.toThrow(/regist/i); // code đang copy "Login faided"
  });
});

describe("ISSUE #2: connectSocket treo vĩnh viễn khi kết nối thất bại", () => {
  itKnownBug("ConnectSocket_ServerBaoConnectError_PhaiTuChoiThayVaTreo", async () => {
    await AsyncStorage.setItem("token", "jwt-1");
    let mod: typeof import("@/socket/socket");
    jest.isolateModules(() => {
      mod = require("@/socket/socket");
    });
    const outcome = Promise.race([
      mod!.connectSocket().then(() => "connected", () => "rejected"),
      new Promise((r) => setTimeout(() => r("hung"), 300)),
    ]);
    await waitFor(() => expect(mockHandlers.connect).toBeDefined());
    mockHandlers.connect_error?.(new Error("xhr poll error")); // (chưa có handler ⇒ không làm gì)

    expect(await outcome).toBe("rejected");
  });
});

describe("ISSUE #3: LoginScreen không trim email", () => {
  itKnownBug("Login_EmailCoKhoangTrangHaiDau_GuiEmailDaTrim", async () => {
    await render(<LoginScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("Email"), "  a@test.com ");
    await fireEvent.changeText(screen.getByPlaceholderText("Mật khẩu"), "12345678");

    await fireEvent.press(screen.getAllByText("Đăng nhập").slice(-1)[0]);

    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith("a@test.com", "12345678"));
  });

  itKnownBug("Login_EmailToanKhoangTrang_BiXemLaThieuThongTin", async () => {
    await render(<LoginScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("Email"), "   ");
    await fireEvent.changeText(screen.getByPlaceholderText("Mật khẩu"), "12345678");

    await fireEvent.press(screen.getAllByText("Đăng nhập").slice(-1)[0]);

    expect(Alert.alert).toHaveBeenCalledWith("Thiếu thông tin", "Vui lòng nhập email và password");
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});
