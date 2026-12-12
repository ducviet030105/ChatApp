/**
 * VẤN ĐỀ ĐÃ PHÁT HIỆN Ở WEB – mỗi test mô tả HÀNH VI ĐÚNG.
 * `it.fails`: PASS khi lỗi còn tồn tại; sau khi sửa code sẽ báo "Expect test to fail"
 * ⇒ khi đó đổi `it.fails(` thành `it(` để thành test hồi quy bình thường.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ signUp: vi.fn() }));
vi.mock("../../src/contexts/AuthContext", () => ({ useAuth: () => ({ signIn: vi.fn(), signUp: h.signUp }) }));
vi.mock("@clerk/clerk-react", () => ({
  SignInButton: ({ children }) => <div>{children}</div>,
  SignUpButton: ({ children }) => <div>{children}</div>,
}));

import AuthModal from "../../src/components/AuthModal";

describe("ISSUE #1: gợi ý mật khẩu không khớp với validate", () => {
  it.fails("Submit_SignupMatKhauChiCoChuKhongCoSo_BiTuChoiDungNhuGoiY", async () => {
    // Arrange: giao diện ghi "Dùng ít nhất 8 ký tự, gồm cả chữ cái và số."
    h.signUp.mockResolvedValue({ token: "t" });
    render(<AuthModal open initialMode="signup" onClose={() => {}} />);
    await userEvent.type(screen.getByPlaceholderText("Tên của bạn"), "An");
    await userEvent.type(screen.getByPlaceholderText("ban@example.com"), "a@test.com");
    await userEvent.type(screen.getByPlaceholderText("Nhập mật khẩu"), "abcdefgh");

    // Act
    await userEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    // Assert: mật khẩu toàn chữ phải bị chặn ở client
    expect(h.signUp).not.toHaveBeenCalled();
  });
});
