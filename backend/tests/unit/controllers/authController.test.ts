import jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------- Test double (tương đương Moq trong tài liệu) ----------
const m = vi.hoisted(() => {
  const saved: any[] = [];
  class FakeUser {
    static findOne = vi.fn();
    static create = vi.fn();
    static instances: FakeUser[] = [];
    _id = { toString: () => "user-id-1" };
    name?: string;
    email?: string;
    password?: string;
    avatar?: string;
    constructor(data: any) {
      Object.assign(this, data);
      FakeUser.instances.push(this);
    }
    save = vi.fn().mockResolvedValue(undefined);
  }
  return {
    FakeUser,
    saved,
    bcrypt: { genSalt: vi.fn(), hash: vi.fn(), compare: vi.fn() },
    generateToken: vi.fn(),
    verifyToken: vi.fn(),
    getUser: vi.fn(),
  };
});

vi.mock("../../../src/modals/User.js", () => ({ default: m.FakeUser }));
vi.mock("bcryptjs", () => ({ default: m.bcrypt }));
vi.mock("../../../src/utils/token.js", () => ({ generateToken: m.generateToken }));
vi.mock("@clerk/backend", () => ({
  createClerkClient: () => ({ users: { getUser: m.getUser } }),
  verifyToken: m.verifyToken,
}));

import { clerkLogin, loginUser, registerUser } from "../../../src/controller/authController.js";

const mockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};
const mockReq = (body: any = {}, headers: any = {}) => ({ body, headers }) as any;

beforeEach(() => {
  vi.clearAllMocks();
  m.FakeUser.instances.length = 0;
  m.bcrypt.genSalt.mockResolvedValue("salt");
  m.bcrypt.hash.mockResolvedValue("hashed-pw");
  m.generateToken.mockReturnValue("fake-jwt");
});

describe("registerUser", () => {
  it.each(["name", "email", "password"])(
    "RegisterUser_Thieu%s_Tra400VaKhongTruyVanDB",
    async (field) => {
      // Arrange
      const body: any = { name: "A", email: "a@test.com", password: "123456" };
      delete body[field];
      const res = mockRes();

      // Act
      await registerUser(mockReq(body), res);

      // Assert
      expect(res.status).toHaveBeenCalledWith(400);
      expect(m.FakeUser.findOne).not.toHaveBeenCalled();
    },
  );

  it("RegisterUser_EmailDaTonTai_Tra409VaKhongHashKhongLuu", async () => {
    // Arrange
    m.FakeUser.findOne.mockResolvedValue({ email: "a@test.com" });
    const res = mockRes();

    // Act
    await registerUser(mockReq({ name: "A", email: "a@test.com", password: "123456" }), res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ success: false, message: "User already exists" });
    expect(m.bcrypt.hash).not.toHaveBeenCalled();
    expect(m.FakeUser.instances).toHaveLength(0);
  });

  it("RegisterUser_DuLieuHopLe_Tra201VaTokenDungCauTruc", async () => {
    // Arrange
    m.FakeUser.findOne.mockResolvedValue(null);
    const res = mockRes();

    // Act
    await registerUser(mockReq({ name: "A", email: "a@test.com", password: "123456" }), res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Register successfully",
      token: "fake-jwt",
    });
  });

  it("RegisterUser_DuLieuHopLe_LuuMatKhauDaHashVaGoiSaveDungMotLan", async () => {
    // Arrange
    m.FakeUser.findOne.mockResolvedValue(null);

    // Act
    await registerUser(mockReq({ name: "A", email: "a@test.com", password: "123456" }), mockRes());

    // Assert
    const [created] = m.FakeUser.instances;
    expect(m.bcrypt.hash).toHaveBeenCalledWith("123456", "salt");
    expect(created.password).toBe("hashed-pw");
    expect(created.password).not.toBe("123456");
    expect(created.save).toHaveBeenCalledTimes(1);
  });

  it("RegisterUser_KhongCoAvatar_LuuAvatarChuoiRong", async () => {
    m.FakeUser.findOne.mockResolvedValue(null);
    await registerUser(mockReq({ name: "A", email: "a@test.com", password: "1" }), mockRes());
    expect(m.FakeUser.instances[0].avatar).toBe("");
  });

  it("RegisterUser_DBNemLoi_Tra500", async () => {
    // Arrange
    m.FakeUser.findOne.mockRejectedValue(new Error("db down"));
    const res = mockRes();

    // Act
    await registerUser(mockReq({ name: "A", email: "a@test.com", password: "1" }), res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ success: false, message: "Server error" });
  });
});

