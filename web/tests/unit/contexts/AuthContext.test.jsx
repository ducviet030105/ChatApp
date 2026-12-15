import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeJwt, makeUserToken, nowSec } from "../../setup/factories";

// ---------- Mock phụ thuộc ngoài: Clerk + authService ----------
const h = vi.hoisted(() => ({
  clerk: {},
  clerkUser: null,
  login: vi.fn(),
  register: vi.fn(),
  clerkLogin: vi.fn(),
}));
vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => h.clerk,
  useUser: () => ({ user: h.clerkUser }),
}));
vi.mock("../../../src/services/authService", () => ({
  login: h.login,
  register: h.register,
  clerkLogin: h.clerkLogin,
}));

import { AuthProvider } from "../../../src/contexts/AuthContext";
import { useAuth } from "../../../src/contexts/authStore";

const TOKEN_KEY = "tami_token";
const wrapper = ({ children }) => <AuthProvider>{children}</AuthProvider>;
const mountAuth = () => renderHook(() => useAuth(), { wrapper });

beforeEach(() => {
  vi.clearAllMocks();
  h.clerkUser = null;
  h.clerk = { isLoaded: true, isSignedIn: false, signOut: vi.fn().mockResolvedValue(), getToken: vi.fn() };
});

describe("AuthProvider – trạng thái ban đầu", () => {
  it("KhoiTao_KhongCoTokenVaClerkChuaDangNhap_ChuaDangNhap", () => {
    const { result } = mountAuth();

    expect(result.current).toMatchObject({ isSignedIn: false, isJwt: false, isClerk: false, authType: null, user: null });
  });

  it("KhoiTao_CoTokenJwtConHan_DangNhapBangJwtVaChuanHoaUser", () => {
    // Arrange
    localStorage.setItem(TOKEN_KEY, makeUserToken({ id: "u9", name: "An", email: "an@test.com", avatar: "http://img/an.png" }));

    // Act
    const { result } = mountAuth();

    // Assert
    expect(result.current).toMatchObject({ isSignedIn: true, isJwt: true, authType: "jwt" });
    expect(result.current.user).toEqual({
      _id: "u9",
      id: "u9",
      name: "An",
      fullName: "An",
      email: "an@test.com",
      avatar: "http://img/an.png",
      imageUrl: "http://img/an.png",
      primaryEmailAddress: { emailAddress: "an@test.com" },
    });
  });

  it("KhoiTao_TokenDaHetHan_XoaTokenVaVeTrangThaiChuaDangNhap", async () => {
    // Arrange
    localStorage.setItem(TOKEN_KEY, makeUserToken({}, -60));

    // Act
    const { result } = mountAuth();

    // Assert
    await waitFor(() => expect(result.current.isSignedIn).toBe(false));
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(result.current.user).toBeNull();
  });

  it("KhoiTao_TokenKhongCoExp_BiXemLaKhongHopLeVaBiXoa", async () => {
    localStorage.setItem(TOKEN_KEY, makeJwt({ user: { id: "1" } }));

    const { result } = mountAuth();

    await waitFor(() => expect(result.current.isSignedIn).toBe(false));
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("KhoiTao_TokenRac_BiXoaKhongNemLoi", async () => {
    localStorage.setItem(TOKEN_KEY, "khong-phai-jwt");

    const { result } = mountAuth();

    await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBeNull());
    expect(result.current.isSignedIn).toBe(false);
  });
});

describe("AuthProvider – isLoaded", () => {
  it("IsLoaded_ClerkChuaNapVaKhongCoJwt_False", () => {
    h.clerk.isLoaded = false;
    expect(mountAuth().result.current.isLoaded).toBe(false);
  });

  it("IsLoaded_ClerkChuaNapNhungDaCoJwt_TrueKhongCanChoClerk", () => {
    h.clerk.isLoaded = false;
    localStorage.setItem(TOKEN_KEY, makeUserToken());
    expect(mountAuth().result.current.isLoaded).toBe(true);
  });
});

describe("AuthProvider – đăng nhập bằng Clerk (Google)", () => {
  beforeEach(() => {
    h.clerk.isSignedIn = true;
    h.clerkUser = {
      id: "clerk_1",
      fullName: "Nguyen Van A",
      username: "nva",
      firstName: "Nguyen",
      imageUrl: "http://img/g.png",
      primaryEmailAddress: { emailAddress: "g@test.com" },
    };
  });

  it("ClerkDangNhap_ChuaDoiJwtTaMi_ChuaTinhLaDangNhapNhungUserDuocChuanHoa", () => {
    // Chỉ coi là đã đăng nhập khi có JWT TaMi (isSignedIn = isJwt), phiên Clerk mới là bước trung gian
    const { result } = mountAuth();

    expect(result.current).toMatchObject({ isSignedIn: false, isJwt: false, isClerk: true, authType: "clerk" });
    expect(result.current.user).toMatchObject({
      id: "clerk_1",
      name: "Nguyen Van A",
      email: "g@test.com",
      avatar: "http://img/g.png",
    });
  });

  it.each([
    ["fullName", { fullName: "Full", username: "un", firstName: "fn" }, "Full"],
    ["username khi thiếu fullName", { fullName: "", username: "un", firstName: "fn" }, "un"],
    ["firstName khi thiếu hai cái trước", { fullName: "", username: "", firstName: "fn" }, "fn"],
    ["chuỗi rỗng khi thiếu hết", { fullName: "", username: "", firstName: "" }, ""],
  ])("ClerkDangNhap_TenLayTu%s", (_label, over, expected) => {
    h.clerkUser = { ...h.clerkUser, ...over };
    expect(mountAuth().result.current.user.name).toBe(expected);
  });

  it("ClerkDoiToken_PhienHopLe_GoiClerkLoginVaDangNhapBangJwtTaMi", async () => {
    // Arrange
    h.clerk.sessionId = "sess_1";
    h.clerk.getToken.mockResolvedValue("clerk-token");
    const jwt = makeUserToken({ id: "u1", name: "Google User", email: "g@test.com" });
    h.clerkLogin.mockResolvedValue({ success: true, token: jwt });

    // Act
    const { result } = mountAuth();

    // Assert
    await waitFor(() => expect(result.current).toMatchObject({ isSignedIn: true, isJwt: true, authType: "jwt" }));
    expect(h.clerkLogin).toHaveBeenCalledTimes(1);
    expect(h.clerkLogin).toHaveBeenCalledWith("clerk-token");
    expect(localStorage.getItem(TOKEN_KEY)).toBe(jwt);
    expect(result.current.exchanging).toBe(false);
  });

  it("ClerkDoiToken_BackendTuChoi_BaoAuthErrorVaDangXuatClerk", async () => {
    h.clerk.sessionId = "sess_1";
    h.clerk.getToken.mockResolvedValue("clerk-token");
    h.clerkLogin.mockRejectedValue(new Error("Đăng nhập bằng Google thất bại"));

    const { result } = mountAuth();

    await waitFor(() => expect(result.current.authError).toBe("Đăng nhập bằng Google thất bại"));
    expect(h.clerk.signOut).toHaveBeenCalledTimes(1);
    expect(result.current.isSignedIn).toBe(false);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("ClerkDoiToken_KhongLayDuocTokenClerk_BaoLoiVaKhongGoiBackend", async () => {
    h.clerk.sessionId = "sess_1";
    h.clerk.getToken.mockResolvedValue(null);

    const { result } = mountAuth();

    await waitFor(() => expect(result.current.authError).toBe("Không lấy được phiên đăng nhập Google"));
    expect(h.clerkLogin).not.toHaveBeenCalled();
    expect(h.clerk.signOut).toHaveBeenCalledTimes(1);
  });

  it("DongThoiCoJwtVaClerk_UuTienJwt", () => {
    localStorage.setItem(TOKEN_KEY, makeUserToken({ id: "jwt-user", name: "JwtUser" }));

    const { result } = mountAuth();

    expect(result.current.authType).toBe("jwt");
    expect(result.current.user.name).toBe("JwtUser");
  });
});

describe("signIn", () => {
  it("SignIn_BackendTraToken_LuuLocalStorageVaCapNhatUser", async () => {
    // Arrange
    const token = makeUserToken({ id: "u2", name: "Bình" });
    h.login.mockResolvedValue({ success: true, token });
    const { result } = mountAuth();

    // Act
    let data;
    await act(async () => {
      data = await result.current.signIn("b@test.com", "12345678");
    });

    // Assert
    expect(h.login).toHaveBeenCalledWith("b@test.com", "12345678");
    expect(data.token).toBe(token);
    expect(localStorage.getItem(TOKEN_KEY)).toBe(token);
    expect(result.current).toMatchObject({ isSignedIn: true, authType: "jwt", token });
    expect(result.current.user.name).toBe("Bình");
  });

  it("SignIn_BackendKhongTraToken_NemLoiVaKhongLuuGi", async () => {
    h.login.mockResolvedValue({ success: true });
    const { result } = mountAuth();

    await act(async () => {
      await expect(result.current.signIn("a@test.com", "1")).rejects.toThrow("Login failed: no token returned");
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(result.current.isSignedIn).toBe(false);
  });

  it("SignIn_ServiceNemLoiSaiMatKhau_LoiDuocLanTruyenLenVaChuaDangNhap", async () => {
    h.login.mockRejectedValue(new Error("Sai email hoặc mật khẩu"));
    const { result } = mountAuth();

    await act(async () => {
      await expect(result.current.signIn("a@test.com", "sai")).rejects.toThrow("Sai email hoặc mật khẩu");
    });

    expect(result.current.isSignedIn).toBe(false);
  });
});

describe("signUp", () => {
  it("SignUp_DuLieuHopLe_GoiRegisterKemAvatarMacDinhRongVaDangNhapLuon", async () => {
    // Arrange
    const token = makeUserToken({ name: "Mới" });
    h.register.mockResolvedValue({ token });
    const { result } = mountAuth();

    // Act
    await act(async () => {
      await result.current.signUp({ name: "Mới", email: "m@test.com", password: "12345678" });
    });

    // Assert
    expect(h.register).toHaveBeenCalledWith({ name: "Mới", email: "m@test.com", password: "12345678", avatar: "" });
    expect(result.current.isSignedIn).toBe(true);
    expect(localStorage.getItem(TOKEN_KEY)).toBe(token);
  });

  it("SignUp_BackendKhongTraToken_NemLoi", async () => {
    h.register.mockResolvedValue({});
    const { result } = mountAuth();
    await act(async () => {
      await expect(result.current.signUp({ name: "A", email: "a@test.com", password: "12345678" })).rejects.toThrow(
        "Registration failed: no token returned",
      );
    });
  });
});

describe("signOut", () => {
  it("SignOut_DangNhapJwt_XoaTokenVaVeChuaDangNhapKhongGoiClerk", async () => {
    localStorage.setItem(TOKEN_KEY, makeUserToken());
    const { result } = mountAuth();

    await act(async () => {
      await result.current.signOut();
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(result.current.isSignedIn).toBe(false);
    expect(h.clerk.signOut).not.toHaveBeenCalled();
  });

  it("SignOut_DangNhapClerk_GoiClerkSignOutDungMotLan", async () => {
    h.clerk.isSignedIn = true;
    h.clerkUser = { id: "c1", primaryEmailAddress: { emailAddress: "g@test.com" } };
    const { result } = mountAuth();

    await act(async () => {
      await result.current.signOut();
    });

    expect(h.clerk.signOut).toHaveBeenCalledTimes(1);
  });

  it("SignOut_ClerkSignOutNemLoi_BoQuaVaVanXoaToken", async () => {
    localStorage.setItem(TOKEN_KEY, makeUserToken());
    h.clerk.isSignedIn = true;
    h.clerk.signOut.mockRejectedValue(new Error("clerk down"));
    const { result } = mountAuth();

    await act(async () => {
      await expect(result.current.signOut()).resolves.toBeUndefined();
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
});

describe("getToken", () => {
  it("GetToken_DangNhapJwt_TraTokenJwt", async () => {
    const token = makeUserToken();
    localStorage.setItem(TOKEN_KEY, token);
    const { result } = mountAuth();
    expect(await result.current.getToken()).toBe(token);
  });

  it("GetToken_DangNhapClerkChuaDoiJwt_TraNullKhongDungTokenClerk", async () => {
    // Socket/HTTP của TaMi chỉ chấp nhận JWT backend, không dùng token Clerk
    h.clerk.isSignedIn = true;
    h.clerk.getToken.mockResolvedValue("clerk-token");
    h.clerkUser = { id: "c1", primaryEmailAddress: { emailAddress: "g@test.com" } };
    const { result } = mountAuth();
    expect(await result.current.getToken()).toBeNull();
  });

  it("GetToken_ChuaDangNhap_TraNull", async () => {
    const { result } = mountAuth();
    expect(await result.current.getToken()).toBeNull();
  });
});

describe("updateToken", () => {
  it("UpdateToken_TokenMoiCoTenMoi_LuuVaCapNhatUser", () => {
    localStorage.setItem(TOKEN_KEY, makeUserToken({ name: "Cũ" }));
    const { result } = mountAuth();
    const fresh = makeUserToken({ name: "Mới" });

    act(() => result.current.updateToken(fresh));

    expect(localStorage.getItem(TOKEN_KEY)).toBe(fresh);
    expect(result.current.user.name).toBe("Mới");
  });

  it.each([[null], [undefined], [""]])("UpdateToken_GiaTri(%s)_BoQua", (value) => {
    const original = makeUserToken({ name: "Giữ" });
    localStorage.setItem(TOKEN_KEY, original);
    const { result } = mountAuth();

    act(() => result.current.updateToken(value));

    expect(localStorage.getItem(TOKEN_KEY)).toBe(original);
    expect(result.current.user.name).toBe("Giữ");
  });
});

describe("useAuth", () => {
  it("UseAuth_NgoaiAuthProvider_NemLoi", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow("useAuth must be used within <AuthProvider>");
  });
});
