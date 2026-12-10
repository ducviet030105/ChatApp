import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./contexts/AuthContext";
import HomePage from "./pages/HomePage";
import ChatPage from "./pages/ChatPage";
import PageLoader from "./components/PageLoader";

/**
 * ============================================================
 *  CẤU HÌNH ROUTER TẬP TRUNG
 * ------------------------------------------------------------
 *  Muốn thêm 1 trang mới -> chỉ cần thêm 1 object vào mảng
 *  `appRoutes` bên dưới. Không cần sửa App.jsx / main.jsx.
 *
 *  path    : đường dẫn, ví dụ "/chat"
 *  element : component của trang
 *  access  : "guest" -> chỉ khách (chưa đăng nhập)
 *            "auth"  -> chỉ người đã đăng nhập
 *            "both"  -> ai cũng vào được
 * ============================================================
 */
export const appRoutes = [
  { path: "/", element: <HomePage />, access: "guest" },
  { path: "/chat", element: <ChatPage />, access: "auth" },
];

// Khi bị chặn quyền thì đẩy về đâu
const REDIRECT_WHEN_LOGGED_IN = "/chat";
const REDIRECT_WHEN_LOGGED_OUT = "/";

/** Bọc một route theo quyền truy cập. */
function RouteGuard({ element, access, isSignedIn }) {
  if (access === "auth" && !isSignedIn) {
    return <Navigate to={REDIRECT_WHEN_LOGGED_OUT} replace />;
  }
  if (access === "guest" && isSignedIn) {
    return <Navigate to={REDIRECT_WHEN_LOGGED_IN} replace />;
  }
  return element;
}

export default function AppRouter() {
  const { isLoaded, isSignedIn } = useAuth();

  // Chờ Clerk xác thực xong mới render router
  if (!isLoaded) return <PageLoader />;

  return (
    <Routes>
      {appRoutes.map(({ path, element, access = "both" }) => (
        <Route
          key={path}
          path={path}
          element={
            <RouteGuard
              element={element}
              access={access}
              isSignedIn={isSignedIn}
            />
          }
        />
      ))}

      {/* Không khớp route nào -> về trang chủ */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
