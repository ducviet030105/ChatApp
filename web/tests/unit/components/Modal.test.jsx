import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ImageLightbox from "../../../src/components/common/ImageLightbox";
import Modal from "../../../src/components/common/Modal";

describe("Modal (dạng hộp thoại)", () => {
  it("Render_Open_DialogCoLopModalOpenVaHienTieuDeNoiDung", () => {
    const { container } = render(
      <Modal open title="Tiêu đề" subtitle="phụ đề">
        nội dung
      </Modal>,
    );
    expect(container.querySelector("dialog")).toHaveClass("modal-open");
    expect(screen.getByText("Tiêu đề")).toBeInTheDocument();
    expect(screen.getByText("phụ đề")).toBeInTheDocument();
    expect(screen.getByText("nội dung")).toBeInTheDocument();
  });

  it("Render_Closed_DialogKhongCoLopModalOpen", () => {
    const { container } = render(
      <Modal open={false} title="T">
        x
      </Modal>,
    );
    expect(container.querySelector("dialog")).not.toHaveClass("modal-open");
  });

  it("Render_CoFooter_HienFooter", () => {
    render(
      <Modal open title="T" footer={<button>Lưu</button>}>
        x
      </Modal>,
    );
    // <dialog> của DaisyUI dùng class modal-open (không có thuộc tính open) ⇒ truy vấn cả phần tử "ẩn"
    expect(
      screen.getByRole("button", { name: "Lưu", hidden: true }),
    ).toBeInTheDocument();
  });

  it("Render_KhongCoFooter_KhongRenderKhuVucFooter", () => {
    render(
      <Modal open title="T">
        x
      </Modal>,
    );
    expect(
      screen.queryByRole("button", { name: "Lưu" }),
    ).not.toBeInTheDocument();
  });

  it("Click_NutDong_GoiOnClose", async () => {
    const onClose = vi.fn();
    render(
      <Modal open title="T" onClose={onClose}>
        x
      </Modal>,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Đóng", hidden: true }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Click_NenBackdrop_GoiOnClose", () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal open title="T" onClose={onClose}>
        x
      </Modal>,
    );

    container.querySelector(".modal-backdrop").click();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Render_Wide_HopThoaiRongHon", () => {
    const { container } = render(
      <Modal open wide title="T">
        x
      </Modal>,
    );
    expect(container.querySelector(".modal-box")).toHaveClass("max-w-2xl");
  });
});

describe("Modal (inline – panel bên cạnh)", () => {
  it("Render_InlineClosed_KhongRenderGi", () => {
    const { container } = render(
      <Modal inline open={false} title="T">
        x
      </Modal>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("Render_InlineOpen_RenderAsideKhongCoBackdrop", () => {
    const { container } = render(
      <Modal inline open title="Thông tin">
        x
      </Modal>,
    );
    expect(container.querySelector("aside")).toBeInTheDocument();
    expect(container.querySelector(".modal-backdrop")).toBeNull();
    expect(screen.getByText("Thông tin")).toBeInTheDocument();
  });
});

describe("ImageLightbox", () => {
  it("Render_CoUrl_HienAnhVaLinkMoAnhGoc", () => {
    render(<ImageLightbox url="http://cdn/p.png" onClose={() => {}} />);
    expect(
      screen.getByRole("img", { name: "attachment", hidden: true }),
    ).toHaveAttribute("src", "http://cdn/p.png");
    expect(
      screen.getByRole("link", { name: /Mở ảnh gốc/, hidden: true }),
    ).toHaveAttribute("href", "http://cdn/p.png");
  });

  it("Render_KhongCoUrl_DongVaBaoKhongCoAnh", () => {
    const { container } = render(<ImageLightbox url="" onClose={() => {}} />);
    expect(container.querySelector("dialog")).not.toHaveClass("modal-open");
    expect(screen.getByText(/Không có ảnh/)).toBeInTheDocument();
  });

  it("Click_NutDong_GoiOnClose", async () => {
    const onClose = vi.fn();
    render(<ImageLightbox url="http://cdn/p.png" onClose={onClose} />);

    // Lightbox không còn nút "Đóng" ở footer: chỉ còn dấu X ở header (aria-label)
    const buttons = screen.getAllByRole("button", { name: /Đóng/, hidden: true });
    await userEvent.click(buttons[0]);

    expect(buttons).toHaveLength(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
