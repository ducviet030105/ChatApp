import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";
import { makeJwt, makeUserToken } from "../../setup/factories";

// ---------- Test double: router, Clerk, socket, authServices ----------
const mockReplace = jest.fn();
const mockClerkSignOut = jest.fn();
const mockConnectSocket = jest.fn();
const mockDisconnectSocket = jest.fn();
const mockLogin = jest.fn();
const mockRegister = jest.fn();

jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("@clerk/expo", () => ({ useClerk: () => ({ signOut: mockClerkSignOut }) }));
jest.mock("@/socket/socket", () => ({
  connectSocket: (...a: any[]) => mockConnectSocket(...a),
  disconnectSocket: (...a: any[]) => mockDisconnectSocket(...a),
}));
jest.mock("@/services/authServices", () => ({
  login: (...a: any[]) => mockLogin(...a),
  register: (...a: any[]) => mockRegister(...a),
}));

import { AuthProvider, useAuth } from "@/contexts/authContext";

const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;
const mountAuth = () => renderHook(() => useAuth(), { wrapper });
/** Đợi effect loadToken chạy xong (luôn kết thúc bằng router.replace) */
const settled = () => waitFor(() => expect(mockReplace).toHaveBeenCalled());

beforeEach(() => {
  mockConnectSocket.mockResolvedValue({});
  mockClerkSignOut.mockResolvedValue(undefined);
});

describe("AuthProvider – khôi phục phiên khi mở app", () => {
  it("Mount_KhongCoToken_ChuyenVeManHinhDangNhapVaKhongKetNoiSocket", async () => {
    const { result } = await mountAuth();
    await settled();

    expect(mockReplace).toHaveBeenCalledWith("/(auth)");
    expect(mockConnectSocket).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ token: null, user: null });
  });

  it("Mount_TokenConHan_DangNhapLaiKetNoiSocketVaVaoTabs", async () => {
    // Arrange
    const token = makeUserToken({ id: "u9", name: "An", email: "an@test.com" });
    await AsyncStorage.setItem("token", token);

    // Act
    const { result } = await mountAuth();
    await settled();

    // Assert
    expect(result.current.token).toBe(token);
    expect(result.current.user).toMatchObject({ id: "u9", name: "An", email: "an@test.com" });
    expect(mockConnectSocket).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  });

  it("Mount_TokenDaHetHan_XoaTokenNgatSocketVeManHinhDangNhap", async () => {
    await AsyncStorage.setItem("token", makeUserToken({}, -60));

    const { result } = await mountAuth();
    await settled();

    expect(await AsyncStorage.getItem("token")).toBeNull();
    expect(mockDisconnectSocket).toHaveBeenCalledTimes(1);
    expect(mockConnectSocket).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/(auth)");
    expect(result.current.user).toBeNull();
  });

  it("Mount_TokenRac_XoaTokenKhongNemLoiVeManHinhDangNhap", async () => {
    await AsyncStorage.setItem("token", "khong-phai-jwt");

    await mountAuth();
    await settled();

    expect(await AsyncStorage.getItem("token")).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/(auth)");
  });

  it("Mount_KetNoiSocketThatBai_XoaTokenVaVeManHinhDangNhap", async () => {
    // (hành vi hiện tại: lỗi socket cũng đăng xuất người dùng)
    await AsyncStorage.setItem("token", makeUserToken());
    mockConnectSocket.mockRejectedValue(new Error("offline"));

    const { result } = await mountAuth();
    await settled();

    expect(await AsyncStorage.getItem("token")).toBeNull();
    expect(result.current.user).toBeNull();
    expect(mockReplace).toHaveBeenLastCalledWith("/(auth)");
  });

  it("Mount_TokenKhongCoExp_DuocXemLaConHan", async () => {
    await AsyncStorage.setItem("token", makeJwt({ user: { id: "1", name: "A", email: "a@a" } }));
    const { result } = await mountAuth();
    await settled();
    expect(result.current.user?.id).toBe("1");
  });
});

