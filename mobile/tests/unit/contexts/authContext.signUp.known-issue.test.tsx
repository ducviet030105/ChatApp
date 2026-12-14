/**
 * ISSUE: authContext.signUp im lặng khi backend không trả token (signIn thì ném lỗi).
 * Hệ quả: UI tưởng đăng ký thành công nhưng người dùng chưa đăng nhập.
 * Tách file riêng để mock cố định ở đầu file, KHÔNG dùng jest.resetModules (sẽ nạp 2 bản React ⇒ "Invalid hook call").
 */
import { act, renderHook, waitFor } from "@testing-library/react-native";
import React from "react";
import { itKnownBug } from "../../setup/knownBug";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("@clerk/expo", () => ({ useClerk: () => ({ signOut: jest.fn() }) }));
jest.mock("@/socket/socket", () => ({ connectSocket: jest.fn().mockResolvedValue({}), disconnectSocket: jest.fn() }));
jest.mock("@/services/authServices", () => ({
  login: jest.fn(),
  register: jest.fn().mockResolvedValue({}), // backend KHÔNG trả token
}));

import { AuthProvider, useAuth } from "@/contexts/authContext";

describe("ISSUE: signUp không báo lỗi khi thiếu token", () => {
  itKnownBug("SignUp_BackendKhongTraToken_NemLoiNhuSignIn", async () => {
    // Arrange
    const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;
    const { result } = await renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());

    // Act: gọi signUp, bắt lỗi (nếu có) NGOÀI act để assertion không nằm trong act()
    let thrown: unknown;
    await act(async () => {
      try {
        await result.current.signUp("a@test.com", "12345678", "An");
      } catch (e) {
        thrown = e;
      }
    });

    // Assert: hành vi đúng là phải ném lỗi (hiện tại resolve im lặng ⇒ thrown = undefined ⇒ assertion fail)
    expect(thrown).toBeInstanceOf(Error);
  });
});
