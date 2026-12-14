import axios from "axios";
import { API_URL } from "@/constants";
import { login, loginWithGoogle, register } from "@/services/authServices";

jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;

// axios lỗi giống backend: error.response.data.message
const apiError = (message: string) => Object.assign(new Error("Request failed"), { response: { data: { message } } });

describe("login", () => {
  it("Login_ThongTinDung_GoiPostDungUrlVaBodyRoiTraVeData", async () => {
    mockedAxios.post.mockResolvedValue({ data: { token: "jwt-1" } });

    const result = await login("a@test.com", "123456");

    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    expect(mockedAxios.post).toHaveBeenCalledWith(`${API_URL}/auth/login`, { email: "a@test.com", password: "123456" });
    expect(result).toEqual({ token: "jwt-1" });
  });

  it("Login_BackendBao400_NemLoiVoiMessageCuaBackend", async () => {
    mockedAxios.post.mockRejectedValue(apiError("Sai email hoặc mật khẩu"));
    await expect(login("a@test.com", "sai")).rejects.toThrow("Sai email hoặc mật khẩu");
  });

  it("Login_MatMang_NemLoiKhongRong", async () => {
    mockedAxios.post.mockRejectedValue(new Error("Network Error"));
    await expect(login("a@test.com", "1")).rejects.toThrow(/.+/);
  });
});

describe("register", () => {
  it("Register_DuLieuHopLe_GoiPostDungThuTuThamSoVaTraVeData", async () => {
    mockedAxios.post.mockResolvedValue({ data: { token: "jwt-2" } });

    const result = await register("a@test.com", "12345678", "An", "http://img/a.png");

    expect(mockedAxios.post).toHaveBeenCalledWith(`${API_URL}/auth/register`, {
      name: "An",
      avatar: "http://img/a.png",
      email: "a@test.com",
      password: "12345678",
    });
    expect(result.token).toBe("jwt-2");
  });

  it("Register_KhongCoAvatar_GuiAvatarUndefined", async () => {
    mockedAxios.post.mockResolvedValue({ data: {} });
    await register("a@test.com", "12345678", "An");
    expect((mockedAxios.post.mock.calls[0][1] as any).avatar).toBeUndefined();
  });

  it("Register_EmailDaTonTai409_NemLoiVoiMessageCuaBackend", async () => {
    mockedAxios.post.mockRejectedValue(apiError("User already exists"));
    await expect(register("a@test.com", "1", "An")).rejects.toThrow("User already exists");
  });
});

describe("loginWithGoogle", () => {
  const mockFetch = (body: any, ok = true) => {
    const fn = jest.fn().mockResolvedValue({ ok, json: () => Promise.resolve(body) });
    (global as any).fetch = fn;
    return fn;
  };

  it("LoginWithGoogle_TokenClerkHopLe_PostKemBearerTokenRoiTraVeJwt", async () => {
    // Arrange
    const fetchMock = mockFetch({ success: true, token: "jwt-g" });

    // Act
    const result = await loginWithGoogle("clerk-token");

    // Assert
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/auth/clerk`, {
      method: "POST",
      headers: { Authorization: "Bearer clerk-token" },
    });
    expect(result.token).toBe("jwt-g");
  });

  it("LoginWithGoogle_BackendTuChoi_NemLoiKhongRong", async () => {
    mockFetch({ success: false, message: "Token Clerk không hợp lệ" }, false);
    await expect(loginWithGoogle("bad")).rejects.toThrow(/.+/);
  });
});
