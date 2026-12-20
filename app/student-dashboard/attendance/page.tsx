"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Loader2,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type AttendanceRecord = {
  id: string;
  attendance_date: string;
  status: string;
};

const ZAMORA_STUDENT_ATTENDANCE_CSS = `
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

  /* HERO HEADER */
  .zsa-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 14px;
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
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  /* 6-CARD KPI GRID */
  .zsa-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 22px;
  }

  @media (min-width: 640px) {
    .zsa-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }
  }

  @media (min-width: 980px) {
    .zsa-stats-grid {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }

  .zsa-stat-card {
    position: relative;
    overflow: hidden;
    padding: 16px 14px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 5px 16px rgba(96, 78, 44, 0.04);
  }

  .zsa-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
    background: var(--accent, #c7a25e);
  }

  .zsa-stat-label {
    margin: 0 0 8px;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.3px;
  }

  .zsa-stat-val {
    margin: 0;
    font-size: 26px;
    font-weight: 800;
    line-height: 1.1;
  }

  /* MAIN PANEL */
  .zsa-card {
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsa-card {
      padding: 26px;
    }
  }

  .zsa-card-head {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-bottom: 20px;
  }

  @media (min-width: 640px) {
    .zsa-card-head {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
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

  .zsa-card-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zsa-card-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zsa-select {
    min-height: 42px;
    padding: 0 14px;
    border: 1px solid #dfd2b8;
    border-radius: 11px;
    background: #fffdf9;
    color: #3a374c;
    font-size: 13px;
    font-weight: 700;
    outline: none;
    cursor: pointer;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }

  .zsa-select:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.15);
  }

  /* STATUS PILL */
  .zsa-status-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 800;
    text-transform: capitalize;
    border: 1px solid transparent;
  }

  /* MOBILE RECORD CARDS */
  .zsa-mobile-list {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
  }

  @media (min-width: 720px) {
    .zsa-mobile-list {
      display: none;
    }
  }

  .zsa-mobile-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 15px;
    border: 1px solid #ebe2d0;
    border-radius: 14px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
  }

  .zsa-mobile-date {
    margin: 0 0 3px;
    color: #363447;
    font-size: 14px;
    font-weight: 800;
  }

  .zsa-mobile-day {
    margin: 0;
    color: #848799;
    font-size: 12px;
    font-weight: 600;
  }

  /* DESKTOP TABLE */
  .zsa-table-wrap {
    display: none;
  }

  @media (min-width: 720px) {
    .zsa-table-wrap {
      display: block;
      overflow: hidden;
      border: 1px solid #ebe2d0;
      border-radius: 15px;
      background: #ffffff;
    }
  }

  .zsa-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 13.5px;
  }

  .zsa-table th {
    padding: 14px 16px;
    border-bottom: 1px solid #ebe2d0;
    background: #faf5ea;
    color: #7d6d52;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }

  .zsa-table td {
    padding: 14px 16px;
    border-bottom: 1px solid #f3ede1;
    color: #4b485c;
    vertical-align: middle;
  }

  .zsa-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .zsa-table tbody tr:hover {
    background: #fcf9f2;
  }

  /* EMPTY, LOADING & ERROR STATES */
  .zsa-center-box {
    padding: 46px 20px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  .zsa-empty {
    padding: 40px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zsa-empty p {
    margin: 10px 0 0;
    color: #848799;
    font-size: 13px;
  }

  .zsa-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: 12px;
    padding: 11px 22px;
    border: 1px solid #b9985d;
    border-radius: 11px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zsa-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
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

export default function StudentAttendancePage() {
  const router = useRouter();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [month, setMonth] = useState("all");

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

  async function loadAttendance() {
    setLoading(true);
    setError("");

    try {
      if (!supabase) throw new Error("Database connection unavailable.");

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
        .single();

      if (profileError || !profile) {
        throw new Error("Unable to verify your account.");
      }

      if (profile.role !== "student") {
        if (profile.role === "admin" || profile.role === "platform_owner") {
          router.replace("/");
        } else if (profile.role === "teacher") {
          router.replace("/teacher-dashboard");
        } else {
          await supabase.auth.signOut();
          router.replace("/login");
        }
        return;
      }

      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", user.id)
        .single();

      if (studentError || !student) {
        throw new Error("Student record not found.");
      }

      const { data, error: attendanceError } = await supabase
        .from("attendance")
        .select("id, attendance_date, status")
        .eq("student_id", student.id)
        .order("attendance_date", { ascending: false });

      if (attendanceError) throw attendanceError;

      setRecords(data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load attendance."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = records.filter((r) =>
    month === "all" ? true : r.attendance_date.startsWith(month)
  );

  const count = (status: string) =>
    filtered.filter((r) => r.status.toLowerCase() === status).length;

  const present = count("present");
  const absent = count("absent");
  const late = count("late");
  const leave = count("leave");
  const percentage = filtered.length
    ? Math.round((present / filtered.length) * 100)
    : 0;

  const months = Array.from(
    new Set(records.map((r) => r.attendance_date.slice(0, 7)))
  ).sort((a, b) => b.localeCompare(a));

  const stats = [
    {
      label: "Attendance",
      value: `${percentage}%`,
      color: "#8f6d37",
      accent: "#c7a25e",
    },
    {
      label: "Total Days",
      value: filtered.length,
      color: "#363447",
      accent: "#8f8ca3",
    },
    {
      label: "Present",
      value: present,
      color: "#236b4c",
      accent: "#3b8d6e",
    },
    {
      label: "Absent",
      value: absent,
      color: "#a83850",
      accent: "#d65d75",
    },
    {
      label: "Late",
      value: late,
      color: "#9b7435",
      accent: "#d4a44c",
    },
    {
      label: "Leave",
      value: leave,
      color: "#2b6cb0",
      accent: "#4b8ad1",
    },
  ];

  function badge(status: string) {
    const value = status.toLowerCase();

    if (value === "present")
      return {
        color: "#236b4c",
        bg: "#eefaf4",
        border: "#c5e6d5",
        icon: <CheckCircle2 size={14} />,
      };

    if (value === "absent")
      return {
        color: "#a83850",
        bg: "#fff2f4",
        border: "#f4cfd6",
        icon: <XCircle size={14} />,
      };

    if (value === "late")
      return {
        color: "#9b7435",
        bg: "#fcf4e3",
        border: "#e6d7b8",
        icon: <Clock size={14} />,
      };

    if (value === "leave")
      return {
        color: "#2b6cb0",
        bg: "#eef5fd",
        border: "#cdddf5",
        icon: <CalendarDays size={14} />,
      };

    return {
      color: "#525064",
      bg: "#f5f3ee",
      border: "#e2dccf",
      icon: <CalendarDays size={14} />,
    };
  }

  function dateText(value: string) {
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <main className="zsa-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_ATTENDANCE_CSS }}
      />

      <div className="zsa-container">
        {/* TOP NAVIGATION */}
        <nav className="zsa-nav">
          <Link href="/student-dashboard" className="zsa-back-link">
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </Link>

          <div className="zsa-nav-brand">
            <CalendarCheck size={16} />
            <span>ZAMORA</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zsa-hero">
          <div>
            <span className="zsa-pill">
              <Sparkles size={12} />
              STUDENT SERVICES
            </span>
            <h1 className="zsa-hero-title">My Attendance</h1>
            <p className="zsa-hero-subtitle">
              View your daily attendance record and monthly summary.
            </p>
          </div>
        </section>

        {loading ? (
          <section className="zsa-center-box">
            <Loader2
              className="zsa-spin"
              size={32}
              color="#b99250"
              style={{ margin: "0 auto 12px" }}
            />
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
              Loading your attendance...
            </p>
          </section>
        ) : error ? (
          <section className="zsa-center-box">
            <AlertCircle
              size={34}
              color="#a83850"
              style={{ margin: "0 auto 10px" }}
            />
            <p style={{ color: "#a83850", fontWeight: 600, margin: 0 }}>
              {error}
            </p>
            <button
              type="button"
              onClick={loadAttendance}
              className="zsa-btn-gold"
            >
              <RefreshCw size={15} />
              <span>Try Again</span>
            </button>
          </section>
        ) : (
          <>
            {/* 6-CARD KPI SUMMARY */}
            <div className="zsa-stats-grid">
              {stats.map((item) => (
                <div
                  key={item.label}
                  className="zsa-stat-card"
                  style={{ ["--accent" as string]: item.accent }}
                >
                  <p className="zsa-stat-label">{item.label}</p>
                  <h2
                    className="zsa-stat-val"
                    style={{ color: item.color }}
                  >
                    {item.value}
                  </h2>
                </div>
              ))}
            </div>

            {/* ATTENDANCE HISTORY PANEL */}
            <section className="zsa-card">
              <div className="zsa-card-head">
                <div className="zsa-title-group">
                  <div className="zsa-badge-icon">
                    <CalendarDays size={20} />
                  </div>
                  <div>
                    <h2>Attendance History</h2>
                    <p>Your recorded class attendance details</p>
                  </div>
                </div>

                <select
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="zsa-select"
                  aria-label="Filter by month"
                >
                  <option value="all">All Months</option>
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {new Date(`${m}-01T00:00:00`).toLocaleDateString("en-PK", {
                        month: "long",
                        year: "numeric",
                      })}
                    </option>
                  ))}
                </select>
              </div>

              {filtered.length === 0 ? (
                <div className="zsa-empty">
                  <CalendarDays size={34} style={{ margin: "0 auto" }} />
                  <p>No attendance records found for this period.</p>
                </div>
              ) : (
                <>
                  {/* MOBILE CARD VIEW */}
                  <div className="zsa-mobile-list">
                    {filtered.map((record) => {
                      const style = badge(record.status);
                      return (
                        <div key={record.id} className="zsa-mobile-row">
                          <div>
                            <p className="zsa-mobile-date">
                              {dateText(record.attendance_date)}
                            </p>
                            <p className="zsa-mobile-day">
                              {new Date(
                                `${record.attendance_date}T00:00:00`
                              ).toLocaleDateString("en-PK", {
                                weekday: "long",
                              })}
                            </p>
                          </div>

                          <span
                            className="zsa-status-badge"
                            style={{
                              background: style.bg,
                              borderColor: style.border,
                              color: style.color,
                            }}
                          >
                            {style.icon}
                            <span>{record.status}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* DESKTOP TABLE VIEW */}
                  <div className="zsa-table-wrap">
                    <table className="zsa-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Date</th>
                          <th>Day</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((record, index) => {
                          const style = badge(record.status);
                          return (
                            <tr key={record.id}>
                              <td style={{ fontWeight: 700, color: "#848799" }}>
                                {index + 1}
                              </td>
                              <td style={{ fontWeight: 700, color: "#363447" }}>
                                {dateText(record.attendance_date)}
                              </td>
                              <td>
                                {new Date(
                                  `${record.attendance_date}T00:00:00`
                                ).toLocaleDateString("en-PK", {
                                  weekday: "long",
                                })}
                              </td>
                              <td>
                                <span
                                  className="zsa-status-badge"
                                  style={{
                                    background: style.bg,
                                    borderColor: style.border,
                                    color: style.color,
                                  }}
                                >
                                  {style.icon}
                                  <span>{record.status}</span>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>

            <footer className="zsa-footer">
              © 2026 ZAMORA · School &amp; College Management
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
