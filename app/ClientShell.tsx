"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const SIDEBAR_HOME_ROUTES = new Set([
  "/",
  "/login",
  "/owner",
  "/teacher-dashboard",
  "/student-dashboard",
]);

const GLOBAL_BACK_CSS = `
  *, *::before, *::after {
    box-sizing: border-box;
  }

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
    gap: 8px;
    color: #9e7b3f;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.6px;
    text-transform: uppercase;
  }

  .zamora-global-back-crest {
    width: 24px;
    height: 24px;
    border-radius: 7px;
    object-fit: cover;
    border: 1px solid #dfc99f;
    background: #fffdf7;
  }

  @media print {
    .zamora-global-back-bar {
      display: none !important;
    }

    html, body {
      max-width: none !important;
      overflow: visible !important;
    }
  }
`;

export default function ClientShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const showBackBar = Boolean(pathname && !SIDEBAR_HOME_ROUTES.has(pathname));

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  function handleBackToSidebar() {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("zamora_open_sidebar", "1");

      const role = (window.localStorage.getItem("zamora_role") || "").toLowerCase();
      if (role === "owner" || role === "platform_owner") {
        router.push("/owner");
        return;
      }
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
    <>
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-192.png"
              alt="ZAMORA Crest"
              className="zamora-global-back-crest"
            />
            ZAMORA
          </span>
        </div>
      )}
      {children}
    </>
  );
}
