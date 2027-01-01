import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MessageItem from "../../../src/components/chat/MessageItem";
import { SYSTEM_PREFIX } from "../../../src/lib/utils";

const base = (over = {}) => ({
  id: "m1",
  content: "xin chào",
  attachment: null,
  createdAt: "2026-06-01T09:05:00",
  sender: { id: "u2", name: "Bình", avatar: "" },
  ...over,
});

const renderMsg = (props = {}) =>
  render(
    <MessageItem
      message={base()}
      isMine={false}
      isGroup={false}
      showAvatar
      showName
      {...props}
    />,
  );

describe("MessageItem – nội dung", () => {
  it("Render_TinVanBan_HienNoiDungVaGio", () => {
    renderMsg();

    expect(screen.getByText("xin chào")).toBeInTheDocument();
    expect(screen.getByText(/09:05|9:05/)).toBeInTheDocument();
  });

  it("Render_NoiDungChuaThe_HienDangVanBanKhongThucThiHTML", () => {
    renderMsg({
      message: base({ content: "<script>alert(1)</script><b>x</b>" }),
    });

    expect(
      screen.getByText("<script>alert(1)</script><b>x</b>"),
    ).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
  });

  it("Render_NoiDungCoUrl_UrlThanhLinkMoTabMoiCoNoopener", () => {
    renderMsg({
      message: base({ content: "xem https://example.com/a?b=1 nhé" }),
    });

    const link = screen.getByRole("link", {
      name: "https://example.com/a?b=1",
    });

    expect(link).toHaveAttribute("href", "https://example.com/a?b=1");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("xem")).toBeInTheDocument();
  });

  it("Render_NoiDungKhongCoUrl_KhongCoLink", () => {
    renderMsg();

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("MessageItem – người gửi", () => {
  it("Render_TinNguoiKhacCoShowAvatar_HienChuCaiDauCuaNguoiGui", () => {
    renderMsg({ isGroup: true, showAvatar: true });

    expect(screen.getByText("B")).toBeInTheDocument();
  });

  it("Render_TinNguoiKhacKhongShowAvatar_KhongHienAvatar", () => {
    renderMsg({ isGroup: true, showAvatar: false });

    expect(screen.queryByText("B")).not.toBeInTheDocument();
  });

  it("Render_TinCuaMinh_KhongHienAvatarVaCanPhai", () => {
    const { container } = renderMsg({ isGroup: true, isMine: true });

    expect(screen.queryByText("B")).not.toBeInTheDocument();
    expect(container.firstChild).toHaveClass("justify-end");
  });

  // MessageItem hiện hiển thị Avatar cho tin nhắn người khác khi showAvatar=true,
  // không phụ thuộc isGroup. Test bám theo hành vi thực tế của component.
  it("Render_Chat1v1TinNguoiKhacShowAvatar_HienAvatarTheoProp", () => {
    renderMsg({ isGroup: false, showAvatar: true });

    expect(screen.getByText("B")).toBeInTheDocument();
  });

  it("Render_TinNguoiKhacCanTrai", () => {
    const { container } = renderMsg();

    expect(container.firstChild).toHaveClass("justify-start");
  });

  it("Render_NhomVaTinNguoiKhacShowName_HienTenNguoiGui", () => {
    renderMsg({ isGroup: true, showName: true });

    expect(screen.getByText("Bình")).toBeInTheDocument();
  });

  it.each([
    ["chat 1-1", { isGroup: false, showName: true }],
    ["tin của mình", { isGroup: true, isMine: true, showName: true }],
    ["showName=false", { isGroup: true, showName: false }],
  ])("Render_%s_KhongHienTenNguoiGui", (_label, props) => {
    renderMsg(props);

    expect(screen.queryByText("Bình")).not.toBeInTheDocument();
  });

  it("Render_NhomNguoiGuiKhongCoTen_HienNguoiDung", () => {
    renderMsg({ isGroup: true, message: base({ sender: {} }) });

    expect(screen.getByText("Người dùng")).toBeInTheDocument();
  });
});

describe("MessageItem – đính kèm", () => {
  it("Render_AttachmentLaAnh_HienAnhVaClickGoiOnImageClick", async () => {
    const user = userEvent.setup();
    const onImageClick = vi.fn();

    renderMsg({
      message: base({ content: "", attachment: "http://cdn/p.png" }),
      onImageClick,
    });

    // Component đang đặt alt="attachment", không phải tên file.
    const image = screen.getByRole("img", { name: "attachment" });
    expect(image).toHaveAttribute("src", "http://cdn/p.png");

    await user.click(image);

    expect(onImageClick).toHaveBeenCalledTimes(1);
    expect(onImageClick).toHaveBeenCalledWith("http://cdn/p.png");
  });

  it("Render_AttachmentLaAnhKhongCoOnImageClick_ClickKhongNemLoi", async () => {
    const user = userEvent.setup();

    renderMsg({
      message: base({ attachment: "http://cdn/p.png" }),
    });

    const image = screen.getByRole("img", { name: "attachment" });

    await expect(user.click(image)).resolves.toBeUndefined();
  });

  it("Render_AttachmentLaTep_HienLinkTenTepMoTabMoi", () => {
    renderMsg({
      message: base({
        content: "",
        attachment: "http://cdn/files/b%C3%A1o%20c%C3%A1o.pdf",
      }),
    });

    const link = screen.getByRole("link", { name: /báo cáo\.pdf/ });

    expect(link).toHaveAttribute(
      "href",
      "http://cdn/files/b%C3%A1o%20c%C3%A1o.pdf",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("Render_TepCoNoiDungTrungTenTep_KhongHienNoiDungLan2", () => {
    renderMsg({
      message: base({ content: "doc.pdf", attachment: "http://cdn/doc.pdf" }),
    });

    expect(screen.getAllByText("doc.pdf")).toHaveLength(1);
  });

  it("Render_TepCoNoiDungKhacTenTep_HienCaHai", () => {
    renderMsg({
      message: base({
        content: "gửi anh file",
        attachment: "http://cdn/doc.pdf",
      }),
    });

    expect(screen.getByText("gửi anh file")).toBeInTheDocument();
    expect(screen.getByText("doc.pdf")).toBeInTheDocument();
  });
});

describe("MessageItem – tin hệ thống", () => {
  it("Render_TinHeThong_HienNhanCaTrungKhongCoGioVaAvatar", () => {
    renderMsg({
      message: base({ content: `${SYSTEM_PREFIX} An đã rời nhóm` }),
    });

    expect(screen.getByText("An đã rời nhóm")).toBeInTheDocument();
    expect(
      screen.queryByText(SYSTEM_PREFIX, { exact: false }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/09:05|9:05/)).not.toBeInTheDocument();
  });
});
