import { API_URL } from "@/constants";
import axios from "axios";
export const loginWithGoogle = async (clerkToken: string) => {
  const res = await fetch(`${API_URL}/auth/clerk`, {
    method: "POST",
    headers: { Authorization: `Bearer ${clerkToken}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.msg ?? "Đăng nhập Google thất bại");
  return data as { token: string };
};
export const login = async (
  email: string,
  password: string,
): Promise<{ token: string }> => {
  try {
    const response = await axios.post(`${API_URL}/auth/login`, {
      email,
      password,
    });
    return response.data;
  } catch (error: any) {
    console.log("error", error);
    const message = error?.response?.data?.message || "Login faided";
    throw new Error(message);
  }
};
export const register = async (
  email: string,
  password: string,
  name: string,
  avatar?: string,
): Promise<{ token: string }> => {
  try {
    const response = await axios.post(`${API_URL}/auth/register`, {
      name,
      avatar,
      email,
      password,
    });
    return response.data;
  } catch (error: any) {
    console.log("error", error);
    const message = error?.response?.data?.message || "Login faided";
    throw new Error(message);
  }
};
