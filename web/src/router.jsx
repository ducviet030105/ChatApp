import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./contexts/authStore";
import PageLoader from "./components/PageLoader";
import { appRoutes } from "./routes";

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
