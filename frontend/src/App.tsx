import { useState, useEffect } from "react";
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
} from "react-router-dom";
import Main from "./pages/main";
import Login from "./pages/login";
import SignUp from "./pages/signup";
import ForgotPassword from "./pages/forgot-password";
import ResetPassword from "./pages/reset-password";
import Loading from "./components/Loading/Loading";
import TitleBar from "./components/TitleBar/TitleBar";
import ThemeToggle from "./components/ThemeToggle/ThemeToggle";
import { isElectron } from "./utils/isElectron";
import { useUIStore } from "./store/uiStore";
import { useThemeStore } from "./store/themeStore";
import { useSupabaseCheck } from "./hooks/useSupabaseCheck";
import { useAuth } from "./hooks/useAuth";
import { usePresence } from "./hooks/usePresence";

const AppLayout = () => {
  const { showTitleBar } = useUIStore();
  const isElectronEnv = isElectron();
  const shouldShowTitleBar = isElectronEnv && showTitleBar;

  return (
    <div className="flex flex-col w-full h-screen overflow-hidden">
      {shouldShowTitleBar && (
        <div className="flex-none h-8 z-50">
          <TitleBar />
        </div>
      )}
      <div className="flex-1 w-full relative overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
};

interface RouteGuardProps {
  isAuthenticated: boolean | null;
  isLoading: boolean;
  children: React.ReactNode;
}

const ProtectedRoute = ({ isAuthenticated, isLoading, children }: RouteGuardProps) => {
  if (isLoading) {
    return null;
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

const PublicRoute = ({ isAuthenticated, isLoading, children }: RouteGuardProps) => {
  if (isLoading) {
    return null;
  }

  return isAuthenticated ? <Navigate to="/" replace /> : <>{children}</>;
};

const App = () => {
  const [isLoading, setIsLoading] = useState(true);
  const { isConnected } = useSupabaseCheck();
  const { isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const { isDark } = useThemeStore();
  const { isDirectMessageOpen } = useUIStore();
  usePresence();

  // 테마에 따라 body에 클래스 추가 (스크롤바 스타일 적용을 위해)
  useEffect(() => {
    if (isDark) {
      document.body.classList.add('dark');
      document.body.classList.remove('light');
      document.body.setAttribute('data-theme', 'dark');
    } else {
      document.body.classList.add('light');
      document.body.classList.remove('dark');
      document.body.setAttribute('data-theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    if (isConnected === true && !isAuthLoading) {
      setIsLoading(false);
    } else if (isConnected === false) {
      setIsLoading(false);
    }
  }, [isConnected, isAuthLoading]);

  if (isLoading || isAuthLoading) {
    return <Loading showRetryButton={isConnected === false} />;
  }

  const router = createBrowserRouter([
    {
      path: "/login",
      element: (
        <PublicRoute isAuthenticated={isAuthenticated} isLoading={isAuthLoading}>
          <Login />
        </PublicRoute>
      ),
    },
    {
      path: "/signup",
      element: (
        <PublicRoute isAuthenticated={isAuthenticated} isLoading={isAuthLoading}>
          <SignUp />
        </PublicRoute>
      ),
    },
    {
      path: "/forgot-password",
      element: (
        <PublicRoute isAuthenticated={isAuthenticated} isLoading={isAuthLoading}>
          <ForgotPassword />
        </PublicRoute>
      ),
    },
    {
      path: "/reset-password",
      element: (
        <PublicRoute isAuthenticated={isAuthenticated} isLoading={isAuthLoading}>
          <ResetPassword />
        </PublicRoute>
      ),
    },
    {
      element: <AppLayout />,
      children: [
        {
          path: "/",
          element: (
            <ProtectedRoute isAuthenticated={isAuthenticated} isLoading={isAuthLoading}>
              <Main />
            </ProtectedRoute>
          ),
        },
      ],
    },
  ]);

  return (
    <>
      <RouterProvider router={router} />
      {!isDirectMessageOpen && <ThemeToggle />}
    </>
  );
};

export default App;
