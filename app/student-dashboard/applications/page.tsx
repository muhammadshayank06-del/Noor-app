"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import {
  ArrowLeft,
  FileCheck2,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  GraduationCap,
  Sparkles,
  MessageSquareQuote,
} from "lucide-react";

type ApplicationRecord = {
  id: string;
  application_type: string;
  subject: string;
  message: string;
  status: "Pending" | "Approved" | "Rejected";
  admin_remarks: string | null;
  created_at: string;
};

type StudentProfile = {
  id: string;
  institution_id: string;
  full_name: string;
  class_id: string | null;
  class_name: string | null;
  roll_number: string | null;
};

const ZAMORA_STUDENT_APPS_CSS = `
  .zamora-apps-page {
    min-height: 100vh;
    width: 100%;
    background: #f8f5ee;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding: 20px 16px 48px;
  }

  .zamora-apps-page *,
  .zamora-apps-page *::before,
  .zamora-apps-page *::after {
    box-sizing: border-box;
  }

  .zamora-apps-container {
    max-width: 1120px;
    margin: 0 auto;
  }

  .zamora-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 20px;
  }

  .zamora-back-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 15px;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: #fffdf8;
    color: #454258;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zamora-back-btn:hover {
    background: #faf3e4;
    border-color: #c5a05d;
  }

  .zamora-student-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 14px;
    border: 1px solid #e6dccb;
    border-radius: 999px;
    background: #ffffff;
    color: #5c576b;
    font-size: 12.5px;
    font-weight: 700;
  }

  .zamora-hero {
    position: relative;
    overflow: hidden;
    padding: 26px 24px;
    margin-bottom: 22px;
    border: 1px solid #dfc99f;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 15%, #f0deb8 0%, transparent 48%),
      radial-gradient(ellipse at 10% 95%, #ebe8f4 0%, transparent 48%),
      linear-gradient(125deg, #fffdf8 0%, #f6efe1 60%, #f4ede8 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 640px) {
    .zamora-hero {
      padding: 30px 34px;
    }
  }

  .zamora-eyebrow {
    margin: 0 0 6px;
    color: #92713f;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zamora-hero h1 {
    margin: 0 0 6px;
    color: #3d3a4f;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  @media (min-width: 640px) {
    .zamora-hero h1 {
      font-size: 28px;
    }
  }

  .zamora-hero p {
    margin: 0;
    color: #7d798a;
    font-size: 13.5px;
    max-width: 620px;
  }

  .zamora-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 20px;
  }

  @media (min-width: 960px) {
    .zamora-grid {
      grid-template-columns: 1.05fr 1.25fr;
      align-items: start;
    }
  }

  .zamora-panel {
    padding: 22px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 8px 24px rgba(89, 72, 39, 0.06);
  }

  .zamora-panel-head {
    margin-bottom: 18px;
  }

  .zamora-panel-head h2 {
    margin: 0;
    color: #454258;
    font-size: 18px;
    font-weight: 800;
  }

  .zamora-panel-head p {
    margin: 4px 0 0;
    color: #85899b;
    font-size: 12.5px;
  }

  .zamora-field {
    margin-bottom: 15px;
  }

  .zamora-field label {
    display: block;
    margin-bottom: 6px;
    color: #454258;
    font-size: 12.5px;
    font-weight: 700;
  }

  .zamora-select,
  .zamora-input,
  .zamora-textarea {
    width: 100%;
    padding: 11px 13px;
    border: 1px solid #dfd3be;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-size: 13.5px;
    font-family: inherit;
    outline: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }

  .zamora-select:focus,
  .zamora-input:focus,
  .zamora-textarea:focus {
    border-color: #b99250;
    box-shadow: 0 0 0 3px rgba(185, 146, 80, 0.14);
  }

  .zamora-textarea {
    min-height: 120px;
    resize: vertical;
  }

  .zamora-submit-btn {
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 18px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 5px 14px rgba(167, 134, 75, 0.24);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  .zamora-submit-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 7px 18px rgba(167, 134, 75, 0.34);
  }

  .zamora-submit-btn:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }

  .zamora-alert {
    padding: 11px 14px;
    margin-bottom: 15px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 600;
  }

  .zamora-alert.success {
    border: 1px solid #b7decb;
    background: #eaf7f0;
    color: #256b52;
  }

  .zamora-alert.error {
    border: 1px solid #ecc2ce;
    background: #fdf0f4;
    color: #a63a56;
  }

  .zamora-app-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .zamora-app-card {
    padding: 16px;
    border: 1px solid #e8dfd0;
    border-radius: 15px;
    background: #ffffff;
  }

  .zamora-app-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 8px;
  }

  .zamora-type-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: #faf3e4;
    color: #7c5e2c;
    font-size: 11px;
    font-weight: 800;
  }

  .zamora-status {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 800;
    flex-shrink: 0;
  }

  .zamora-status.Pending {
    background: #f8ecd1;
    color: #8f6d34;
  }

  .zamora-status.Approved {
    background: #dff0e7;
    color: #276e56;
  }

  .zamora-status.Rejected {
    background: #f8e4ea;
    color: #be4b68;
  }

  .zamora-app-title {
    margin: 6px 0 4px;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
  }

  .zamora-app-body {
    margin: 0 0 10px;
    color: #5c576b;
    font-size: 13px;
    line-height: 1.5;
    white-space: pre-wrap;
  }

  .zamora-app-date {
    color: #9b97a6;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zamora-remarks-box {
    margin-top: 12px;
    padding: 11px 13px;
    border-left: 3px solid #b99250;
    border-radius: 0 11px 11px 0;
    background: #faf5ea;
  }

  .zamora-remarks-box b {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #6b4f26;
    font-size: 11.5px;
    font-weight: 800;
    margin-bottom: 3px;
  }

  .zamora-remarks-box p {
    margin: 0;
    color: #454258;
    font-size: 12.5px;
    line-height: 1.45;
  }

  .zamora-empty {
    padding: 32px 16px;
    text-align: center;
    color: #85899b;
    font-size: 13.5px;
  }
`;

