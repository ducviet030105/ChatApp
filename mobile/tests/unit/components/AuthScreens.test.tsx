import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import React from "react";
import { Alert } from "react-native";
import { mockRouter } from "../../setup/mocks";

const mockSignIn = jest.fn();
const mockSignUp = jest.fn();
jest.mock("@/contexts/authContext", () => ({ useAuth: () => ({ signIn: mockSignIn, signUp: mockSignUp }) }));

import LoginScreen from "@/app/(auth)/login";
import RegisterScreen from "@/app/(auth)/register";

const type = (placeholder: string, value: string) => fireEvent.changeText(screen.getByPlaceholderText(placeholder), value);
/** Nút gửi là phần tử Text cuối cùng có chữ đó (tiêu đề màn hình là phần tử đầu) */
const pressLast = (label: string) => fireEvent.press(screen.getAllByText(label).slice(-1)[0]);

beforeEach(() => {
  mockSignIn.mockResolvedValue(undefined);
  mockSignUp.mockResolvedValue(undefined);
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

describe("LoginScreen", () => {
  it.each([
    ["thiếu cả hai", "", ""],
    ["thiếu mật khẩu", "a@test.com", ""],
    ["thiếu email", "", "12345678"],
  ])("Login_%s_BaoThieuThongTinVaKhongGoiSignIn", async (_label, email, password) => {
    await render(<LoginScreen />);
    if (email) await type("Email", email);
    if (password) await type("Mật khẩu", password);

    await pressLast("Đăng nhập");

    expect(Alert.alert).toHaveBeenCalledWith("Thiếu thông tin", "Vui lòng nhập email và password");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("Login_DuThongTin_GoiSignInDungEmailVaMatKhau", async () => {
    await render(<LoginScreen />);
    await type("Email", "a@test.com");
    await type("Mật khẩu", "12345678");

    await pressLast("Đăng nhập");

    await waitFor(() => expect(mockSignIn).toHaveBeenCalledTimes(1));
    expect(mockSignIn).toHaveBeenCalledWith("a@test.com", "12345678");
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it("Login_SaiMatKhau_BaoLoiVoiMessageCuaBackend", async () => {
    mockSignIn.mockRejectedValue(new Error("Sai email hoặc mật khẩu"));
    await render(<LoginScreen />);
    await type("Email", "a@test.com");
    await type("Mật khẩu", "sai");

    await pressLast("Đăng nhập");

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("Đăng nhập thất bại", "Sai email hoặc mật khẩu"));
  });

  it("Login_LoiKhongCoMessage_BaoThongBaoMacDinh", async () => {
    mockSignIn.mockRejectedValue({});
    await render(<LoginScreen />);
    await type("Email", "a@test.com");
    await type("Mật khẩu", "x");

    await pressLast("Đăng nhập");

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("Đăng nhập thất bại", "Đã có lỗi xảy ra"));
  });

  it("Login_DangGui_HienSpinnerRoiTroLaiNutKhiXong", async () => {
    let finish!: () => void;
    mockSignIn.mockImplementation(() => new Promise<void>((r) => (finish = r)));
    await render(<LoginScreen />);
    await type("Email", "a@test.com");
    await type("Mật khẩu", "x");

    // không `await` lúc bấm: signIn đang treo nên act sẽ đợi mãi; dùng waitFor để quan sát spinner
    void pressLast("Đăng nhập");

    await waitFor(() => expect(JSON.stringify(screen.toJSON())).toContain("ActivityIndicator"));
    finish();
    await waitFor(() => expect(JSON.stringify(screen.toJSON())).not.toContain("ActivityIndicator"));
  });

  it("Press_LinkDangKy_ChuyenSangManHinhDangKy", async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByText("Đăng ký"));
    expect(mockRouter.replace).toHaveBeenCalledWith("/(auth)/register");
  });
});

describe("RegisterScreen", () => {
  const fill = async (name: string, email: string, password: string) => {
    if (name) await type("Tên hiển thị", name);
    if (email) await type("Email", email);
    if (password) await type("Mật khẩu", password);
  };

  it.each([
    ["thiếu tên", "", "a@test.com", "12345678"],
    ["tên toàn khoảng trắng", "   ", "a@test.com", "12345678"],
    ["thiếu email", "An", "", "12345678"],
    ["email toàn khoảng trắng", "An", "   ", "12345678"],
    ["thiếu mật khẩu", "An", "a@test.com", ""],
  ])("Register_%s_BaoThieuThongTinVaKhongGoiSignUp", async (_label, name, email, password) => {
    await render(<RegisterScreen />);
    await fill(name, email, password);

    await pressLast("Đăng ký");

    expect(Alert.alert).toHaveBeenCalledWith("Thiếu thông tin", "Vui lòng nhập đầy đủ thông tin");
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("Register_DuThongTin_GoiSignUpVoiEmailTenDaTrimVaAvatarRong", async () => {
    await render(<RegisterScreen />);
    await fill("  Nguyễn An ", " a@test.com ", "12345678");

    await pressLast("Đăng ký");

    await waitFor(() => expect(mockSignUp).toHaveBeenCalledTimes(1));
    expect(mockSignUp).toHaveBeenCalledWith("a@test.com", "12345678", "Nguyễn An", "");
  });

  it("Register_EmailDaTonTai_BaoLoiVoiMessageCuaBackend", async () => {
    mockSignUp.mockRejectedValue(new Error("User already exists"));
    await render(<RegisterScreen />);
    await fill("An", "a@test.com", "12345678");

    await pressLast("Đăng ký");

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("Đăng ký thất bại", "User already exists"));
  });

  it("Register_LoiKhongCoMessage_BaoThongBaoMacDinh", async () => {
    mockSignUp.mockRejectedValue({});
    await render(<RegisterScreen />);
    await fill("An", "a@test.com", "12345678");

    await pressLast("Đăng ký");

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("Đăng ký thất bại", "Đã có lỗi xảy ra"));
  });

  it("Press_LinkDangNhap_ChuyenSangManHinhDangNhap", async () => {
    await render(<RegisterScreen />);
    await fireEvent.press(screen.getByText("Đăng nhập"));
    expect(mockRouter.replace).toHaveBeenCalledWith("/(auth)/login");
  });
});
