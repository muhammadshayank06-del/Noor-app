"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  RefreshCw,
  Loader2,
  Megaphone,
  AlertCircle,
  Users,
  GraduationCap,
  Sparkles,
} from "lucide-react";

type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: string;
  published: boolean;
  created_at: string;
};

const ZAMORA_TEACHER_ANNOUNCEMENTS_CSS = `
  .zta-shell {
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

  .zta-shell *,
  .zta-shell *::before,
  .zta-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zta-shell {
      padding: 26px 24px 64px;
    }
  }

  .zta-container {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zta-nav {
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

  .zta-back-link {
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

  .zta-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zta-nav-brand {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    text-transform: uppercase;
  }

  /* HERO HEADER */
  .zta-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 20px;
    margin-bottom: 20px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 28px rgba(132, 108, 63, 0.07), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zta-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zta-pill {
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

  .zta-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zta-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zta-refresh-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 42px;
    padding: 0 18px;
    border: 1px solid #dfd2b8;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.92);
    color: #6c5127;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(105, 86, 48, 0.06);
    transition: all 0.18s ease;
    flex-shrink: 0;
  }

  .zta-refresh-btn:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zta-refresh-btn:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  /* ALERTS */
  .zta-alert {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 13px;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.5;
  }

  .zta-alert.error {
    border: 1px solid #f4cfd6;
    background: #fff2f4;
    color: #a83850;
  }

  /* SUMMARY CARDS */
  .zta-summary-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 24px;
  }

  @media (min-width: 640px) {
    .zta-summary-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zta-summary-card {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 18px 20px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 20px rgba(96, 78, 44, 0.04);
  }

  .zta-summary-icon {
    width: 48px;
    height: 48px;
    flex-shrink: 0;
    border-radius: 14px;
    display: grid;
    place-items: center;
  }

  .zta-summary-num {
    margin: 0;
    color: #363447;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
  }

  .zta-summary-title {
    margin: 0;
    color: #363447;
    font-size: 15px;
    font-weight: 800;
  }

  .zta-summary-desc {
    margin: 4px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  /* ANNOUNCEMENT FEED */
  .zta-feed {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-bottom: 32px;
  }

  .zta-card {
    overflow: hidden;
    border: 1px solid #e7decb;
    border-left: 4px solid #c5a05d;
    border-radius: 18px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.045);
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  }

  .zta-card:hover {
    transform: translateY(-2px);
    border-color: #cfb074;
    border-left-color: #b48c46;
    box-shadow: 0 10px 28px rgba(150, 120, 66, 0.1);
  }

  .zta-card-inner {
    padding: 20px 18px;
  }

  @media (min-width: 640px) {
    .zta-card-inner {
      padding: 24px 26px;
    }
  }

  .zta-card-head {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  @media (min-width: 640px) {
    .zta-card-head {
      flex-direction: row;
      align-items: flex-start;
      justify-content: space-between;
    }
  }

  .zta-card-title-row {
    display: flex;
    align-items: flex-start;
    gap: 13px;
    min-width: 0;
  }

  .zta-card-icon {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 13px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zta-card-title {
    margin: 0;
    color: #363447;
    font-size: 17.5px;
    font-weight: 800;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .zta-meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 8px;
  }

  .zta-date {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #7d7a8e;
    font-size: 12px;
    font-weight: 600;
  }

  .zta-audience-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border: 1px solid #e4cfa3;
    border-radius: 999px;
    background: #f8edd5;
    color: #8b672e;
    font-size: 11px;
    font-weight: 800;
  }

  .zta-published-badge {
    display: inline-flex;
    align-items: center;
    width: fit-content;
    padding: 4px 11px;
    border: 1px solid #c5e6d5;
    border-radius: 999px;
    background: #eefaf4;
    color: #236b4c;
    font-size: 11px;
    font-weight: 800;
  }

  .zta-body {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #f0e8d8;
    color: #525064;
    font-size: 14px;
    line-height: 1.75;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  /* EMPTY & LOADING */
  .zta-empty {
    padding: 46px 20px;
    border: 1px dashed #decfa9;
    border-radius: 18px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zta-empty-icon {
    width: 60px;
    height: 60px;
    margin: 0 auto 14px;
    border-radius: 18px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    display: grid;
    place-items: center;
  }

  .zta-empty h2 {
    margin: 0 0 6px;
    color: #3a374c;
    font-size: 17.5px;
    font-weight: 800;
  }

  .zta-empty p {
    max-width: 440px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  .zta-loading {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: #faf8f3;
    color: #4b485c;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .zta-spin {
    animation: ztaSpin 1s linear infinite;
  }

  @keyframes ztaSpin {
    to {
      transform: rotate(360deg);
    }
  }

  .zta-footer {
    margin-top: 34px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }
`;

