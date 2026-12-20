"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Examination = {
  id: string;
  name: string;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type ExamResult = {
  id: string;
  examination_id: string;
  student_id: string;
  subject: string;
  total_marks: number;
  obtained_marks: number;
};

const ZAMORA_RESULTS_CSS = `
  .zamora-results-page {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 24px 16px 60px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-results-page *,
  .zamora-results-page *::before,
  .zamora-results-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-results-page {
      padding: 32px 24px 72px;
    }
  }

  /* Hero Banner */
  .zr-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 20px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zr-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zr-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    margin-bottom: 10px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zr-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zr-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zr-title {
      font-size: 28px;
    }
  }

  .zr-subtitle {
    margin: 6px 0 0;
    max-width: 560px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Notice Banner */
  .zr-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 600;
  }

  .zr-notice-close {
    border: 0;
    background: transparent;
    color: #8c682b;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* KPI Summary Cards */
  .zr-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 720px) {
    .zr-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zr-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 16px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zr-stat-card.span-mobile {
    grid-column: span 2;
  }

  @media (min-width: 720px) {
    .zr-stat-card.span-mobile {
      grid-column: span 1;
    }
  }

  .zr-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zr-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zr-stat-card.indigo::before {
    background: linear-gradient(90deg, #8e86b8, #584e87);
  }

  .zr-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zr-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zr-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.15;
  }

  .zr-stat-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zr-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zr-stat-icon.indigo {
    background: #eae7f5;
    color: #5c538a;
  }

  .zr-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  /* Add Student Result Card */
  .zr-form-card {
    padding: 20px;
    margin-bottom: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .zr-form-card {
      padding: 24px 26px;
    }
  }

  .zr-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zr-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  .zr-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  @media (min-width: 768px) {
    .zr-form-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .zr-full-span {
      grid-column: span 2;
    }
  }

  .zr-marks-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  @media (min-width: 768px) {
    .zr-marks-row {
      grid-column: span 2;
      gap: 16px;
    }
  }

  .zr-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zr-input,
  .zr-select {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 10px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zr-input:focus,
  .zr-select:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zr-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 22px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .zr-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zr-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  /* Results List Card */
  .zr-list-card {
    overflow: hidden;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #fffefa;
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zr-list-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 20px 22px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f8f2e6);
  }

  .zr-desktop-table-wrap {
    display: none;
  }

  .zr-mobile-list {
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 768px) {
    .zr-desktop-table-wrap {
      display: block;
      overflow-x: auto;
    }

    .zr-mobile-list {
      display: none;
    }
  }

  .zr-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }

  .zr-table th {
    padding: 13px 18px;
    border-bottom: 1px solid #ebe2d2;
    background: #faf5eb;
    color: #8b734b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.7px;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .zr-table td {
    padding: 14px 18px;
    border-bottom: 1px solid #f2ece0;
    color: #3d3a4f;
    font-size: 13.5px;
    vertical-align: middle;
  }

  .zr-table tr:last-child td {
    border-bottom: 0;
  }

  .zr-table tr:hover td {
    background: #fffcf5;
  }

  /* Mobile Result Card Item */
  .zr-mobile-item {
    padding: 16px 18px;
    border-bottom: 1px solid #f2ece0;
  }

  .zr-mobile-item:last-child {
    border-bottom: 0;
  }

  .zr-mobile-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .zr-student-name {
    margin: 0;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
  }

  .zr-exam-meta {
    margin: 4px 0 0;
    color: #7d798a;
    font-size: 12.5px;
    line-height: 1.4;
  }

  .zr-mobile-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid #efe7d8;
    border-radius: 11px;
    background: #fcf9f2;
  }

  .zr-metric-label {
    display: block;
    color: #85899b;
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
  }

  .zr-metric-val {
    display: block;
    margin-top: 2px;
    color: #3d3a4f;
    font-size: 13.5px;
    font-weight: 800;
  }

  /* Percentage Pill */
  .zr-pct-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 800;
    white-space: nowrap;
  }

  .zr-pct-pill.high {
    border: 1px solid #c5e6d5;
    background: #e4f4ec;
    color: #2b7556;
  }

  .zr-pct-pill.mid {
    border: 1px solid #ecd8ac;
    background: #fdf6e7;
    color: #8c682b;
  }

  .zr-pct-pill.low {
    border: 1px solid #f4c7cb;
    background: #fff1f2;
    color: #b42318;
  }

  .zr-empty-msg {
    padding: 26px 22px;
    margin: 0;
    color: #85899b;
    font-size: 13.5px;
  }
`;

