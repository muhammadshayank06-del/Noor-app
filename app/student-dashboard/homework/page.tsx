"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  Award,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

type Homework = {
  id: string;
  title: string;
  description: string | null;
  subject: string;
  due_date: string | null;
  created_at: string;
};

type Submission = {
  id: string;
  homework_id: string;
  student_id: string;
  submission_text: string | null;
  status: "submitted" | "late" | "reviewed" | "returned";
  feedback: string | null;
  marks: number | null;
};

type HomeworkItem = {
  homework: Homework;
  submission: Submission | null;
};

export default function StudentHomeworkPage() {
  const router = useRouter();

  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [studentName, setStudentName] = useState("");

  useEffect(() => {
    let active = true;

    async function loadHomework() {
      if (!supabase) {
        if (active) {
          setNotice("Supabase is not configured.");
          setLoading(false);
        }
        return;
      }

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        profile.role !== "student"
      ) {
        router.replace("/login");
        return;
      }

      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("id, full_name, class_id")
        .eq("profile_id", authData.user.id)
        .maybeSingle();

      if (studentError || !student) {
        if (active) {
          setNotice(
            studentError?.message ||
              "Your student profile could not be found."
          );
          setLoading(false);
        }
        return;
      }

      if (!active) return;

      setStudentName(student.full_name || "Student");

      if (!student.class_id) {
        setNotice("You are not assigned to a class yet.");
        setLoading(false);
        return;
      }

      const { data: homeworkData, error: homeworkError } =
        await supabase
          .from("homework")
          .select(
            "id, title, description, subject, due_date, created_at"
          )
          .eq("class_id", student.class_id)
          .order("created_at", { ascending: false });

      if (homeworkError) {
        if (active) {
          setNotice(homeworkError.message);
          setLoading(false);
        }
        return;
      }

      const homeworkList = (homeworkData || []) as Homework[];

      if (homeworkList.length === 0) {
        if (active) {
          setItems([]);
          setLoading(false);
        }
        return;
      }

      const { data: submissionData, error: submissionError } =
        await supabase
          .from("homework_submissions")
          .select(
            "id, homework_id, student_id, submission_text, status, feedback, marks"
          )
          .eq("student_id", student.id)
          .in(
            "homework_id",
            homeworkList.map((item) => item.id)
          );

      if (submissionError) {
        if (active) {
          setNotice(submissionError.message);
          setLoading(false);
        }
        return;
      }

      const submissionList = (submissionData || []) as Submission[];

      const combined = homeworkList.map((homework) => ({
        homework,
        submission:
          submissionList.find(
            (submission) => submission.homework_id === homework.id
          ) || null,
      }));

      if (active) {
        setItems(combined);
        setLoading(false);
      }
    }

    void loadHomework();

    return () => {
      active = false;
    };
  }, [router]);

  function formatDate(date: string | null) {
    if (!date) return "Not specified";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      undefined,
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  }

  function getStatus(item: HomeworkItem) {
    if (!item.submission) return "not_submitted";

    return item.submission.status;
  }

  function getStatusStyle(status: string) {
    switch (status) {
      case "submitted":
        return {
          background: "#e0f2fe",
          color: "#0369a1",
          label: "Submitted",
        };
      case "late":
        return {
          background: "#ffedd5",
          color: "#c2410c",
          label: "Late Submission",
        };
      case "reviewed":
        return {
          background: "#dcfce7",
          color: "#15803d",
          label: "Reviewed",
        };
      case "returned":
        return {
          background: "#fce7f3",
          color: "#be185d",
          label: "Returned",
        };
      default:
        return {
          background: "#f1f5f9",
          color: "#475569",
          label: "Not Submitted",
        };
    }
  }

  const submittedCount = items.filter(
    (item) => getStatus(item) !== "not_submitted"
  ).length;

  const reviewedCount = items.filter(
    (item) => getStatus(item) === "reviewed"
  ).length;

  if (loading) {
    return (
      <main style={pageStyle}>
        <div style={loadingStyle}>
          <Loader2 size={28} className="homework-spin" />
          <p>Loading your homework...</p>
        </div>

        <style jsx>{`
          .homework-spin {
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

  return (
    <main style={pageStyle}>
      <div style={containerStyle}>
        <Link href="/student-dashboard" style={backStyle}>
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <header style={headerStyle}>
          <div style={iconBoxStyle}>
            <BookOpen size={28} />
          </div>

          <div>
            <h1 style={titleStyle}>My Homework</h1>
            <p style={subtitleStyle}>
              Welcome, {studentName}. Here is your assigned homework.
            </p>
          </div>
        </header>

        {notice && (
          <div style={noticeStyle}>
            <AlertCircle size={19} />
            <span>{notice}</span>
          </div>
        )}

        <section style={statsGridStyle}>
          <div style={statCardStyle}>
            <BookOpen size={23} color="#5267c9" />
            <p style={statLabelStyle}>Total Homework</p>
            <h2 style={statNumberStyle}>{items.length}</h2>
          </div>

          <div style={statCardStyle}>
            <CheckCircle2 size={23} color="#15966b" />
            <p style={statLabelStyle}>Recorded Submissions</p>
            <h2 style={statNumberStyle}>{submittedCount}</h2>
          </div>

          <div style={statCardStyle}>
            <Award size={23} color="#a16bca" />
            <p style={statLabelStyle}>Reviewed</p>
            <h2 style={statNumberStyle}>{reviewedCount}</h2>
          </div>
        </section>

        <section style={sectionStyle}>
          <div style={sectionHeaderStyle}>
            <div>
              <h2 style={sectionTitleStyle}>Assigned Homework</h2>
              <p style={sectionSubtitleStyle}>
                Homework assigned to your class.
              </p>
            </div>

            <span style={countBadgeStyle}>
              {items.length} Assignments
            </span>
          </div>

          {items.length === 0 ? (
            <div style={emptyStyle}>
              <BookOpen size={42} color="#94a3b8" />
              <h3>No Homework Yet</h3>
              <p>
                Your teacher or administrator has not assigned
                any homework to your class.
              </p>
            </div>
          ) : (
            <div style={homeworkGridStyle}>
              {items.map((item) => {
                const status = getStatus(item);
                const statusInfo = getStatusStyle(status);

                return (
                  <article key={item.homework.id} style={homeworkCardStyle}>
                    <div style={cardTopStyle}>
                      <div style={subjectIconStyle}>
                        <BookOpen size={21} />
                      </div>

                      <span
                        style={{
                          ...statusBadgeStyle,
                          background: statusInfo.background,
                          color: statusInfo.color,
                        }}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    <p style={subjectStyle}>
                      {item.homework.subject}
                    </p>

                    <h3 style={homeworkTitleStyle}>
                      {item.homework.title}
                    </h3>

                    {item.homework.description && (
                      <p style={descriptionStyle}>
                        {item.homework.description}
                      </p>
                    )}

                    <div style={dateRowStyle}>
                      <CalendarDays size={17} />
                      <span>
                        Due: {formatDate(item.homework.due_date)}
                      </span>
                    </div>

                    {item.submission?.submission_text && (
                      <div style={detailBoxStyle}>
                        <strong>Your Submission</strong>
                        <p>{item.submission.submission_text}</p>
                      </div>
                    )}

                    {item.submission?.feedback && (
                      <div style={feedbackBoxStyle}>
                        <div style={feedbackHeadingStyle}>
                          <MessageSquare size={17} />
                          Teacher Feedback
                        </div>
                        <p>{item.submission.feedback}</p>
                      </div>
                    )}

                    {item.submission?.marks !== null &&
                      item.submission?.marks !== undefined && (
                        <div style={marksBoxStyle}>
                          <Award size={18} />
                          <span>
                            Marks: <strong>{item.submission.marks}</strong>
                          </span>
                        </div>
                      )}

                    <div style={footerStyle}>
                      <Clock size={15} />
                      <span>
                        Assigned: {formatDate(
                          item.homework.created_at?.slice(0, 10) || null
                        )}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer style={footerTextStyle}>
          © 2026 ZAMORA · School & College Management
        </footer>
      </div>
    </main>
  );
}

const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "linear-gradient(135deg, #f1f5ff 0%, #f8faff 50%, #effaf7 100%)",
  padding: "24px 16px",
  color: "#172554",
};

const containerStyle: React.CSSProperties = {
  maxWidth: 1100,
  margin: "0 auto",
};

const loadingStyle: React.CSSProperties = {
  minHeight: "70vh",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 12,
  color: "#5267c9",
};

const backStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  color: "#5267c9",
  textDecoration: "none",
  fontWeight: 700,
  marginBottom: 25,
};

const headerStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 16,
  marginBottom: 28,
  flexWrap: "wrap",
};

const iconBoxStyle: React.CSSProperties = {
  width: 60,
  height: 60,
  borderRadius: 18,
  background: "#e3eaff",
  color: "#5267c9",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const titleStyle: React.CSSProperties = {
  fontSize: "clamp(25px, 5vw, 34px)",
  fontWeight: 800,
  margin: 0,
};

const subtitleStyle: React.CSSProperties = {
  color: "#64748b",
  margin: "7px 0 0",
  fontSize: 14,
};

const statsGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  gap: 15,
  marginBottom: 28,
};

const statCardStyle: React.CSSProperties = {
  background: "white",
  border: "1px solid #e2e8f0",
  borderRadius: 17,
  padding: 19,
  boxShadow: "0 5px 20px rgba(30, 64, 175, 0.04)",
};

const statLabelStyle: React.CSSProperties = {
  color: "#64748b",
  fontSize: 13,
  margin: "10px 0 4px",
};

const statNumberStyle: React.CSSProperties = {
  fontSize: 29,
  fontWeight: 800,
  margin: 0,
  color: "#172554",
};

const sectionStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.9)",
  border: "1px solid #e2e8f0",
  borderRadius: 20,
  padding: "22px",
  boxShadow: "0 8px 28px rgba(30, 64, 175, 0.04)",
};

const sectionHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  flexWrap: "wrap",
  marginBottom: 20,
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: 21,
  fontWeight: 800,
  margin: 0,
};

const sectionSubtitleStyle: React.CSSProperties = {
  color: "#64748b",
  fontSize: 13,
  margin: "6px 0 0",
};

const countBadgeStyle: React.CSSProperties = {
  background: "#eef2ff",
  color: "#5267c9",
  padding: "8px 13px",
  borderRadius: 30,
  fontSize: 12,
  fontWeight: 700,
};

const homeworkGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
  gap: 17,
};

const homeworkCardStyle: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 16,
  padding: 18,
  background: "#ffffff",
  minWidth: 0,
  overflowWrap: "anywhere",
};

const cardTopStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 10,
  flexWrap: "wrap",
};

const subjectIconStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 12,
  background: "#eef2ff",
  color: "#5267c9",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const statusBadgeStyle: React.CSSProperties = {
  padding: "7px 10px",
  borderRadius: 30,
  fontSize: 11,
  fontWeight: 800,
};

const subjectStyle: React.CSSProperties = {
  color: "#5267c9",
  fontSize: 12,
  fontWeight: 800,
  margin: "17px 0 6px",
  textTransform: "uppercase",
};

const homeworkTitleStyle: React.CSSProperties = {
  fontSize: 19,
  fontWeight: 800,
  margin: "0 0 12px",
  color: "#172554",
};

const descriptionStyle: React.CSSProperties = {
  color: "#64748b",
  fontSize: 14,
  lineHeight: 1.7,
  whiteSpace: "pre-wrap",
  marginBottom: 17,
};

const dateRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  color: "#5267c9",
  fontSize: 13,
  fontWeight: 700,
  marginTop: 12,
};

const detailBoxStyle: React.CSSProperties = {
  background: "#f8fafc",
  borderRadius: 10,
  padding: 12,
  marginTop: 16,
  fontSize: 13,
  color: "#334155",
};

const feedbackBoxStyle: React.CSSProperties = {
  background: "#f0fdf4",
  border: "1px solid #bbf7d0",
  borderRadius: 10,
  padding: 12,
  marginTop: 13,
  fontSize: 13,
  color: "#166534",
};

const feedbackHeadingStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  fontWeight: 800,
};

const marksBoxStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  color: "#8056b5",
  background: "#f5f0ff",
  padding: 11,
  borderRadius: 10,
  marginTop: 13,
  fontSize: 13,
};

const footerStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  borderTop: "1px solid #e2e8f0",
  paddingTop: 13,
  marginTop: 17,
  color: "#94a3b8",
  fontSize: 11,
};

const emptyStyle: React.CSSProperties = {
  textAlign: "center",
  padding: "45px 15px",
  color: "#64748b",
};

const noticeStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  background: "#fff7ed",
  border: "1px solid #fed7aa",
  color: "#9a3412",
  padding: 14,
  borderRadius: 12,
  marginBottom: 20,
  fontSize: 13,
};

const footerTextStyle: React.CSSProperties = {
  textAlign: "center",
  color: "#94a3b8",
  fontSize: 12,
  marginTop: 30,
};
