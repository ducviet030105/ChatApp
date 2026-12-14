import { act, renderHook } from "@testing-library/react-native";
import { Alert } from "react-native";

// ---------- Test double ----------
const mockStartSSOFlow = jest.fn();
const mockSetActive = jest.fn();
const mockClerk: any = { session: null, signOut: jest.fn() };
const mockUpdateToken = jest.fn();
const mockReplace = jest.fn();
const mockLoginWithGoogle = jest.fn();
const mockConnectSocket = jest.fn();

jest.mock("@clerk/expo", () => ({ useSSO: () => ({ startSSOFlow: mockStartSSOFlow }), useClerk: () => mockClerk }));
jest.mock("expo-auth-session", () => ({ makeRedirectUri: () => "myapp://redirect" }));
jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("@/contexts/authContext", () => ({ useAuth: () => ({ updateToken: mockUpdateToken }) }));
jest.mock("@/services/authServices", () => ({ loginWithGoogle: (...a: any[]) => mockLoginWithGoogle(...a) }));
jest.mock("@/socket/socket", () => ({ connectSocket: (...a: any[]) => mockConnectSocket(...a) }));

import useAuthSocial from "@/hooks/ueSocialAuth";

const run = async () => {
  const { result } = await renderHook(() => useAuthSocial());
  await act(async () => {
    await result.current.handleSocialAuth("oauth_google");
  });
  return result;
};

beforeEach(() => {
  mockClerk.session = { getToken: jest.fn().mockResolvedValue("clerk-token") };
  mockClerk.signOut.mockResolvedValue(undefined);
  mockStartSSOFlow.mockResolvedValue({ createdSessionId: "sess-1", setActive: mockSetActive });
  mockSetActive.mockResolvedValue(undefined);
  mockLoginWithGoogle.mockResolvedValue({ token: "app-jwt" });
  mockUpdateToken.mockResolvedValue(undefined);
  mockConnectSocket.mockResolvedValue({});
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

describe("useAuthSocial.handleSocialAuth", () => {
  it("HandleSocialAuth_GoogleThanhCong_DoiTokenClerkLayJwtKetNoiSocketVaVaoTabs", async () => {
    // Act
    await run();

    // Assert
    expect(mockStartSSOFlow).toHaveBeenCalledWith({ strategy: "oauth_google", redirectUrl: "myapp://redirect" });
    expect(mockSetActive).toHaveBeenCalledWith({ session: "sess-1" });
    expect(mockLoginWithGoogle).toHaveBeenCalledWith("clerk-token");
    expect(mockUpdateToken).toHaveBeenCalledWith("app-jwt");
    expect(mockConnectSocket).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it("HandleSocialAuth_ThanhCong_ThuTuGoiDungSsoRoiSetActiveRoiLoginRoiUpdateRoiSocket", async () => {
    const order: string[] = [];
    mockStartSSOFlow.mockImplementation(async () => (order.push("sso"), { createdSessionId: "s", setActive: mockSetActive }));
    mockSetActive.mockImplementation(async () => void order.push("setActive"));
    mockLoginWithGoogle.mockImplementation(async () => (order.push("login"), { token: "t" }));
    mockUpdateToken.mockImplementation(async () => void order.push("updateToken"));
    mockConnectSocket.mockImplementation(async () => void order.push("socket"));

    await run();

    expect(order).toEqual(["sso", "setActive", "login", "updateToken", "socket"]);
  });

  it("HandleSocialAuth_DangCoSessionClerkCu_DangXuatTruocKhiDangNhapMoi", async () => {
    const order: string[] = [];
    mockClerk.signOut.mockImplementation(async () => void order.push("signOut"));
    mockStartSSOFlow.mockImplementation(async () => (order.push("sso"), { createdSessionId: "s", setActive: mockSetActive }));

    await run();

    expect(order.slice(0, 2)).toEqual(["signOut", "sso"]);
  });

  it("HandleSocialAuth_KhongCoSessionCu_KhongGoiSignOut", async () => {
    mockClerk.session = { getToken: jest.fn().mockResolvedValue("t") };
    // session tồn tại sau khi setActive; trước đó giả lập chưa có
    const sessionLater = mockClerk.session;
    mockClerk.session = null;
    mockSetActive.mockImplementation(async () => void (mockClerk.session = sessionLater));

    await run();

    expect(mockClerk.signOut).not.toHaveBeenCalled();
  });

  it("HandleSocialAuth_NguoiDungHuyDangNhap_KhongLamGiThemVaKhongBaoLoi", async () => {
    mockStartSSOFlow.mockResolvedValue({ createdSessionId: null, setActive: undefined });

    const result = await run();

    expect(mockSetActive).not.toHaveBeenCalled();
    expect(mockLoginWithGoogle).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(result.current.loadingStrategy).toBeNull();
  });

  it("HandleSocialAuth_KhongLayDuocTokenClerk_BaoLoiVaKhongGoiBackend", async () => {
    mockClerk.session = { getToken: jest.fn().mockResolvedValue(null) };

    await run();

    expect(Alert.alert).toHaveBeenCalledWith("Đăng nhập thất bại", "Không lấy được token Clerk");
    expect(mockLoginWithGoogle).not.toHaveBeenCalled();
  });

  it("HandleSocialAuth_BackendTuChoi_BaoLoiVoiMessageVaKhongVaoTabs", async () => {
    mockLoginWithGoogle.mockRejectedValue(new Error("Token Clerk không hợp lệ"));

    await run();

    expect(Alert.alert).toHaveBeenCalledWith("Đăng nhập thất bại", "Token Clerk không hợp lệ");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("HandleSocialAuth_LoiKhongCoMessage_BaoThongBaoMacDinh", async () => {
    mockStartSSOFlow.mockRejectedValue({});

    await run();

    expect(Alert.alert).toHaveBeenCalledWith("Đăng nhập thất bại", "Không thể đăng nhập bằng Google");
  });

  it("HandleSocialAuth_SauKhiXong_LoadingStrategyVeNull", async () => {
    mockLoginWithGoogle.mockRejectedValue(new Error("x"));
    const result = await run();
    expect(result.current.loadingStrategy).toBeNull();
  });

  it("HandleSocialAuth_BamLanHaiKhiDangXuLy_BiBoQuaChiGoiSsoMotLan", async () => {
    // Arrange: SSO treo cho tới khi ta cho phép
    let release!: (v: any) => void;
    mockStartSSOFlow.mockImplementation(() => new Promise((r) => (release = r)));
    const { result } = await renderHook(() => useAuthSocial());

    // Act
    let first!: Promise<void>;
    await act(async () => {
      first = result.current.handleSocialAuth("oauth_google");
    });
    expect(result.current.loadingStrategy).toBe("oauth_google");
    await act(async () => {
      await result.current.handleSocialAuth("oauth_google");
    });

    // Assert
    expect(mockStartSSOFlow).toHaveBeenCalledTimes(1);
    await act(async () => {
      release({ createdSessionId: null, setActive: undefined });
      await first;
    });
  });
});
