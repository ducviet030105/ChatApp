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

export { AUTH_URL };
