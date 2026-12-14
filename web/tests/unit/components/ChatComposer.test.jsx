import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("../../../src/lib/cloudinary", async (importOriginal) => ({
  ...(await importOriginal()),
  uploadToCloudinary: h.upload,
}));

import ChatComposer from "../../../src/components/chat/ChatComposer";
import { MAX_FILE_SIZE } from "../../../src/lib/cloudinary";

const textbox = () => screen.getByPlaceholderText("Nhắn tin...");
const sendBtn = () => screen.getByRole("button", { name: "Gửi" });
const fileInput = (container) => container.querySelector('input[type="file"]');
const fileOf = (name, type, size = 100) => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});

describe("ChatComposer – gửi văn bản", () => {
  it("Send_NhapChuRoiBamNutGui_GoiOnSendVaXoaONhap", async () => {
    // Arrange
    const onSend = vi.fn().mockResolvedValue(true);
    render(<ChatComposer onSend={onSend} />);

    // Act
    await userEvent.type(textbox(), "  xin chào ");
    await userEvent.click(sendBtn());

    // Assert
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith({ content: "xin chào", attachment: null });
    await waitFor(() => expect(textbox()).toHaveValue(""));
  });

  it("Send_NhanEnter_GuiTin", async () => {
    const onSend = vi.fn().mockResolvedValue(true);
    render(<ChatComposer onSend={onSend} />);

    await userEvent.type(textbox(), "hi{Enter}");

    expect(onSend).toHaveBeenCalledWith({ content: "hi", attachment: null });
  });

  it("Send_NhanShiftEnter_XuongDongKhongGui", async () => {
    const onSend = vi.fn();
    render(<ChatComposer onSend={onSend} />);

    await userEvent.type(textbox(), "dòng 1{Shift>}{Enter}{/Shift}dòng 2");

    expect(onSend).not.toHaveBeenCalled();
    expect(textbox()).toHaveValue("dòng 1\ndòng 2");
  });

  it("Send_ONhapRong_NutGuiBiVoHieuHoa", () => {
    render(<ChatComposer onSend={vi.fn()} />);
    expect(sendBtn()).toBeDisabled();
  });

  it("Send_ChiCoKhoangTrang_KhongGuiKhiNhanEnter", async () => {
    const onSend = vi.fn();
    render(<ChatComposer onSend={onSend} />);

    await userEvent.type(textbox(), "   {Enter}");

    expect(onSend).not.toHaveBeenCalled();
  });

  it("Send_DangNhapChu_NutGuiDuocBat", async () => {
    render(<ChatComposer onSend={vi.fn()} />);
    await userEvent.type(textbox(), "a");
    expect(sendBtn()).toBeEnabled();
  });
});

describe("ChatComposer – lỗi gửi", () => {
  it("Send_OnSendTraFalse_HienLoiMatKetNoiVaGiuNoiDung", async () => {
    render(<ChatComposer onSend={vi.fn().mockResolvedValue(false)} />);

    await userEvent.type(textbox(), "chưa gửi được{Enter}");

    expect(await screen.findByText("Mất kết nối, vui lòng thử lại")).toBeInTheDocument();
    expect(textbox()).toHaveValue("chưa gửi được");
  });

  it("Send_OnSendNemLoi_HienThongBaoCuaLoi", async () => {
    render(<ChatComposer onSend={vi.fn().mockRejectedValue(new Error("Lỗi server"))} />);

    await userEvent.type(textbox(), "x{Enter}");

    expect(await screen.findByText("Lỗi server")).toBeInTheDocument();
  });

  it("Send_DaGuiLoiRoiGuiLai_LoiCuBiXoa", async () => {
    const onSend = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<ChatComposer onSend={onSend} />);
    await userEvent.type(textbox(), "x{Enter}");
    await screen.findByText("Mất kết nối, vui lòng thử lại");

    await userEvent.click(sendBtn());

    await waitFor(() => expect(screen.queryByText("Mất kết nối, vui lòng thử lại")).not.toBeInTheDocument());
  });

  it("Send_DangGui_NutGuiBiKhoaChongGuiTrung", async () => {
    // Arrange: onSend treo cho tới khi ta resolve
    let finish;
    const onSend = vi.fn(() => new Promise((r) => (finish = r)));
    render(<ChatComposer onSend={onSend} />);
    await userEvent.type(textbox(), "x");

    // Act
    await userEvent.click(sendBtn());
    await userEvent.click(sendBtn());

    // Assert
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(sendBtn()).toBeDisabled();
    finish(true);
    await waitFor(() => expect(textbox()).toHaveValue(""));
  });
});

describe("ChatComposer – mất kết nối (disabled)", () => {
  it("Render_Disabled_HienCanhBaoVaKhoaNutGui", async () => {
    render(<ChatComposer onSend={vi.fn()} disabled />);
    expect(screen.getByText(/Không có kết nối/)).toBeInTheDocument();
    await userEvent.type(textbox(), "x");
    expect(sendBtn()).toBeDisabled();
  });

  it("Send_DisabledNhanEnter_KhongGoiOnSend", async () => {
    const onSend = vi.fn();
    render(<ChatComposer onSend={onSend} disabled />);
    await userEvent.type(textbox(), "x{Enter}");
    expect(onSend).not.toHaveBeenCalled();
  });
});

