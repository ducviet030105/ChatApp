import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import "../../setup/mocks";
import Avatar from "@/components/Avatar";
import Button from "@/components/Button";
import Pill from "@/components/Pill";
import Typo from "@/components/Typo";
import { getAvatarPath } from "@/services/imageServices";
import { verticalScale } from "@/utils/styles";

describe("Avatar", () => {
  it("Render_UriLaChuoi_AnhDungNguonUrl", async () => {
    await render(<Avatar uri="http://img/a.png" />);
    expect(screen.getByTestId("expo-image").props.source).toBe("http://img/a.png");
  });

  it("Render_UriLaFileObject_AnhDungUriCuaFile", async () => {
    await render(<Avatar uri={{ uri: "file:///a.jpg" } as any} />);
    expect(screen.getByTestId("expo-image").props.source).toBe("file:///a.jpg");
  });

  it("Render_KhongCoUri_DungAnhMacDinh", async () => {
    await render(<Avatar />);
    expect(screen.getByTestId("expo-image").props.source).toBeTruthy();
  });

  it("Render_KhongCoUriVaLaNhom_DungAnhMacDinhCuaNhom", async () => {
    await render(<Avatar isGroup />);
    expect(screen.getByTestId("expo-image").props.source).toBe(getAvatarPath(null, true));
  });

  it("Render_KhongCoUriVaKhongPhaiNhom_DungAnhMacDinhCuaUser", async () => {
    await render(<Avatar />);
    expect(screen.getByTestId("expo-image").props.source).toBe(getAvatarPath(null, false));
  });

  it("Render_TruyenSize_ChieuRongBangChieuCaoTheoVerticalScale", async () => {
    await render(<Avatar uri="http://img/a.png" size={64} />);
    const flat = Object.assign({}, ...[screen.getByTestId("expo-image").parent!.props.style].flat(2));
    expect(flat.width).toBe(verticalScale(64));
    expect(flat.height).toBe(verticalScale(64));
  });
});

describe("Button", () => {
  it("Press_NhanNut_GoiOnPressDungMotLan", async () => {
    const onPress = jest.fn();
    await render(<Button onPress={onPress}><Typo>Lưu</Typo></Button>);

    await fireEvent.press(screen.getByText("Lưu"));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("Render_Loading_HienSpinnerVaAnNoiDung", async () => {
    await render(<Button loading onPress={jest.fn()}><Typo>Lưu</Typo></Button>);
    expect(JSON.stringify(screen.toJSON())).toContain("ActivityIndicator");
    expect(screen.queryByText("Lưu")).toBeNull();
  });

  it("Render_KhongLoading_KhongCoSpinner", async () => {
    await render(<Button><Typo>Lưu</Typo></Button>);
    expect(JSON.stringify(screen.toJSON())).not.toContain("ActivityIndicator");
  });
});

describe("Pill", () => {
  it("Press_NhanPill_GoiOnPress", async () => {
    const onPress = jest.fn();
    await render(<Pill label="Kết bạn" onPress={onPress} />);
    await fireEvent.press(screen.getByText("Kết bạn"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("Press_PillBiDisabled_KhongGoiOnPress", async () => {
    const onPress = jest.fn();
    await render(<Pill label="Đã gửi" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByText("Đã gửi"));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("Render_CoIcon_HienIconCanhNhan", async () => {
    await render(<Pill label="X" icon={<Typo>ICON</Typo>} />);
    expect(screen.getByText("ICON")).toBeTruthy();
  });
});

describe("Typo", () => {
  it("Render_MacDinh_CoFontSizeTheoVerticalScale16VaWeight400", async () => {
    await render(<Typo>xin chào</Typo>);
    const style = Object.assign({}, ...[screen.getByText("xin chào").props.style].flat(2));
    expect(style).toMatchObject({ fontSize: verticalScale(16), fontWeight: "400" });
  });

  it("Render_TruyenTextProps_AnhHuongLenText", async () => {
    await render(<Typo textProps={{ numberOfLines: 1 }}>dài</Typo>);
    expect(screen.getByText("dài").props.numberOfLines).toBe(1);
  });
});
