"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const HIDDEN_ROUTES = new Set([
  "/",
  "/login",
  "/teacher-dashboard",
  "/student-dashboard",
]);

const GLOBAL_BACK_CSS = `
  .zamora-global-back-bar {
    position: sticky;
    top: 0;
    z-index: 45;
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 10px 16px;
    border-bottom: 1px solid #e6dccb;
    background: rgba(255, 253, 248, 0.94);
    backdrop-filter: blur(8px);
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
    gap: 7px;
    height: 36px;
    padding: 0 14px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: linear-gradient(135deg, #fffdf8, #f7edd8);
    color: #5d431d;
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.2px;
    cursor: pointer;
    box-shadow: 0 3px 10px rgba(128, 107, 66, 0.08);
    transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
  }

  .zamora-global-back-btn:hover {
    transform: translateX(-2px);
    border-color: #c5a05d;
    background: linear-gradient(135deg, #f8ecd1, #efe0be);
  }

  .zamora-global-back-btn:active {
    transform: scale(0.98);
  }

  .zamora-global-back-brand {
    color: #9e7b3f;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.6px;
    text-transform: uppercase;
  }
`;

export default function GlobalBackButton() {
  const pathname = usePathname();
  const router = useRouter();

  if (!pathname || HIDDEN_ROUTES.has(pathname)) {
    return null;
  }

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: GLOBAL_BACK_CSS }} />
      <div className="zamora-global-back-bar">
        <button
          type="button"
          className="zamora-global-back-btn"
          onClick={handleBack}
          aria-label="Go back"
        >
          <ArrowLeft size={16} />
          <span>Back</span>
        </button>

        <span className="zamora-global-back-brand">ZAMORA</span>
      </div>
    </>
  );
}
