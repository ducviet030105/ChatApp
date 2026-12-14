import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { mockRouter } from "../../setup/mocks";
import ConversationItem from "@/components/ConversationItem";

jest.mock("@/contexts/authContext", () => ({ useAuth: () => ({ user: { id: "me", name: "Tôi" } }) }));

// Chỉ giả Date (không giả setTimeout) ⇒ moment() ổn định mà RNTL vẫn chạy bình thường
const NOW = new Date(2026, 11, 12, 12, 0, 0);
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

beforeEach(() => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate", "nextTick", "queueMicrotask"],
  });
});

const direct = (over: any = {}) => ({
  _id: "c1",
  type: "direct",
  participants: [{ _id: "me", name: "Tôi" }, { _id: "u2", name: "Bình", avatar: "" }],
  ...over,
});
const group = (over: any = {}) => ({ _id: "g1", type: "group", name: "Nhóm 25", participants: [{ _id: "me" }, { _id: "u2" }, { _id: "u3" }], ...over });
const renderItem = (item: any, props: any = {}) => render(<ConversationItem item={item} router={mockRouter as any} {...props} />);

describe("ConversationItem – tên hiển thị", () => {
  it("Render_ChatDirect_HienTenNguoiConLai", async () => {
    await renderItem(direct());
    expect(screen.getByText("Bình")).toBeTruthy();
    expect(screen.queryByText("Tôi")).toBeNull();
  });

  it("Render_DirectKhongCoTen_HienNguoiDung", async () => {
    await renderItem(direct({ participants: [{ _id: "me" }, { _id: "u2" }] }));
    expect(screen.getByText("Người dùng")).toBeTruthy();
  });

  it("Render_NhomCoTen_HienTenNhom", async () => {
    await renderItem(group());
    expect(screen.getByText("Nhóm 25")).toBeTruthy();
  });

  it("Render_NhomKhongCoTen_HienNhomChat", async () => {
    await renderItem(group({ name: "" }));
    expect(screen.getByText("Nhóm chat")).toBeTruthy();
  });
});

describe("ConversationItem – avatar chữ cái đầu (khi không có ảnh)", () => {
  it.each([
    ["direct 2 từ", direct({ participants: [{ _id: "me" }, { _id: "u2", name: "Nguyen Van A" }] }), "NA"],
    ["direct 1 từ", direct({ participants: [{ _id: "me" }, { _id: "u2", name: "vux" }] }), "V"],
    ["nhóm bỏ chữ 'Nhóm' ở đầu", group({ name: "Nhóm Marketing" }), "M"],
    ["nhóm nhiều từ", group({ name: "Team Dev Backend" }), "TB"],
  ])("Render_%s_HienChuCaiDauDung", async (_label, item, expected) => {
    await renderItem(item);
    expect(screen.getByText(expected)).toBeTruthy();
  });
});

describe("ConversationItem – dòng xem trước", () => {
  it("Render_DirectChuaCoTin_HienHayGuiLoiChao", async () => {
    await renderItem(direct());
    expect(screen.getByText("Hãy gửi lời chào")).toBeTruthy();
  });

  it("Render_NhomChuaCoTin_HienSoThanhVien", async () => {
    await renderItem(group());
    expect(screen.getByText("3 thành viên")).toBeTruthy();
  });

  it.each([
    ["tin của người khác", { content: "hẹn 8h", sender: { _id: "u2" } }, "hẹn 8h"],
    ["tin của mình", { content: "ok nhé", sender: { _id: "me" } }, "Bạn: ok nhé"],
    ["tin đã thu hồi", { deleted: true, content: "x" }, "🚫 Tin nhắn đã được thu hồi"],
    ["ảnh của người khác", { attachment: "http://cdn/a.PNG?x=1", sender: { _id: "u2" } }, "📷 Hình ảnh"],
    ["ảnh của mình", { attachment: "http://cdn/a.jpg", sender: { _id: "me" } }, "Bạn: 📷 Hình ảnh"],
    ["tệp có tên", { attachment: "http://cdn/a.pdf", content: "bao-cao.pdf", sender: { _id: "u2" } }, "📎 bao-cao.pdf"],
    ["tệp không có nội dung", { attachment: "http://cdn/a.pdf", content: "", sender: { _id: "u2" } }, "📎 Tệp đính kèm"],
  ])("Render_TinCuoiLa%s_HienXemTruocDung", async (_label, lastMessage, expected) => {
    await renderItem(direct({ lastMessage: { createdAt: ago(MIN * 5), ...lastMessage } }));
    expect(screen.getByText(expected)).toBeTruthy();
  });
});