describe("signIn", () => {
  it("SignIn_BackendTraToken_LuuTokenCapNhatUserKetNoiSocketVaVaoTabs", async () => {
    // Arrange
    const token = makeUserToken({ name: "Bình" });
    mockLogin.mockResolvedValue({ token });
    const { result } = await mountAuth();
    await settled();
    mockReplace.mockClear();

    // Act
    await act(async () => {
      await result.current.signIn("b@test.com", "12345678");
    });

    // Assert
    expect(mockLogin).toHaveBeenCalledWith("b@test.com", "12345678");
    expect(await AsyncStorage.getItem("token")).toBe(token);
    expect(result.current.user?.name).toBe("Bình");
    expect(mockConnectSocket).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  });

  it("SignIn_BackendKhongTraToken_NemLoiVaKhongLuuKhongKetNoi", async () => {
    mockLogin.mockResolvedValue({});
    const { result } = await mountAuth();
    await settled();

    await act(async () => {
      await expect(result.current.signIn("a@test.com", "1")).rejects.toThrow("Máy chủ không trả về token");
    });

    expect(await AsyncStorage.getItem("token")).toBeNull();
    expect(mockConnectSocket).not.toHaveBeenCalled();
  });

  it("SignIn_SaiMatKhau_LoiTruyenLenVaKhongDoiTrangThai", async () => {
    mockLogin.mockRejectedValue(new Error("Sai email hoặc mật khẩu"));
    const { result } = await mountAuth();
    await settled();
    mockReplace.mockClear();

    await act(async () => {
      await expect(result.current.signIn("a@test.com", "sai")).rejects.toThrow("Sai email hoặc mật khẩu");
    });

    expect(result.current.user).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("SignIn_TokenTraVeDaHetHan_NemLoiJwtHetHanVaKhongKetNoi", async () => {
    mockLogin.mockResolvedValue({ token: makeUserToken({}, -10) });
    const { result } = await mountAuth();
    await settled();

    await act(async () => {
      await expect(result.current.signIn("a@test.com", "1")).rejects.toThrow("JWT đã hết hạn");
    });

    expect(mockConnectSocket).not.toHaveBeenCalled();
  });
});

describe("signUp", () => {
  it("SignUp_DuLieuHopLe_GoiRegisterDungThuTuThamSoRoiDangNhapLuon", async () => {
    const token = makeUserToken({ name: "Mới" });
    mockRegister.mockResolvedValue({ token });
    const { result } = await mountAuth();
    await settled();
    mockReplace.mockClear();

    await act(async () => {
      await result.current.signUp("m@test.com", "12345678", "Mới", "http://img/m.png");
    });

    expect(mockRegister).toHaveBeenCalledWith("m@test.com", "12345678", "Mới", "http://img/m.png");
    expect(await AsyncStorage.getItem("token")).toBe(token);
    expect(mockConnectSocket).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  });

  it("SignUp_EmailDaTonTai_LoiTruyenLen", async () => {
    mockRegister.mockRejectedValue(new Error("User already exists"));
    const { result } = await mountAuth();
    await settled();

    await act(async () => {
      await expect(result.current.signUp("a@test.com", "1", "An")).rejects.toThrow("User already exists");
    });
  });
});

describe("signOut", () => {
  it("SignOut_DangDangNhap_XoaTokenNgatSocketVaVeManHinhDangNhap", async () => {
    await AsyncStorage.setItem("token", makeUserToken());
    const { result } = await mountAuth();
    await settled();
    mockDisconnectSocket.mockClear();
    mockReplace.mockClear();

    await act(async () => {
      await result.current.signOut();
    });

    expect(mockClerkSignOut).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem("token")).toBeNull();
    expect(mockDisconnectSocket).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/(auth)");
    expect(result.current).toMatchObject({ token: null, user: null });
  });

  it("SignOut_ClerkSignOutNemLoi_VanDonDepVaVeManHinhDangNhap", async () => {
    await AsyncStorage.setItem("token", makeUserToken());
    mockClerkSignOut.mockRejectedValue(new Error("clerk down"));
    const { result } = await mountAuth();
    await settled();
    mockReplace.mockClear();

    await act(async () => {
      await result.current.signOut();
    });

    expect(await AsyncStorage.getItem("token")).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/(auth)");
  });
});

describe("updateToken", () => {
  it("UpdateToken_TokenMoiCoTenMoi_LuuVaCapNhatUser", async () => {
    const { result } = await mountAuth();
    await settled();
    const fresh = makeUserToken({ name: "Mới" });

    await act(async () => {
      await result.current.updateToken(fresh);
    });

    expect(await AsyncStorage.getItem("token")).toBe(fresh);
    expect(result.current.user?.name).toBe("Mới");
  });

  it.each([[""], [undefined as any], [null as any]])("UpdateToken_GiaTri(%p)_BoQuaKhongLuu", async (value) => {
    const { result } = await mountAuth();
    await settled();

    await act(async () => {
      await result.current.updateToken(value);
    });

    expect(await AsyncStorage.getItem("token")).toBeNull();
  });

  it("UpdateToken_TokenDaHetHan_NemLoiVaKhongLuu", async () => {
    const { result } = await mountAuth();
    await settled();

    await act(async () => {
      await expect(result.current.updateToken(makeUserToken({}, -5))).rejects.toThrow("JWT đã hết hạn");
    });

    expect(await AsyncStorage.getItem("token")).toBeNull();
  });
});

describe("useAuth ngoài Provider", () => {
  it("UseAuth_NgoaiProvider_TraGiaTriMacDinhRong", async () => {
    const { result } = await renderHook(() => useAuth());
    expect(result.current).toMatchObject({ token: null, user: null });
    await expect(result.current.signIn("a", "b")).resolves.toBeUndefined();
  });
});
