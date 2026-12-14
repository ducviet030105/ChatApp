import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import React from "react";
import { Image, Linking } from "react-native";
import "../../setup/mocks";
import MessageItem from "@/app/(main)/messageItem";

const base = (over: any = {}) => ({
  _id: "m1",
  content: "xin chào",
  attachment: null,
  deleted: false,
  createdAt: new Date(2026, 5, 1, 9, 5).toISOString(), // 09:05 giờ local
  sender: { _id: "u2", name: "Bình", avatar: "" },
  ...over,
});
const renderMsg = (props: any = {}) =>
  render(<MessageItem item={base()} isMine={false} isGroup={false} isFirst isLast {...props} />);

beforeEach(() => {
  // getSize thật cần mạng ⇒ giả: mặc định trả ảnh 400x200 (tỉ lệ 2)
  jest.spyOn(Image, "getSize").mockImplementation(((_uri: string, ok: any) => ok(400, 200)) as any);
  jest.spyOn(Linking, "openURL").mockResolvedValue(true as any);
});

describe("MessageItem – văn bản", () => {
  it("Render_TinVanBan_HienNoiDung", async () => {
    await renderMsg();
    expect(screen.getByText("xin chào")).toBeTruthy();
  });

  it("Render_NoiDungCoKhoangTrangHaiDau_DuocTrim", async () => {
    await renderMsg({ item: base({ content: "   hi   " }) });
    expect(screen.getByText("hi")).toBeTruthy();
  });

  it("Render_TinCuoiNhom_HienGioPhutDangHHmm", async () => {
    await renderMsg({ isLast: true });
    expect(screen.getByText("09:05")).toBeTruthy();
  });

  it("Render_KhongPhaiTinCuoiNhom_KhongHienGio", async () => {
    await renderMsg({ isLast: false });
    expect(screen.queryByText("09:05")).toBeNull();
  });
});

describe("MessageItem – người gửi", () => {
  it("Render_NhomVaTinDauCuaNguoiKhac_HienTenNguoiGui", async () => {
    await renderMsg({ isGroup: true, isFirst: true });
    expect(screen.getByText("Bình")).toBeTruthy();
  });

  it.each([
    ["chat 1-1", { isGroup: false, isFirst: true }],
    ["không phải tin đầu nhóm", { isGroup: true, isFirst: false }],
    ["tin của mình", { isGroup: true, isFirst: true, isMine: true }],
  ])("Render_%s_KhongHienTenNguoiGui", async (_label, props) => {
    await renderMsg(props);
    expect(screen.queryByText("Bình")).toBeNull();
  });

  it("Render_TinNguoiKhacLaTinCuoi_HienAvatarNguoiGui", async () => {
    await renderMsg({ isLast: true });
    expect(screen.getAllByTestId("expo-image")).toHaveLength(1);
  });

  it.each([
    ["không phải tin cuối", { isLast: false }],
    ["tin của mình", { isMine: true, isLast: true }],
  ])("Render_%s_KhongHienAvatar", async (_label, props) => {
    await renderMsg(props);
    expect(screen.queryAllByTestId("expo-image")).toHaveLength(0);
  });
});

describe("MessageItem – tin đã thu hồi", () => {
  it("Render_TinDaThuHoi_HienThongBaoVaAnNoiDungLanTepDinhKem", async () => {
    await renderMsg({ item: base({ deleted: true, content: "bí mật", attachment: "http://cdn/a.png" }) });

    expect(screen.getByText("Tin nhắn đã được thu hồi")).toBeTruthy();
    expect(screen.queryByText("bí mật")).toBeNull();
    expect(screen.queryAllByTestId("expo-image")).toHaveLength(1); // chỉ còn avatar, không còn ảnh đính kèm
  });
});