describe("ConversationItem – thời gian tin cuối", () => {
  it.each([
    ["10 giây trước", 10_000, "Vừa xong"],
    ["5 phút trước", 5 * MIN, "5 phút"],
    ["59 phút trước", 59 * MIN, "59 phút"],
    ["3 giờ trước", 3 * HOUR, "3 giờ"],
    ["2 ngày trước", 2 * DAY, "2 ngày"],
  ])("Render_%s_Hien%s", async (_label, ms, expected) => {
    await renderItem(direct({ lastMessage: { content: "hi", createdAt: ago(ms) } }));
    expect(screen.getByText(expected)).toBeTruthy();
  });

  it("Render_NgayCuCungNam_HienDDMM", async () => {
    await renderItem(direct({ lastMessage: { content: "hi", createdAt: new Date(2026, 0, 5, 9).toISOString() } }));
    expect(screen.getByText("05/01")).toBeTruthy();
  });

  it("Render_NgayCuKhacNam_HienDDMMYYYY", async () => {
    await renderItem(direct({ lastMessage: { content: "hi", createdAt: new Date(2025, 0, 5, 9).toISOString() } }));
    expect(screen.getByText("05/01/2025")).toBeTruthy();
  });

  it("Render_ChuaCoTin_KhongHienThoiGian", async () => {
    await renderItem(direct());
    expect(screen.queryByText(/phút|giờ|ngày|Vừa xong/)).toBeNull();
  });
});

describe("ConversationItem – huy hiệu chưa đọc", () => {
  const withUnread = (n: number) =>
    direct({ unreadCount: n, lastMessage: { content: "hi", createdAt: ago(MIN * 5), sender: { _id: "u2" } } });

  it("Render_CoNamTinChuaDoc_HienSo5", async () => {
    await renderItem(withUnread(5));
    expect(screen.getByText("5")).toBeTruthy();
  });

  it("Render_TrenChinMuoiChinTin_Hien99Cong", async () => {
    await renderItem(withUnread(150));
    expect(screen.getByText("99+")).toBeTruthy();
  });

  it("Render_DungChinMuoiChin_HienNguyenSo", async () => {
    await renderItem(withUnread(99));
    expect(screen.getByText("99")).toBeTruthy();
  });

  it("Render_KhongCoTinChuaDoc_KhongHienHuyHieu", async () => {
    await renderItem(withUnread(0));
    expect(screen.queryByText("0")).toBeNull();
  });
});

describe("ConversationItem – mở hội thoại", () => {
  it("Press_NhanVaoHoiThoai_DieuHuongKemDayDuThamSo", async () => {
    // Arrange
    const item = direct({ participants: [{ _id: "me", name: "Tôi" }, { _id: "u2", name: "Bình", avatar: "http://img/b.png" }] });
    await renderItem(item);

    // Act
    await fireEvent.press(screen.getByText("Bình"));

    // Assert
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/(main)/conversationScreen",
      params: {
        id: "c1",
        name: "Bình",
        avatar: "http://img/b.png",
        type: "direct",
        participants: JSON.stringify(item.participants),
      },
    });
  });

  it("Press_NhomKhongCoAvatar_TruyenAvatarChuoiRong", async () => {
    await renderItem(group());
    await fireEvent.press(screen.getByText("Nhóm 25"));
    expect((mockRouter.push.mock.calls[0][0] as any).params.avatar).toBe("");
  });
});
