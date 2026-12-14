import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useAuth as useClerkAuth,
  useUser as useClerkUser,
} from "@clerk/clerk-react";
import * as authService from "../services/authService";
import { decodeJwt } from "../lib/jwt";
import { AuthContext } from "./authStore";

const TOKEN_KEY = "tami_token";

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

/** Đọc token đã lưu; xoá luôn nếu đã hết hạn. */
function readStoredToken() {
  const stored = localStorage.getItem(TOKEN_KEY);
  if (!stored) return null;
  const decoded = decodeJwt(stored);
  if (!decoded?.exp || decoded.exp * 1000 <= Date.now()) {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
  return stored;
}

export function AuthProvider({ children }) {
  const clerk = useClerkAuth();
  const { user: clerkUser } = useClerkUser();

  // Giữ tham chiếu Clerk mới nhất để effect không bị chạy lại mỗi lần render.
  const clerkRef = useRef(clerk);
  useEffect(() => {
    clerkRef.current = clerk;
  }, [clerk]);

  const [token, setToken] = useState(readStoredToken);
  const [jwtUser, setJwtUser] = useState(() =>
    normalizeJwtUser(decodeJwt(localStorage.getItem(TOKEN_KEY))?.user),
  );

  // Phiên Clerk (Google) đã đổi lấy JWT TaMi hay chưa (tránh gọi lặp lại)
  const exchangedSessionRef = useRef(null);
  const [exchanging, setExchanging] = useState(false);
  const [authError, setAuthError] = useState("");

  const isJwtSignedIn = Boolean(token && jwtUser);
  const isClerkSignedIn = Boolean(clerk.isLoaded && clerk.isSignedIn);

  // Chỉ coi là đã đăng nhập khi có JWT TaMi (kể cả đăng nhập bằng Google).
  const isSignedIn = isJwtSignedIn;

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

  // Sau khi đăng nhập Google qua Clerk -> đổi Clerk token lấy JWT của backend TaMi.
  useEffect(() => {
    if (!clerk.isLoaded || !clerk.isSignedIn || !clerk.sessionId) return;
    if (isJwtSignedIn) return;
    if (exchangedSessionRef.current === clerk.sessionId) return;

    const sessionId = clerk.sessionId;
    let cancelled = false;

    setExchanging(true);
    setAuthError("");

    (async () => {
      try {
        const clerkToken = await clerkRef.current.getToken();
        if (!clerkToken) {
          throw new Error("Không lấy được phiên đăng nhập Google");
        }
        const data = await authService.clerkLogin(clerkToken);
        if (!data?.token) {
          throw new Error("Máy chủ không trả về token");
        }
        if (!cancelled) {
          exchangedSessionRef.current = sessionId;
          applyToken(data.token);
        }
      } catch (error) {
        if (!cancelled) {
          setAuthError(error?.message || "Đăng nhập bằng Google thất bại");
          try {
            await clerkRef.current.signOut();
          } catch {
            // bỏ qua lỗi signOut của Clerk
          }
        }
      } finally {
        if (!cancelled) setExchanging(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    clerk.isLoaded,
    clerk.isSignedIn,
    clerk.sessionId,
    isJwtSignedIn,
    applyToken,
  ]);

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
    setAuthError("");
    exchangedSessionRef.current = null;
    if (clerk.isSignedIn) {
      try {
        await clerk.signOut();
      } catch {
        // bỏ qua lỗi signOut của Clerk
      }
    }
  }, [clerk]);

  // Socket/HTTP của TaMi chỉ chấp nhận JWT backend, không dùng token Clerk.
  const getToken = useCallback(async () => token || null, [token]);

  const value = useMemo(
    () => ({
      isLoaded,
      isSignedIn,
      isJwt: isJwtSignedIn,
      isClerk: isClerkSignedIn,
      authType,
      user,
      token,
      authError,
      exchanging,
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
      authError,
      exchanging,
      getToken,
      updateToken,
      signIn,
      signUp,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
