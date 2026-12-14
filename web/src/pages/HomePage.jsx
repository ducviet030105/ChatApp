import { useState } from "react";
import {
  ArrowRightIcon,
  MessageCircleIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import AuthModal from "../components/AuthModal";

const STATS = [
  { value: "10K+", label: "Người dùng" },
  { value: "99.9%", label: "Thời gian hoạt động" },
  { value: "<50ms", label: "Độ trễ" },
];

const FEATURES = [
  {
    icon: MessageCircleIcon,
    title: "Nhắn tin tức thì",
    desc: "Gửi tin nhắn, ảnh và tệp trong thời gian thực, không bỏ lỡ cuộc trò chuyện nào.",
  },
  {
    icon: UsersIcon,
    title: "Trò chuyện nhóm",
    desc: "Tạo nhóm, thêm bạn bè và phân quyền quản trị viên cho từng thành viên.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Bảo mật & riêng tư",
    desc: "Chỉ trò chuyện riêng với bạn bè đã kết nối. Dữ liệu của bạn được bảo vệ.",
  },
];

const STEPS = [
  {
    icon: UserPlusIcon,
    title: "Tạo tài khoản",
    desc: "Đăng ký bằng email hoặc Google chỉ trong vài giây.",
  },
  {
    icon: UserCheckIcon,
    title: "Kết bạn",
    desc: "Tìm bạn bằng email chính xác và gửi lời mời kết bạn.",
  },
  {
    icon: MessageCircleIcon,
    title: "Bắt đầu trò chuyện",
    desc: "Nhắn tin 1-1 hoặc tạo nhóm và mời bạn bè cùng tham gia.",
  },
];

function HomePage() {
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("signin");

  const openAuth = (mode) => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  return (
    <div className="min-h-screen bg-base-100 text-base">
      {/* NAVBAR */}
      <header className="tami-glass sticky top-0 z-30 border-b border-white/5">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 lg:px-8">
          <a href="/" className="flex items-center gap-2">
            <img
              src="/LogoTaMi.png"
              alt="TaMi logo"
              className="h-10 w-auto object-contain drop-shadow-[0_0_14px_rgba(243,8,8,0.35)]"
            />
          </a>

          <nav className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="rounded-full px-4 py-2 text-sm font-medium text-base-content/60 transition hover:text-base-content"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => openAuth("signup")}
              className="btn btn-primary gap-2 rounded-full border-none px-5 text-sm font-semibold normal-case shadow-lg shadow-primary/25"
            >
              Bắt đầu
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </nav>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section className="mx-auto max-w-7xl px-4 pt-6 lg:px-8">
          <div className="grid items-stretch gap-5 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Red hero panel */}
            <div className="relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-linear-to-br from-[#4a1010] via-[#6b1a1a] to-[#2e0b0b] p-8 text-primary-content shadow-2xl shadow-black/40 lg:p-12">
              <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-black/10 blur-2xl" />

              <span className="relative inline-flex w-fit items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                Đã có mặt
              </span>

              <h1 className="relative mt-6 max-w-lg text-4xl font-extrabold leading-[1.05] tracking-tight lg:text-5xl">
                Nhắn tin dành cho mọi người
              </h1>

              <p className="relative mt-4 max-w-md text-sm leading-relaxed text-white/80 lg:text-base">
                Cách đơn giản để luôn gần nhau. Trò chuyện tức thì, chia
                sẻ mỗi ngày và lưu mọi cuộc trò chuyện ở một nơi.
              </p>

              <div className="relative mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="btn gap-2 rounded-2xl border-none bg-white px-6 text-sm font-bold normal-case text-primary hover:bg-white/90"
                >
                  Bắt đầu trò chuyện
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("signin")}
                  className="rounded-2xl px-5 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  Tôi đã có tài khoản
                </button>
              </div>

              <div className="relative mt-10 flex flex-wrap items-center gap-8 border-t border-white/20 pt-6">
                {STATS.map((s) => (
                  <div key={s.label}>
                    <p className="font-mono text-2xl font-bold">
                      {s.value}
                    </p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wider text-white/70">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Preview card */}
            <div className="tami-glass relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-3xl border border-white/10 p-6">
              <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[90px]" />

              <img
                src="/auth.png"
                alt="TaMi chat illustration"
                className="relative z-10 w-full max-w-lg rounded-2xl object-contain"
              />

              <div className="absolute right-4 top-4 z-20 rounded-full border border-success/30 bg-success/15 px-3 py-1.5 text-xs font-medium text-success backdrop-blur">
                ● 3 người đang hoạt động
              </div>

              <div className="absolute bottom-4 left-4 z-20 flex items-center gap-2 rounded-2xl border border-white/10 bg-base-300/50 px-3 py-2 backdrop-blur">
                <div className="flex -space-x-2">
                  <img
                    src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop"
                    alt="TaMi user"
                    className="h-7 w-7 rounded-full border-2 border-base-300 object-cover"
                  />
                  <img
                    src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop"
                    alt="TaMi user"
                    className="h-7 w-7 rounded-full border-2 border-base-300 object-cover"
                  />
                </div>
                <span className="text-xs text-base-content/70">
                  Chào bạn! Rất vui được gặp bạn. 👋
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="mx-auto max-w-7xl px-4 py-14 lg:px-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/50">
            Tính năng
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl border border-white/5 bg-base-200/50 p-5 backdrop-blur-md transition hover:border-primary/40 hover:bg-base-200/80"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-base-content/60">
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="mx-auto max-w-7xl px-4 pb-16 lg:px-8">
          <div className="rounded-3xl border border-white/5 bg-base-200/50 p-6 backdrop-blur-md lg:p-10">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/50">
              Cách hoạt động
            </h2>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {STEPS.map(({ icon: Icon, title, desc }, i) => (
                <div key={title} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-semibold">
                      <span className="mr-1.5 font-mono text-primary">
                        0{i + 1}
                      </span>
                      {title}
                    </h3>
                    <p className="mt-1 text-sm text-base-content/60">
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/5 bg-base-100/30 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xs">
              <img
                src="/LogoTaMi.png"
                alt="TaMi"
                className="h-10 w-auto object-contain"
              />
              <p className="mt-3 text-sm text-base-content/50">
                Nhắn tin dành cho mọi người. Trò chuyện tức thì và lưu
                mọi cuộc trò chuyện ở một nơi.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-8 text-sm">
              <div>
                <p className="font-semibold">Sản phẩm</p>
                <ul className="mt-3 space-y-2 text-base-content/50">
                  <li>Tính năng</li>
                  <li>Bảo mật</li>
                  <li>Ứng dụng</li>
                </ul>
              </div>
              <div>
                <p className="font-semibold">Công ty</p>
                <ul className="mt-3 space-y-2 text-base-content/50">
                  <li>Giới thiệu</li>
                  <li>Liên hệ</li>
                  <li>Tuyển dụng</li>
                </ul>
              </div>
              <div>
                <p className="font-semibold">Hỗ trợ</p>
                <ul className="mt-3 space-y-2 text-base-content/50">
                  <li>Trợ giúp</li>
                  <li>Quyền riêng tư</li>
                  <li>Điều khoản</li>
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-8 border-t border-base-300 pt-6 text-xs text-base-content/40">
            © 2026 TaMi. Bảo lưu mọi quyền.
          </p>
        </div>
      </footer>

      <AuthModal
        key={`${authOpen ? "open" : "closed"}-${authMode}`}
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
      />
    </div>
  );
}

export default HomePage;