describe("MessageItem – ảnh đính kèm", () => {
  it.each(["http://cdn/a.jpg", "http://cdn/a.JPEG", "http://cdn/a.png?x=1", "http://cdn/a.webp", "http://cdn/a.heic"])(
    "Render_Attachment%s_DuocNhanDienLaAnh",
    async (url) => {
      await renderMsg({ item: base({ content: "", attachment: url }), isLast: false });
      expect(screen.getAllByTestId("expo-image")[0].props.source).toEqual({ uri: url });
    },
  );

  it("Press_NhanVaoAnh_GoiOnImagePressVoiUrl", async () => {
    const onImagePress = jest.fn();
    await renderMsg({ item: base({ content: "", attachment: "http://cdn/a.png" }), isLast: false, onImagePress });

    await fireEvent.press(screen.getByTestId("expo-image"));

    expect(onImagePress).toHaveBeenCalledTimes(1);
    expect(onImagePress).toHaveBeenCalledWith("http://cdn/a.png");
  });

  it("Press_AnhKhongCoOnImagePress_KhongNemLoi", async () => {
    await renderMsg({ item: base({ content: "", attachment: "http://cdn/a.png" }), isLast: false });
    await expect(fireEvent.press(screen.getByTestId("expo-image"))).resolves.not.toThrow();
  });

  it("Render_Anh_LayTiLeKhungHinhTuKichThuocAnhThat", async () => {
    await renderMsg({ item: base({ content: "", attachment: "http://cdn/a.png" }), isLast: false });

    await waitFor(() => {
      const style = Object.assign({}, ...[screen.getByTestId("expo-image").props.style].flat(2));
      expect(style.aspectRatio).toBe(2); // 400/200
    });
    expect(Image.getSize).toHaveBeenCalledWith("http://cdn/a.png", expect.any(Function), expect.any(Function));
  });

  it("Render_KhongLayDuocKichThuocAnh_GiuTiLeMacDinh4Tren3", async () => {
    (Image.getSize as jest.Mock).mockImplementation((_u: string, _ok: any, fail: any) => fail(new Error("x")));

    await renderMsg({ item: base({ content: "", attachment: "http://cdn/a.png" }), isLast: false });

    const style = Object.assign({}, ...[screen.getByTestId("expo-image").props.style].flat(2));
    expect(style.aspectRatio).toBeCloseTo(4 / 3);
  });

  it("Render_TinKhongCoAnh_KhongGoiGetSize", async () => {
    await renderMsg();
    expect(Image.getSize).not.toHaveBeenCalled();
  });

  it("LongPress_GiuLauTrenAnh_GoiOnLongPress", async () => {
    const onLongPress = jest.fn();
    await renderMsg({ item: base({ content: "", attachment: "http://cdn/a.png" }), isLast: false, onLongPress });

    await fireEvent(screen.getByTestId("expo-image"), "longPress");

    expect(onLongPress).toHaveBeenCalled();
  });
});

describe("MessageItem – tệp đính kèm", () => {
  it("Render_TepCoNoiDung_HienNoiDungLamTenTepMotLan", async () => {
    await renderMsg({ item: base({ content: "bao-cao.pdf", attachment: "http://cdn/bao-cao.pdf" }) });
    expect(screen.getAllByText("bao-cao.pdf")).toHaveLength(1);
  });

  it("Render_TepKhongCoNoiDung_HienTepDinhKem", async () => {
    await renderMsg({ item: base({ content: "", attachment: "http://cdn/x.pdf" }) });
    expect(screen.getByText("Tệp đính kèm")).toBeTruthy();
  });

  it("Press_NhanVaoTep_MoUrlBangLinking", async () => {
    await renderMsg({ item: base({ content: "a.pdf", attachment: "http://cdn/a.pdf" }) });

    await fireEvent.press(screen.getByText("a.pdf"));

    expect(Linking.openURL).toHaveBeenCalledTimes(1);
    expect(Linking.openURL).toHaveBeenCalledWith("http://cdn/a.pdf");
  });
});

describe("MessageItem – thẻ cuộc gọi Jitsi", () => {
  const CALL = "📹 Cuộc gọi video https://meet.jit.si/Phong123";

  it("Render_NoiDungCoLinkJitsi_HienTheCuocGoiThayVanBan", async () => {
    await renderMsg({ item: base({ content: CALL }) });
    expect(screen.getByText("Cuộc gọi")).toBeTruthy();
    expect(screen.getByText("Tham gia ngay")).toBeTruthy();
    expect(screen.queryByText(CALL)).toBeNull();
  });

  it("Press_ThamGiaNgay_MoDungLinkJitsi", async () => {
    await renderMsg({ item: base({ content: CALL }) });

    await fireEvent.press(screen.getByText("Tham gia ngay"));

    expect(Linking.openURL).toHaveBeenCalledWith("https://meet.jit.si/Phong123");
  });

  it("Render_LinkKhacJitsi_HienNhuVanBanThuongKhongCoThe", async () => {
    await renderMsg({ item: base({ content: "xem https://example.com nhé" }) });
    expect(screen.getByText("xem https://example.com nhé")).toBeTruthy();
    expect(screen.queryByText("Tham gia ngay")).toBeNull();
  });

  it("Render_NhacTenMienJitsiNhungKhongCoUrl_HienNhuVanBan", async () => {
    await renderMsg({ item: base({ content: "dùng meet.jit.si đi" }) });
    expect(screen.getByText("dùng meet.jit.si đi")).toBeTruthy();
    expect(screen.queryByText("Tham gia ngay")).toBeNull();
  });
});

describe("MessageItem – giữ lâu tin nhắn", () => {
  it("LongPress_GiuLauTrenBong_GoiOnLongPress", async () => {
    const onLongPress = jest.fn();
    await renderMsg({ onLongPress });

    await fireEvent(screen.getByText("xin chào"), "longPress");

    expect(onLongPress).toHaveBeenCalledTimes(1);
  });
});