export default function ResultsPage() {
  const router = useRouter();

  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);

  const [examinationId, setExaminationId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [subject, setSubject] = useState("");
  const [totalMarks, setTotalMarks] = useState("");
  const [obtainedMarks, setObtainedMarks] = useState("");

  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return false;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    return true;
  }

  async function loadData() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    const [examResponse, studentResponse, resultResponse] = await Promise.all([
      supabase.from("examinations").select("id, name").order("created_at", {
        ascending: false,
      }),
      supabase
        .from("students")
        .select("id, full_name, admission_no")
        .order("full_name"),
      supabase
        .from("exam_results")
        .select(
          "id, examination_id, student_id, subject, total_marks, obtained_marks"
        )
        .order("created_at", { ascending: false }),
    ]);

    if (examResponse.error || studentResponse.error || resultResponse.error) {
      setNotice(
        examResponse.error?.message ||
          studentResponse.error?.message ||
          resultResponse.error?.message ||
          "Could not load data."
      );
    } else {
      setExaminations(examResponse.data || []);
      setStudents(studentResponse.data || []);
      setResults(resultResponse.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      const isAdmin = await verifyAdmin();

      if (!active) return;

      if (isAdmin) {
        setAuthorized(true);
        await loadData();
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const total = Number(totalMarks);
    const obtained = Number(obtainedMarks);

    if (!supabase) {
      setNotice("Supabase is not configured.");
      return;
    }

    if (!examinationId || !studentId || !subject.trim()) {
      setNotice("Please complete all required fields.");
      return;
    }

    if (
      !Number.isFinite(total) ||
      !Number.isFinite(obtained) ||
      total <= 0 ||
      obtained < 0 ||
      obtained > total
    ) {
      setNotice("Enter valid marks. Obtained marks cannot exceed total marks.");
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    setSaving(true);
    setNotice("");

    const { error } = await supabase.from("exam_results").insert({
      examination_id: examinationId,
      student_id: studentId,
      subject: subject.trim(),
      total_marks: total,
      obtained_marks: obtained,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Exam result saved successfully.");
      setSubject("");
      setTotalMarks("");
      setObtainedMarks("");
      await loadData();
    }

    setSaving(false);
  }

  function studentName(id: string) {
    const student = students.find((item) => item.id === id);
    return student?.full_name || student?.admission_no || "Unknown student";
  }

  function examName(id: string) {
    return (
      examinations.find((item) => item.id === id)?.name ||
      "Unknown examination"
    );
  }

  function percentageTone(pct: number) {
    if (pct >= 75) return "high";
    if (pct >= 50) return "mid";
    return "low";
  }

  const averagePercentage =
    results.length > 0
      ? (
          results.reduce((sum, r) => {
            const total = Number(r.total_marks) || 1;
            return sum + (Number(r.obtained_marks) / total) * 100;
          }, 0) / results.length
        ).toFixed(1)
      : "0.0";

  if (!authorized) {
    return (
      <main className="zamora-results-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_RESULTS_CSS }} />
        <section className="zr-hero">
          <div>
            <div className="zr-badge">
              <span className="zr-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="zr-title">Exam Results</h1>
            <p className="zr-subtitle">Verifying administrator access...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-results-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_RESULTS_CSS }} />

      {/* HERO BANNER */}
      <section className="zr-hero">
        <div>
          <div className="zr-badge">
            <span className="zr-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="zr-title">Exam Results</h1>
          <p className="zr-subtitle">
            Record subject-wise student marks, track examination performance,
            and review percentage standings across your college.
          </p>
        </div>
      </section>

      {/* NOTICE BANNER */}
      {notice && (
        <div role="status" className="zr-notice">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="zr-notice-close"
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      {/* KPI SUMMARY STRIP */}
      <section className="zr-stats-grid">
        <div className="zr-stat-card gold">
          <div>
            <p className="zr-stat-label">Recorded Results</p>
            <p className="zr-stat-value">{loading ? "-" : results.length}</p>
          </div>
          <div className="zr-stat-icon gold">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
        </div>

        <div className="zr-stat-card indigo">
          <div>
            <p className="zr-stat-label">Examinations</p>
            <p className="zr-stat-value">
              {loading ? "-" : examinations.length}
            </p>
          </div>
          <div className="zr-stat-icon indigo">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
          </div>
        </div>

        <div className="zr-stat-card green span-mobile">
          <div>
            <p className="zr-stat-label">Average Score</p>
            <p className="zr-stat-value">
              {loading ? "-" : `${averagePercentage}%`}
            </p>
          </div>
          <div className="zr-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
        </div>
      </section>

      {/* ADD STUDENT RESULT CARD */}
      <section className="zr-form-card">
        <h2 className="zr-panel-title">Add Student Result</h2>
        <p className="zr-panel-subtitle">
          Select an examination and student, then enter the subject marks.
        </p>

        <form onSubmit={handleSubmit} className="zr-form-grid">
          <div>
            <label className="zr-label">Examination</label>
            <select
              required
              value={examinationId}
              onChange={(e) => setExaminationId(e.target.value)}
              className="zr-select"
            >
              <option value="">Select Examination</option>
              {examinations.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="zr-label">Student</label>
            <select
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="zr-select"
            >
              <option value="">Select Student</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.full_name || "Unnamed Student"} (
                  {student.admission_no})
                </option>
              ))}
            </select>
          </div>

          <div className="zr-full-span">
            <label className="zr-label">Subject</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Mathematics"
              className="zr-input"
            />
          </div>

          <div className="zr-marks-row">
            <div>
              <label className="zr-label">Total Marks</label>
              <input
                required
                type="number"
                min="1"
                step="any"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                placeholder="e.g. 100"
                className="zr-input"
              />
            </div>

            <div>
              <label className="zr-label">Obtained Marks</label>
              <input
                required
                type="number"
                min="0"
                step="any"
                value={obtainedMarks}
                onChange={(e) => setObtainedMarks(e.target.value)}
                placeholder="e.g. 85"
                className="zr-input"
              />
            </div>
          </div>

          <div className="zr-full-span">
            <button type="submit" disabled={saving} className="zr-btn-primary">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {saving ? "Saving..." : "Save Result"}
            </button>
          </div>
        </form>
      </section>

      {/* STUDENT RESULTS LIST */}
      <section className="zr-list-card">
        <div className="zr-list-head">
          <div>
            <h2 className="zr-panel-title">Student Results</h2>
            <p className="zr-panel-subtitle">
              All examination scores recorded in ZAMORA.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="zr-empty-msg">Loading results...</p>
        ) : results.length === 0 ? (
          <p className="zr-empty-msg">No examination results added yet.</p>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="zr-desktop-table-wrap">
              <table className="zr-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Examination</th>
                    <th>Subject</th>
                    <th>Total</th>
                    <th>Obtained</th>
                    <th>Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result) => {
                    const pct =
                      (Number(result.obtained_marks) /
                        Number(result.total_marks)) *
                      100;

                    return (
                      <tr key={result.id}>
                        <td style={{ fontWeight: 700 }}>
                          {studentName(result.student_id)}
                        </td>
                        <td>{examName(result.examination_id)}</td>
                        <td style={{ fontWeight: 600 }}>{result.subject}</td>
                        <td>{result.total_marks}</td>
                        <td style={{ fontWeight: 700 }}>
                          {result.obtained_marks}
                        </td>
                        <td>
                          <span
                            className={`zr-pct-pill ${percentageTone(pct)}`}
                          >
                            {pct.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="zr-mobile-list">
              {results.map((result) => {
                const pct =
                  (Number(result.obtained_marks) /
                    Number(result.total_marks)) *
                  100;

                return (
                  <div key={result.id} className="zr-mobile-item">
                    <div className="zr-mobile-top">
                      <div>
                        <p className="zr-student-name">
                          {studentName(result.student_id)}
                        </p>
                        <p className="zr-exam-meta">
                          {examName(result.examination_id)} •{" "}
                          <strong style={{ color: "#454258" }}>
                            {result.subject}
                          </strong>
                        </p>
                      </div>

                      <span className={`zr-pct-pill ${percentageTone(pct)}`}>
                        {pct.toFixed(1)}%
                      </span>
                    </div>

                    <div className="zr-mobile-metrics">
                      <div>
                        <span className="zr-metric-label">Obtained</span>
                        <span className="zr-metric-val">
                          {result.obtained_marks}
                        </span>
                      </div>
                      <div>
                        <span className="zr-metric-label">Total</span>
                        <span className="zr-metric-val">
                          {result.total_marks}
                        </span>
                      </div>
                      <div>
                        <span className="zr-metric-label">Score</span>
                        <span className="zr-metric-val">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
