"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  GraduationCap,
  Bell,
  ArrowLeft,
  CalendarDays,
  Loader2,
  LogOut,
  Megaphone,
  X,
  BookOpen,
  AlertCircle,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: string;
  published: boolean;
  created_at: string;
};

const ZAMORA_STUDENT_ANNOUNCEMENTS_CSS = `
  /* Suppress any global admin sidebar or "Back to Sidebar" bar on Student Portal */
  body:has(.zsa-shell) aside,
  body:has(.zsa-shell) [data-sidebar],
  body:has(.zsa-shell) .sidebar-back-bar,
  body:has(.zsa-shell) [aria-label*="sidebar" i],
  body:has(.zsa-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zsa-shell {
    min-height: 100vh;
    width: 100%;
    overflow-x: hidden;
    background:
      radial-gradient(circle at 12% 0%, #fcf7ec 0%, transparent 45%),
      radial-gradient(circle at 92% 14%, #f4eff8 0%, transparent 42%),
      #faf8f3;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding: 16px 14px 56px;
  }

  .zsa-shell *,
  .zsa-shell *::before,
  .zsa-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zsa-shell {
      padding: 26px 24px 64px;
    }
  }

  .zsa-container {
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zsa-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 16px;
    margin-bottom: 18px;
    border: 1px solid #e7decb;
    border-radius: 15px;
    background: rgba(255, 254, 250, 0.92);
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 16px rgba(105, 86, 48, 0.04);
  }

  .zsa-back-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border: 1px solid #dfd2b8;
    border-radius: 999px;
    background: linear-gradient(145deg, #fffdf8, #f7efe0);
    color: #6c5127;
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none !important;
    transition: all 0.18s ease;
  }

  .zsa-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zsa-nav-right {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zsa-nav-brand {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    text-transform: uppercase;
  }

  .zsa-logout-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 13px;
    border: 1px solid #e8dfd0;
    border-radius: 999px;
    background: #ffffff;
    color: #6b687c;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s ease;
  }

  .zsa-logout-btn:hover:not(:disabled) {
    border-color: #e6bfc7;
    background: #fff5f7;
    color: #a83850;
  }

  .zsa-logout-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  @media (max-width: 520px) {
    .zsa-logout-btn span {
      display: none;
    }
  }

  /* HERO HEADER */
  .zsa-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 24px 20px;
    margin-bottom: 22px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 28px rgba(132, 108, 63, 0.07), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zsa-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zsa-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 11px;
    border: 1px solid #dec99d;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.9);
    color: #8f6d37;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zsa-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zsa-hero-subtitle {
    max-width: 560px;
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zsa-hero-crest {
    display: none;
  }

  @media (min-width: 768px) {
    .zsa-hero-crest {
      width: 68px;
      height: 68px;
      flex-shrink: 0;
      border-radius: 18px;
      border: 1px solid #dec99d;
      background: rgba(255, 255, 255, 0.85);
      color: #9b7435;
      display: grid;
      place-items: center;
      box-shadow: 0 8px 20px rgba(132, 108, 63, 0.08);
    }
  }

  /* CONTENT PANEL */
  .zsa-section {
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsa-section {
      padding: 26px;
    }
  }

  .zsa-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 20px;
  }

  .zsa-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zsa-badge-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zsa-section-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zsa-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zsa-count-chip {
    padding: 6px 12px;
    border: 1px solid #e4cfa3;
    border-radius: 999px;
    background: #f8edd5;
    color: #8b672e;
    font-size: 11.5px;
    font-weight: 800;
  }

  /* ANNOUNCEMENT LIST & CARDS */
  .zsa-list {
    display: grid;
    gap: 14px;
  }

  .zsa-card {
    display: flex;
    align-items: flex-start;
    gap: 15px;
    padding: 19px 18px;
    border: 1px solid #ebe2d0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zsa-card:hover {
    border-color: #d7be8f;
    box-shadow: 0 8px 22px rgba(132, 108, 63, 0.06);
  }

  @media (min-width: 640px) {
    .zsa-card {
      padding: 21px;
      gap: 17px;
    }
  }

  .zsa-card-icon {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 13px;
    border: 1px solid #f2d5dc;
    background: #fff2f5;
    color: #b44b66;
    display: grid;
    place-items: center;
  }

  @media (max-width: 520px) {
    .zsa-card-icon {
      width: 38px;
      height: 38px;
    }
  }

  .zsa-card-body {
    flex: 1;
    min-width: 0;
  }

  .zsa-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
  }

  .zsa-pub-badge {
    display: inline-flex;
    align-items: center;
    padding: 5px 11px;
    border: 1px solid #c5e6d5;
    border-radius: 999px;
    background: #eefaf4;
    color: #236b4c;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.3px;
  }

  .zsa-date {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsa-card-title {
    margin: 12px 0 8px;
    color: #363447;
    font-size: 17px;
    font-weight: 800;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .zsa-preview {
    margin: 0;
    color: #6b687c;
    font-size: 13.5px;
    line-height: 1.68;
    overflow-wrap: anywhere;
  }

  .zsa-read-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 15px;
    padding: 9px 14px;
    border: 1px solid #dfd2b8;
    border-radius: 10px;
    background: linear-gradient(145deg, #fffdf8, #f7efe0);
    color: #6c5127;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zsa-read-btn:hover {
    border-color: #c5a05d;
    background: #fff8e8;
  }

  /* MODAL */
  .zsa-modal-overlay {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px;
    background: rgba(38, 34, 48, 0.48);
    backdrop-filter: blur(4px);
  }

  .zsa-modal {
    width: 100%;
    max-width: 600px;
    max-height: 85vh;
    overflow-y: auto;
    padding: 24px 22px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background: #fffefb;
    box-shadow: 0 24px 60px rgba(48, 42, 30, 0.22);
  }

  @media (min-width: 640px) {
    .zsa-modal {
      padding: 28px;
    }
  }

  .zsa-modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
  }

  .zsa-modal-close-icon {
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border: 1px solid #e8dfd0;
    border-radius: 10px;
    background: #faf6ed;
    color: #525064;
    cursor: pointer;
  }

  .zsa-modal-close-icon:hover {
    border-color: #c5a05d;
    color: #363447;
  }

  .zsa-modal h2 {
    margin: 14px 0 9px;
    color: #363447;
    font-size: clamp(20px, 3.5vw, 24px);
    font-weight: 800;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .zsa-modal-date {
    display: flex;
    align-items: center;
    gap: 7px;
    margin-bottom: 18px;
    color: #848799;
    font-size: 12px;
    font-weight: 600;
  }

  .zsa-modal-body {
    padding: 18px;
    border: 1px solid #ebe2d0;
    border-radius: 14px;
    background: #faf7f0;
    color: #464357;
    font-size: 14px;
    line-height: 1.85;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  /* EMPTY & ERROR STATES */
  .zsa-empty {
    padding: 46px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
  }

  .zsa-empty-icon {
    width: 60px;
    height: 60px;
    margin: 0 auto 14px;
    border-radius: 16px;
    border: 1px solid #f2d5dc;
    background: #fff2f5;
    color: #b44b66;
    display: grid;
    place-items: center;
  }

  .zsa-empty h3 {
    margin: 0 0 6px;
    color: #3a374c;
    font-size: 16.5px;
  }

  .zsa-empty p {
    max-width: 410px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.65;
  }

  .zsa-state-screen {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 20px;
    background: #faf8f3;
    color: #4b485c;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .zsa-error-card {
    width: 100%;
    max-width: 420px;
    padding: 30px 24px;
    border: 1px solid #e8dfd0;
    border-radius: 20px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 10px 28px rgba(96, 78, 44, 0.06);
  }

  .zsa-error-card h2 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 19px;
  }

  .zsa-error-card p {
    margin: 0 0 16px;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zsa-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    margin-top: 18px;
    padding: 0 16px;
    border: 1px solid #b9985d;
    border-radius: 11px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
  }

  .zsa-btn-pearl {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    margin-top: 10px;
    padding: 0 16px;
    border: 1px solid #dfd2b8;
    border-radius: 11px;
    background: #faf6ed;
    color: #6c5127;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zsa-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    text-align: center;
  }

  .zsa-footer p {
    margin: 0 0 5px;
    color: #6b687c;
    font-size: 12px;
    font-weight: 700;
  }

  .zsa-footer span {
    color: #848799;
    font-size: 11px;
  }

  .zsa-spin {
    animation: zsaSpin 1s linear infinite;
  }

  @keyframes zsaSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function StudentAnnouncementsPage() {
  const router = useRouter();

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Announcement | null>(null);

  useEffect(() => {
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (
            bar &&
            !bar.closest(".zsa-shell") &&
            (bar.textContent?.trim().length ?? 0) < 60
          ) {
            (bar as HTMLElement).style.display = "none";
          } else {
            (el as HTMLElement).style.display = "none";
          }
        }
      });
    };

    removeBackToSidebar();
    const observer = new MutationObserver(removeBackToSidebar);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadAnnouncements() {
      try {
        if (!supabase) {
          throw new Error("Database connection is not configured.");
        }

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        if (profile?.role === "admin" || profile?.role === "platform_owner") {
          router.replace("/");
          return;
        }

        if (profile?.role === "teacher") {
          router.replace("/teacher-dashboard");
          return;
        }

        if (profile?.role !== "student") {
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        const { data, error: announcementsError } = await supabase
          .from("announcements")
          .select("id, title, body, audience, published, created_at")
          .eq("published", true)
          .in("audience", ["all", "students"])
          .order("created_at", { ascending: false });

        if (announcementsError) throw announcementsError;

        if (active) {
          setAnnouncements((data || []) as Announcement[]);
        }
      } catch (err) {
        console.error("Student announcements error:", err);

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load announcements."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAnnouncements();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    if (!supabase) return;

    setLoggingOut(true);
    await supabase.auth.signOut();
    router.replace("/login");
  }

  function formatDate(date: string) {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleDateString("en-PK", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  if (loading) {
    return (
      <main className="zsa-state-screen">
        <style
          dangerouslySetInnerHTML={{
            __html: ZAMORA_STUDENT_ANNOUNCEMENTS_CSS,
          }}
        />
        <Loader2 size={34} color="#b99250" className="zsa-spin" />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Loading announcements...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="zsa-state-screen">
        <style
          dangerouslySetInnerHTML={{
            __html: ZAMORA_STUDENT_ANNOUNCEMENTS_CSS,
          }}
        />
        <div className="zsa-error-card">
          <AlertCircle
            size={38}
            color="#a83850"
            style={{ margin: "0 auto" }}
          />
          <h2>Unable to load announcements</h2>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="zsa-btn-gold"
            style={{ marginTop: 0 }}
          >
            <RefreshCw size={15} />
            <span>Try Again</span>
          </button>
          <button
            type="button"
            className="zsa-btn-pearl"
            onClick={() => router.push("/student-dashboard")}
          >
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="zsa-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_ANNOUNCEMENTS_CSS }}
      />

      <div className="zsa-container">
        {/* TOP NAVIGATION */}
        <nav className="zsa-nav">
          <Link href="/student-dashboard" className="zsa-back-link">
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </Link>

          <div className="zsa-nav-right">
            <div className="zsa-nav-brand">
              <GraduationCap size={17} />
              <span>ZAMORA</span>
            </div>

            <button
              type="button"
              className="zsa-logout-btn"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <Loader2 size={14} className="zsa-spin" />
              ) : (
                <LogOut size={14} />
              )}
              <span>{loggingOut ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zsa-hero">
          <div>
            <span className="zsa-pill">
              <Sparkles size={12} />
              STUDENT PORTAL
            </span>
            <h1 className="zsa-hero-title">Announcements</h1>
            <p className="zsa-hero-subtitle">
              Stay informed about important news, circulars, and academic
              notices from your institution.
            </p>
          </div>

          <div className="zsa-hero-crest">
            <Megaphone size={32} />
          </div>
        </section>

        {/* ANNOUNCEMENTS SECTION */}
        <section className="zsa-section">
          <div className="zsa-section-head">
            <div className="zsa-title-group">
              <div className="zsa-badge-icon">
                <Bell size={20} />
              </div>
              <div>
                <h2>School Updates</h2>
                <p>Official notices published for students</p>
              </div>
            </div>

            <span className="zsa-count-chip">
              {announcements.length}{" "}
              {announcements.length === 1 ? "Notice" : "Notices"}
            </span>
          </div>

          {announcements.length === 0 ? (
            <div className="zsa-empty">
              <div className="zsa-empty-icon">
                <BookOpen size={28} />
              </div>
              <h3>No announcements yet</h3>
              <p>
                There are currently no published announcements for students.
                Please check again later.
              </p>
            </div>
          ) : (
            <div className="zsa-list">
              {announcements.map((item) => (
                <article className="zsa-card" key={item.id}>
                  <div className="zsa-card-icon">
                    <Megaphone size={21} />
                  </div>

                  <div className="zsa-card-body">
                    <div className="zsa-card-top">
                      <span className="zsa-pub-badge">Published</span>
                      <span className="zsa-date">
                        <CalendarDays size={13} />
                        <span>{formatDate(item.created_at)}</span>
                      </span>
                    </div>

                    <h3 className="zsa-card-title">{item.title}</h3>

                    <p className="zsa-preview">
                      {item.body.length > 180
                        ? `${item.body.slice(0, 180)}...`
                        : item.body}
                    </p>

                    <button
                      type="button"
                      className="zsa-read-btn"
                      onClick={() => setSelected(item)}
                    >
                      Read Full Announcement
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* FULL ANNOUNCEMENT MODAL */}
        {selected && (
          <div
            className="zsa-modal-overlay"
            onClick={() => setSelected(null)}
          >
            <div
              className="zsa-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="zsa-modal-head">
                <div className="zsa-card-icon">
                  <Megaphone size={21} />
                </div>
                <button
                  type="button"
                  className="zsa-modal-close-icon"
                  onClick={() => setSelected(null)}
                  aria-label="Close announcement"
                >
                  <X size={18} />
                </button>
              </div>

              <span className="zsa-pub-badge">Published Announcement</span>

              <h2>{selected.title}</h2>

              <div className="zsa-modal-date">
                <CalendarDays size={14} />
                <span>{formatDate(selected.created_at)}</span>
              </div>

              <div className="zsa-modal-body">{selected.body}</div>

              <button
                type="button"
                className="zsa-btn-gold"
                onClick={() => setSelected(null)}
              >
                Close Notice
              </button>
            </div>
          </div>
        )}

        <footer className="zsa-footer">
          <p>© 2026 ZAMORA · School &amp; College Management</p>
          <span>Contact your ZAMORA administrator for assistance.</span>
        </footer>
      </div>
    </main>
  );
}
