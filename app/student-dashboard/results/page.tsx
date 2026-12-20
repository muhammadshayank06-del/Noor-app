"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  GraduationCap,
  ClipboardList,
  Loader2,
  BookOpen,
  CalendarDays,
  Award,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type ExamResult = {
  id: string;
  subject: string;
  total_marks: number;
  obtained_marks: number;
  examination: {
    name: string;
    exam_date: string | null;
    academic_year: string | null;
  } | null;
};

const ZAMORA_STUDENT_RESULTS_CSS = `
  /* Suppress any global admin sidebar or "Back to Sidebar" bar on Student Portal */
  body:has(.zsr-shell) aside,
  body:has(.zsr-shell) [data-sidebar],
  body:has(.zsr-shell) .sidebar-back-bar,
  body:has(.zsr-shell) [aria-label*="sidebar" i],
  body:has(.zsr-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zsr-shell {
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

  .zsr-shell *,
  .zsr-shell *::before,
  .zsr-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zsr-shell {
      padding: 26px 24px 64px;
    }
  }

  .zsr-container {
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zsr-nav {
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

  .zsr-back-link {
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

  .zsr-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zsr-nav-brand {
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
  .zsr-hero {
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
    .zsr-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zsr-pill {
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

  .zsr-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zsr-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zsr-hero-crest {
    display: none;
  }

  @media (min-width: 768px) {
    .zsr-hero-crest {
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

  /* 4-CARD KPI SUMMARY */
  .zsr-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
    margin-bottom: 24px;
  }

  @media (min-width: 820px) {
    .zsr-stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 15px;
    }
  }

  .zsr-stat-card {
    position: relative;
    overflow: hidden;
    min-width: 0;
    padding: 17px 16px;
    border: 1px solid #e8dfd0;
    border-radius: 17px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  .zsr-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zsr-stat-card.lavender::before {
    background: linear-gradient(90deg, #b5a7de, #7b68b8);
  }

  .zsr-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .zsr-stat-card.azure::before {
    background: linear-gradient(90deg, #8ab7e8, #2b6cb0);
  }

  .zsr-stat-card.gold::before {
    background: linear-gradient(90deg, #ebd094, #c2954b);
  }

  .zsr-stat-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    margin-bottom: 11px;
  }

  .zsr-stat-icon.lavender {
    background: #f0ecfb;
    color: #6b56a8;
  }

  .zsr-stat-icon.sage {
    background: #e7f5ee;
    color: #2b7a5b;
  }

  .zsr-stat-icon.azure {
    background: #e8f1fc;
    color: #2b6cb0;
  }

  .zsr-stat-icon.gold {
    background: #fbf0d8;
    color: #9e7330;
  }

  .zsr-stat-label {
    display: block;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
  }

  .zsr-stat-val {
    display: block;
    margin-top: 6px;
    color: #363447;
    font-size: 24px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  /* RESULTS SECTION */
  .zsr-section {
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsr-section {
      padding: 26px;
    }
  }

  .zsr-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 20px;
  }

  .zsr-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zsr-badge-icon {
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

  .zsr-section-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zsr-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zsr-count-chip {
    padding: 6px 12px;
    border: 1px solid #e4cfa3;
    border-radius: 999px;
    background: #f8edd5;
    color: #8b672e;
    font-size: 11.5px;
    font-weight: 800;
  }

  /* RESULT CARDS */
  .zsr-results-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 820px) {
    .zsr-results-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zsr-result-card {
    min-width: 0;
    padding: 19px 18px;
    border: 1px solid #ebe2d0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
  }

  @media (min-width: 640px) {
    .zsr-result-card {
      padding: 21px;
    }
  }

  .zsr-result-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }

  .zsr-result-head h3 {
    margin: 0 0 4px;
    color: #363447;
    font-size: 16.5px;
    font-weight: 800;
  }

  .zsr-result-head span {
    display: block;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsr-percent-pill {
    flex-shrink: 0;
    padding: 6px 11px;
    border: 1px solid #c5e6d5;
    border-radius: 999px;
    background: #eefaf4;
    color: #236b4c;
    font-size: 12.5px;
    font-weight: 800;
  }

  .zsr-subject-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .zsr-subject-name {
    display: flex;
    align-items: center;
    gap: 9px;
    color: #9b7435;
    min-width: 0;
  }

  .zsr-subject-name strong {
    color: #363447;
    font-size: 14px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zsr-marks {
    flex-shrink: 0;
    color: #363447;
    font-size: 15px;
  }

  .zsr-marks strong {
    font-weight: 800;
  }

  .zsr-marks span {
    color: #848799;
    font-size: 12px;
    font-weight: 600;
  }

  .zsr-progress-track {
    height: 8px;
    margin-top: 15px;
    overflow: hidden;
    border-radius: 999px;
    background: #ede5d5;
  }

  .zsr-progress-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #c7a25e, #3b8d6e);
  }

  .zsr-result-date {
    display: flex;
    align-items: center;
    gap: 7px;
    margin-top: 14px;
    padding-top: 11px;
    border-top: 1px solid #ebe2d0;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  /* EMPTY & MESSAGE STATES */
  .zsr-empty {
    padding: 44px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
  }

  .zsr-empty-icon {
    width: 60px;
    height: 60px;
    margin: 0 auto 14px;
    border-radius: 16px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zsr-empty h3 {
    margin: 0 0 6px;
    color: #3a374c;
    font-size: 16.5px;
  }

  .zsr-empty p {
    max-width: 420px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.65;
  }

  .zsr-state-screen {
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

  .zsr-error-card {
    width: 100%;
    max-width: 420px;
    padding: 30px 24px;
    border: 1px solid #e8dfd0;
    border-radius: 20px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 10px 28px rgba(96, 78, 44, 0.06);
  }

  .zsr-error-card h2 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 19px;
  }

  .zsr-error-card p {
    margin: 0 0 16px;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zsr-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid #b9985d;
    border-radius: 11px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
  }

  .zsr-btn-pearl {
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

  .zsr-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsr-spin {
    animation: zsrSpin 1s linear infinite;
  }

  @keyframes zsrSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function StudentResultsPage() {
  const router = useRouter();

  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (
            bar &&
            !bar.closest(".zsr-shell") &&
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

    async function loadResults() {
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

        if (profile?.role !== "student") {
          router.replace("/");
          return;
        }

        const { data: student, error: studentError } = await supabase
          .from("students")
          .select("id")
          .eq("profile_id", user.id)
          .maybeSingle();

        if (studentError) throw studentError;

        if (!student) {
          throw new Error("Your student profile could not be found.");
        }

        const { data, error: resultsError } = await supabase
          .from("exam_results")
          .select(`
            id,
            subject,
            total_marks,
            obtained_marks,
            examination:examinations (
              name,
              exam_date,
              academic_year
            )
          `)
          .eq("student_id", student.id)
          .order("created_at", { ascending: false });

        if (resultsError) throw resultsError;

        if (active) {
          setResults((data || []) as unknown as ExamResult[]);
        }
      } catch (err) {
        console.error("Student results error:", err);

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load examination results."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadResults();

    return () => {
      active = false;
    };
  }, [router]);

  const totalObtained = results.reduce(
    (sum, result) => sum + Number(result.obtained_marks || 0),
    0
  );

  const totalMarks = results.reduce(
    (sum, result) => sum + Number(result.total_marks || 0),
    0
  );

  const percentage =
    totalMarks > 0
      ? ((totalObtained / totalMarks) * 100).toFixed(2)
      : "0.00";

  if (loading) {
    return (
      <main className="zsr-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_RESULTS_CSS }}
        />
        <Loader2 size={34} color="#b99250" className="zsr-spin" />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Loading examination results...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="zsr-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_RESULTS_CSS }}
        />
        <div className="zsr-error-card">
          <ClipboardList
            size={38}
            color="#a83850"
            style={{ margin: "0 auto" }}
          />
          <h2>Unable to load results</h2>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="zsr-btn-gold"
          >
            <RefreshCw size={15} />
            <span>Try Again</span>
          </button>
          <button
            type="button"
            className="zsr-btn-pearl"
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
    <main className="zsr-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_RESULTS_CSS }}
      />

      <div className="zsr-container">
        {/* TOP NAVIGATION */}
        <nav className="zsr-nav">
          <Link href="/student-dashboard" className="zsr-back-link">
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </Link>

          <div className="zsr-nav-brand">
            <GraduationCap size={17} />
            <span>ZAMORA</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zsr-hero">
          <div>
            <span className="zsr-pill">
              <Sparkles size={12} />
              STUDENT PORTAL
            </span>
            <h1 className="zsr-hero-title">Examination Results</h1>
            <p className="zsr-hero-subtitle">
              Review your examination marks, subject scores, and overall
              academic performance.
            </p>
          </div>

          <div className="zsr-hero-crest">
            <ClipboardList size={32} />
          </div>
        </section>

        {/* 4-CARD KPI SUMMARY */}
        <section className="zsr-stats-grid">
          <div className="zsr-stat-card lavender">
            <div className="zsr-stat-icon lavender">
              <BookOpen size={20} />
            </div>
            <span className="zsr-stat-label">Total Subjects</span>
            <strong className="zsr-stat-val">{results.length}</strong>
          </div>

          <div className="zsr-stat-card sage">
            <div className="zsr-stat-icon sage">
              <Award size={20} />
            </div>
            <span className="zsr-stat-label">Marks Obtained</span>
            <strong className="zsr-stat-val">{totalObtained}</strong>
          </div>

          <div className="zsr-stat-card azure">
            <div className="zsr-stat-icon azure">
              <ClipboardList size={20} />
            </div>
            <span className="zsr-stat-label">Total Marks</span>
            <strong className="zsr-stat-val">{totalMarks}</strong>
          </div>

          <div className="zsr-stat-card gold">
            <div className="zsr-stat-icon gold">
              <GraduationCap size={20} />
            </div>
            <span className="zsr-stat-label">Overall Percentage</span>
            <strong className="zsr-stat-val">{percentage}%</strong>
          </div>
        </section>

        {/* RESULTS LIST SECTION */}
        <section className="zsr-section">
          <div className="zsr-section-head">
            <div className="zsr-title-group">
              <div className="zsr-badge-icon">
                <Award size={20} />
              </div>
              <div>
                <h2>My Results</h2>
                <p>Your recorded examination marks by subject</p>
              </div>
            </div>

            <span className="zsr-count-chip">{results.length} Records</span>
          </div>

          {results.length === 0 ? (
            <div className="zsr-empty">
              <div className="zsr-empty-icon">
                <ClipboardList size={30} />
              </div>
              <h3>No Results Available</h3>
              <p>
                Your examination results will appear here when they are
                published by your school.
              </p>
            </div>
          ) : (
            <div className="zsr-results-grid">
              {results.map((result) => {
                const obtained = Number(result.obtained_marks);
                const total = Number(result.total_marks);
                const percent =
                  total > 0 ? ((obtained / total) * 100).toFixed(2) : "0.00";

                return (
                  <article className="zsr-result-card" key={result.id}>
                    <div className="zsr-result-head">
                      <div>
                        <h3>{result.examination?.name || "Examination"}</h3>
                        <span>{result.examination?.academic_year || "—"}</span>
                      </div>

                      <div className="zsr-percent-pill">{percent}%</div>
                    </div>

                    <div className="zsr-subject-row">
                      <div className="zsr-subject-name">
                        <BookOpen size={17} style={{ flexShrink: 0 }} />
                        <strong>{result.subject}</strong>
                      </div>

                      <div className="zsr-marks">
                        <strong>{obtained}</strong>{" "}
                        <span>/ {total} marks</span>
                      </div>
                    </div>

                    <div className="zsr-progress-track">
                      <div
                        className="zsr-progress-fill"
                        style={{
                          width: `${Math.min(Number(percent), 100)}%`,
                        }}
                      />
                    </div>

                    <div className="zsr-result-date">
                      <CalendarDays size={14} />
                      <span>
                        {result.examination?.exam_date
                          ? new Date(
                              result.examination.exam_date + "T00:00:00"
                            ).toLocaleDateString("en-PK", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "Date not specified"}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="zsr-footer">
          © 2026 ZAMORA · School &amp; College Management
        </footer>
      </div>
    </main>
  );
}
