import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { AppSetupPage } from "./pages/setup";
import WorkspacePage from "./pages/workspace";
import { createBrowserRouter, useNavigate, Outlet, RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { queryClient } from "@/lib/query-client";
import { getStoredAccessToken, isTokenValid, isSetupCompleted } from "@/lib/store";
import { refreshAuthSession } from "@/lib/http";
import AuthLayout from "./layouts/authLayout";
import Login from "./pages/auth/login";
import Signup from "./pages/auth/signup";
import ForgotPassword from "./pages/auth/forgot-password";
import { Toaster } from "./components/ui/toast";

export function Root() {
  return <Outlet />;
}

/**
 * Intelligent Boot Guard:
 * 1. Fast local JWT expiry check (0ms, offline capable)
 * 2. Silent refresh via Stronghold if expired
 * 3. Route to /workspace (returning user) or /setup (first-time) or /login (logged out)
 */
function AuthBootGuard() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function checkAuthAndRoute() {
      try {
        const token = await getStoredAccessToken();
        let valid = isTokenValid(token);

        if (!valid) {
          const newToken = await refreshAuthSession();
          valid = !!newToken;
        }

        if (!active) return;

        if (valid) {
          const setupFinished = await isSetupCompleted();
          if (setupFinished) {
            navigate("/workspace", { replace: true });
          } else {
            navigate("/setup", { replace: true });
          }
        } else {
          navigate("/login", { replace: true });
        }
      } catch {
        if (active) navigate("/login", { replace: true });
      }
    }

    checkAuthAndRoute();

    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-background select-none">
      <div className="flex flex-col items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-md bg-foreground text-xs font-bold text-background animate-pulse">
          W
        </div>
        <span className="font-mono text-[11px] text-muted-foreground/80 tracking-wider">
          Opening local workspace...
        </span>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    children: [
      {
        index: true,
        Component: AuthBootGuard,
      },
      {
        path: "setup",
        Component: AppSetupPage,
      },
      {
        path: "workspace",
        Component: WorkspacePage,
      },
      {
        Component: AuthLayout,
        children: [
          {
            path: "login",
            Component: Login,
          },
          {
            path: "signup",
            Component: Signup,
          },
          {
            path: "forgot-password",
            Component: ForgotPassword,
          },
          {
            path: "auth/login",
            Component: Login,
          },
          {
            path: "auth/signup",
            Component: Signup,
          },
          {
            path: "auth/forgot-password",
            Component: ForgotPassword,
          },
        ],
      },
    ],
  },
]);

const root = document.getElementById("root")!;

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />}
    </QueryClientProvider>
  </React.StrictMode>
);
