import { describe, expect, it } from "vitest";
import Conversation from "../../../src/modals/Conversation.js";

describe("Conversation (schema)", () => {
  it("Validate_ThieuType_NemLoiValidation", async () => {
    await expect(new Conversation({}).validate()).rejects.toThrow(/type/);
  });

  it("Validate_TypeNgoaiDirectGroup_NemLoiValidation", async () => {
    await expect(new Conversation({ type: "channel" }).validate()).rejects.toThrow(/type/);
  });

  it.each(["direct", "group"])("Validate_Type%s_HopLe", async (type) => {
    await expect(new Conversation({ type }).validate()).resolves.toBeUndefined();
  });

  it("KhoiTao_ChiCoType_AvatarRongAdminsRong", () => {
    // Act
    const c = new Conversation({ type: "group" });

    // Assert
    expect(c.avatar).toBe("");
    expect(c.admins).toHaveLength(0);
  });
});
