"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Calendar,
  Clock,
  Printer,
  Sparkles,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type Examination = {
  id: string;
  name: string;
  class_id: string | null;
  exam_date: string | null;
  academic_year: string;
};

type ExamSchedule = {
  id: string;
  examination_id: string;
  class_id: string | null;
  subject_name: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  room_no: string;
  total_marks: number;
};

type NormalizedResult = {
  id: string;
  examination_id: string;
  subject_name: string;
  obtained_marks: number;
  total_marks: number;
  remarks: string;
};

export default function StudentExaminationsPage() {
  const router = useRouter();

  const [studentName, setStudentName] = useState("Student");
  const [rollNumber, setRollNumber] = useState("—");
  const [className, setClassName] = useState("Assigned Class");

  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [results, setResults] = useState<NormalizedResult[]>([]);

  const [selectedExamId, setSelectedExamId] = useState("");
  const [activeTab, setActiveTab] = useState<"datesheet" | "reportcard">("datesheet");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadStudentExamPortal() {
      if (!supabase) {
        setLoading(false);
        return;
      }

      const { data: authData, error: authErr } = await supabase.auth.getUser();
      if (authErr || !authData.user) {
        router.replace("/login");
        return;
      }

      const userId = authData.user.id;

      // Load profile & student record
      const [{ data: profile }, { data: studentRec }] = await Promise.all([
        supabase.from("profiles").select("full_name, role").eq("id", userId).maybeSingle(),
        supabase
          .from("students")
          .select("id, full_name, roll_number, class_id, classes(name, section)")
          .or(`user_id.eq.${userId},id.eq.${userId}`)
          .maybeSingle(),
      ]);

      if (!active) return;

      const resolvedName =
        studentRec?.full_name || profile?.full_name || authData.user.email || "Student";
      setStudentName(resolvedName);
      if (studentRec?.roll_number) setRollNumber(String(studentRec.roll_number));

      const clsId = studentRec?.class_id || null;

      const relClass = Array.isArray(studentRec?.classes)
        ? studentRec?.classes[0]
        : studentRec?.classes;
      if (relClass?.name) {
        setClassName(`${relClass.name}${relClass.section ? ` - ${relClass.section}` : ""}`);
      }

      // Load examinations & schedules
      const [{ data: examList }, { data: scheduleList }] = await Promise.all([
        supabase
          .from("examinations")
          .select("id, name, class_id, exam_date, academic_year")
          .order("created_at", { ascending: false }),
        supabase
          .from("exam_schedules")
          .select("id, examination_id, class_id, subject_name, exam_date, start_time, end_time, room_no, total_marks")
          .order("exam_date", { ascending: true }),
      ]);

      const relevantExams = (examList || []).filter(
        (ex) => !ex.class_id || !clsId || ex.class_id === clsId
      );
      setExaminations(relevantExams);
      if (relevantExams.length > 0) {
        setSelectedExamId(relevantExams[0].id);
      }

      const relevantSchedules = (scheduleList || []).filter(
        (sc) => !sc.class_id || !clsId || sc.class_id === clsId
      );
      setSchedules(relevantSchedules);

      // Load student's exam results safely across possible schema column names
      const targetStudentIds = [studentRec?.id, userId].filter(Boolean) as string[];
      if (targetStudentIds.length > 0) {
        const { data: rawResults } = await supabase
          .from("exam_results")
          .select("*, subjects(name)")
          .in("student_id", targetStudentIds);

        const mapped: NormalizedResult[] = (rawResults || []).map(
          (row: Record<string, unknown>, idx: number) => {
            const subjRel = Array.isArray(row.subjects) ? row.subjects[0] : row.subjects;
            const subjTitle =
              (typeof row.subject_name === "string" && row.subject_name) ||
              (subjRel && typeof (subjRel as { name?: string }).name === "string"
                ? (subjRel as { name: string }).name
                : `Subject ${idx + 1}`);

            const obtained = Number(
              row.marks_obtained ?? row.obtained_marks ?? row.marks ?? 0
            );
            const max = Number(row.total_marks ?? row.max_marks ?? 100);

            return {
              id: String(row.id ?? idx),
              examination_id: String(row.examination_id ?? ""),
              subject_name: subjTitle,
              obtained_marks: obtained,
              total_marks: max > 0 ? max : 100,
              remarks: typeof row.remarks === "string" ? row.remarks : "",
            };
          }
        );

        setResults(mapped);
      }

      setLoading(false);
    }

    void loadStudentExamPortal();
    return () => {
      active = false;
    };
  }, [router]);

  const selectedExam = examinations.find((e) => e.id === selectedExamId) || null;
  const examDateSheet = schedules.filter((s) => s.examination_id === selectedExamId);
  const examReportRows = results.filter((r) => r.examination_id === selectedExamId);

  // Next upcoming paper countdown
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextPaper = schedules.find((s) => s.exam_date >= todayIso) || null;
  const daysUntilNext = nextPaper
    ? Math.max(
        0,
        Math.ceil(
          (new Date(nextPaper.exam_date + "T00:00:00").getTime() -
            new Date(todayIso + "T00:00:00").getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : null;

  const totalObtained = examReportRows.reduce((sum, r) => sum + r.obtained_marks, 0);
  const totalMax = examReportRows.reduce((sum, r) => sum + r.total_marks, 0);
  const overallPercent = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;

  function computeGrade(pct: number) {
    if (pct >= 90) return "A+";
    if (pct >= 80) return "A";
    if (pct >= 70) return "B";
    if (pct >= 60) return "C";
    if (pct >= 50) return "D";
    return "F";
  }

  function getDayName(dateStr: string) {
    const d = new Date(dateStr + "T00:00:00");
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", { weekday: "long" });
  }

  return (
    <div style={pageShell}>
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #student-printable-area, #student-printable-area * {
            visibility: visible !important;
          }
          #student-printable-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            border: 2px solid #b68d40 !important;
            padding: 28px !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div style={containerStyle}>
        {/* Header */}
        <header style={headerCard} className="no-print">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
            <div>
              <div style={eyebrowBadge}>
                <Sparkles size={13} /> ZAMORA STUDENT EXAMINATION PORTAL
              </div>
              <h1 style={titleStyle}>My Date Sheet & Official Report Card</h1>
              <p style={subtitleStyle}>
                Welcome, <strong>{studentName}</strong> • {className}
              </p>
            </div>
            <Link href="/student-dashboard" style={backBtn}>
              <ArrowLeft size={16} /> Back to Dashboard
            </Link>
          </div>

          {/* Live Exam Countdown Strip */}
          {nextPaper && daysUntilNext !== null && (
            <div style={countdownBanner}>
              <Clock size={18} color="#9f782d" />
              <span>
                <strong>Next Upcoming Paper:</strong> {nextPaper.subject_name} on{" "}
                <strong>{nextPaper.exam_date}</strong> ({nextPaper.start_time}) —{" "}
                <span style={countdownPill}>
                  {daysUntilNext === 0 ? "Today!" : `${daysUntilNext} day(s) left`}
                </span>
              </span>
            </div>
          )}
        </header>

        {/* Exam Selector + Tabs + Print Action */}
        <section style={cardStyle}>
          <div
            className="no-print"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              flexWrap: "wrap",
              gap: 14,
              marginBottom: 20,
            }}
          >
            <div style={{ minWidth: 260, flex: 1, maxWidth: 380 }}>
              <label style={labelStyle}>
                Select Examination Term
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  style={inputStyle}
                >
                  {examinations.length === 0 && <option value="">No examinations available</option>}
                  {examinations.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.academic_year})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setActiveTab("datesheet")}
                style={activeTab === "datesheet" ? goldPrimaryBtn : backBtn}
              >
                <Calendar size={16} /> Class Date Sheet
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("reportcard")}
                style={activeTab === "reportcard" ? goldPrimaryBtn : backBtn}
              >
                <Award size={16} /> Official Report Card
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                style={goldOutlineBtn}
              >
                <Printer size={16} />
                {activeTab === "datesheet" ? "Print Date Sheet" : "Print Report Card"}
              </button>
            </div>
          </div>

          {loading ? (
            <p style={{ color: "#6d5c46" }}>Loading examination records...</p>
          ) : (
            <div id="student-printable-area" style={printableSheetBox}>
              {/* Official Letterhead */}
              <div style={sheetLetterhead}>
                <div style={{ fontSize: 11, letterSpacing: 2.5, color: "#9c752b", fontWeight: 700 }}>
                  ZAMORA INSTITUTE OF EXCELLENCE
                </div>
                <h2 style={{ margin: "6px 0 4px", fontSize: 22, color: "#2b2115" }}>
                  {activeTab === "datesheet"
                    ? `${selectedExam?.name || "EXAMINATION"} — OFFICIAL DATE SHEET`
                    : `${selectedExam?.name || "EXAMINATION"} — OFFICIAL REPORT CARD`}
                </h2>
                <div style={{ display: "flex", justifyContent: "center", gap: 22, flexWrap: "wrap", fontSize: 13, color: "#5c4d3c", marginTop: 6 }}>
                  <span><strong>Student:</strong> {studentName}</span>
                  <span><strong>Roll No:</strong> {rollNumber}</span>
                  <span><strong>Class:</strong> {className}</span>
                  <span><strong>Session:</strong> {selectedExam?.academic_year || "2026-2027"}</span>
                </div>
              </div>

              {activeTab === "datesheet" ? (
                examDateSheet.length === 0 ? (
                  <p style={{ textAlign: "center", padding: 24, color: "#7c6b56" }}>
                    The date sheet for this examination has not been published for your class yet.
                  </p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={tableStyle}>
                      <thead>
                        <tr style={{ background: "#f7f2e7" }}>
                          <th style={thStyle}>Date</th>
                          <th style={thStyle}>Day</th>
                          <th style={thStyle}>Subject</th>
                          <th style={thStyle}>Timing</th>
                          <th style={thStyle}>Room / Hall</th>
                          <th style={thStyle}>Max Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {examDateSheet.map((paper) => (
                          <tr key={paper.id}>
                            <td style={tdStyle}><strong>{paper.exam_date}</strong></td>
                            <td style={tdStyle}>{getDayName(paper.exam_date)}</td>
                            <td style={tdStyle}><span style={subjectPill}>{paper.subject_name}</span></td>
                            <td style={tdStyle}>{paper.start_time} – {paper.end_time}</td>
                            <td style={tdStyle}>{paper.room_no}</td>
                            <td style={tdStyle}>{paper.total_marks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : examReportRows.length === 0 ? (
                <p style={{ textAlign: "center", padding: 24, color: "#7c6b56" }}>
                  No marks have been published for this examination yet.
                </p>
              ) : (
                <>
                  <div style={{ overflowX: "auto" }}>
                    <table style={tableStyle}>
                      <thead>
                        <tr style={{ background: "#f7f2e7" }}>
                          <th style={thStyle}>Subject</th>
                          <th style={thStyle}>Max Marks</th>
                          <th style={thStyle}>Marks Obtained</th>
                          <th style={thStyle}>Percentage</th>
                          <th style={thStyle}>Grade</th>
                          <th style={thStyle}>Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {examReportRows.map((row) => {
                          const pct = row.total_marks > 0 ? (row.obtained_marks / row.total_marks) * 100 : 0;
                          const grade = computeGrade(pct);
                          return (
                            <tr key={row.id}>
                              <td style={tdStyle}><strong>{row.subject_name}</strong></td>
                              <td style={tdStyle}>{row.total_marks}</td>
                              <td style={tdStyle}><strong>{row.obtained_marks}</strong></td>
                              <td style={tdStyle}>{pct.toFixed(1)}%</td>
                              <td style={tdStyle}><span style={subjectPill}>{grade}</span></td>
                              <td style={tdStyle}>{row.remarks || (grade === "F" ? "Needs Improvement" : "Pass")}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary Footer */}
                  <div style={reportSummaryStrip}>
                    <div><strong>Total Marks:</strong> {totalObtained} / {totalMax}</div>
                    <div><strong>Overall Percentage:</strong> {overallPercent.toFixed(2)}%</div>
                    <div><strong>Final Grade:</strong> {computeGrade(overallPercent)}</div>
                    <div>
                      <strong>Result Status:</strong>{" "}
                      <span style={{ color: overallPercent >= 50 ? "#1f6b43" : "#a82828", fontWeight: 800 }}>
                        {overallPercent >= 50 ? "PASSED" : "FAILED"}
                      </span>
                    </div>
                  </div>
                </>
              )}

              <div style={sheetFooter}>
                <div>Generated electronically via ZAMORA Academic Management System.</div>
                <div style={{ textAlign: "right", minWidth: 180 }}>
                  <div style={{ borderTop: "1px solid #8a7356", paddingTop: 4, marginTop: 22, fontSize: 12, fontWeight: 600 }}>
                    Controller of Examinations
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const pageShell: React.CSSProperties = {
  minHeight: "100vh",
  background: "linear-gradient(180deg, #faf8f3 0%, #f3ede0 100%)",
  color: "#2b2115",
  padding: "28px 18px 60px",
  fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

const containerStyle: React.CSSProperties = {
  maxWidth: 1100,
  margin: "0 auto",
  display: "grid",
  gap: 20,
};

const headerCard: React.CSSProperties = {
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: 24,
  boxShadow: "0 10px 30px rgba(84, 63, 30, 0.06)",
};

const eyebrowBadge: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 12px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#8f6922",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 1.1,
  marginBottom: 8,
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 26,
  fontWeight: 800,
  color: "#2b2115",
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: "#6d5c46",
  fontSize: 14,
};

const countdownBanner: React.CSSProperties = {
  marginTop: 16,
  padding: "12px 16px",
  borderRadius: 12,
  background: "#fbf5e6",
  border: "1px solid #e3cfa3",
  display: "flex",
  alignItems: "center",
  gap: 10,
  fontSize: 13.5,
  color: "#4a3b28",
};

const countdownPill: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 10px",
  borderRadius: 999,
  background: "#9f782d",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 12,
};

const cardStyle: React.CSSProperties = {
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: 24,
  boxShadow: "0 8px 24px rgba(84, 63, 30, 0.05)",
};

const printableSheetBox: React.CSSProperties = {
  background: "#ffffff",
  border: "1.5px solid #d9c59a",
  borderRadius: 14,
  padding: 22,
};

const sheetLetterhead: React.CSSProperties = {
  textAlign: "center",
  borderBottom: "2px solid #e6d7b8",
  paddingBottom: 14,
  marginBottom: 16,
};

const reportSummaryStrip: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 14,
  marginTop: 16,
  padding: "14px 16px",
  borderRadius: 10,
  background: "#faf6ed",
  border: "1px solid #e4d5b7",
  fontSize: 14,
};

const sheetFooter: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  flexWrap: "wrap",
  gap: 16,
  marginTop: 22,
  paddingTop: 14,
  borderTop: "1px solid #ede2cc",
  fontSize: 12.5,
  color: "#5c4d3c",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 12.5,
  fontWeight: 600,
  color: "#4a3b28",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  marginTop: 5,
  border: "1px solid #dccfb8",
  borderRadius: 10,
  background: "#ffffff",
  color: "#2b2115",
  fontSize: 14,
  minHeight: 42,
};

const goldPrimaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "10px 16px",
  borderRadius: 10,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13.5,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const goldOutlineBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "10px 15px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 13.5,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const backBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "10px 15px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  fontWeight: 600,
  fontSize: 13.5,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 560,
};

const thStyle: React.CSSProperties = {
  padding: "11px 12px",
  textAlign: "left",
  fontSize: 12.5,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
};

const tdStyle: React.CSSProperties = {
  padding: "11px 12px",
  fontSize: 13.5,
  color: "#2b2115",
  borderBottom: "1px solid #f0e8d8",
};

const subjectPill: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#735318",
  fontWeight: 700,
  fontSize: 12.5,
};
