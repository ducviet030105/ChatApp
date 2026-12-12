import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Avatar from "../../../src/components/common/Avatar";

describe("Avatar", () => {
  it("Render_CoSrc_HienAnhVoiAltLaTen", () => {
    render(<Avatar src="http://img/a.png" name="An" />);
    expect(screen.getByRole("img", { name: "An" })).toHaveAttribute("src", "http://img/a.png");
  });

  it("Render_CoSrcKhongCoTen_AltMacDinhLaAvatar", () => {
    render(<Avatar src="http://img/a.png" />);
    expect(screen.getByRole("img", { name: "avatar" })).toBeInTheDocument();
  });

  it("Render_KhongCoSrc_HienChuCaiDau", () => {
    render(<Avatar name="Nguyen Van A" />);
    expect(screen.getByText("NA")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("Render_KhongCoSrcKhongCoTen_HienDauHoi", () => {
    render(<Avatar />);
    expect(screen.getByText("?")).toBeInTheDocument();
  });

  it("Render_AnhLoi_ChuyenSangChuCaiDau", () => {
    // Arrange
    render(<Avatar src="http://img/broken.png" name="Bình An" />);

    // Act
    fireEvent.error(screen.getByRole("img"));

    // Assert
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("BA")).toBeInTheDocument();
  });

  it("Render_DoiSrcSauKhiLoi_ThuHienThiAnhMoi", () => {
    const { rerender } = render(<Avatar src="http://img/broken.png" name="An" />);
    fireEvent.error(screen.getByRole("img"));

    rerender(<Avatar src="http://img/ok.png" name="An" />);

    expect(screen.getByRole("img")).toHaveAttribute("src", "http://img/ok.png");
  });

  it("Render_IsGroupKhongCoSrc_KhongHienChuCai", () => {
    render(<Avatar name="Nhóm 25" isGroup />);
    expect(screen.queryByText("N2")).not.toBeInTheDocument();
    expect(screen.queryByText("N")).not.toBeInTheDocument();
  });

  it("Render_TruyenSize_AnhCoChieuRongCaoDung", () => {
    render(<Avatar src="http://img/a.png" name="An" size={64} />);
    expect(screen.getByRole("img")).toHaveStyle({ width: "64px", height: "64px" });
  });
});
