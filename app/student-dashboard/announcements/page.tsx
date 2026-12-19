"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function StudentAnnouncementsPage() {
  const router = useRouter();

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Announcement | null>(null);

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
      <main className="loading-screen">
        <Loader2 size={38} className="spinner" />
        <p>Loading announcements...</p>

        <style jsx>{`
          .loading-screen {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            gap: 14px;
            background: #f4f8f6;
            color: #31574c;
            font-family: Arial, sans-serif;
          }

          .spinner {
            animation: spin 1s linear infinite;
          }

          @keyframes spin {
            to {
              transform: rotate(360deg);
            }
          }
        `}</style>
      </main>
    );
  }

  if (error) {
    return (
      <main className="error-screen">
        <div className="error-card">
          <AlertCircle size={42} color="#bd5570" />
          <h2>Unable to load announcements</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>
            Try Again
          </button>
          <button className="back-button" onClick={() => router.push("/student-dashboard")}>
            Back to Dashboard
          </button>
        </div>

        <style jsx>{`
          .error-screen {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: #f4f8f6;
            font-family: Arial, sans-serif;
          }

          .error-card {
            width: 100%;
            max-width: 420px;
            padding: 35px 25px;
            border-radius: 20px;
            background: white;
            text-align: center;
            box-shadow: 0 10px 35px rgba(20, 60, 45, 0.08);
          }

          h2 {
            color: #173f33;
            margin: 18px 0 10px;
          }

          p {
            color: #718078;
            font-size: 14px;
            line-height: 1.6;
          }

          button {
            width: 100%;
            padding: 13px;
            margin-top: 12px;
            border: 0;
            border-radius: 10px;
            background: #174c3d;
            color: white;
            font-weight: 700;
            cursor: pointer;
          }

          .back-button {
            background: #eaf0ed;
            color: #31574c;
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={26} />
          </div>
          <div>
            <h1>ZAMORA</h1>
            <span>LEARN • GROW • SUCCEED</span>
          </div>
        </div>

        <button
          className="logout"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <Loader2 size={17} className="spinner" />
          ) : (
            <LogOut size={17} />
          )}
          <span>{loggingOut ? "Signing out..." : "Logout"}</span>
        </button>
      </header>

      <section className="hero">
        <div>
          <span className="hero-label">STUDENT PORTAL</span>
          <h2>Announcements</h2>
          <p>
            Stay informed about important news, updates and notices from
            your school.
          </p>
        </div>

        <div className="hero-icon">
          <Megaphone size={65} strokeWidth={1.4} />
        </div>
      </section>

      <div className="back-row">
        <button onClick={() => router.push("/student-dashboard")}>
          <ArrowLeft size={17} />
          Back to Dashboard
        </button>
      </div>

      <section className="content">
        <div className="section-heading">
          <div className="heading-icon">
            <Bell size={21} />
          </div>
          <div>
            <h3>School Updates</h3>
            <p>
              {announcements.length} published{" "}
              {announcements.length === 1 ? "announcement" : "announcements"}
            </p>
          </div>
        </div>

        {announcements.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <BookOpen size={34} />
            </div>
            <h3>No announcements yet</h3>
            <p>
              There are currently no published announcements for students.
              Please check again later.
            </p>
          </div>
        ) : (
          <div className="announcement-list">
            {announcements.map((item) => (
              <article className="announcement-card" key={item.id}>
                <div className="announcement-icon">
                  <Megaphone size={23} />
                </div>

                <div className="announcement-content">
                  <div className="announcement-top">
                    <span className="published-badge">Published</span>
                    <span className="date">
                      <CalendarDays size={14} />
                      {formatDate(item.created_at)}
                    </span>
                  </div>

                  <h3>{item.title}</h3>

                  <p className="preview">
                    {item.body.length > 180
                      ? `${item.body.slice(0, 180)}...`
                      : item.body}
                  </p>

                  <button
                    className="read-button"
                    onClick={() => setSelected(item)}
                  >
                    Read Announcement
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <div
          className="modal-overlay"
          onClick={() => setSelected(null)}
        >
          <div
            className="modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-heading-icon">
                <Megaphone size={22} />
              </div>
              <button
                className="close-button"
                onClick={() => setSelected(null)}
                aria-label="Close announcement"
              >
                <X size={21} />
              </button>
            </div>

            <span className="published-badge">Published Announcement</span>

            <h2>{selected.title}</h2>

            <div className="modal-date">
              <CalendarDays size={15} />
              {formatDate(selected.created_at)}
            </div>

            <div className="announcement-body">{selected.body}</div>

            <button
              className="modal-close"
              onClick={() => setSelected(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      <footer>
        <p>© 2026 ZAMORA · School & College Management</p>
        <span>Contact your ZAMORA administrator for assistance.</span>
      </footer>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .page {
          min-height: 100vh;
          padding: 24px;
          background: #f4f8f6;
          color: #193d32;
          font-family: Arial, Helvetica, sans-serif;
        }

        .topbar {
          max-width: 1200px;
          margin: 0 auto 28px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .brand-icon {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 14px;
          background: #174c3d;
          color: white;
        }

        .brand h1 {
          margin: 0;
          font-size: 22px;
          font-weight: 800;
          letter-spacing: 2px;
          color: #174c3d;
        }

        .brand span {
          display: block;
          margin-top: 4px;
          color: #9a8250;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1.5px;
        }

        .logout {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 11px 16px;
          border: 1px solid #dce7e1;
          border-radius: 10px;
          background: white;
          color: #31574c;
          font-weight: 700;
          cursor: pointer;
        }

        .logout:disabled {
          opacity: 0.7;
          cursor: wait;
        }

        .hero {
          max-width: 1200px;
          min-height: 190px;
          margin: 0 auto 22px;
          padding: 32px 38px;
          border-radius: 22px;
          background: linear-gradient(115deg, #174c3d, #28765d);
          color: white;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
        }

        .hero-label {
          display: inline-block;
          padding: 7px 12px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.14);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .hero h2 {
          margin: 17px 0 9px;
          font-size: clamp(26px, 4vw, 34px);
        }

        .hero p {
          max-width: 550px;
          margin: 0;
          color: #e0eee8;
          font-size: 14px;
          line-height: 1.7;
        }

        .hero-icon {
          width: 110px;
          height: 110px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.1);
          color: rgba(255, 255, 255, 0.9);
        }

        .back-row,
        .content {
          max-width: 1200px;
          margin-right: auto;
          margin-left: auto;
        }

        .back-row {
          margin-bottom: 20px;
        }

        .back-row button {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border: 1px solid #dce7e1;
          border-radius: 10px;
          background: white;
          color: #31574c;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .content {
          padding: 25px;
          border: 1px solid #e6eee9;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 20px rgba(24, 65, 48, 0.035);
        }

        .section-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 23px;
        }

        .heading-icon {
          width: 43px;
          height: 43px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          background: #fff0f3;
          color: #bd5570;
        }

        .section-heading h3 {
          margin: 0;
          font-size: 17px;
        }

        .section-heading p {
          margin: 5px 0 0;
          color: #87958e;
          font-size: 12px;
        }

        .announcement-list {
          display: grid;
          gap: 15px;
        }

        .announcement-card {
          display: flex;
          align-items: flex-start;
          gap: 17px;
          padding: 20px;
          border: 1px solid #e8eee9;
          border-radius: 15px;
          background: #fcfdfc;
        }

        .announcement-icon {
          width: 45px;
          height: 45px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
          background: #fff0f3;
          color: #bd5570;
        }

        .announcement-content {
          flex: 1;
          min-width: 0;
        }

        .announcement-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
        }

        .published-badge {
          display: inline-block;
          padding: 6px 10px;
          border-radius: 20px;
          background: #e9f8ef;
          color: #16794b;
          font-size: 10px;
          font-weight: 800;
        }

        .date {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          color: #89958e;
          font-size: 11px;
        }

        .announcement-content h3 {
          margin: 13px 0 8px;
          color: #244c3e;
          font-size: 17px;
          overflow-wrap: anywhere;
        }

        .preview {
          margin: 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .read-button {
          margin-top: 15px;
          padding: 9px 13px;
          border: 0;
          border-radius: 9px;
          background: #eaf5ef;
          color: #28765d;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
        }

        .empty-state {
          padding: 55px 20px;
          text-align: center;
          border-radius: 15px;
          background: #f8faf9;
        }

        .empty-icon {
          width: 65px;
          height: 65px;
          margin: 0 auto 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 20px;
          background: #fff0f3;
          color: #bd5570;
        }

        .empty-state h3 {
          margin: 0 0 9px;
          color: #244c3e;
        }

        .empty-state p {
          max-width: 400px;
          margin: 0 auto;
          color: #87958e;
          font-size: 13px;
          line-height: 1.7;
        }

        .modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(14, 35, 27, 0.58);
        }

        .modal {
          width: 100%;
          max-width: 600px;
          max-height: 85vh;
          overflow-y: auto;
          padding: 27px;
          border-radius: 20px;
          background: white;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
        }

        .modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 18px;
        }

        .modal-heading-icon {
          width: 45px;
          height: 45px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
          background: #fff0f3;
          color: #bd5570;
        }

        .close-button {
          width: 36px;
          height: 36px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 0;
          border-radius: 10px;
          background: #f1f5f2;
          color: #31574c;
          cursor: pointer;
        }

        .modal h2 {
          margin: 16px 0 10px;
          color: #193d32;
          font-size: 24px;
          overflow-wrap: anywhere;
        }

        .modal-date {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-bottom: 22px;
          color: #89958e;
          font-size: 12px;
        }

        .announcement-body {
          padding: 18px;
          border-radius: 12px;
          background: #f7faf8;
          color: #52685e;
          font-size: 14px;
          line-height: 1.9;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .modal-close {
          width: 100%;
          margin-top: 20px;
          padding: 13px;
          border: 0;
          border-radius: 10px;
          background: #174c3d;
          color: white;
          font-weight: 700;
          cursor: pointer;
        }

        footer {
          max-width: 1200px;
          margin: 35px auto 0;
          padding: 20px 0 5px;
          border-top: 1px solid #e2ebe5;
          text-align: center;
        }

        footer p {
          margin: 0 0 7px;
          color: #547267;
          font-size: 12px;
          font-weight: 700;
        }

        footer span {
          color: #99a49e;
          font-size: 11px;
        }

        .spinner {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 600px) {
          .page {
            padding: 15px;
          }

          .topbar {
            margin-bottom: 20px;
          }

          .brand-icon {
            width: 42px;
            height: 42px;
          }

          .brand h1 {
            font-size: 19px;
          }

          .brand span {
            font-size: 8px;
          }

          .logout {
            padding: 10px;
          }

          .logout span {
            display: none;
          }

          .hero {
            min-height: 165px;
            padding: 24px 20px;
            border-radius: 17px;
          }

          .hero h2 {
            font-size: 25px;
          }

          .hero p {
            font-size: 12px;
          }

          .hero-icon {
            width: 62px;
            height: 62px;
          }

          .hero-icon :global(svg) {
            width: 38px;
            height: 38px;
          }

          .content {
            padding: 17px;
          }

          .announcement-card {
            padding: 15px;
            gap: 12px;
          }

          .announcement-icon {
            width: 38px;
            height: 38px;
          }

          .announcement-content h3 {
            font-size: 15px;
          }

          .preview {
            font-size: 12px;
          }

          .date {
            font-size: 10px;
          }

          .modal {
            padding: 20px;
          }

          .modal h2 {
            font-size: 21px;
          }
        }
      `}</style>
    </main>
  );
}
