import { describe, expect, it } from "vitest";
import Conversation from "../../src/modals/Conversation.js";
import Friendship from "../../src/modals/Friendship.js";
import Message from "../../src/modals/Message.js";
import User from "../../src/modals/User.js";
import { createDirect, createUser } from "../setup/factories.js";

// Các hành vi CẦN database thật (index unique, hook pre-save, populate) → integration.
describe("User (DB)", () => {
  it("Create_EmailTrungKhacHoaThuong_NemLoiUnique11000", async () => {
    // Arrange
    await User.create({ name: "A", email: "dup@test.com" });

    // Act + Assert
    await expect(User.create({ name: "B", email: "DUP@test.com" })).rejects.toMatchObject({ code: 11000 });
  });
});

describe("Friendship (DB)", () => {
  it("Create_CungCapRequesterRecipient_NemLoiUnique11000", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    await Friendship.create({ requester: a.id, recipient: b.id });

    // Act + Assert
    await expect(Friendship.create({ requester: a.id, recipient: b.id })).rejects.toMatchObject({ code: 11000 });
  });
});

describe("Conversation (DB)", () => {
  it("Save_SuaTenNhom_UpdatedAtDuocLamMoi", async () => {
    // Arrange
    const u = await createUser();
    const c = await Conversation.create({ type: "group", participants: [u.id] });
    const before = c.updatedAt.getTime();
    await new Promise((r) => setTimeout(r, 20));

    // Act
    c.name = "đổi tên";
    await c.save();

    // Assert
    expect(c.updatedAt.getTime()).toBeGreaterThan(before);
  });

  it("Populate_Participants_TraVeThongTinUser", async () => {
    // Arrange
    const a = await createUser({ name: "An" });
    const c = await Conversation.create({ type: "direct", participants: [a.id] });

    // Act
    const populated: any = await Conversation.findById(c._id).populate("participants", "name");

    // Assert
    expect(populated.participants[0].name).toBe("An");
  });
});

describe("Message (DB)", () => {
  it("Create_TinMoi_CoTimestampsVaDeletedFalse", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const conv = await createDirect(a, b);

    // Act
    const m = await Message.create({ conversationId: conv._id, senderId: a.id, content: "hi" });

    // Assert
    expect((m as any).createdAt).toBeInstanceOf(Date);
    expect(m.deleted).toBe(false);
  });
});
