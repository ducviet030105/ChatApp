import { useEffect, useState } from "react";
import { SignInButton, SignUpButton } from "@clerk/clerk-react";
import {
  ArrowLeft,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/authStore";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.4 0 10.3-2.1 14-5.4l-6.5-5.5C29.5 34.7 26.9 36 24 36c-5.3 0-9.7-3.4-11.3-8.1l-6.5 5C9.5 39.5 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.5 5.5C41.4 36.2 44 30.6 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

/**
 * Trang đăng nhập / đăng ký dạng card giữa màn hình (theo thiết kế TaMi).
 * - Đăng nhập / đăng ký bằng email + mật khẩu gọi backend TaMi.
 * - Có thể tiếp tục với Google qua Clerk.
 */
export default function AuthModal({ open, initialMode = "signin", onClose }) {
  const { signIn, signUp, isSignedIn, authError, exchanging } = useAuth();

  const [mode, setMode] = useState(initialMode); // "signin" | "signup"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Đóng bằng phím Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Đăng nhập Google (Clerk) thành công -> đóng modal
  useEffect(() => {
    if (open && isSignedIn) onClose?.();
  }, [open, isSignedIn, onClose]);

  if (!open) return null;

  const isRegister = mode === "signup";

  const switchMode = () => {
    setMode(isRegister ? "signin" : "signup");
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isRegister && !name.trim()) {
      setError("Vui lòng nhập tên của bạn.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Vui lòng nhập email và mật khẩu.");
      return;
    }
    if (isRegister && password.length < 8) {
      setError("Mật khẩu cần ít nhất 8 ký tự.");
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        await signUp({ name: name.trim(), email: email.trim(), password });
      } else {
        await signIn(email.trim(), password);
      }
      // Thành công -> router tự chuyển sang /chat (RouteGuard)
      onClose?.();
    } catch (err) {
      setError(err?.message || "Đã có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const googleButton = (
    <button
      type="button"
      disabled={exchanging}
      className="btn w-full gap-3 rounded-xl border border-white/10 bg-base-100/50 text-sm font-semibold normal-case text-base-content hover:bg-white/5 disabled:cursor-wait"
    >
      {exchanging ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang đăng nhập Google...
        </>
      ) : (
        <>
          <GoogleIcon />
          Tiếp tục với Google
        </>
      )}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-base-100/95 backdrop-blur">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-4 lg:px-8">
        <img
          src="/LogoTaMi.png"
          alt="TaMi"
          className="h-10 w-auto object-contain"
        />
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-base-content/60 transition hover:bg-base-300/50 hover:text-base-content"
        >
          <ArrowLeft className="h-4 w-4" />
          Về trang chủ
        </button>
      </div>

      {/* Card */}
      <div className="flex flex-1 justify-center overflow-y-auto px-4 py-6">
        <div className="tami-glass my-auto w-full max-w-md rounded-3xl border border-white/10 p-6 shadow-2xl lg:p-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">
                {isRegister
                  ? "Tạo tài khoản của bạn"
                  : "Chào mừng trở lại"}
              </h2>
              <p className="mt-1 text-sm text-base-content/60">
                {isRegister
                  ? "Tham gia TaMi và bắt đầu trò chuyện."
                  : "Đăng nhập để tiếp tục trò chuyện."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-sm btn-circle btn-ghost shrink-0"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
            {isRegister && (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-base-content/60">
                  Tên
                </span>
                <span className="input input-bordered flex w-full items-center gap-3 rounded-xl bg-base-100">
                  <User className="h-4 w-4 shrink-0 text-base-content/50" />
                  <input
                    type="text"
                    className="grow"
                    placeholder="Tên của bạn"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </span>
              </label>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-base-content/60">
                Email
              </span>
              <span className="input input-bordered flex w-full items-center gap-3 rounded-xl bg-base-100">
                <Mail className="h-4 w-4 shrink-0 text-base-content/50" />
                <input
                  type="email"
                  className="grow"
                  placeholder="ban@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-base-content/60">
                Mật khẩu
              </span>
              <span className="input input-bordered flex w-full items-center gap-3 rounded-xl bg-base-100">
                <Lock className="h-4 w-4 shrink-0 text-base-content/50" />
                <input
                  type={showPassword ? "text" : "password"}
                  className="grow"
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-base-content/50 hover:text-base-content"
                  aria-label={
                    showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </span>
              {isRegister && (
                <span className="text-[11px] text-base-content/45">
                  Dùng ít nhất 8 ký tự, gồm cả chữ cái và số.
                </span>
              )}
            </label>

            {(error || authError) && (
              <div className="flex items-start gap-2 rounded-xl border border-error/20 bg-error/10 px-3 py-2 text-sm text-error">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error || authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full rounded-xl normal-case"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isRegister ? "Tạo tài khoản" : "Đăng nhập"}
            </button>

            <div className="my-1 flex items-center gap-3">
              <div className="h-px flex-1 bg-base-content/10" />
              <span className="text-xs uppercase tracking-wider text-base-content/40">
                hoặc
              </span>
              <div className="h-px flex-1 bg-base-content/10" />
            </div>

            {isRegister ? (
              <SignUpButton mode="modal">{googleButton}</SignUpButton>
            ) : (
              <SignInButton mode="modal">{googleButton}</SignInButton>
            )}

            {isRegister && (
              <p className="text-center text-[11px] leading-relaxed text-base-content/45">
                Khi tạo tài khoản, bạn đồng ý với Điều khoản dịch vụ và
                Chính sách quyền riêng tư của chúng tôi.
              </p>
            )}

            <p className="text-center text-sm text-base-content/60">
              {isRegister
                ? "Đã có tài khoản?"
                : "Mới dùng TaMi?"}{" "}
              <button
                type="button"
                onClick={switchMode}
                className="font-semibold text-primary hover:underline"
              >
                {isRegister ? "Đăng nhập" : "Tạo tài khoản"}
              </button>
            </p>
          </form>
        </div>
      </div>

      <p className="pb-6 text-center text-xs text-base-content/40">
        © 2026 TaMi · Chính sách quyền riêng tư · Điều khoản dịch vụ
      </p>
    </div>
  );
}
