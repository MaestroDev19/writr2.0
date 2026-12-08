import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { MotionConfig } from "motion/react";
import React from "react";
import ReactDOM from "react-dom/client";
import { createHashRouter, Outlet, RouterProvider, redirect } from "react-router-dom";
import { SettingsProvider } from "@/contexts/settings-context";
import { refreshAuthSession } from "@/lib/http";
import { queryClient, queryKeys } from "@/lib/query-client";
import {
  getCachedUserProfile,
  getStoredAccessToken,
  isSetupCompleted,
  isTokenValid,
} from "@/lib/store";

import { Toaster } from "./components/ui/toast";
import AuthLayout from "./layouts/authLayout";
import DashboardLayout from "./layouts/dashboardLayout";
import ForgotPassword from "./pages/auth/forgot-password";
import Login from "./pages/auth/login";
import Signup from "./pages/auth/signup";
import LibraryPage from "./pages/library";
import { PlanPage } from "./pages/plan";
import ResearchPage from "./pages/research";
import SettingsPage from "./pages/settings";
import { AppSetupPage } from "./pages/setup";
import WorkspacePage from "./pages/workspace";
import WritePage from "./pages/write";

export function Root() {
  return <Outlet />;
}

async function hasValidSession(): Promise<boolean> {
  const token = await getStoredAccessToken();
  if (isTokenValid(token)) return true;
  const refreshed = await refreshAuthSession();
  return Boolean(refreshed);
}

async function rootLoader() {
  if (!(await hasValidSession())) return redirect("/login");
  const setupFinished = await isSetupCompleted();
  return redirect(setupFinished ? "/workspace/write" : "/setup");
}

async function requireAuthLoader() {
  if (!(await hasValidSession())) return redirect("/login");
  const cachedProfile = await getCachedUserProfile();
  if (cachedProfile) {
    queryClient.setQueryData(queryKeys.auth.user(), cachedProfile);
  }
  return null;
}

async function redirectIfAuthLoader() {
  if (await hasValidSession()) {
    const setupFinished = await isSetupCompleted();
    return redirect(setupFinished ? "/workspace/write" : "/setup");
  }
  return null;
}

function BootFallback() {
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

const router = createHashRouter([
  {
    path: "/",
    Component: Root,
    HydrateFallback: BootFallback,
    children: [
      {
        index: true,
        loader: rootLoader,
        Component: BootFallback,
      },
      {
        path: "setup",
        loader: requireAuthLoader,
        Component: AppSetupPage,
      },
      {
        path: "workspace",
        loader: requireAuthLoader,
        Component: DashboardLayout,
        children: [
          {
            index: true,
            Component: WorkspacePage,
          },
          {
            path: "write",
            Component: WritePage,
          },
          {
            path: "write/:book/:page",
            Component: WritePage,
          },
          {
            path: "research",
            Component: ResearchPage,
          },
          {
            path: "library",
            Component: LibraryPage,
          },
          {
            path: "plan",
            Component: PlanPage,
          },
          {
            path: "settings",
            Component: SettingsPage,
          },
        ],
      },
      {
        loader: redirectIfAuthLoader,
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
      {
        path: "*",
        loader: () => redirect("/"),
        Component: BootFallback,
      },
    ],
  },
]);

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <SettingsProvider>
          <RouterProvider router={router} />
          <Toaster />
        </SettingsProvider>
        {import.meta.env.DEV && (
          <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
        )}
      </QueryClientProvider>
    </MotionConfig>
  </React.StrictMode>,
);
