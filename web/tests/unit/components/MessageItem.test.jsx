import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MessageItem from "../../../src/components/chat/MessageItem";
import {
  CALL_RING_MS,
  markCallCompleted,
  markCallConnecting,
  markCallDeclined,
  markCallOngoing,
  markCallRinging,
} from "../../../src/lib/callState";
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
  render(<MessageItem message={base()} isMine={false} isGroup={false} showAvatar showName {...props} />);

describe("MessageItem – nội dung", () => {
  it("Render_TinVanBan_HienNoiDungVaGio", () => {
    renderMsg();
    expect(screen.getByText("xin chào")).toBeInTheDocument();
    expect(screen.getByText(/09:05|9:05/)).toBeInTheDocument();
  });

  it("Render_NoiDungChuaThe_HienDangVanBanKhongThucThiHTML", () => {
    renderMsg({ message: base({ content: "<script>alert(1)</script><b>x</b>" }) });
    expect(screen.getByText("<script>alert(1)</script><b>x</b>")).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
  });

  it("Render_NoiDungCoUrl_UrlThanhLinkMoTabMoiCoNoopener", () => {
    renderMsg({ message: base({ content: "xem https://example.com/a?b=1 nhé" }) });

    const link = screen.getByRole("link", { name: "https://example.com/a?b=1" });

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
    // Avatar chỉ hiển thị trong nhóm (isGroup) – chat 1-1 không có cột avatar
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

  it("Render_Chat1v1TinNguoiKhacShowAvatar_KhongHienAvatar", () => {
    renderMsg({ isGroup: false, showAvatar: true });
    expect(screen.queryByText("B")).not.toBeInTheDocument();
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
  it("Render_AttachmentLaAnh_HienAnhVaClickGoOnImageClick", async () => {
    // Arrange
    const onImageClick = vi.fn();
    renderMsg({ message: base({ content: "", attachment: "http://cdn/p.png" }), onImageClick });

    // Act
    await userEvent.click(screen.getByRole("img", { name: "p.png" }));

    // Assert
    expect(onImageClick).toHaveBeenCalledTimes(1);
    expect(onImageClick).toHaveBeenCalledWith("http://cdn/p.png");
  });

  it("Render_AttachmentLaAnhKhongCoOnImageClick_ClickKhongNemLoi", async () => {
    renderMsg({ message: base({ attachment: "http://cdn/p.png" }) });
    await expect(userEvent.click(screen.getByRole("img", { name: "p.png" }))).resolves.toBeUndefined();
  });

  it("Render_AttachmentLaTep_HienLinkTenTepMoTabMoi", () => {
    renderMsg({ message: base({ content: "", attachment: "http://cdn/files/b%C3%A1o%20c%C3%A1o.pdf" }) });

    const link = screen.getByRole("link", { name: /báo cáo\.pdf/ });

    expect(link).toHaveAttribute("href", "http://cdn/files/b%C3%A1o%20c%C3%A1o.pdf");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("Render_TepCoNoiDungTrungTenTep_KhongHienNoiDungLan2", () => {
    renderMsg({ message: base({ content: "doc.pdf", attachment: "http://cdn/doc.pdf" }) });
    expect(screen.getAllByText("doc.pdf")).toHaveLength(1);
  });

  it("Render_TepCoNoiDungKhacTenTep_HienCaHai", () => {
    renderMsg({ message: base({ content: "gửi anh file", attachment: "http://cdn/doc.pdf" }) });
    expect(screen.getByText("gửi anh file")).toBeInTheDocument();
    expect(screen.getByText("doc.pdf")).toBeInTheDocument();
  });
});

describe("MessageItem – cuộc gọi", () => {
  const NOW = new Date("2026-06-01T09:05:30");

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  it("Render_GoiVideoDangDienRa_CoOnJoinCall_HienNutThamGiaTrongWeb", () => {
    const onJoinCall = vi.fn();
    renderMsg({
      isMine: true,
      onJoinCall,
      message: base({
        id: "call-ongoing",
        createdAt: "2026-06-01T09:05:00",
        content: "📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc123",
      }),
    });

    expect(screen.getByText("Cuộc gọi video")).toBeInTheDocument();
    expect(screen.getByText("Cuộc gọi đang diễn ra")).toBeInTheDocument();

    const button = screen.getByRole("button", {
      name: "Tham gia cuộc gọi video",
    });
    fireEvent.click(button);
    expect(onJoinCall).toHaveBeenCalledWith({
      url: "https://meet.jit.si/TaMi-abc123",
      video: true,
      messageId: "call-ongoing",
    });
    expect(screen.queryByText(/meet\.jit\.si/)).not.toBeInTheDocument();
  });

  it("Render_GoiThoaiDangDienRa_KhongCoOnJoinCall_HienLinkDuPhong", () => {
    const url =
      "https://meet.jit.si/TaMi-abc123#config.startWithVideoMuted=true";
    renderMsg({
      message: base({
        createdAt: "2026-06-01T09:05:00",
        content: `📞 Tham gia cuộc gọi: ${url}`,
      }),
    });

    expect(screen.getByText("Cuộc gọi thoại")).toBeInTheDocument();
    expect(screen.getByText("Cuộc gọi đang diễn ra")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Tham gia cuộc gọi thoại" });
    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("Render_GoiNguoiKhacQuaHanChuaThamGia_HienBoLoVaNutGoiLai", () => {
    const onCallAgain = vi.fn();
    const { container } = renderMsg({
      isMine: false,
      onCallAgain,
      message: base({
        id: "call-missed-1",
        createdAt: "2026-06-01T08:50:00",
        content: "📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc123",
      }),
    });

    expect(screen.getByText("Cuộc gọi bỏ lỡ")).toBeInTheDocument();
    expect(
      container.querySelector('[data-call-state="missed"]'),
    ).toHaveClass("bg-orange-500/15");

    const button = screen.getByRole("button", {
      name: "Gọi lại cuộc gọi video",
    });
    fireEvent.click(button);

    expect(onCallAgain).toHaveBeenCalledTimes(1);
    expect(onCallAgain).toHaveBeenCalledWith(true);
    // Gọi lại tạo cuộc gọi mới, không đổi trạng thái cuộc gọi cũ
    expect(screen.getByText("Cuộc gọi bỏ lỡ")).toBeInTheDocument();
  });

  it("Render_GoiCuaMinhQuaHan_HienDaKetThucVaNutGoiLai", () => {
    const onCallAgain = vi.fn();
    const { container } = renderMsg({
      isMine: true,
      onCallAgain,
      message: base({
        createdAt: "2026-06-01T08:50:00",
        content: "📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc123",
      }),
    });

    expect(screen.getByText("Cuộc gọi đã kết thúc")).toBeInTheDocument();
    expect(
      container.querySelector('[data-call-state="ended"]'),
    ).toHaveClass("bg-red-500/15");

    fireEvent.click(
      screen.getByRole("button", { name: "Gọi lại cuộc gọi video" }),
    );
    expect(onCallAgain).toHaveBeenCalledWith(true);
  });

  it("Click_GoiLaiCuocGoiThoaiBoLo_GoiOnCallAgainVoiLoaiGoiThoai", () => {
    const onCallAgain = vi.fn();
    renderMsg({
      isMine: false,
      onCallAgain,
      message: base({
        id: "call-voice-1",
        createdAt: "2026-06-01T08:50:00",
        content:
          "📞 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc#config.startWithVideoMuted=true",
      }),
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Gọi lại cuộc gọi thoại" }),
    );
    expect(onCallAgain).toHaveBeenCalledWith(false);
  });

  it("Render_GoiCuKhongCoOnCallAgain_NutGoiLaiLaLinkDuPhong", () => {
    renderMsg({
      isMine: true,
      message: base({
        id: "call-fallback-1",
        createdAt: "2026-06-01T08:50:00",
        content: "📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc123",
      }),
    });

    const link = screen.getByRole("link", { name: "Gọi lại cuộc gọi video" });
    expect(link).toHaveAttribute("href", "https://meet.jit.si/TaMi-abc123");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("PhienGoiBatDau_TinCuChuyenSangDangDienRa", () => {
    renderMsg({
      isMine: false,
      message: base({
        id: "call-session-1",
        createdAt: "2026-06-01T08:50:00",
        content: "📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc123",
      }),
    });
    expect(screen.getByText("Cuộc gọi bỏ lỡ")).toBeInTheDocument();

    act(() => {
      markCallOngoing("call-session-1", NOW.getTime());
    });

    expect(screen.getByText("Cuộc gọi đang diễn ra")).toBeInTheDocument();
  });

  it("Render_GoiDangDienRaQuaHan_TuChuyenTrangThaiKhiHetGio", () => {
    renderMsg({
      isMine: true,
      message: base({
        id: "call-timer-1",
        createdAt: "2026-06-01T09:05:00",
        content: "📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc123",
      }),
    });
    expect(screen.getByText("Cuộc gọi đang diễn ra")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(CALL_RING_MS);
    });

    expect(screen.getByText("Cuộc gọi đã kết thúc")).toBeInTheDocument();
  });

  it("Render_PhienDangDoChuong_HienDangDoChuongKhongHienNutThamGia", () => {
    const url = "https://jitsi.riot.im/TaMi-ringing";
    act(() => markCallRinging(url, NOW.getTime()));
    const { container } = renderMsg({
      isMine: true,
      onJoinCall: vi.fn(),
      message: base({
        id: "call-ringing-1",
        createdAt: NOW.toISOString(),
        content: `📹 Tham gia cuộc gọi: ${url}`,
      }),
    });

    expect(screen.getByText("Đang đổ chuông")).toBeInTheDocument();
    expect(
      container.querySelector('[data-call-state="ringing"]'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Tham gia/ }),
    ).not.toBeInTheDocument();
  });

  it("Render_PhienDangKetNoi_HienDangKetNoi", () => {
    const url = "https://jitsi.riot.im/TaMi-connecting";
    act(() => markCallConnecting(url, NOW.getTime()));
    renderMsg({
      isMine: true,
      message: base({
        id: "call-connecting-1",
        createdAt: NOW.toISOString(),
        content: `📞 Tham gia cuộc gọi: ${url}`,
      }),
    });

    expect(screen.getByText("Đang kết nối")).toBeInTheDocument();
  });

  it("Render_PhienThanhCongKetThuc_HienMauBinhThuongKhongMauDo", () => {
    const url = "https://jitsi.riot.im/TaMi-completed";
    act(() => markCallCompleted(url, NOW.getTime()));
    const onCallAgain = vi.fn();
    const { container } = renderMsg({
      isMine: true,
      onCallAgain,
      message: base({
        id: "call-completed-1",
        createdAt: NOW.toISOString(),
        content: `📹 Tham gia cuộc gọi: ${url}`,
      }),
    });

    expect(screen.getByText("Cuộc gọi đã kết thúc")).toBeInTheDocument();
    const bubble = container.querySelector('[data-call-state="completed"]');
    expect(bubble).toBeInTheDocument();
    expect(bubble).toHaveClass("bg-[#1E88E5]");
    expect(bubble).not.toHaveClass("bg-red-500/15");
    fireEvent.click(
      screen.getByRole("button", { name: "Gọi lại cuộc gọi video" }),
    );
    expect(onCallAgain).toHaveBeenCalledWith(true);
  });

  it("Render_PhienBiTuChoi_HienMauDoVaNutGoiLai", () => {
    const url = "https://jitsi.riot.im/TaMi-declined";
    act(() => markCallDeclined(url, NOW.getTime()));
    const onCallAgain = vi.fn();
    const { container } = renderMsg({
      isMine: true,
      onCallAgain,
      message: base({
        id: "call-declined-1",
        createdAt: NOW.toISOString(),
        content: `📹 Tham gia cuộc gọi: ${url}`,
      }),
    });

    expect(screen.getByText("Cuộc gọi đã bị từ chối")).toBeInTheDocument();
    expect(
      container.querySelector('[data-call-state="declined"]'),
    ).toHaveClass("bg-red-500/15");
    fireEvent.click(
      screen.getByRole("button", { name: "Gọi lại cuộc gọi video" }),
    );
    expect(onCallAgain).toHaveBeenCalledWith(true);
  });

  it("Render_CuocGoiTrongNhom_HienTieuDeCuocGoiNhom", () => {
    const url = "https://jitsi.riot.im/TaMi-group-call";
    act(() => markCallOngoing(url, NOW.getTime()));
    renderMsg({
      isGroup: true,
      isMine: true,
      message: base({
        id: "call-group-1",
        createdAt: NOW.toISOString(),
        content: `📹 Tham gia cuộc gọi: ${url}`,
      }),
    });

    expect(screen.getByText("Cuộc gọi video nhóm")).toBeInTheDocument();
  });

  it("Render_TinNhanThuongCoCumTuGiongGoi_KhongHienTheGoi", () => {
    renderMsg({
      message: base({ content: "Tham gia cuộc gọi: https://meet.jit.si/x" }),
    });
    expect(screen.queryByText("Cuộc gọi video")).not.toBeInTheDocument();
    expect(screen.queryByText("Cuộc gọi thoại")).not.toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://meet.jit.si/x");
  });
});

describe("MessageItem – tin hệ thống", () => {
  it("Render_TinHeThong_HienNhanCaTrungKhongCoGioVaAvatar", () => {
    renderMsg({ message: base({ content: `${SYSTEM_PREFIX} An đã rời nhóm` }) });

    expect(screen.getByText("An đã rời nhóm")).toBeInTheDocument();
    expect(screen.queryByText(SYSTEM_PREFIX, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByText(/09:05|9:05/)).not.toBeInTheDocument();
  });
});
