import HomePage from "./pages/HomePage";
import ChatPage from "./pages/ChatPage";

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
