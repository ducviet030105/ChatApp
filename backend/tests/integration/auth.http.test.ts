import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock dịch vụ ngoài (Clerk) – không gọi mạng thật
const clerkMock = vi.hoisted(() => ({ verifyToken: vi.fn(), getUser: vi.fn() }));
vi.mock("@clerk/backend", () => ({
  createClerkClient: () => ({ users: { getUser: clerkMock.getUser } }),
  verifyToken: clerkMock.verifyToken,
}));

import User from "../../src/modals/User.js";
import authRoutes from "../../src/routes/authRoutes.js";
import { createUser } from "../setup/factories.js";

const app = express();
app.use(express.json());
app.use("/auth", authRoutes);

const decode = (token: string) => jwt.verify(token, process.env.JWT_SECRET!) as any;

describe("POST /auth/register", () => {
  const body = { name: "Vux", email: "vux@test.com", password: "123456" };

  it.each(["name", "email", "password"])("Register_Thieu%s_Tra400", async (field) => {
    // Arrange
    const payload: any = { ...body };
    delete payload[field];

    // Act
    const res = await request(app).post("/auth/register").send(payload);

    // Assert
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: expect.any(String) });
  });

  it("Register_DuLieuHopLe_Tra201KemTokenDungCauTruc", async () => {
    // Act
    const res = await request(app).post("/auth/register").send(body);

    // Assert
    expect(res.status).toBe(201);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({ success: true, message: expect.any(String), token: expect.any(String) });
    expect(decode(res.body.token).user).toMatchObject({ email: "vux@test.com", name: "Vux" });
  });

  it("Register_DuLieuHopLe_MatKhauLuuDangHash", async () => {
    // Act
    await request(app).post("/auth/register").send(body);

    // Assert
    const saved = await User.findOne({ email: body.email });
    expect(saved!.password).not.toBe(body.password);
    expect(await bcrypt.compare(body.password, saved!.password!)).toBe(true);
  });

  it("Register_KhongCoAvatar_LuuAvatarRong", async () => {
    await request(app).post("/auth/register").send(body);
    expect((await User.findOne({ email: body.email }))!.avatar).toBe("");
  });

  it("Register_CoAvatar_LuuDungAvatar", async () => {
    await request(app).post("/auth/register").send({ ...body, avatar: "http://img/b.png" });
    expect((await User.findOne({ email: body.email }))!.avatar).toBe("http://img/b.png");
  });

  it.each([["cùng email", "vux@test.com"], ["email khác hoa thường", "VUX@TEST.COM"]])(
    "Register_EmailDaTonTai(%s)_Tra409VaKhongTaoThem",
    async (_label, email) => {
      // Arrange
      await request(app).post("/auth/register").send(body);

      // Act
      const res = await request(app).post("/auth/register").send({ ...body, email });

      // Assert
      expect(res.status).toBe(409);
      expect(await User.countDocuments()).toBe(1);
    },
  );
});

