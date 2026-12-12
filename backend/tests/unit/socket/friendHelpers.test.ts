import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ findOne: vi.fn() }));
vi.mock("../../../src/modals/Friendship.js", () => ({ default: { findOne: m.findOne } }));
vi.mock("../../../src/modals/User.js", () => ({ default: {} }));

import { areFriends, getFriendStatusBetween } from "../../../src/socket/friendEvent.js";

// Giả lập chuỗi Friendship.findOne(...).lean()
const stubRelation = (doc: any) => m.findOne.mockReturnValue({ lean: () => Promise.resolve(doc) });
const rel = (requester: string, status: string) => ({
  _id: { toString: () => "req-1" },
  requester: { toString: () => requester },
  status,
});

beforeEach(() => vi.clearAllMocks());

describe("getFriendStatusBetween", () => {
  it("GetFriendStatusBetween_CungMotNguoi_TraVeSelfVaKhongTruyVanDB", async () => {
    const result = await getFriendStatusBetween("u1", "u1");

    expect(result).toEqual({ status: "self" });
    expect(m.findOne).not.toHaveBeenCalled();
  });

  it("GetFriendStatusBetween_ChuaCoQuanHe_TraVeNone", async () => {
    stubRelation(null);
    expect(await getFriendStatusBetween("u1", "u2")).toEqual({ status: "none" });
  });

  it("GetFriendStatusBetween_DaChapNhan_TraVeFriendKemRequestId", async () => {
    stubRelation(rel("u2", "accepted"));
    expect(await getFriendStatusBetween("u1", "u2")).toEqual({ status: "friend", requestId: "req-1" });
  });

  it("GetFriendStatusBetween_MinhLaNguoiGuiDangCho_TraVeSent", async () => {
    stubRelation(rel("u1", "pending"));
    expect((await getFriendStatusBetween("u1", "u2")).status).toBe("sent");
  });

  it("GetFriendStatusBetween_DoiPhuongLaNguoiGuiDangCho_TraVeReceived", async () => {
    stubRelation(rel("u2", "pending"));
    expect((await getFriendStatusBetween("u1", "u2")).status).toBe("received");
  });
});

describe("areFriends", () => {
  it.each([
    ["accepted", "u2", true],
    ["pending", "u1", false],
    ["pending", "u2", false],
  ])("AreFriends_QuanHe%s_NguoiGui%s_Tra%s", async (status, requester, expected) => {
    stubRelation(rel(requester, status));
    expect(await areFriends("u1", "u2")).toBe(expected);
  });

  it("AreFriends_KhongCoQuanHe_TraVeFalse", async () => {
    stubRelation(null);
    expect(await areFriends("u1", "u2")).toBe(false);
  });
});
