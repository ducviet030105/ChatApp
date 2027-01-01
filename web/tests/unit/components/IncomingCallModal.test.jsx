import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  playRingtone: vi.fn(),
  stopRingtone: vi.fn(),
}));

vi.mock("../../../src/lib/notify", () => ({
  playIncomingRingtone: h.playRingtone,
}));

import IncomingCallModal from "../../../src/components/chat/IncomingCallModal";

const directCall = (over = {}) => ({
  callId: "call-1",
  conversationId: "c1",
  conversationType: "direct",
  conversationName: "",
  url: "https://jitsi.riot.im/TaMi-call-1",
  video: true,
  caller: { id: "u2", name: "Bình", avatar: "" },
  conversation: { id: "c1", type: "direct", name: "" },
  ...over,
});

describe("IncomingCallModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.playRingtone.mockReturnValue(h.stopRingtone);
  });

  it("MoHopThoai_DoChuongBaoRingingVaHienThongTinNguoiGoi", () => {
    const onRing = vi.fn();
    const { unmount } = render(
      <IncomingCallModal
        call={directCall()}
        onRing={onRing}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
      />,
    );

    expect(screen.getByText("Cuộc gọi đến")).toBeInTheDocument();
    expect(screen.getByText("Bình")).toBeInTheDocument();
    expect(screen.getByText("Đang gọi video cho bạn...")).toBeInTheDocument();
    expect(h.playRingtone).toHaveBeenCalledTimes(1);
    expect(onRing).toHaveBeenCalledWith("call-1");

    unmount();
    expect(h.stopRingtone).toHaveBeenCalledTimes(1);
  });

  it("BatTatCameraMic_ChapNhan_TruyenDungLuaChon", async () => {
    const onAccept = vi.fn().mockResolvedValue(undefined);
    render(
      <IncomingCallModal
        call={directCall()}
        onRing={vi.fn()}
        onAccept={onAccept}
        onDecline={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Tắt camera" }));
    fireEvent.click(screen.getByRole("button", { name: "Tắt micrô" }));
    fireEvent.click(screen.getByRole("button", { name: /Chấp nhận/ }));

    await waitFor(() =>
      expect(onAccept).toHaveBeenCalledWith({
        cameraOn: false,
        micOn: false,
      }),
    );
  });

  it("CuocGoiNhom_HienTenNhomVaNguoiGoi_TuChoiGoiOnDecline", async () => {
    const onDecline = vi.fn().mockResolvedValue(undefined);
    render(
      <IncomingCallModal
        call={directCall({
          conversationType: "group",
          conversationName: "Nhóm học tập",
          video: false,
          conversation: { id: "g1", type: "group", name: "Nhóm học tập" },
        })}
        onRing={vi.fn()}
        onAccept={vi.fn()}
        onDecline={onDecline}
      />,
    );

    expect(screen.getByText("Cuộc gọi nhóm đến")).toBeInTheDocument();
    expect(screen.getByText("Nhóm học tập")).toBeInTheDocument();
    expect(
      screen.getByText("Bình đang gọi thoại nhóm"),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Từ chối cuộc gọi" }),
    );
    await waitFor(() => expect(onDecline).toHaveBeenCalledTimes(1));
  });
});
