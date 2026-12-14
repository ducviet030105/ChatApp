// styles.ts đọc Dimensions lúc import ⇒ trong sandbox: giả lập kích thước màn hình TRƯỚC khi nạp module
const loadWith = (width: number, height: number) => {
  let mod: typeof import("@/utils/styles");
  jest.isolateModules(() => {
    const { Dimensions } = require("react-native"); // đúng bản react-native của sandbox
    jest.spyOn(Dimensions, "get").mockReturnValue({ width, height, scale: 1, fontScale: 1 });
    mod = require("@/utils/styles");
  });
  return mod!;
};

describe("scale / verticalScale (thiết kế gốc 375x812)", () => {
  it("Scale_ManHinhDungBangThietKe_GiuNguyenKichThuoc", () => {
    const { scale, verticalScale } = loadWith(375, 812);
    expect(scale(16)).toBe(16);
    expect(verticalScale(56)).toBe(56);
  });

  it("Scale_ManHinhGapDoi_NhanDoiKichThuoc", () => {
    const { scale, verticalScale } = loadWith(750, 1624);
    expect(scale(10)).toBe(20);
    expect(verticalScale(10)).toBe(20);
  });

  it("Scale_XoayNgang_VanDungCanhNganhLamChuanNhuDoc", () => {
    const portrait = loadWith(375, 812);
    const portraitValue = portrait.scale(20);
    const landscape = loadWith(812, 375);
    expect(landscape.scale(20)).toBe(portraitValue);
  });

  it("Scale_KichThuocKhong_TraVeKhong", () => {
    const { scale, verticalScale } = loadWith(750, 1624);
    expect(scale(0)).toBe(0);
    expect(verticalScale(0)).toBe(0);
  });

  it("Scale_KetQuaLaSoNguyen", () => {
    const { scale } = loadWith(411, 891);
    expect(Number.isInteger(scale(13))).toBe(true);
  });
});
