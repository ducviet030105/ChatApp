import { describe, expect, it } from "vitest";
import User from "../../../src/modals/User.js";

// Unit test: chỉ validate schema trong bộ nhớ, KHÔNG chạm database.
describe("User (schema)", () => {
  it.each([
    ["name", { email: "a@test.com" }],
    ["email", { name: "A" }],
  ])("Validate_Thieu%s_NemLoiValidation", async (field, data) => {
    // Arrange
    const user = new User(data);

    // Act + Assert
    await expect(user.validate()).rejects.toThrow(new RegExp(field));
  });

  it("KhoiTao_EmailHoaThuongVaKhoangTrang_TuLowercaseVaTrim", () => {
    // Act
    const user = new User({ name: "A", email: "  MiXed@Test.COM " });

    // Assert
    expect(user.email).toBe("mixed@test.com");
  });

  it("KhoiTao_KhongTruyenAvatarVaPassword_AvatarRongPasswordUndefined", () => {
    // Act
    const user = new User({ name: "A", email: "a@test.com" });

    // Assert
    expect(user.avatar).toBe("");
    expect(user.password).toBeUndefined();
  });
});
