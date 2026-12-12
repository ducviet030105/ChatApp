import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { generateToken } from "../../../src/utils/token.js";

const fakeUser = {
  _id: { toString: () => "507f1f77bcf86cd799439011" },
  name: "Vux",
  email: "vux@test.com",
  avatar: "http://img/a.png",
  password: "hashed-secret",
} as any;

describe("generateToken", () => {
  it("GenerateToken_UserHopLe_PayloadChuaIdNameEmailAvatar", () => {
    // Arrange
    const secret = process.env.JWT_SECRET!;

    // Act
    const decoded = jwt.verify(generateToken(fakeUser), secret) as any;

    // Assert
    expect(decoded.user).toEqual({
      id: "507f1f77bcf86cd799439011",
      name: "Vux",
      email: "vux@test.com",
      avatar: "http://img/a.png",
    });
  });

  it("GenerateToken_UserCoPassword_TokenKhongChuaPassword", () => {
    // Act
    const decoded = jwt.decode(generateToken(fakeUser));

    // Assert
    expect(JSON.stringify(decoded)).not.toContain("hashed-secret");
  });

  it("GenerateToken_UserHopLe_HetHanSau30Ngay", () => {
    // Act
    const decoded = jwt.decode(generateToken(fakeUser)) as any;

    // Assert
    expect(decoded.exp - decoded.iat).toBe(30 * 24 * 60 * 60);
  });

  it("GenerateToken_VerifyBangSecretSai_NemLoi", () => {
    // Arrange
    const token = generateToken(fakeUser);

    // Act + Assert
    expect(() => jwt.verify(token, "wrong-secret")).toThrow();
  });
});
