import axios from "axios";

/**
 * URL backend TaMi (giống mobile).
 * Ưu tiên VITE_AUTH_API_URL, fallback VITE_API_URL / localhost:3001.
 */
const AUTH_URL = (
  import.meta.env.VITE_AUTH_API_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:3001"
).replace(/\/$/, "");

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

/** Đăng nhập email + mật khẩu -> { token } */
export async function login(email, password) {
  try {
    const res = await axios.post(`${AUTH_URL}/auth/login`, { email, password });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Login failed"), { cause: error });
  }
}

/** Đăng ký tài khoản -> { token } */
export async function register({ name, email, password, avatar = "" }) {
  try {
    const res = await axios.post(`${AUTH_URL}/auth/register`, {
      name,
      email,
      password,
      avatar,
    });
    return res.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Registration failed"), {
      cause: error,
    });
  }
}

/**
 * Đổi token Clerk (đăng nhập Google) lấy JWT của backend TaMi -> { token }.
 * Backend xác thực token Clerk bằng CLERK_SECRET_KEY rồi tạo/đọc User tương ứng.
 */
export async function clerkLogin(clerkToken) {
  try {
    const res = await axios.post(
      `${AUTH_URL}/auth/clerk`,
      { token: clerkToken },
      { timeout: 15000 },
    );
    return res.data;
  } catch (error) {
    const status = error?.response?.status;
    let message = getErrorMessage(error, "Đăng nhập bằng Google thất bại");
    if (status === 500 || status === 401) {
      message +=
        " (Kiểm tra CLERK_SECRET_KEY trong backend/.env phải là Secret key sk_test_..., " +
        "không phải Publishable key pk_test_..., rồi khởi động lại backend.)";
    }
    throw new Error(message, { cause: error });
  }
}

export { AUTH_URL };