describe("ChatComposer – đính kèm", () => {
  it("PickFile_TepVuotQua10MB_BaoLoiVaKhongGanTep", () => {
    const { container } = render(<ChatComposer onSend={vi.fn()} />);

    fireEvent.change(fileInput(container), { target: { files: [fileOf("big.zip", "application/zip", MAX_FILE_SIZE + 1)] } });

    expect(screen.getByText("Tệp tối đa 10MB")).toBeInTheDocument();
    expect(screen.queryByText("big.zip")).not.toBeInTheDocument();
  });

  it("PickFile_TepDung10MB_DuocChapNhan", () => {
    const { container } = render(<ChatComposer onSend={vi.fn()} />);
    fireEvent.change(fileInput(container), { target: { files: [fileOf("ok.pdf", "application/pdf", MAX_FILE_SIZE)] } });
    expect(screen.getByText("ok.pdf")).toBeInTheDocument();
    expect(screen.queryByText("Tệp tối đa 10MB")).not.toBeInTheDocument();
  });

  it("PickFile_ChonAnh_HienXemTruocVaChoPhepGuiKhongCanChu", () => {
    const { container } = render(<ChatComposer onSend={vi.fn()} />);

    fireEvent.change(fileInput(container), { target: { files: [fileOf("a.png", "image/png")] } });

    expect(screen.getByRole("img", { name: "preview" })).toHaveAttribute("src", "blob:preview");
    expect(sendBtn()).toBeEnabled();
  });

  it("PickFile_BamBoTep_GoTepKhoiComposer", async () => {
    const { container } = render(<ChatComposer onSend={vi.fn()} />);
    fireEvent.change(fileInput(container), { target: { files: [fileOf("a.pdf", "application/pdf")] } });

    await userEvent.click(screen.getByRole("button", { name: "Bỏ tệp" }));

    expect(screen.queryByText("a.pdf")).not.toBeInTheDocument();
    expect(sendBtn()).toBeDisabled();
  });

  it("Send_GuiAnh_UploadVaoThuMucAnhRoiGuiKemUrl", async () => {
    // Arrange
    h.upload.mockResolvedValue("https://cdn/a.png");
    const onSend = vi.fn().mockResolvedValue(true);
    const { container } = render(<ChatComposer onSend={onSend} />);
    const file = fileOf("a.png", "image/png");
    fireEvent.change(fileInput(container), { target: { files: [file] } });

    // Act
    await userEvent.click(sendBtn());

    // Assert
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    expect(h.upload).toHaveBeenCalledWith(file, "Tami/conversationImage", "image");
    expect(onSend).toHaveBeenCalledWith({ content: "", attachment: "https://cdn/a.png" });
  });

  it("Send_GuiTepKhongCoChu_UploadRawVaNoiDungLaTenTep", async () => {
    h.upload.mockResolvedValue("https://cdn/bao-cao.pdf");
    const onSend = vi.fn().mockResolvedValue(true);
    const { container } = render(<ChatComposer onSend={onSend} />);
    const file = fileOf("bao-cao.pdf", "application/pdf");
    fireEvent.change(fileInput(container), { target: { files: [file] } });

    await userEvent.click(sendBtn());

    await waitFor(() => expect(onSend).toHaveBeenCalled());
    expect(h.upload).toHaveBeenCalledWith(file, "Tami/conversationFile", "raw");
    expect(onSend).toHaveBeenCalledWith({ content: "bao-cao.pdf", attachment: "https://cdn/bao-cao.pdf" });
  });

  it("Send_TepKemChu_GiuNguyenChuNguoiDungNhap", async () => {
    h.upload.mockResolvedValue("https://cdn/a.pdf");
    const onSend = vi.fn().mockResolvedValue(true);
    const { container } = render(<ChatComposer onSend={onSend} />);
    fireEvent.change(fileInput(container), { target: { files: [fileOf("a.pdf", "application/pdf")] } });
    await userEvent.type(textbox(), "gửi anh");

    await userEvent.click(sendBtn());

    await waitFor(() => expect(onSend).toHaveBeenCalledWith({ content: "gửi anh", attachment: "https://cdn/a.pdf" }));
  });

  it("Send_UploadThatBai_HienLoiVaKhongGoiOnSend", async () => {
    h.upload.mockRejectedValue(new Error("Invalid preset"));
    const onSend = vi.fn();
    const { container } = render(<ChatComposer onSend={onSend} />);
    fireEvent.change(fileInput(container), { target: { files: [fileOf("a.png", "image/png")] } });

    await userEvent.click(sendBtn());

    expect(await screen.findByText("Invalid preset")).toBeInTheDocument();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("Send_ThanhCongCoTep_XoaTepVaOChu", async () => {
    h.upload.mockResolvedValue("https://cdn/a.png");
    const { container } = render(<ChatComposer onSend={vi.fn().mockResolvedValue(true)} />);
    fireEvent.change(fileInput(container), { target: { files: [fileOf("a.png", "image/png")] } });

    await userEvent.click(sendBtn());

    await waitFor(() => expect(screen.queryByRole("img", { name: "preview" })).not.toBeInTheDocument());
  });
});
