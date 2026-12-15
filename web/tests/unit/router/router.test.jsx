import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ auth: { isLoaded: true, isSignedIn: false } }));
vi.mock("../../../src/contexts/authStore", () => ({ useAuth: () => h.auth }));
vi.mock("../../../src/pages/HomePage", () => ({ default: () => <div>TRANG-CHU</div> }));
vi.mock("../../../src/pages/ChatPage", () => ({ default: () => <div>TRANG-CHAT</div> }));
vi.mock("../../../src/components/PageLoader", () => ({ default: () => <div>DANG-TAI</div> }));

import AppRouter from "../../../src/router";
import { appRoutes } from "../../../src/routes";

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRouter />
    </MemoryRouter>,
  );
const auth = (over) => (h.auth = { isLoaded: true, isSignedIn: false, ...over });

beforeEach(() => auth({}));

describe("appRoutes (cấu hình)", () => {
  it("AppRoutes_TrangChuLaGuestVaChatLaAuth", () => {
    const byPath = Object.fromEntries(appRoutes.map((r) => [r.path, r.access]));
    expect(byPath).toEqual({ "/": "guest", "/chat": "auth" });
  });
});

describe("AppRouter – chờ xác thực", () => {
  it("Render_ChuaLoadXong_HienLoaderKhongHienTrangNao", () => {
    auth({ isLoaded: false });
    renderAt("/");
    expect(screen.getByText("DANG-TAI")).toBeInTheDocument();
    expect(screen.queryByText("TRANG-CHU")).not.toBeInTheDocument();
  });
});

describe("AppRouter – khách (chưa đăng nhập)", () => {
  it("TruyCap_TrangChu_HienTrangChu", () => {
    renderAt("/");
    expect(screen.getByText("TRANG-CHU")).toBeInTheDocument();
  });

  it("TruyCap_ChatKhiChuaDangNhap_ChuyenVeTrangChu", () => {
    renderAt("/chat");
    expect(screen.getByText("TRANG-CHU")).toBeInTheDocument();
    expect(screen.queryByText("TRANG-CHAT")).not.toBeInTheDocument();
  });

  it("TruyCap_DuongDanKhongTonTai_ChuyenVeTrangChu", () => {
    renderAt("/khong-co-trang-nay");
    expect(screen.getByText("TRANG-CHU")).toBeInTheDocument();
  });
});

describe("AppRouter – đã đăng nhập", () => {
  beforeEach(() => auth({ isSignedIn: true }));

  it("TruyCap_Chat_HienTrangChat", () => {
    renderAt("/chat");
    expect(screen.getByText("TRANG-CHAT")).toBeInTheDocument();
  });

  it("TruyCap_TrangChu_ChuyenSangChat", () => {
    renderAt("/");
    expect(screen.getByText("TRANG-CHAT")).toBeInTheDocument();
    expect(screen.queryByText("TRANG-CHU")).not.toBeInTheDocument();
  });

  it("TruyCap_DuongDanKhongTonTai_RoiVeChat", () => {
    renderAt("/abc/xyz");
    expect(screen.getByText("TRANG-CHAT")).toBeInTheDocument();
  });
});