const APPLICATION_TYPES = [
  "Sick Leave Application",
  "Urgent Piece of Work Leave",
  "Fee Concession / Installment Request",
  "Bonafide / Character Certificate",
  "Subject or Section Change Request",
  "General Administrative Request",
];

export default function StudentApplicationsPage() {
  const router = useRouter();

  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [applicationType, setApplicationType] = useState(APPLICATION_TYPES[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function init() {
      if (!supabase) {
        router.replace("/login");
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError || profile?.role !== "student") {
        router.replace("/login");
        return;
      }

      let studentQuery = supabase
        .from("students")
        .select("id, institution_id, full_name, class_id, class_name, roll_number")
        .eq("profile_id", user.id);

      if (profile.institution_id) {
        studentQuery = studentQuery.eq("institution_id", profile.institution_id);
      }

      const { data: studentRow, error: studentError } =
        await studentQuery.maybeSingle();

      if (!active) return;

      if (studentError || !studentRow) {
        setFeedback({
          type: "error",
          text: "Could not locate your student profile. Please contact your institution administrator.",
        });
        setLoading(false);
        return;
      }

      const activeInstitutionId =
        studentRow.institution_id || profile.institution_id || "";

      if (!activeInstitutionId) {
        setFeedback({
          type: "error",
          text: "Your student profile is not linked to an institution. Please contact your administrator.",
        });
        setLoading(false);
        return;
      }

      const { data: inst } = await supabase
        .from("institutions")
        .select("name")
        .eq("id", activeInstitutionId)
        .maybeSingle();

      if (inst?.name && active) {
        setInstitutionName(inst.name);
      }

      let resolvedClassName = studentRow.class_name || null;
      if (!resolvedClassName && studentRow.class_id) {
        const { data: cls } = await supabase
          .from("classes")
          .select("name, section")
          .eq("id", studentRow.class_id)
          .eq("institution_id", activeInstitutionId)
          .maybeSingle();

        if (cls?.name) {
          resolvedClassName = cls.section
            ? `${cls.name} (${cls.section})`
            : cls.name;
        }
      }

      if (!active) return;

      setStudent({
        id: studentRow.id,
        institution_id: activeInstitutionId,
        full_name: studentRow.full_name,
        class_id: studentRow.class_id ?? null,
        class_name: resolvedClassName,
        roll_number: studentRow.roll_number ?? null,
      });

      const { data: appsData, error: appsError } = await supabase
        .from("student_applications")
        .select(
          "id, application_type, subject, message, status, admin_remarks, created_at"
        )
        .eq("institution_id", activeInstitutionId)
        .eq("student_id", studentRow.id)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (!appsError && appsData) {
        setApplications(appsData as ApplicationRecord[]);
      }

      setLoading(false);
    }

    init();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!student || !supabase || !student.institution_id) return;

    if (!subject.trim() || !message.trim()) {
      setFeedback({
        type: "error",
        text: "Please enter both a subject and detailed message for your application.",
      });
      return;
    }

    setSubmitting(true);

    const { data, error } = await supabase
      .from("student_applications")
      .insert({
        institution_id: student.institution_id,
        student_id: student.id,
        student_name: student.full_name,
        class_name: student.class_name || null,
        application_type: applicationType,
        subject: subject.trim(),
        message: message.trim(),
        status: "Pending",
      })
      .select(
        "id, application_type, subject, message, status, admin_remarks, created_at"
      )
      .single();

    setSubmitting(false);

    if (error) {
      setFeedback({
        type: "error",
        text: error.message || "Failed to submit application.",
      });
      return;
    }

    if (data) {
      setApplications((prev) => [data as ApplicationRecord, ...prev]);
    }

    setSubject("");
    setMessage("");
    setFeedback({
      type: "success",
      text: `Your application has been submitted to the ${institutionName} Administration desk.`,
    });
  }

  return (
    <main className="zamora-apps-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_APPS_CSS }} />

      <div className="zamora-apps-container">
        <div className="zamora-topbar">
          <button
            className="zamora-back-btn"
            onClick={() => router.push("/student-dashboard")}
          >
            <ArrowLeft size={16} /> Back to Student Portal
          </button>

          {student && (
            <div className="zamora-student-pill">
              <GraduationCap size={16} />
              <span>
                {student.full_name}
                {student.class_name ? ` · ${student.class_name}` : ""}
              </span>
            </div>
          )}
        </div>

        <section className="zamora-hero">
          <p className="zamora-eyebrow">{institutionName} STUDENT DESK</p>
          <h1>Applications to Administration</h1>
          <p>
            Submit leave requests, certificate applications, or administrative
            inquiries directly to the Principal &amp; Admin office and track
            real-time decisions.
          </p>
        </section>

        <div className="zamora-grid">
          <section className="zamora-panel">
            <div className="zamora-panel-head">
              <h2>New Application</h2>
              <p>Complete the form below to send a formal request</p>
            </div>

            {feedback && (
              <div className={`zamora-alert ${feedback.type}`}>
                {feedback.text}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="zamora-field">
                <label htmlFor="app-type">Application Category</label>
                <select
                  id="app-type"
                  className="zamora-select"
                  value={applicationType}
                  onChange={(e) => setApplicationType(e.target.value)}
                >
                  {APPLICATION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="zamora-field">
                <label htmlFor="app-subject">Subject</label>
                <input
                  id="app-subject"
                  className="zamora-input"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Application for 2 days sick leave"
                  required
                />
              </div>

              <div className="zamora-field">
                <label htmlFor="app-message">Application Details</label>
                <textarea
                  id="app-message"
                  className="zamora-textarea"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Respected Principal, I kindly request..."
                  required
                />
              </div>

              <button
                type="submit"
                className="zamora-submit-btn"
                disabled={submitting || loading || !student}
              >
                <Send size={16} />
                {submitting ? "Submitting..." : "Submit Application"}
              </button>
            </form>
          </section>

          <section className="zamora-panel">
            <div className="zamora-panel-head">
              <h2>Submission History</h2>
              <p>Track approval status and remarks from Administration</p>
            </div>

            {loading ? (
              <p className="zamora-empty">Loading your applications...</p>
            ) : applications.length === 0 ? (
              <div className="zamora-empty">
                <FileCheck2
                  size={34}
                  style={{ margin: "0 auto 10px", color: "#b99250" }}
                />
                <p>You have not submitted any applications yet.</p>
              </div>
            ) : (
              <div className="zamora-app-list">
                {applications.map((app) => (
                  <article className="zamora-app-card" key={app.id}>
                    <div className="zamora-app-top">
                      <span className="zamora-type-badge">
                        <Sparkles size={11} /> {app.application_type}
                      </span>

                      <span className={`zamora-status ${app.status}`}>
                        {app.status === "Approved" ? (
                          <CheckCircle2 size={13} />
                        ) : app.status === "Rejected" ? (
                          <XCircle size={13} />
                        ) : (
                          <Clock size={13} />
                        )}
                        {app.status}
                      </span>
                    </div>

                    <h3 className="zamora-app-title">{app.subject}</h3>
                    <p className="zamora-app-body">{app.message}</p>

                    <div className="zamora-app-date">
                      Submitted on{" "}
                      {new Date(app.created_at).toLocaleString("en-PK", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </div>

                    {app.admin_remarks && (
                      <div className="zamora-remarks-box">
                        <b>
                          <MessageSquareQuote size={13} /> Administration
                          Remarks
                        </b>
                        <p>{app.admin_remarks}</p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
