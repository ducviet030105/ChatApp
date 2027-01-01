import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CallOverlay from "../../../src/components/chat/CallOverlay";

class MockJitsiApi {
  static instances = [];

  constructor(domain, options) {
    this.domain = domain;
    this.options = options;
    this.handlers = {};
    this.executeCommand = vi.fn();
    this.dispose = vi.fn();
    MockJitsiApi.instances.push(this);
  }

  on(event, handler) {
    this.handlers[event] = handler;
  }

  emit(event, payload) {
    this.handlers[event]?.(payload);
  }
}

async function startAndWaitForApi() {
  fireEvent.click(screen.getByRole("button", { name: "Vào cuộc gọi" }));
  return waitFor(() => {
    expect(MockJitsiApi.instances[0]).toBeDefined();
    return MockJitsiApi.instances[0];
  });
}

describe("CallOverlay", () => {
  beforeEach(() => {
    MockJitsiApi.instances = [];
    window.JitsiMeetExternalAPI = MockJitsiApi;
  });

  afterEach(() => {
    delete window.JitsiMeetExternalAPI;
  });

  it("MoCuocGoi_HienThietLapTruocKhiVaoPhong_RoiHangUpGoiOnClose", async () => {
    const onClose = vi.fn();
    render(
      <CallOverlay
        url="https://meet.jit.si/TaMi-room#config.startWithVideoMuted=true"
        video={false}
        title="Bình"
        userName="An"
        userEmail="an@test.com"
        onClose={onClose}
      />,
    );

    expect(screen.getByText("Cuộc gọi thoại · Bình")).toBeInTheDocument();
    expect(screen.getByText("Thiết lập cuộc gọi")).toBeInTheDocument();
    expect(screen.getByText("Camera đang tắt")).toBeInTheDocument();
    expect(screen.getByText("Micrô đang bật")).toBeInTheDocument();
    expect(MockJitsiApi.instances).toHaveLength(0);

    const api = await startAndWaitForApi();
    // Link meet.jit.si cũ được tự chuyển sang máy chủ Jitsi đang hoạt động
    expect(api.domain).toBe("jitsi.riot.im");
    expect(api.options.roomName).toBe("TaMi-room");
    // Cuộc gọi thoại mặc định tắt cam, mở mic
    expect(api.options.configOverwrite.startWithVideoMuted).toBe(true);
    expect(api.options.configOverwrite.startWithAudioMuted).toBe(false);
    expect(api.options.userInfo).toEqual({
      displayName: "An",
      email: "an@test.com",
    });

    expect(screen.getByText("Đang kết nối...")).toBeInTheDocument();

    act(() => {
      api.emit("videoConferenceJoined");
    });
    expect(screen.getByText(/Đang diễn ra/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Kết thúc/ }));

    expect(api.executeCommand).toHaveBeenCalledWith("hangup");
    expect(api.dispose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("BatTatCameraVaMic_TruyenDungCauHinhVaoJitsi", async () => {
    render(
      <CallOverlay
        url="https://meet.jit.si/TaMi-room"
        video
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Camera đang bật")).toBeInTheDocument();
    expect(screen.getByText("Micrô đang bật")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tắt camera" }));
    fireEvent.click(screen.getByRole("button", { name: "Tắt micrô" }));

    expect(screen.getByText("Camera đang tắt")).toBeInTheDocument();
    expect(screen.getByText("Micrô đang tắt")).toBeInTheDocument();

    const api = await startAndWaitForApi();
    expect(api.options.configOverwrite.startWithVideoMuted).toBe(true);
    expect(api.options.configOverwrite.startWithAudioMuted).toBe(true);
  });

  it("RoiCuocGoi_TuGoiOnClose", async () => {
    const onClose = vi.fn();
    render(
      <CallOverlay
        url="https://meet.jit.si/TaMi-room"
        video
        onClose={onClose}
      />,
    );

    const api = await startAndWaitForApi();

    act(() => {
      api.emit("videoConferenceLeft");
    });

    expect(api.dispose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("SignalStateRinging_ManHinhThietLap_HienDangDoChuong", () => {
    render(
      <CallOverlay
        url="https://jitsi.riot.im/TaMi-ringing"
        video
        title="Bình"
        signalState="ringing"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Đang đổ chuông")).toBeInTheDocument();
    expect(screen.getByText("Thiết lập cuộc gọi")).toBeInTheDocument();
  });

  it("AutoStart_TuVaoPhongVoiCauHinhCameraMicVaTieuDeNhom", async () => {
    const onClose = vi.fn();
    render(
      <CallOverlay
        url="https://meet.jit.si/TaMi-group-auto"
        video
        title="Nhóm A"
        autoStart
        initialCameraOn={false}
        initialMicOn={true}
        signalState="ongoing"
        isGroup
        onClose={onClose}
      />,
    );

    expect(
      screen.getByText("Cuộc gọi video nhóm · Nhóm A"),
    ).toBeInTheDocument();

    const api = await waitFor(() => {
      expect(MockJitsiApi.instances[0]).toBeDefined();
      return MockJitsiApi.instances[0];
    });
    expect(api.domain).toBe("jitsi.riot.im");
    expect(api.options.roomName).toBe("TaMi-group-auto");
    expect(api.options.configOverwrite.startWithVideoMuted).toBe(true);
    expect(api.options.configOverwrite.startWithAudioMuted).toBe(false);
  });

  it("LoiJitsi_LinkDuPhongDungMayChuDangHoatDong", async () => {
    render(
      <CallOverlay
        url="https://meet.jit.si/TaMi-fallback"
        video
        onClose={vi.fn()}
      />,
    );
    const api = await startAndWaitForApi();
    act(() => {
      api.emit("errorOccurred", { error: { message: "Lỗi kết nối" } });
    });

    const link = screen.getByRole("link", { name: "Mở tab dự phòng" });
    expect(link).toHaveAttribute(
      "href",
      "https://jitsi.riot.im/TaMi-fallback",
    );
  });

  it("UrlKhongHopLe_HienLoiVaNutDong", () => {
    const onClose = vi.fn();
    render(<CallOverlay url="khong-phai-url" video onClose={onClose} />);

    expect(
      screen.getByText("Không thể mở cuộc gọi trong web"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Đường dẫn cuộc gọi không hợp lệ"),
    ).toBeInTheDocument();
    expect(MockJitsiApi.instances).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
