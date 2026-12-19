"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  GraduationCap,
  ClipboardList,
  Loader2,
  BookOpen,
  CalendarDays,
  Award,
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

export default function StudentResultsPage() {
  const router = useRouter();

  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
      <main className="loading">
        <Loader2 size={38} className="spinner" />
        <p>Loading examination results...</p>

        <style jsx>{`
          .loading {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 12px;
            background: #f4f8f6;
            color: #174c3d;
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
      <main className="message-page">
        <div className="message-card">
          <ClipboardList size={42} />
          <h2>Unable to load results</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>
            Try Again
          </button>
          <button className="secondary" onClick={() => router.push("/student-dashboard")}>
            Back to Dashboard
          </button>
        </div>

        <style jsx>{`
          .message-page {
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 20px;
            background: #f4f8f6;
            font-family: Arial, sans-serif;
          }

          .message-card {
            width: 100%;
            max-width: 420px;
            padding: 30px;
            background: white;
            border-radius: 18px;
            text-align: center;
            color: #174c3d;
          }

          p {
            color: #78877f;
            font-size: 14px;
            line-height: 1.6;
          }

          button {
            width: 100%;
            padding: 12px;
            margin-top: 12px;
            border: 0;
            border-radius: 9px;
            background: #174c3d;
            color: white;
            font-weight: 700;
            cursor: pointer;
          }

          .secondary {
            background: #eaf2ed;
            color: #174c3d;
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
            <GraduationCap size={27} />
          </div>
          <div>
            <h1>ZAMORA</h1>
            <span>LEARN • GROW • SUCCEED</span>
          </div>
        </div>

        <button
          className="back-button"
          onClick={() => router.push("/student-dashboard")}
        >
          <ArrowLeft size={17} />
          Dashboard
        </button>
      </header>

      <section className="hero">
        <div>
          <span className="eyebrow">STUDENT PORTAL</span>
          <h2>Examination Results</h2>
          <p>Review your examination marks and academic performance.</p>
        </div>
        <ClipboardList size={65} className="hero-icon" />
      </section>

      <section className="summary-grid">
        <div className="summary-card">
          <div className="summary-icon purple">
            <BookOpen size={23} />
          </div>
          <span>Total Subjects</span>
          <strong>{results.length}</strong>
        </div>

        <div className="summary-card">
          <div className="summary-icon green">
            <Award size={23} />
          </div>
          <span>Marks Obtained</span>
          <strong>{totalObtained}</strong>
        </div>

        <div className="summary-card">
          <div className="summary-icon blue">
            <ClipboardList size={23} />
          </div>
          <span>Total Marks</span>
          <strong>{totalMarks}</strong>
        </div>

        <div className="summary-card">
          <div className="summary-icon orange">
            <GraduationCap size={23} />
          </div>
          <span>Overall Percentage</span>
          <strong>{percentage}%</strong>
        </div>
      </section>

      <section className="results-section">
        <div className="section-heading">
          <div>
            <h2>My Results</h2>
            <p>Your recorded examination marks</p>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <ClipboardList size={35} />
            </div>
            <h3>No Results Available</h3>
            <p>
              Your examination results will appear here when they are
              published by your school.
            </p>
          </div>
        ) : (
          <div className="results-list">
            {results.map((result) => {
              const obtained = Number(result.obtained_marks);
              const total = Number(result.total_marks);
              const percent =
                total > 0 ? ((obtained / total) * 100).toFixed(2) : "0.00";

              return (
                <article className="result-card" key={result.id}>
                  <div className="result-heading">
                    <div>
                      <h3>{result.examination?.name || "Examination"}</h3>
                      <span>{result.examination?.academic_year || "—"}</span>
                    </div>

                    <div className="percentage-badge">
                      {percent}%
                    </div>
                  </div>

                  <div className="subject-row">
                    <div className="subject-name">
                      <BookOpen size={18} />
                      <strong>{result.subject}</strong>
                    </div>

                    <div className="marks">
                      <strong>{obtained}</strong>
                      <span>/ {total} marks</span>
                    </div>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(Number(percent), 100)}%`,
                      }}
                    />
                  </div>

                  <div className="result-date">
                    <CalendarDays size={14} />
                    <span>
                      {result.examination?.exam_date
                        ? new Date(
                            result.examination.exam_date + "T00:00:00"
                          ).toLocaleDateString()
                        : "Date not specified"}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer>
        © 2026 ZAMORA · School & College Management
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
          align-items: center;
          justify-content: space-between;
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
          display: grid;
          place-items: center;
          border-radius: 14px;
          background: #174c3d;
          color: white;
        }

        .brand h1 {
          margin: 0;
          color: #174c3d;
          font-size: 22px;
          letter-spacing: 2px;
        }

        .brand span {
          display: block;
          margin-top: 4px;
          color: #9a8250;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1.5px;
        }

        .back-button {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 11px 15px;
          border: 1px solid #dce7e1;
          border-radius: 10px;
          background: white;
          color: #31574c;
          font-weight: 700;
          cursor: pointer;
        }

        .hero {
          max-width: 1200px;
          min-height: 175px;
          margin: 0 auto 23px;
          padding: 30px 35px;
          border-radius: 20px;
          background: linear-gradient(115deg, #174c3d, #28765d);
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .eyebrow {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
          color: #d5e9de;
        }

        .hero h2 {
          margin: 13px 0 8px;
          font-size: 30px;
        }

        .hero p {
          margin: 0;
          color: #e0eee8;
          font-size: 13px;
          line-height: 1.6;
        }

        .hero-icon {
          flex-shrink: 0;
          color: rgba(255, 255, 255, 0.8);
        }

        .summary-grid {
          max-width: 1200px;
          margin: 0 auto 28px;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 15px;
        }

        .summary-card {
          min-width: 0;
          padding: 19px;
          border: 1px solid #e5eee8;
          border-radius: 16px;
          background: white;
        }

        .summary-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          margin-bottom: 14px;
          border-radius: 12px;
        }

        .purple {
          background: #f1ebff;
          color: #8056b5;
        }

        .green {
          background: #e9f8ef;
          color: #16794b;
        }

        .blue {
          background: #eaf2ff;
          color: #2563a6;
        }

        .orange {
          background: #fff4e6;
          color: #c17a20;
        }

        .summary-card span {
          display: block;
          color: #829088;
          font-size: 12px;
        }

        .summary-card strong {
          display: block;
          margin-top: 7px;
          color: #244c3e;
          font-size: 23px;
          overflow-wrap: anywhere;
        }

        .results-section {
          max-width: 1200px;
          margin: 0 auto;
        }

        .section-heading {
          margin-bottom: 17px;
        }

        .section-heading h2 {
          margin: 0;
          font-size: 21px;
        }

        .section-heading p {
          margin: 6px 0 0;
          color: #849189;
          font-size: 13px;
        }

        .results-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }

        .result-card {
          min-width: 0;
          padding: 21px;
          border: 1px solid #e5eee8;
          border-radius: 16px;
          background: white;
        }

        .result-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 20px;
        }

        .result-heading h3 {
          margin: 0 0 7px;
          color: #244c3e;
          font-size: 16px;
        }

        .result-heading span {
          color: #89968f;
          font-size: 11px;
        }

        .percentage-badge {
          flex-shrink: 0;
          padding: 8px 11px;
          border-radius: 9px;
          background: #e9f8ef;
          color: #16794b;
          font-size: 13px;
          font-weight: 800;
        }

        .subject-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .subject-name {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #527467;
          min-width: 0;
        }

        .subject-name strong {
          color: #31574c;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .marks {
          flex-shrink: 0;
          color: #244c3e;
          font-size: 14px;
        }

        .marks span {
          color: #8a968f;
          font-size: 11px;
        }

        .progress-track {
          height: 7px;
          margin-top: 17px;
          overflow: hidden;
          border-radius: 10px;
          background: #edf2ef;
        }

        .progress-fill {
          height: 100%;
          border-radius: 10px;
          background: linear-gradient(90deg, #28765d, #60b58a);
        }

        .result-date {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 15px;
          color: #89968f;
          font-size: 11px;
        }

        .empty-state {
          padding: 55px 20px;
          border: 1px solid #e5eee8;
          border-radius: 17px;
          background: white;
          text-align: center;
        }

        .empty-icon {
          width: 65px;
          height: 65px;
          margin: 0 auto 17px;
          display: grid;
          place-items: center;
          border-radius: 18px;
          background: #eaf5ef;
          color: #28765d;
        }

        .empty-state h3 {
          margin: 0 0 9px;
          color: #244c3e;
        }

        .empty-state p {
          max-width: 420px;
          margin: auto;
          color: #89968f;
          font-size: 13px;
          line-height: 1.7;
        }

        footer {
          max-width: 1200px;
          margin: 35px auto 0;
          padding: 20px 0 5px;
          border-top: 1px solid #e2ebe5;
          text-align: center;
          color: #547267;
          font-size: 12px;
          font-weight: 700;
        }

        @media (max-width: 850px) {
          .summary-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .results-list {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 520px) {
          .page {
            padding: 15px;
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

          .back-button {
            padding: 10px;
            font-size: 12px;
          }

          .hero {
            min-height: 155px;
            padding: 23px 19px;
          }

          .hero h2 {
            font-size: 23px;
          }

          .hero p {
            max-width: 260px;
            font-size: 12px;
          }

          .hero-icon {
            width: 42px;
          }

          .summary-grid {
            gap: 10px;
          }

          .summary-card {
            padding: 14px;
          }

          .summary-card strong {
            font-size: 20px;
          }

          .result-card {
            padding: 17px;
          }
        }
      `}</style>
    </main>
  );
}
