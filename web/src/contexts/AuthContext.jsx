import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  useAuth as useClerkAuth,
  useUser as useClerkUser,
} from "@clerk/clerk-react";
import * as authService from "../services/authService";
import { decodeJwt } from "../lib/jwt";

const TOKEN_KEY = "tami_token";

export const AuthContext = createContext(null);

/** Chuẩn hoá user từ JWT backend TaMi -> shape thống nhất cho toàn app. */
function normalizeJwtUser(u) {
  if (!u) return null;
  const id = u.id || u._id || "";
  return {
    _id: id,
    id,
    name: u.name || "",
    fullName: u.name || "",
    email: u.email || "",
    avatar: u.avatar || "",
    imageUrl: u.avatar || "",
    primaryEmailAddress: { emailAddress: u.email || "" },
  };
}

/** Chuẩn hoá user Clerk (Google) -> cùng shape. */
function normalizeClerkUser(u) {
  if (!u) return null;
  const name = u.fullName || u.username || u.firstName || "";
  const email = u.primaryEmailAddress?.emailAddress || "";
  const avatar = u.imageUrl || "";
  return {
    _id: u.id,
    id: u.id,
    name,
    fullName: name,
    email,
    avatar,
    imageUrl: avatar,
    primaryEmailAddress: u.primaryEmailAddress || { emailAddress: email },
  };
}

export function AuthProvider({ children }) {
  const clerk = useClerkAuth();
  const { user: clerkUser } = useClerkUser();

  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [jwtUser, setJwtUser] = useState(() =>
    normalizeJwtUser(decodeJwt(localStorage.getItem(TOKEN_KEY))?.user),
  );

  // Token hết hạn thì xoá khi mở app
  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (!stored) return;
    const decoded = decodeJwt(stored);
    if (!decoded?.exp || decoded.exp * 1000 <= Date.now()) {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setJwtUser(null);
    }
  }, []);

  const isJwtSignedIn = Boolean(token && jwtUser);
  const isClerkSignedIn = Boolean(clerk.isLoaded && clerk.isSignedIn);
  const isSignedIn = isJwtSignedIn || isClerkSignedIn;

  // JWT có thể đọc đồng bộ, nên không cần chờ Clerk nếu đã có token.
  const isLoaded = Boolean(clerk.isLoaded) || isJwtSignedIn;

  const authType = isJwtSignedIn ? "jwt" : isClerkSignedIn ? "clerk" : null;

  const user = useMemo(() => {
    if (isJwtSignedIn) return jwtUser;
    if (clerkUser) return normalizeClerkUser(clerkUser);
    return null;
  }, [isJwtSignedIn, jwtUser, clerkUser]);

  const applyToken = useCallback((newToken) => {
    if (!newToken) return;
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setJwtUser(normalizeJwtUser(decodeJwt(newToken)?.user));
  }, []);

  const updateToken = useCallback(
    (newToken) => {
      applyToken(newToken);
    },
    [applyToken],
  );

  const signIn = useCallback(
    async (email, password) => {
      const data = await authService.login(email, password);
      if (!data?.token) throw new Error("Login failed: no token returned");
      applyToken(data.token);
      return data;
    },
    [applyToken],
  );

  const signUp = useCallback(
    async ({ name, email, password, avatar = "" }) => {
      const data = await authService.register({ name, email, password, avatar });
      if (!data?.token)
        throw new Error("Registration failed: no token returned");
      applyToken(data.token);
      return data;
    },
    [applyToken],
  );

  const signOut = useCallback(async () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setJwtUser(null);
    if (clerk.isSignedIn) {
      try {
        await clerk.signOut();
      } catch {
        // bỏ qua lỗi signOut của Clerk
      }
    }
  }, [clerk]);

  const getToken = useCallback(async () => {
    if (isJwtSignedIn) return token;
    if (clerk.isSignedIn) return clerk.getToken();
    return null;
  }, [isJwtSignedIn, token, clerk]);

  const value = useMemo(
    () => ({
      isLoaded,
      isSignedIn,
      isJwt: isJwtSignedIn,
      isClerk: isClerkSignedIn,
      authType,
      user,
      token,
      getToken,
      updateToken,
      signIn,
      signUp,
      signOut,
    }),
    [
      isLoaded,
      isSignedIn,
      isJwtSignedIn,
      isClerkSignedIn,
      authType,
      user,
      token,
      getToken,
      updateToken,
      signIn,
      signUp,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
