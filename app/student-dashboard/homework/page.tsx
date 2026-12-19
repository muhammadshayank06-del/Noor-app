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
  Send,
  FileText,
  ExternalLink,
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
  file_url: string | null;
  status: "submitted" | "late" | "reviewed" | "returned";
  feedback: string | null;
  marks: number | null;
};

type HomeworkItem = {
  homework: Homework;
  submission: Submission | null;
};

type Draft = {
  text: string;
  fileUrl: string;
};

export default function StudentHomeworkPage() {
  const router = useRouter();

  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [submittingId, setSubmittingId] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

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

      const { data: profile, error: profileError } =
        await supabase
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

      const { data: student, error: studentError } =
        await supabase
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

      setStudentId(student.id);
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
            "id, homework_id, student_id, submission_text, file_url, status, feedback, marks"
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
            (submission) =>
              submission.homework_id === homework.id
          ) || null,
      }));

      if (active) {
        setItems(combined);

        const initialDrafts: Record<string, Draft> = {};

        combined.forEach((item) => {
          initialDrafts[item.homework.id] = {
            text: item.submission?.submission_text || "",
            fileUrl: item.submission?.file_url || "",
          };
        });

        setDrafts(initialDrafts);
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
          label: "Returned - Resubmission Required",
        };
      default:
        return {
          background: "#f1f5f9",
          color: "#475569",
          label: "Not Submitted",
        };
    }
  }

  function updateDraft(
    homeworkId: string,
    field: keyof Draft,
    value: string
  ) {
    setDrafts((current) => ({
      ...current,
      [homeworkId]: {
        text: current[homeworkId]?.text || "",
        fileUrl: current[homeworkId]?.fileUrl || "",
        [field]: value,
      },
    }));
  }

  async function handleSubmit(item: HomeworkItem) {
    if (!supabase || !studentId) return;

    const homework = item.homework;
    const draft = drafts[homework.id];

    if (!draft?.text.trim() && !draft?.fileUrl.trim()) {
      setNotice("Please write your answer or provide an attachment link.");
      return;
    }

    if (draft.fileUrl.trim()) {
      try {
        new URL(draft.fileUrl.trim());
      } catch {
        setNotice("Please enter a valid attachment URL.");
        return;
      }
    }

    setNotice("");
    setSuccessMessage("");
    setSubmittingId(homework.id);

    const today = new Date().toISOString().slice(0, 10);

    const status =
      homework.due_date && today > homework.due_date
        ? "late"
        : "submitted";

    const submissionValues = {
      submission_text: draft.text.trim() || null,
      file_url: draft.fileUrl.trim() || null,
      status,
      submitted_at: new Date().toISOString(),
    };

    let error: { message: string } | null = null;
    let savedSubmission: Submission | null = null;

    if (item.submission) {
      const result = await supabase
        .from("homework_submissions")
        .update(submissionValues)
        .eq("id", item.submission.id)
        .select(
          "id, homework_id, student_id, submission_text, file_url, status, feedback, marks"
        )
        .single();

      error = result.error;
      savedSubmission = result.data as Submission | null;
    } else {
      const result = await supabase
        .from("homework_submissions")
        .insert({
          ...submissionValues,
          homework_id: homework.id,
          student_id: studentId,
        })
        .select(
          "id, homework_id, student_id, submission_text, file_url, status, feedback, marks"
        )
        .single();

      error = result.error;
      savedSubmission = result.data as Submission | null;
    }

    setSubmittingId("");

    if (error || !savedSubmission) {
      setNotice(
        error?.message ||
          "Your submission could not be saved. Please try again."
      );
      return;
    }

    setItems((current) =>
      current.map((existing) =>
        existing.homework.id === homework.id
          ? {
              ...existing,
              submission: savedSubmission,
            }
          : existing
      )
    );

    setSuccessMessage(
      status === "late"
        ? "Your work was submitted. It has been recorded as a late submission."
        : "Your assignment was submitted successfully."
    );
  }

  const submittedCount = items.filter(
    (item) => getStatus(item) !== "not_submitted"
  ).length;

  const reviewedCount = items.filter(
    (item) => getStatus(item) === "reviewed"
  ).length;

  const pendingCount = items.filter(
    (item) =>
      getStatus(item) === "not_submitted" ||
      getStatus(item) === "returned"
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
              Welcome, {studentName}. View and submit your assignments.
            </p>
          </div>
        </header>

        {notice && (
          <div style={noticeStyle}>
            <AlertCircle size={19} />
            <span>{notice}</span>
          </div>
        )}

        {successMessage && (
          <div style={successStyle}>
            <CheckCircle2 size={19} />
            <span>{successMessage}</span>
          </div>
        )}

        <section style={statsGridStyle}>
          <div style={statCardStyle}>
            <BookOpen size={23} color="#5267c9" />
            <p style={statLabelStyle}>Total Assignments</p>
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

          <div style={statCardStyle}>
            <Clock size={23} color="#d97706" />
            <p style={statLabelStyle}>Pending / Returned</p>
            <h2 style={statNumberStyle}>{pendingCount}</h2>
          </div>
        </section>

        <section style={sectionStyle}>
          <div style={sectionHeaderStyle}>
            <div>
              <h2 style={sectionTitleStyle}>Assigned Homework</h2>
              <p style={sectionSubtitleStyle}>
                Read the instructions and submit your work before the due date.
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
                const draft = drafts[item.homework.id] || {
                  text: "",
                  fileUrl: "",
                };

                const canSubmit =
                  !item.submission ||
                  item.submission.status === "returned";

                return (
                  <article
                    key={item.homework.id}
                    style={homeworkCardStyle}
                  >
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
                      {item.homework.subject || "General"}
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
                        <strong>Your Submitted Answer</strong>
                        <p style={preserveTextStyle}>
                          {item.submission.submission_text}
                        </p>
                      </div>
                    )}

                    {item.submission?.file_url && (
                      <a
                        href={item.submission.file_url}
                        target="_blank"
                        rel="noreferrer"
                        style={attachmentLinkStyle}
                      >
                        <FileText size={17} />
                        View Submitted Attachment
                        <ExternalLink size={14} />
                      </a>
                    )}

                    {item.submission?.feedback && (
                      <div style={feedbackBoxStyle}>
                        <div style={feedbackHeadingStyle}>
                          <MessageSquare size={17} />
                          Teacher Feedback
                        </div>
                        <p style={preserveTextStyle}>
                          {item.submission.feedback}
                        </p>
                      </div>
                    )}

                    {item.submission?.marks !== null &&
                      item.submission?.marks !== undefined && (
                        <div style={marksBoxStyle}>
                          <Award size={18} />
                          <span>
                            Marks:{" "}
                            <strong>{item.submission.marks}</strong>
                          </span>
                        </div>
                      )}

                    {canSubmit ? (
                      <div style={submissionFormStyle}>
                        <h4 style={formTitleStyle}>
                          {item.submission
                            ? "Resubmit Your Work"
                            : "Submit Your Work"}
                        </h4>

                        <label style={fieldLabelStyle}>
                          Your Answer / Work
                        </label>

                        <textarea
                          value={draft.text}
                          onChange={(event) =>
                            updateDraft(
                              item.homework.id,
                              "text",
                              event.target.value
                            )
                          }
                          placeholder="Write your assignment answer here..."
                          rows={5}
                          style={textareaStyle}
                        />

                        <label style={fieldLabelStyle}>
                          Attachment Link (Optional)
                        </label>

                        <input
                          type="url"
                          value={draft.fileUrl}
                          onChange={(event) =>
                            updateDraft(
                              item.homework.id,
                              "fileUrl",
                              event.target.value
                            )
                          }
                          placeholder="https://example.com/your-file"
                          style={inputStyle}
                        />

                        <p style={helperTextStyle}>
                          You can paste a shareable link to your document
                          or file here.
                        </p>

                        <button
                          type="button"
                          onClick={() => void handleSubmit(item)}
                          disabled={
                            submittingId === item.homework.id
                          }
                          style={{
                            ...submitButtonStyle,
                            opacity:
                              submittingId === item.homework.id
                                ? 0.65
                                : 1,
                          }}
                        >
                          {submittingId === item.homework.id ? (
                            <>
                              <Loader2
                                size={17}
                                className="homework-spin"
                              />
                              Submitting...
                            </>
                          ) : (
                            <>
                              <Send size={17} />
                              {item.submission
                                ? "Resubmit Assignment"
                                : "Submit Assignment"}
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div style={lockedMessageStyle}>
                        <CheckCircle2 size={18} />
                        {item.submission?.status === "reviewed"
                          ? "Your assignment has been reviewed."
                          : "Your assignment has been submitted and is awaiting teacher review."}
                      </div>
                    )}

                    <div style={footerStyle}>
                      <Clock size={15} />
                      <span>
                        Assigned:{" "}
                        {formatDate(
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

      <style jsx>{`
        .homework-spin {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        button:hover {
          filter: brightness(0.96);
        }

        textarea:focus,
        input:focus {
          outline: 2px solid #a5b4fc;
          border-color: #6366f1;
        }
      `}</style>
    </main>
  );
}

const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background:
    "linear-gradient(135deg, #f1f5ff 0%, #f8faff 50%, #effaf7 100%)",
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
  padding: 22,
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

const preserveTextStyle: React.CSSProperties = {
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
  lineHeight: 1.6,
};

const attachmentLinkStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  color: "#4f46e5",
  fontWeight: 700,
  fontSize: 13,
  marginTop: 12,
  textDecoration: "none",
  overflowWrap: "anywhere",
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

const submissionFormStyle: React.CSSProperties = {
  background: "#f8faff",
  border: "1px solid #dbe4ff",
  borderRadius: 13,
  padding: 14,
  marginTop: 18,
};

const formTitleStyle: React.CSSProperties = {
  fontSize: 15,
  fontWeight: 800,
  margin: "0 0 15px",
  color: "#273b80",
};

const fieldLabelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  fontWeight: 800,
  color: "#475569",
  marginBottom: 7,
};

const textareaStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  minHeight: 115,
  resize: "vertical",
  border: "1px solid #cbd5e1",
  borderRadius: 9,
  padding: 11,
  fontSize: 13,
  fontFamily: "inherit",
  lineHeight: 1.6,
  color: "#1e293b",
  background: "#ffffff",
  marginBottom: 14,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid #cbd5e1",
  borderRadius: 9,
  padding: 11,
  fontSize: 13,
  color: "#1e293b",
  background: "#ffffff",
};

const helperTextStyle: React.CSSProperties = {
  color: "#64748b",
  fontSize: 11,
  lineHeight: 1.5,
  margin: "7px 0 13px",
};

const submitButtonStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  gap: 8,
  width: "100%",
  border: "none",
  borderRadius: 9,
  padding: "12px 15px",
  background: "linear-gradient(135deg, #5267c9, #394da9)",
  color: "#ffffff",
  fontSize: 13,
  fontWeight: 800,
  cursor: "pointer",
};

const lockedMessageStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  background: "#f0fdf4",
  color: "#166534",
  border: "1px solid #bbf7d0",
  borderRadius: 10,
  padding: 12,
  marginTop: 17,
  fontSize: 12,
  fontWeight: 700,
  lineHeight: 1.5,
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
  overflowWrap: "anywhere",
};

const successStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  background: "#f0fdf4",
  border: "1px solid #bbf7d0",
  color: "#166534",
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
