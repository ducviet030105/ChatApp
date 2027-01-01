import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ConversationItem from "../../../src/components/chat/ConversationItem";
import { SYSTEM_PREFIX } from "../../../src/lib/utils";

const ME = "me";
const direct = (over = {}) => ({
  _id: "c1",
  type: "direct",
  participants: [{ _id: "me", name: "Tôi" }, { _id: "u2", name: "Bình", avatar: "" }],
  updatedAt: new Date(2026, 11, 11, 14, 0).toISOString(),
  ...over,
});
const group = (over = {}) => ({ _id: "g1", type: "group", name: "Nhóm 25", participants: [], ...over });
const renderItem = (conversation, props = {}) =>
  render(<ConversationItem conversation={conversation} meId={ME} active={false} onClick={() => {}} {...props} />);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 11, 15, 30)); // đồng hồ giả ⇒ giờ hiển thị ổn định
});

describe("ConversationItem – tên", () => {
  it("Render_ChatDirect_HienTenNguoiConLaiKhongHienTenMinh", () => {
    renderItem(direct());
    expect(screen.getByText("Bình")).toBeInTheDocument();
    expect(screen.queryByText("Tôi")).not.toBeInTheDocument();
  });

  it("Render_DirectNguoiConLaiKhongCoTen_HienNguoiDung", () => {
    renderItem(direct({ participants: [{ _id: "me" }, { _id: "u2" }] }));
    expect(screen.getByText("Người dùng")).toBeInTheDocument();
  });

  it("Render_Nhom_HienTenNhom", () => {
    renderItem(group());
    expect(screen.getByText("Nhóm 25")).toBeInTheDocument();
  });

  it("Render_NhomKhongCoTen_HienNhom", () => {
    renderItem(group({ name: "" }));
    expect(screen.getByText("Nhóm")).toBeInTheDocument();
  });
});

describe("ConversationItem – xem trước tin nhắn cuối", () => {
  it.each([
    ["văn bản", { content: "  hẹn 8h nhé " }, "hẹn 8h nhé"],
    ["tin hệ thống", { content: `${SYSTEM_PREFIX} An đã rời nhóm` }, "An đã rời nhóm"],
    ["ảnh", { content: "", attachment: "http://cdn/a.png" }, "Đã gửi một ảnh"],
    ["tệp", { content: "", attachment: "http://cdn/a.pdf" }, "Đã gửi một tệp"],
  ])("Render_TinCuoiLa%s_HienXemTruocDung", (_label, lastMessage, expected) => {
    renderItem(direct({ lastMessage }));
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it("Render_TinCuoiLaCuocGoi_HienTheGoiKhongHienUrlDai", () => {
    renderItem(
      direct({
        lastMessage: {
          content: "📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc#x",
        },
      }),
    );
    expect(screen.getByText("Cuộc gọi video")).toBeInTheDocument();
    expect(screen.queryByText(/meet\.jit\.si/)).not.toBeInTheDocument();
  });

  it("Render_TinCuoiLaGoiThoai_HienCuocGoiThoai", () => {
    renderItem(
      direct({
        lastMessage: {
          content: "📞 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc",
        },
      }),
    );
    expect(screen.getByText("Cuộc gọi thoại")).toBeInTheDocument();
  });

  it("Render_ChuaCoTinNhan_HienChuaCoTinNhan", () => {
    renderItem(direct());
    expect(screen.getByText("Chưa có tin nhắn")).toBeInTheDocument();
  });

  it("Render_CoTinCuoi_HienGioCuaTinCuoiThayVoiUpdatedAt", () => {
    renderItem(direct({ lastMessage: { content: "hi", createdAt: new Date(2026, 11, 11, 15, 25).toISOString() } }));
    expect(screen.getByText(/15:25/)).toBeInTheDocument();
  });

  it("Render_TinCuoiHomQua_HienHomQua", () => {
    renderItem(direct({ lastMessage: { content: "hi", createdAt: new Date(2026, 11, 10, 9, 0).toISOString() } }));
    expect(screen.getByText("Hôm qua")).toBeInTheDocument();
  });
});

describe("ConversationItem – tương tác", () => {
  it("Click_NhanVaoHoiThoai_GoiOnClickDungMotLan", async () => {
    vi.useRealTimers();
    const onClick = vi.fn();
    renderItem(direct(), { onClick });

    await userEvent.click(screen.getByRole("button"));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("Render_Active_TenDoiMauPrimary", () => {
    renderItem(direct(), { active: true });
    expect(screen.getByText("Bình")).toHaveClass("text-primary");
  });

  it("Render_KhongActive_TenKhongDoiMauPrimary", () => {
    renderItem(direct(), { active: false });
    expect(screen.getByText("Bình")).not.toHaveClass("text-primary");
  });
});
