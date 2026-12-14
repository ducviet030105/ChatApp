import { describe, expect, it } from "vitest";
import Friendship from "../../../src/modals/Friendship.js";

const A = "507f1f77bcf86cd799439011";
const B = "507f1f77bcf86cd799439012";

describe("Friendship (schema)", () => {
  it.each(["requester", "recipient"])("Validate_Thieu%s_NemLoiValidation", async (field) => {
    const data: any = { requester: A, recipient: B };
    delete data[field];
    await expect(new Friendship(data).validate()).rejects.toThrow(new RegExp(field));
  });

  it("KhoiTao_KhongTruyenStatus_MacDinhPending", () => {
    expect(new Friendship({ requester: A, recipient: B }).status).toBe("pending");
  });

  it("Validate_StatusNgoaiPendingAccepted_NemLoiValidation", async () => {
    const f = new Friendship({ requester: A, recipient: B, status: "blocked" });
    await expect(f.validate()).rejects.toThrow(/status/);
  });
});
