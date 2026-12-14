const mockSocket = { on: jest.fn(), off: jest.fn(), emit: jest.fn() };
const mockGetSocket = jest.fn();
jest.mock("@/socket/socket", () => ({ getSocket: () => mockGetSocket() }));

import * as events from "@/socket/socketEvent";

beforeEach(() => {
  Object.values(mockSocket).forEach((f) => f.mockClear());
  mockGetSocket.mockReturnValue(mockSocket);
});

describe("createEvent (qua testSocket)", () => {
  it("Event_ChuaCoSocket_KhongNemLoiVaKhongGoiGi", () => {
    mockGetSocket.mockReturnValue(null);
    expect(() => events.testSocket({ a: 1 })).not.toThrow();
    expect(mockSocket.emit).not.toHaveBeenCalled();
  });

  it("Event_PayloadLaObject_EmitEventKemPayload", () => {
    events.newMessage({ content: "hi" });
    expect(mockSocket.emit).toHaveBeenCalledWith("newMessage", { content: "hi" });
    expect(mockSocket.on).not.toHaveBeenCalled();
  });

  it("Event_PayloadLaHam_DangKyListenerKhongEmit", () => {
    const listener = jest.fn();
    events.newMessage(listener);
    expect(mockSocket.on).toHaveBeenCalledWith("newMessage", listener);
    expect(mockSocket.emit).not.toHaveBeenCalled();
  });

  it("Event_OffTrue_GoListenerKhongEmitKhongOn", () => {
    const listener = jest.fn();
    events.newMessage(listener, true);
    expect(mockSocket.off).toHaveBeenCalledWith("newMessage", listener);
    expect(mockSocket.emit).not.toHaveBeenCalled();
    expect(mockSocket.on).not.toHaveBeenCalled();
  });
});

describe("tên event khớp với backend", () => {
  // Tên event backend lắng nghe/phát (xem backend/src/socket/*.ts)
  const names = [
    "testSocket", "updateProfile", "getContacts", "newConversation", "getConversations", "newMessage",
    "getMessages", "searchUserByEmail", "sendFriendRequest", "respondFriendRequest", "getFriendRequests",
    "getFriendStatus", "friendRequestReceived", "friendStatusChanged", "getFriends", "searchFriendByEmail",
    "getConversationInfo", "removeMember", "setAdmin", "leaveGroup", "conversationUpdated",
    "removedFromConversation", "addMembers", "addedToConversation", "deleteMessage", "messageDeleted", "unfriend",
  ];

  it.each(names)("%s_EmitDungTenEventCuaBackend", (name) => {
    (events as any)[name]({ x: 1 });
    expect(mockSocket.emit).toHaveBeenCalledWith(name, { x: 1 });
  });

  it("DanhSachExport_KhongThieuKhongThuaSoVoiDanhSachEventBackend", () => {
    expect(Object.keys(events).sort()).toEqual([...names].sort());
  });
});
