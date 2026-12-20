"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, LayoutGrid } from "lucide-react";
import "./globals.css";

const SIDEBAR_HOME_ROUTES = new Set([
  "/",
  "/login",
  "/teacher-dashboard",
  "/student-dashboard",
]);

const GLOBAL_BACK_CSS = `
  html, body {
    max-width: 100vw;
    overflow-x: hidden;
    -webkit-text-size-adjust: 100%;
  }

  .zamora-global-back-bar {
    position: sticky;
    top: 0;
    z-index: 99999;
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 10px 16px;
    border-bottom: 1px solid #e6dccb;
    background: rgba(255, 253, 248, 0.97);
    backdrop-filter: blur(8px);
    box-shadow: 0 2px 10px rgba(31, 27, 22, 0.04);
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  @media (min-width: 640px) {
    .zamora-global-back-bar {
      padding: 11px 24px;
    }
  }

  .zamora-global-back-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 15px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: linear-gradient(135deg, #fffdf8, #f7edd8);
    color: #5d431d;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.2px;
    cursor: pointer;
    box-shadow: 0 3px 10px rgba(128, 107, 66, 0.1);
    transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
  }

  .zamora-global-back-btn:hover {
    transform: translateX(-2px);
    border-color: #c5a05d;
    background: linear-gradient(135deg, #f8ecd1, #efe0be);
  }

  .zamora-global-back-btn:active {
    transform: scale(0.97);
  }

  .zamora-global-back-brand {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #9e7b3f;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.6px;
    text-transform: uppercase;
  }
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();

  const showBackBar = Boolean(pathname && !SIDEBAR_HOME_ROUTES.has(pathname));

  function handleBackToSidebar() {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("zamora_open_sidebar", "1");

      const role = window.localStorage.getItem("zamora_role");
      if (role === "teacher") {
        router.push("/teacher-dashboard");
        return;
      }
      if (role === "student") {
        router.push("/student-dashboard");
        return;
      }
    }
    router.push("/");
  }

  return (
    <html lang="en">
      <head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover"
        />
        <title>ZAMORA | School Management System</title>
        <meta
          name="description"
          content="ZAMORA - School and college management portal"
        />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#f8f5ee" />
      </head>
      <body>
        <style dangerouslySetInnerHTML={{ __html: GLOBAL_BACK_CSS }} />
        {showBackBar && (
          <div className="zamora-global-back-bar">
            <button
              type="button"
              className="zamora-global-back-btn"
              onClick={handleBackToSidebar}
              aria-label="Back to Sidebar"
            >
              <ArrowLeft size={16} />
              <span>Back to Sidebar</span>
            </button>

            <span className="zamora-global-back-brand">
              <LayoutGrid size={13} />
              ZAMORA
            </span>
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