describe("loginUser", () => {
  it.each(["email", "password"])("LoginUser_Thieu%s_Tra400", async (field) => {
    const body: any = { email: "a@test.com", password: "x" };
    delete body[field];
    const res = mockRes();

    await loginUser(mockReq(body), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(m.FakeUser.findOne).not.toHaveBeenCalled();
  });

  it("LoginUser_EmailKhongTonTai_Tra400VaKhongSoSanhMatKhau", async () => {
    // Arrange
    m.FakeUser.findOne.mockResolvedValue(null);
    const res = mockRes();

    // Act
    await loginUser(mockReq({ email: "x@test.com", password: "1" }), res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].message).toBe("Sai email hoặc mật khẩu");
    expect(m.bcrypt.compare).not.toHaveBeenCalled();
  });

  it("LoginUser_TaiKhoanGoogleKhongCoPassword_Tra400ThongBaoGoogle", async () => {
    m.FakeUser.findOne.mockResolvedValue({ email: "g@test.com" });
    const res = mockRes();

    await loginUser(mockReq({ email: "g@test.com", password: "1" }), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].message).toContain("Google");
    expect(m.bcrypt.compare).not.toHaveBeenCalled();
  });

  it("LoginUser_SaiMatKhau_Tra400VaKhongCapToken", async () => {
    // Arrange
    m.FakeUser.findOne.mockResolvedValue({ password: "hashed" });
    m.bcrypt.compare.mockResolvedValue(false);
    const res = mockRes();

    // Act
    await loginUser(mockReq({ email: "a@test.com", password: "sai" }), res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(400);
    expect(m.generateToken).not.toHaveBeenCalled();
  });

  it("LoginUser_DungThongTin_Tra200KemToken", async () => {
    // Arrange
    const user = { password: "hashed" };
    m.FakeUser.findOne.mockResolvedValue(user);
    m.bcrypt.compare.mockResolvedValue(true);
    const res = mockRes();

    // Act
    await loginUser(mockReq({ email: "a@test.com", password: "dung" }), res);

    // Assert
    expect(m.bcrypt.compare).toHaveBeenCalledWith("dung", "hashed");
    expect(m.generateToken).toHaveBeenCalledWith(user);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, token: "fake-jwt" });
  });

  it("LoginUser_DBNemLoi_Tra500", async () => {
    m.FakeUser.findOne.mockRejectedValue(new Error("db down"));
    const res = mockRes();
    await loginUser(mockReq({ email: "a@test.com", password: "1" }), res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("clerkLogin", () => {
  const clerkUser = (over: any = {}) => ({
    emailAddresses: [{ id: "e1", emailAddress: "New@Test.com", verification: { status: "verified" } }],
    primaryEmailAddressId: "e1",
    firstName: "Nguyen",
    lastName: "Van A",
    imageUrl: "http://img/clerk.png",
    ...over,
  });
  const decode = (res: any) =>
    jwt.verify(res.json.mock.calls[0][0].token, process.env.JWT_SECRET!) as any;

  beforeEach(() => {
    m.verifyToken.mockResolvedValue({ sub: "clerk_1" });
    m.getUser.mockResolvedValue(clerkUser());
  });

  it("ClerkLogin_ThieuToken_Tra401VaKhongGoiClerk", async () => {
    const res = mockRes();
    await clerkLogin(mockReq({}), res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(m.verifyToken).not.toHaveBeenCalled();
  });

  it("ClerkLogin_TokenClerkKhongHopLe_Tra401", async () => {
    m.verifyToken.mockRejectedValue(new Error("invalid"));
    const res = mockRes();
    await clerkLogin(mockReq({}, { authorization: "Bearer bad" }), res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(m.FakeUser.findOne).not.toHaveBeenCalled();
  });

  it("ClerkLogin_TokenTrongBody_DuocChapNhanVaBoTienToBearer", async () => {
    m.FakeUser.findOne.mockResolvedValue({ _id: { toString: () => "1" }, email: "e", name: "n", avatar: "" });
    await clerkLogin(mockReq({}, { authorization: "Bearer header-token" }), mockRes());
    expect(m.verifyToken).toHaveBeenLastCalledWith("header-token", expect.anything());
    await clerkLogin(mockReq({ token: "body-token" }), mockRes());
    expect(m.verifyToken).toHaveBeenLastCalledWith("body-token", expect.anything());
  });

  it("ClerkLogin_TaiKhoanKhongCoEmail_Tra400", async () => {
    m.getUser.mockResolvedValue(clerkUser({ emailAddresses: [] }));
    const res = mockRes();
    await clerkLogin(mockReq({ token: "t" }), res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("ClerkLogin_UserMoi_TaoTaiKhoanVoiEmailLowercaseVaTenGhep", async () => {
    // Arrange
    m.FakeUser.findOne.mockResolvedValue(null);
    m.FakeUser.create.mockResolvedValue({
      _id: { toString: () => "new-id" },
      email: "new@test.com",
      name: "Nguyen Van A",
      avatar: "http://img/clerk.png",
    });
    const res = mockRes();

    // Act
    await clerkLogin(mockReq({ token: "t" }), res);

    // Assert
    expect(m.FakeUser.create).toHaveBeenCalledWith({
      clerkId: "clerk_1",
      email: "new@test.com",
      name: "Nguyen Van A",
      avatar: "http://img/clerk.png",
    });
    expect(decode(res).user.id).toBe("new-id");
  });

  it("ClerkLogin_EmailTrungNhungChuaXacMinh_Tra403VaKhongLienKet", async () => {
    // Arrange
    const existing = { save: vi.fn(), avatar: "" } as any;
    m.FakeUser.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    m.getUser.mockResolvedValue(
      clerkUser({ emailAddresses: [{ id: "e1", emailAddress: "new@test.com", verification: { status: "unverified" } }] }),
    );
    const res = mockRes();

    // Act
    await clerkLogin(mockReq({ token: "t" }), res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(403);
    expect(existing.save).not.toHaveBeenCalled();
    expect(existing.clerkId).toBeUndefined();
  });

  it("ClerkLogin_EmailTrungDaXacMinh_LienKetClerkIdVaGiuAvatarCu", async () => {
    // Arrange
    const existing: any = {
      _id: { toString: () => "old-id" },
      email: "new@test.com",
      name: "Old",
      avatar: "http://img/old.png",
      save: vi.fn(),
    };
    m.FakeUser.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);

    // Act
    await clerkLogin(mockReq({ token: "t" }), mockRes());

    // Assert
    expect(existing.clerkId).toBe("clerk_1");
    expect(existing.avatar).toBe("http://img/old.png");
    expect(existing.save).toHaveBeenCalledTimes(1);
    expect(m.FakeUser.create).not.toHaveBeenCalled();
  });
});
