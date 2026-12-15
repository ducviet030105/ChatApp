import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn() }));
vi.mock("../../../src/contexts/authStore", () => ({ useAuth: () => ({ signIn: h.signIn, signUp: h.signUp }) }));
vi.mock("@clerk/clerk-react", () => ({
  SignInButton: ({ children }) => <div data-testid="clerk-signin">{children}</div>,
  SignUpButton: ({ children }) => <div data-testid="clerk-signup">{children}</div>,
}));

import AuthModal from "../../../src/components/AuthModal";

const renderModal = (props = {}) => {
  const onClose = vi.fn();
  render(<AuthModal open initialMode="signin" onClose={onClose} {...props} />);
  return { onClose };
};
const emailBox = () => screen.getByPlaceholderText("ban@example.com");
const passBox = () => screen.getByPlaceholderText("Nhập mật khẩu");
const nameBox = () => screen.getByPlaceholderText("Tên của bạn");
const submit = (name) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.clearAllMocks();
  h.signIn.mockResolvedValue({ token: "t" });
  h.signUp.mockResolvedValue({ token: "t" });
});

describe("AuthModal – hiển thị", () => {
  it("Render_OpenFalse_KhongRenderGi", () => {
    const { container } = render(<AuthModal open={false} onClose={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("Render_ModeSignin_HienFormDangNhapKhongCoONhapTen", () => {
    renderModal();
    expect(screen.getByText("Chào mừng trở lại")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Tên của bạn")).not.toBeInTheDocument();
    expect(screen.getByTestId("clerk-signin")).toBeInTheDocument();
  });

  it("Render_ModeSignup_HienFormDangKyCoONhapTenVaGoiYMatKhau", () => {
    renderModal({ initialMode: "signup" });
    expect(screen.getByText("Tạo tài khoản của bạn")).toBeInTheDocument();
    expect(nameBox()).toBeInTheDocument();
    expect(screen.getByText(/ít nhất 8 ký tự/)).toBeInTheDocument();
    expect(screen.getByTestId("clerk-signup")).toBeInTheDocument();
  });

  it("Click_ChuyenSangDangKyRoiQuayLai_DoiFormDungChieu", async () => {
    renderModal();

    await userEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    expect(screen.getByText("Tạo tài khoản của bạn")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    expect(screen.getByText("Chào mừng trở lại")).toBeInTheDocument();
  });

  it("Click_NutAnHienMatKhau_DoiTypeGiuaPasswordVaText", async () => {
    renderModal();
    expect(passBox()).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "Hiện mật khẩu" }));
    expect(passBox()).toHaveAttribute("type", "text");

    await userEvent.click(screen.getByRole("button", { name: "Ẩn mật khẩu" }));
    expect(passBox()).toHaveAttribute("type", "password");
  });

  it("Open_MoLaiSauKhiDongVoiKeyMoi_ResetCacONhapVaLoi", async () => {
    // Arrange: HomePage đổi `key` theo trạng thái đóng/mở nên modal được mount lại (reset state)
    const { rerender } = render(<AuthModal key="open-1" open initialMode="signin" onClose={() => {}} />);
    await userEvent.type(emailBox(), "a@test.com");
    await userEvent.click(submit("Đăng nhập")); // thiếu mật khẩu ⇒ có lỗi
    expect(screen.getByText("Vui lòng nhập email và mật khẩu.")).toBeInTheDocument();

    // Act
    rerender(<AuthModal key="closed" open={false} initialMode="signin" onClose={() => {}} />);
    rerender(<AuthModal key="open-2" open initialMode="signin" onClose={() => {}} />);

    // Assert
    expect(emailBox()).toHaveValue("");
    expect(screen.queryByText("Vui lòng nhập email và mật khẩu.")).not.toBeInTheDocument();
  });
});

describe("AuthModal – đóng", () => {
  it("Key_NhanEscape_GoiOnClose", async () => {
    const { onClose } = renderModal();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Click_NutDongVaVeTrangChu_GoiOnClose", async () => {
    const { onClose } = renderModal();
    await userEvent.click(screen.getByRole("button", { name: "Đóng" }));
    await userEvent.click(screen.getByRole("button", { name: /Về trang chủ/ }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("Key_ModalDangDongNhanEscape_KhongGoiOnClose", async () => {
    const onClose = vi.fn();
    render(<AuthModal open={false} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("AuthModal – đăng nhập", () => {
  it.each([
    ["thiếu cả hai", "", ""],
    ["thiếu mật khẩu", "a@test.com", ""],
    ["thiếu email", "", "12345678"],
  ])("Submit_Signin%s_HienLoiVaKhongGoiSignIn", async (_label, email, password) => {
    renderModal();
    if (email) await userEvent.type(emailBox(), email);
    if (password) await userEvent.type(passBox(), password);

    await userEvent.click(submit("Đăng nhập"));

    expect(screen.getByText("Vui lòng nhập email và mật khẩu.")).toBeInTheDocument();
    expect(h.signIn).not.toHaveBeenCalled();
  });

  it("Submit_SigninHopLe_GoiSignInVoiEmailDaTrimRoiDongModal", async () => {
    // Arrange
    const { onClose } = renderModal();
    await userEvent.type(emailBox(), "  a@test.com  ");
    await userEvent.type(passBox(), "matkhau");

    // Act
    await userEvent.click(submit("Đăng nhập"));

    // Assert
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.signIn).toHaveBeenCalledWith("a@test.com", "matkhau");
    expect(h.signUp).not.toHaveBeenCalled();
  });

  it("Submit_SigninSaiMatKhau_HienLoiTuBackendVaKhongDongModal", async () => {
    h.signIn.mockRejectedValue(new Error("Sai email hoặc mật khẩu"));
    const { onClose } = renderModal();
    await userEvent.type(emailBox(), "a@test.com");
    await userEvent.type(passBox(), "sai");

    await userEvent.click(submit("Đăng nhập"));

    expect(await screen.findByText("Sai email hoặc mật khẩu")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(submit("Đăng nhập")).toBeEnabled(); // thoát trạng thái loading để thử lại
  });

  it("Submit_LoiKhongCoMessage_HienThongBaoMacDinh", async () => {
    h.signIn.mockRejectedValue({});
    renderModal();
    await userEvent.type(emailBox(), "a@test.com");
    await userEvent.type(passBox(), "x");

    await userEvent.click(submit("Đăng nhập"));

    expect(await screen.findByText("Đã có lỗi xảy ra. Vui lòng thử lại.")).toBeInTheDocument();
  });

  it("Submit_DangGuiRequest_NutBiKhoaChongBamHaiLan", async () => {
    let finish;
    h.signIn.mockImplementation(() => new Promise((r) => (finish = r)));
    renderModal();
    await userEvent.type(emailBox(), "a@test.com");
    await userEvent.type(passBox(), "x");

    await userEvent.click(submit("Đăng nhập"));

    expect(submit("Đăng nhập")).toBeDisabled();
    finish({ token: "t" });
    await waitFor(() => expect(submit("Đăng nhập")).toBeEnabled());
    expect(h.signIn).toHaveBeenCalledTimes(1);
  });
});

describe("AuthModal – đăng ký", () => {
  const fill = async ({ name, email, password }) => {
    if (name) await userEvent.type(nameBox(), name);
    if (email) await userEvent.type(emailBox(), email);
    if (password) await userEvent.type(passBox(), password);
  };

  it("Submit_SignupThieuTen_HienLoiNhapTen", async () => {
    renderModal({ initialMode: "signup" });
    await fill({ email: "a@test.com", password: "12345678" });

    await userEvent.click(submit("Tạo tài khoản"));

    expect(screen.getByText("Vui lòng nhập tên của bạn.")).toBeInTheDocument();
    expect(h.signUp).not.toHaveBeenCalled();
  });

  it("Submit_SignupTenToanKhoangTrang_BiXemLaThieuTen", async () => {
    renderModal({ initialMode: "signup" });
    await fill({ name: "   ", email: "a@test.com", password: "12345678" });

    await userEvent.click(submit("Tạo tài khoản"));

    expect(screen.getByText("Vui lòng nhập tên của bạn.")).toBeInTheDocument();
  });

  it.each([["1234567"], ["a"]])("Submit_SignupMatKhauDuoi8KyTu(%s)_HienLoiVaKhongGoiSignUp", async (password) => {
    renderModal({ initialMode: "signup" });
    await fill({ name: "An", email: "a@test.com", password });

    await userEvent.click(submit("Tạo tài khoản"));

    expect(screen.getByText("Mật khẩu cần ít nhất 8 ký tự.")).toBeInTheDocument();
    expect(h.signUp).not.toHaveBeenCalled();
  });

  it("Submit_SignupMatKhauDung8KyTu_DuocChapNhan", async () => {
    renderModal({ initialMode: "signup" });
    await fill({ name: "An", email: "a@test.com", password: "12345678" });

    await userEvent.click(submit("Tạo tài khoản"));

    await waitFor(() => expect(h.signUp).toHaveBeenCalledTimes(1));
  });

  it("Submit_SignupHopLe_GoiSignUpVoiTenEmailDaTrimRoiDongModal", async () => {
    const { onClose } = renderModal({ initialMode: "signup" });
    await fill({ name: "  Nguyễn An ", email: " a@test.com ", password: "12345678" });

    await userEvent.click(submit("Tạo tài khoản"));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.signUp).toHaveBeenCalledWith({ name: "Nguyễn An", email: "a@test.com", password: "12345678" });
    expect(h.signIn).not.toHaveBeenCalled();
  });

  it("Submit_SignupEmailDaTonTai_HienLoiTuBackend", async () => {
    h.signUp.mockRejectedValue(new Error("User already exists"));
    renderModal({ initialMode: "signup" });
    await fill({ name: "An", email: "a@test.com", password: "12345678" });

    await userEvent.click(submit("Tạo tài khoản"));

    expect(await screen.findByText("User already exists")).toBeInTheDocument();
  });

  it("Click_DoiChedoSauKhiCoLoi_LoiBiXoa", async () => {
    renderModal();
    await userEvent.click(submit("Đăng nhập"));
    expect(screen.getByText("Vui lòng nhập email và mật khẩu.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    expect(screen.queryByText("Vui lòng nhập email và mật khẩu.")).not.toBeInTheDocument();
  });
});
