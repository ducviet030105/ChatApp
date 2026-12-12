import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_URL, login, register } from "../../../src/services/authService";

vi.mock("axios");

// axios lỗi giống backend: error.response.data.message
const apiError = (message) => Object.assign(new Error("Request failed"), { response: { data: { message } } });

beforeEach(() => vi.clearAllMocks());

describe("AUTH_URL", () => {
  it("AuthUrl_BienMoiTruongCoDauGachCheoCuoi_BoDauGachCheo", () => {
    expect(AUTH_URL).toBe("http://auth.test");
  });
});

describe("login", () => {
  it("Login_ThongTinDung_GoiPostDungUrlVaBodyRoiTraVeData", async () => {
    // Arrange
    axios.post.mockResolvedValue({ data: { success: true, token: "jwt-1" } });

    // Act
    const result = await login("a@test.com", "123456");

    // Assert
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith("http://auth.test/auth/login", {
      email: "a@test.com",
      password: "123456",
    });
    expect(result).toEqual({ success: true, token: "jwt-1" });
  });

  it("Login_BackendBao400_NemLoiVoiMessageCuaBackend", async () => {
    axios.post.mockRejectedValue(apiError("Sai email hoặc mật khẩu"));
    await expect(login("a@test.com", "sai")).rejects.toThrow("Sai email hoặc mật khẩu");
  });

  it("Login_MatMang_NemLoiThongBaoMacDinhVaGiuCause", async () => {
    // Arrange: lỗi mạng không có response
    const networkError = new Error("Network Error");
    axios.post.mockRejectedValue(networkError);

    // Act
    const err = await login("a@test.com", "1").catch((e) => e);

    // Assert
    expect(err.message).toBe("Login failed");
    expect(err.cause).toBe(networkError);
  });
});

describe("register", () => {
  it("Register_DuLieuHopLe_GoiPostKemAvatarMacDinhRong", async () => {
    axios.post.mockResolvedValue({ data: { token: "jwt-2" } });

    const result = await register({ name: "A", email: "a@test.com", password: "12345678" });

    expect(axios.post).toHaveBeenCalledWith("http://auth.test/auth/register", {
      name: "A",
      email: "a@test.com",
      password: "12345678",
      avatar: "",
    });
    expect(result.token).toBe("jwt-2");
  });

  it("Register_CoAvatar_GuiKemAvatar", async () => {
    axios.post.mockResolvedValue({ data: {} });
    await register({ name: "A", email: "a@test.com", password: "12345678", avatar: "http://img/a.png" });
    expect(axios.post.mock.calls[0][1].avatar).toBe("http://img/a.png");
  });

  it("Register_EmailDaTonTai409_NemLoiVoiMessageCuaBackend", async () => {
    axios.post.mockRejectedValue(apiError("User already exists"));
    await expect(register({ name: "A", email: "a@test.com", password: "1" })).rejects.toThrow("User already exists");
  });

  it("Register_MatMang_NemLoiThongBaoMacDinh", async () => {
    axios.post.mockRejectedValue(new Error("Network Error"));
    await expect(register({ name: "A", email: "a@test.com", password: "1" })).rejects.toThrow("Registration failed");
  });
});