describe("POST /auth/login", () => {
  beforeEach(async () => {
    await createUser({ email: "login@test.com", password: "secret1" });
  });

  it.each(["email", "password"])("Login_Thieu%s_Tra400", async (field) => {
    const payload: any = { email: "login@test.com", password: "secret1" };
    delete payload[field];
    const res = await request(app).post("/auth/login").send(payload);
    expect(res.status).toBe(400);
  });

  it("Login_EmailKhongTonTai_Tra400", async () => {
    const res = await request(app).post("/auth/login").send({ email: "nobody@test.com", password: "secret1" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Sai email hoặc mật khẩu");
  });

  it("Login_SaiMatKhau_Tra400CungThongBaoVoiEmailSai", async () => {
    // (cùng thông báo ⇒ không lộ email có tồn tại hay không)
    const res = await request(app).post("/auth/login").send({ email: "login@test.com", password: "wrong" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Sai email hoặc mật khẩu");
  });

  it("Login_TaiKhoanGoogleKhongCoPassword_Tra400", async () => {
    await createUser({ email: "google@test.com" });
    const res = await request(app).post("/auth/login").send({ email: "google@test.com", password: "x" });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain("Google");
  });

  it("Login_DungThongTin_Tra200KemTokenDungCauTruc", async () => {
    // Act
    const res = await request(app).post("/auth/login").send({ email: "login@test.com", password: "secret1" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({ success: true, token: expect.any(String) });
    expect(decode(res.body.token).user.email).toBe("login@test.com");
  });
});

describe("POST /auth/clerk", () => {
  const clerkUser = (over: Record<string, unknown> = {}) => ({
    emailAddresses: [{ id: "e1", emailAddress: "New@Test.com", verification: { status: "verified" } }],
    primaryEmailAddressId: "e1",
    firstName: "Nguyen",
    lastName: "Van A",
    imageUrl: "http://img/clerk.png",
    ...over,
  });

  beforeEach(() => {
    clerkMock.verifyToken.mockReset().mockResolvedValue({ sub: "clerk_1" });
    clerkMock.getUser.mockReset().mockResolvedValue(clerkUser());
  });

  it("ClerkLogin_ThieuToken_Tra401", async () => {
    const res = await request(app).post("/auth/clerk").send({});
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: "Thiếu token" });
  });

  it("ClerkLogin_TokenClerkKhongHopLe_Tra401", async () => {
    clerkMock.verifyToken.mockRejectedValue(new Error("invalid"));
    const res = await request(app).post("/auth/clerk").set("Authorization", "Bearer bad");
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Token Clerk không hợp lệ");
  });

  it("ClerkLogin_UserMoi_TaoTaiKhoanEmailLowercaseTenGhepAvatarClerk", async () => {
    // Act
    const res = await request(app).post("/auth/clerk").set("Authorization", "Bearer t");

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, token: expect.any(String) });
    expect(await User.findOne({ clerkId: "clerk_1" })).toMatchObject({
      email: "new@test.com",
      name: "Nguyen Van A",
      avatar: "http://img/clerk.png",
    });
  });

  it("ClerkLogin_KhongCoHoTen_LayPhanTruocAtCuaEmailLamTen", async () => {
    clerkMock.getUser.mockResolvedValue(clerkUser({ firstName: null, lastName: null }));
    await request(app).post("/auth/clerk").set("Authorization", "Bearer t");
    expect((await User.findOne({ clerkId: "clerk_1" }))!.name).toBe("new");
  });

  it("ClerkLogin_KhongCoEmail_Tra400", async () => {
    clerkMock.getUser.mockResolvedValue(clerkUser({ emailAddresses: [] }));
    const res = await request(app).post("/auth/clerk").set("Authorization", "Bearer t");
    expect(res.status).toBe(400);
  });

  it("ClerkLogin_EmailTrungNhungChuaXacMinh_Tra403VaKhongLienKet", async () => {
    // Arrange
    await createUser({ email: "new@test.com", password: "x12345" });
    clerkMock.getUser.mockResolvedValue(
      clerkUser({ emailAddresses: [{ id: "e1", emailAddress: "new@test.com", verification: { status: "unverified" } }] }),
    );

    // Act
    const res = await request(app).post("/auth/clerk").set("Authorization", "Bearer t");

    // Assert
    expect(res.status).toBe(403);
    expect((await User.findOne({ email: "new@test.com" }))!.clerkId).toBeUndefined();
  });

  it("ClerkLogin_EmailTrungDaXacMinh_LienKetClerkIdKhongTaoUserMoi", async () => {
    await createUser({ email: "new@test.com", avatar: "http://img/old.png" });

    const res = await request(app).post("/auth/clerk").set("Authorization", "Bearer t");

    expect(res.status).toBe(200);
    expect(await User.countDocuments()).toBe(1);
    const u = await User.findOne({ email: "new@test.com" });
    expect(u).toMatchObject({ clerkId: "clerk_1", avatar: "http://img/old.png" });
  });

  it("ClerkLogin_EmailTrungAvatarRong_LayAvatarTuClerk", async () => {
    await createUser({ email: "new@test.com" });
    await request(app).post("/auth/clerk").set("Authorization", "Bearer t");
    expect((await User.findOne({ email: "new@test.com" }))!.avatar).toBe("http://img/clerk.png");
  });

  it("ClerkLogin_DaLienKetClerkId_DangNhapLaiCungUser", async () => {
    // Arrange
    const existing = await createUser({ email: "other@test.com", clerkId: "clerk_1" });

    // Act
    const res = await request(app).post("/auth/clerk").set("Authorization", "Bearer t");

    // Assert
    expect(await User.countDocuments()).toBe(1);
    expect(decode(res.body.token).user.id).toBe(existing.id);
  });
});
