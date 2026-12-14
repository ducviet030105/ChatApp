import { describe, expect, it } from "vitest";
import Message from "../../../src/modals/Message.js";

const OID = "507f1f77bcf86cd799439011";

describe("Message (schema)", () => {
  it("Validate_ThieuConversationId_NemLoiValidation", async () => {
    await expect(new Message({ senderId: OID }).validate()).rejects.toThrow(/conversationId/);
  });

  it("Validate_ThieuSenderId_NemLoiValidation", async () => {
    await expect(new Message({ conversationId: OID }).validate()).rejects.toThrow(/senderId/);
  });

  it("KhoiTao_MoiTao_DeletedMacDinhFalse", () => {
    const m = new Message({ conversationId: OID, senderId: OID, content: "hi" });
    expect(m.deleted).toBe(false);
  });

  it("Validate_ChiCoAttachmentKhongCoContent_HopLe", async () => {
    const m = new Message({ conversationId: OID, senderId: OID, attachment: "http://img/x.png" });
    await expect(m.validate()).resolves.toBeUndefined();
  });
});
