"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  GraduationCap,
  FileText,
  Send,
  Loader2,
  Sparkles,
  CheckCircle2,
  Clock,
  XCircle,
  CalendarDays,
  AlertCircle,
  RefreshCw,
  MessageSquare,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type StudentProfile = {
  id: string;
  full_name: string;
  class_id: string | null;
};

type StudentApplication = {
  id: string;
  student_id: string;
  student_name: string;
  class_name: string | null;
  application_type: string;
  subject: string;
  message: string;
  status: "Pending" | "Approved" | "Rejected";
  admin_remarks: string | null;
  created_at: string;
};

const APPLICATION_TYPES = [
  "Leave Application",
  "Fee Concession / Installment",
  "Bonafide / Character Certificate",
  "Subject or Section Change",
  "Transfer / Leaving Certificate",
  "Other Request to Admin",
];

const ZAMORA_STUDENT_APPLICATIONS_CSS = `
  /* Suppress any global admin sidebar or "Back to Sidebar" bar on Student Portal */
  body:has(.zsap-shell) aside,
  body:has(.zsap-shell) [data-sidebar],
  body:has(.zsap-shell) .sidebar-back-bar,
  body:has(.zsap-shell) [aria-label*="sidebar" i],
  body:has(.zsap-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zsap-shell {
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

  .zsap-shell *,
  .zsap-shell *::before,
  .zsap-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zsap-shell {
      padding: 26px 24px 64px;
    }
  }

  .zsap-container {
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zsap-nav {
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

  .zsap-back-link {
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

  .zsap-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zsap-nav-right {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .zsap-refresh-btn {
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border: 1px solid #dfd2b8;
    border-radius: 10px;
    background: #ffffff;
    color: #6c5127;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zsap-refresh-btn:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zsap-refresh-btn:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .zsap-nav-brand {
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
  .zsap-hero {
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
    .zsap-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zsap-pill {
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

  .zsap-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zsap-hero-subtitle {
    max-width: 560px;
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zsap-hero-crest {
    display: none;
  }

  @media (min-width: 768px) {
    .zsap-hero-crest {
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

  /* 3-CARD KPI SUMMARY */
  .zsap-stats-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 22px;
  }

  @media (min-width: 640px) {
    .zsap-stats-grid {
      gap: 15px;
    }
  }

  .zsap-stat-card {
    position: relative;
    overflow: hidden;
    padding: 15px 14px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsap-stat-card {
      padding: 18px 20px;
    }
  }

  .zsap-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zsap-stat-card.gold::before {
    background: linear-gradient(90deg, #ebd094, #c2954b);
  }

  .zsap-stat-card.amber::before {
    background: linear-gradient(90deg, #f0c987, #c9862c);
  }

  .zsap-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .zsap-stat-label {
    display: block;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
  }

  .zsap-stat-val {
    display: block;
    margin-top: 5px;
    color: #363447;
    font-size: clamp(20px, 3vw, 25px);
    font-weight: 800;
  }

  /* MAIN 2-COLUMN WORKSPACE */
  .zsap-workspace {
    display: grid;
    grid-template-columns: 1fr;
    gap: 20px;
  }

  @media (min-width: 920px) {
    .zsap-workspace {
      grid-template-columns: 420px minmax(0, 1fr);
      align-items: start;
      gap: 22px;
    }
  }

  .zsap-panel {
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsap-panel {
      padding: 24px;
    }
  }

  .zsap-panel-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
  }

  .zsap-badge-icon {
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

  .zsap-panel-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18px;
    font-weight: 800;
  }

  .zsap-panel-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  /* FORM */
  .zsap-form {
    display: grid;
    gap: 14px;
  }

  .zsap-field label {
    display: block;
    margin-bottom: 6px;
    color: #525064;
    font-size: 12px;
    font-weight: 700;
  }

  .zsap-select,
  .zsap-input,
  .zsap-textarea {
    width: 100%;
    padding: 11px 13px;
    border: 1px solid #dfd2b8;
    border-radius: 11px;
    background: #fffdf9;
    color: #363447;
    font-family: inherit;
    font-size: 13.5px;
    outline: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }

  .zsap-textarea {
    min-height: 135px;
    resize: vertical;
    line-height: 1.65;
  }

  .zsap-select:focus,
  .zsap-input:focus,
  .zsap-textarea:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.15);
  }

  .zsap-applicant-chip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 13px;
    border: 1px solid #ebe2d0;
    border-radius: 11px;
    background: #faf6ed;
    font-size: 12px;
    color: #6b687c;
  }

  .zsap-applicant-chip strong {
    color: #363447;
  }

  .zsap-banner-success {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 12px 14px;
    border: 1px solid #bfe3d1;
    border-radius: 12px;
    background: #eefaf4;
    color: #216648;
    font-size: 12.5px;
    font-weight: 700;
  }

  .zsap-banner-error {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 12px 14px;
    border: 1px solid #f0c2cc;
    border-radius: 12px;
    background: #fff3f5;
    color: #a83850;
    font-size: 12.5px;
    font-weight: 700;
  }

  .zsap-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 45px;
    padding: 0 18px;
    border: 1px solid #b9985d;
    border-radius: 11px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(185, 146, 80, 0.22);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  .zsap-btn-gold:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 9px 20px rgba(185, 146, 80, 0.28);
  }

  .zsap-btn-gold:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  .zsap-btn-pearl {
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

  /* APPLICATION HISTORY CARDS */
  .zsap-app-list {
    display: grid;
    gap: 13px;
  }

  .zsap-app-card {
    padding: 18px;
    border: 1px solid #ebe2d0;
    border-radius: 15px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
  }

  .zsap-app-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;
  }

  .zsap-type-chip {
    padding: 4px 10px;
    border: 1px solid #e6d7b8;
    border-radius: 999px;
    background: #fcf4e3;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
  }

  .zsap-status-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
  }

  .zsap-status-badge.pending {
    border: 1px solid #efd5a1;
    background: #fff8eb;
    color: #9e6a1c;
  }

  .zsap-status-badge.approved {
    border: 1px solid #c5e6d5;
    background: #eefaf4;
    color: #236b4c;
  }

  .zsap-status-badge.rejected {
    border: 1px solid #f0c2cc;
    background: #fff3f5;
    color: #a83850;
  }

  .zsap-app-card h3 {
    margin: 0 0 7px;
    color: #363447;
    font-size: 16px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zsap-app-msg {
    margin: 0;
    color: #6b687c;
    font-size: 13px;
    line-height: 1.68;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .zsap-remarks-box {
    margin-top: 12px;
    padding: 11px 13px;
    border-left: 3px solid #c5a05d;
    border-radius: 0 10px 10px 0;
    background: #f8f2e4;
    color: #5b4827;
    font-size: 12.5px;
    line-height: 1.55;
  }

  .zsap-remarks-box strong {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-bottom: 3px;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .zsap-app-foot {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 13px;
    padding-top: 10px;
    border-top: 1px solid #ebe2d0;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  /* EMPTY & LOADING */
  .zsap-empty {
    padding: 40px 18px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zsap-empty h3 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 16px;
  }

  .zsap-empty p {
    max-width: 380px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  .zsap-state-screen {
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

  .zsap-error-card {
    width: 100%;
    max-width: 420px;
    padding: 30px 24px;
    border: 1px solid #e8dfd0;
    border-radius: 20px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 10px 28px rgba(96, 78, 44, 0.06);
  }

  .zsap-error-card h2 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 19px;
  }

  .zsap-error-card p {
    margin: 0 0 16px;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zsap-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsap-spin {
    animation: zsapSpin 1s linear infinite;
  }

  @keyframes zsapSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function StudentApplicationsPage() {
  const router = useRouter();

  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [className, setClassName] = useState("Not assigned");
  const [applications, setApplications] = useState<StudentApplication[]>([]);

  const [applicationType, setApplicationType] = useState(APPLICATION_TYPES[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  useEffect(() => {
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (
            bar &&
            !bar.closest(".zsap-shell") &&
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

  const loadApplicationsData = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }
        setPageError("");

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

        const { data: studentData, error: studentError } = await supabase
          .from("students")
          .select("id, full_name, class_id")
          .eq("profile_id", user.id)
          .maybeSingle();

        if (studentError) throw studentError;

        if (!studentData) {
          throw new Error("Your student profile could not be found.");
        }

        setStudent(studentData as StudentProfile);

        if (studentData.class_id) {
          const { data: classData } = await supabase
            .from("classes")
            .select("name, section")
            .eq("id", studentData.class_id)
            .maybeSingle();

          if (classData) {
            setClassName(
              classData.section
                ? `${classData.name} (${classData.section})`
                : classData.name
            );
          }
        }

        const { data: appsData, error: appsError } = await supabase
          .from("student_applications")
          .select("*")
          .eq("student_id", studentData.id)
          .order("created_at", { ascending: false });

        if (appsError) throw appsError;

        setApplications((appsData || []) as StudentApplication[]);
      } catch (err) {
        setPageError(
          err instanceof Error
            ? err.message
            : "Unable to load your applications."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    void loadApplicationsData();
  }, [loadApplicationsData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!student || !supabase) {
      setFormError("Student session not initialized. Please reload.");
      return;
    }

    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (!cleanSubject) {
      setFormError("Please enter a clear subject for your application.");
      return;
    }

    if (cleanMessage.length < 15) {
      setFormError("Please write a detailed message (at least 15 characters).");
      return;
    }

    try {
      setSubmitting(true);

      const { data: inserted, error: insertError } = await supabase
        .from("student_applications")
        .insert({
          student_id: student.id,
          student_name: student.full_name,
          class_name: className,
          application_type: applicationType,
          subject: cleanSubject,
          message: cleanMessage,
          status: "Pending",
        })
        .select()
        .single();

      if (insertError) throw insertError;

      if (inserted) {
        setApplications((prev) => [
          inserted as StudentApplication,
          ...prev,
        ]);
      }

      setSubject("");
      setMessage("");
      setFormSuccess(
        "Your application has been sent to the school administration."
      );
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Failed to submit application. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const pendingCount = applications.filter((a) => a.status === "Pending").length;
  const approvedCount = applications.filter(
    (a) => a.status === "Approved"
  ).length;

  if (loading) {
    return (
      <main className="zsap-state-screen">
        <style
          dangerouslySetInnerHTML={{
            __html: ZAMORA_STUDENT_APPLICATIONS_CSS,
          }}
        />
        <Loader2 size={34} color="#b99250" className="zsap-spin" />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Loading application desk...
        </p>
      </main>
    );
  }

  if (pageError) {
    return (
      <main className="zsap-state-screen">
        <style
          dangerouslySetInnerHTML={{
            __html: ZAMORA_STUDENT_APPLICATIONS_CSS,
          }}
        />
        <div className="zsap-error-card">
          <AlertCircle
            size={38}
            color="#a83850"
            style={{ margin: "0 auto" }}
          />
          <h2>Unable to open applications</h2>
          <p>{pageError}</p>
          <button
            type="button"
            onClick={() => void loadApplicationsData()}
            className="zsap-btn-gold"
          >
            <RefreshCw size={15} />
            <span>Try Again</span>
          </button>
          <button
            type="button"
            className="zsap-btn-pearl"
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
    <main className="zsap-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_APPLICATIONS_CSS }}
      />

      <div className="zsap-container">
        {/* TOP NAVIGATION */}
        <nav className="zsap-nav">
          <Link href="/student-dashboard" className="zsap-back-link">
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </Link>

          <div className="zsap-nav-right">
            <button
              type="button"
              className="zsap-refresh-btn"
              onClick={() => void loadApplicationsData(true)}
              disabled={refreshing}
              title="Refresh applications"
              aria-label="Refresh applications"
            >
              <RefreshCw
                size={15}
                className={refreshing ? "zsap-spin" : ""}
              />
            </button>

            <div className="zsap-nav-brand">
              <GraduationCap size={17} />
              <span>ZAMORA</span>
            </div>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zsap-hero">
          <div>
            <span className="zsap-pill">
              <Sparkles size={12} />
              STUDENT PORTAL
            </span>
            <h1 className="zsap-hero-title">Applications to Admin</h1>
            <p className="zsap-hero-subtitle">
              Submit formal requests for leave, certificates, fee concessions,
              or administrative support and track approval status.
            </p>
          </div>

          <div className="zsap-hero-crest">
            <FileText size={32} />
          </div>
        </section>

        {/* 3-CARD KPI SUMMARY */}
        <section className="zsap-stats-grid">
          <div className="zsap-stat-card gold">
            <span className="zsap-stat-label">Total Submitted</span>
            <strong className="zsap-stat-val">{applications.length}</strong>
          </div>

          <div className="zsap-stat-card amber">
            <span className="zsap-stat-label">Pending Review</span>
            <strong className="zsap-stat-val">{pendingCount}</strong>
          </div>

          <div className="zsap-stat-card sage">
            <span className="zsap-stat-label">Approved</span>
            <strong className="zsap-stat-val">{approvedCount}</strong>
          </div>
        </section>

        {/* 2-COLUMN WORKSPACE */}
        <div className="zsap-workspace">
          {/* LEFT: COMPOSE APPLICATION FORM */}
          <section className="zsap-panel">
            <div className="zsap-panel-head">
              <div className="zsap-badge-icon">
                <Send size={19} />
              </div>
              <div>
                <h2>New Application</h2>
                <p>Send a formal request directly to the Principal / Admin</p>
              </div>
            </div>

            <form className="zsap-form" onSubmit={handleSubmit}>
              <div className="zsap-applicant-chip">
                <span>
                  From: <strong>{student?.full_name}</strong>
                </span>
                <span>
                  Class: <strong>{className}</strong>
                </span>
              </div>

              <div className="zsap-field">
                <label htmlFor="app-type">Application Category</label>
                <select
                  id="app-type"
                  className="zsap-select"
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

              <div className="zsap-field">
                <label htmlFor="app-subject">Subject</label>
                <input
                  id="app-subject"
                  type="text"
                  className="zsap-input"
                  placeholder="e.g., Sick Leave for 2 Days (21–22 Dec)"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={140}
                />
              </div>

              <div className="zsap-field">
                <label htmlFor="app-message">Application Details</label>
                <textarea
                  id="app-message"
                  className="zsap-textarea"
                  placeholder="Respected Sir/Madam, I respectfully request..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={2000}
                />
              </div>

              {formError && (
                <div className="zsap-banner-error">
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{formError}</span>
                </div>
              )}

              {formSuccess && (
                <div className="zsap-banner-success">
                  <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                  <span>{formSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                className="zsap-btn-gold"
                disabled={submitting}
              >
                {submitting ? (
                  <Loader2 size={16} className="zsap-spin" />
                ) : (
                  <Send size={15} />
                )}
                <span>
                  {submitting
                    ? "Sending Application..."
                    : "Submit Application to Admin"}
                </span>
              </button>
            </form>
          </section>

          {/* RIGHT: SUBMITTED APPLICATIONS HISTORY */}
          <section className="zsap-panel">
            <div className="zsap-panel-head">
              <div className="zsap-badge-icon">
                <FileText size={19} />
              </div>
              <div>
                <h2>My Submitted Applications</h2>
                <p>Track responses and approval status from administration</p>
              </div>
            </div>

            {applications.length === 0 ? (
              <div className="zsap-empty">
                <FileText size={34} style={{ margin: "0 auto" }} />
                <h3>No applications submitted yet</h3>
                <p>
                  Use the form to submit a leave application, certificate
                  request, or inquiry to your school administrator.
                </p>
              </div>
            ) : (
              <div className="zsap-app-list">
                {applications.map((app) => {
                  const statusLower = app.status.toLowerCase() as
                    | "pending"
                    | "approved"
                    | "rejected";

                  return (
                    <article className="zsap-app-card" key={app.id}>
                      <div className="zsap-app-top">
                        <span className="zsap-type-chip">
                          {app.application_type}
                        </span>

                        <span className={`zsap-status-badge ${statusLower}`}>
                          {app.status === "Approved" && (
                            <CheckCircle2 size={12} />
                          )}
                          {app.status === "Pending" && <Clock size={12} />}
                          {app.status === "Rejected" && <XCircle size={12} />}
                          <span>{app.status}</span>
                        </span>
                      </div>

                      <h3>{app.subject}</h3>
                      <p className="zsap-app-msg">{app.message}</p>

                      {app.admin_remarks && (
                        <div className="zsap-remarks-box">
                          <strong>
                            <MessageSquare size={12} />
                            Admin Remarks
                          </strong>
                          <span>{app.admin_remarks}</span>
                        </div>
                      )}

                      <div className="zsap-app-foot">
                        <CalendarDays size={13} />
                        <span>
                          Submitted on{" "}
                          {new Date(app.created_at).toLocaleDateString(
                            "en-PK",
                            {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            }
                          )}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <footer className="zsap-footer">
          © 2026 ZAMORA · School &amp; College Management
        </footer>
      </div>
    </main>
  );
}