export default function TeacherAnnouncementsPage() {
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const client = supabase;

  const loadAnnouncements = useCallback(async () => {
    if (!client) {
      setError("Supabase connection is not configured.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        window.location.href = "/login";
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .single();

      if (profileError || profile?.role !== "teacher") {
        window.location.href = "/dashboard";
        return;
      }

      let activeInstitutionId = profile.institution_id || "";

      if (!activeInstitutionId) {
        const { data: teacherRec } = await client
          .from("teachers")
          .select("institution_id")
          .eq("profile_id", user.id)
          .maybeSingle();

        activeInstitutionId = teacherRec?.institution_id || "";
      }

      if (!activeInstitutionId) {
        throw new Error(
          "Your teacher account is not linked to an institution."
        );
      }

      const { data: inst } = await client
        .from("institutions")
        .select("name")
        .eq("id", activeInstitutionId)
        .maybeSingle();

      if (inst?.name) {
        setInstitutionName(inst.name);
      }

      const { data, error: announcementError } = await client
        .from("announcements")
        .select("id,title,body,audience,published,created_at")
        .eq("institution_id", activeInstitutionId)
        .eq("published", true)
        .in("audience", ["all", "teachers"])
        .order("created_at", { ascending: false });

      if (announcementError) throw announcementError;

      setAnnouncements((data || []) as Announcement[]);
    } catch (err: any) {
      setError(err.message || "Unable to load announcements.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [client]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadAnnouncements();
  }

  function formatDate(value: string) {
    if (!value) return "Date unavailable";

    return new Date(value).toLocaleDateString("en-PK", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  if (loading) {
    return (
      <main className="zta-loading">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_ANNOUNCEMENTS_CSS }}
        />
        <Loader2 className="zta-spin" size={34} color="#b99250" />
        <p style={{ fontSize: 14, fontWeight: 600 }}>
          Loading announcements...
        </p>
      </main>
    );
  }

  return (
    <main className="zta-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_ANNOUNCEMENTS_CSS }}
      />

      <div className="zta-container">
        {/* TOP NAVIGATION */}
        <nav className="zta-nav">
          <Link href="/teacher-dashboard" className="zta-back-link">
            <ArrowLeft size={15} />
            <span>Back to Teacher Portal</span>
          </Link>

          <div className="zta-nav-brand">
            <Bell size={16} />
            <span>{institutionName}</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zta-hero">
          <div>
            <span className="zta-pill">
              <Sparkles size={12} />
              TEACHER SERVICES
            </span>
            <h1 className="zta-hero-title">Announcements</h1>
            <p className="zta-hero-subtitle">
              Important school and college notices, circulars, and updates from
              your administration.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="zta-refresh-btn"
          >
            {refreshing ? (
              <Loader2 className="zta-spin" size={16} />
            ) : (
              <RefreshCw size={16} />
            )}
            <span>Refresh</span>
          </button>
        </section>

        {/* ERROR ALERT */}
        {error && (
          <div className="zta-alert error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* SUMMARY STRIP */}
        <section className="zta-summary-grid">
          <div className="zta-summary-card">
            <div
              className="zta-summary-icon"
              style={{
                background: "#fcf4e3",
                border: "1px solid #e6d7b8",
                color: "#9b7435",
              }}
            >
              <Megaphone size={22} />
            </div>
            <div>
              <p className="zta-summary-num">{announcements.length}</p>
              <p className="zta-summary-desc">Published Announcements</p>
            </div>
          </div>

          <div className="zta-summary-card">
            <div
              className="zta-summary-icon"
              style={{
                background: "#eef5fd",
                border: "1px solid #cdddf5",
                color: "#275b9c",
              }}
            >
              <Users size={22} />
            </div>
            <div>
              <p className="zta-summary-title">Teacher &amp; Campus Feed</p>
              <p className="zta-summary-desc">
                Notices addressed to faculty and everyone
              </p>
            </div>
          </div>
        </section>

        {/* ANNOUNCEMENT LIST */}
        {announcements.length === 0 ? (
          <section className="zta-empty">
            <div className="zta-empty-icon">
              <Bell size={28} />
            </div>
            <h2>No Announcements Yet</h2>
            <p>
              Published announcements from your school or college administration
              will appear here.
            </p>
          </section>
        ) : (
          <section className="zta-feed">
            {announcements.map((announcement) => (
              <article key={announcement.id} className="zta-card">
                <div className="zta-card-inner">
                  <div className="zta-card-head">
                    <div className="zta-card-title-row">
                      <div className="zta-card-icon">
                        <Megaphone size={20} />
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <h2 className="zta-card-title">
                          {announcement.title}
                        </h2>

                        <div className="zta-meta-row">
                          <span className="zta-date">
                            <CalendarDays size={13} />
                            <span>{formatDate(announcement.created_at)}</span>
                          </span>

                          <span className="zta-audience-badge">
                            <GraduationCap size={13} />
                            <span>
                              {announcement.audience === "all"
                                ? "Everyone"
                                : "Teachers"}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="zta-published-badge">Published</span>
                  </div>

                  <div className="zta-body">{announcement.body}</div>
                </div>
              </article>
            ))}
          </section>
        )}

        <footer className="zta-footer">
          © 2026 ZAMORA · School &amp; College Management
        </footer>
      </div>
    </main>
  );
}
