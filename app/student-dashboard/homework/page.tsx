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
  Sparkles,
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

const ZAMORA_STUDENT_HOMEWORK_CSS = `
  /* Suppress any global admin sidebar or "Back to Sidebar" bar on Student Portal */
  body:has(.zsh-shell) aside,
  body:has(.zsh-shell) [data-sidebar],
  body:has(.zsh-shell) .sidebar-back-bar,
  body:has(.zsh-shell) [aria-label*="sidebar" i],
  body:has(.zsh-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zsh-shell {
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

  .zsh-shell *,
  .zsh-shell *::before,
  .zsh-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zsh-shell {
      padding: 26px 24px 64px;
    }
  }

  .zsh-container {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zsh-nav {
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

  .zsh-back-link {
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

  .zsh-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zsh-nav-brand {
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
  .zsh-hero {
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
    .zsh-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zsh-pill {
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

  .zsh-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zsh-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  /* ALERTS */
  .zsh-alert {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 13px;
    font-size: 13px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .zsh-alert.error {
    background: #fff2f4;
    border: 1px solid #f4cfd6;
    color: #a83850;
  }

  .zsh-alert.success {
    background: #eefaf4;
    border: 1px solid #c5e6d5;
    color: #236b4c;
  }

  /* 4-CARD KPI SUMMARY */
  .zsh-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
    margin-bottom: 24px;
  }

  @media (min-width: 820px) {
    .zsh-stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 15px;
    }
  }

  .zsh-stat-card {
    position: relative;
    overflow: hidden;
    min-width: 0;
    padding: 17px 16px;
    border: 1px solid #e8dfd0;
    border-radius: 17px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  .zsh-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zsh-stat-card.azure::before {
    background: linear-gradient(90deg, #8ab7e8, #2b6cb0);
  }

  .zsh-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .zsh-stat-card.lavender::before {
    background: linear-gradient(90deg, #b5a7de, #7b68b8);
  }

  .zsh-stat-card.gold::before {
    background: linear-gradient(90deg, #ebd094, #c2954b);
  }

  .zsh-stat-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    margin-bottom: 11px;
  }

  .zsh-stat-icon.azure {
    background: #e8f1fc;
    color: #2b6cb0;
  }

  .zsh-stat-icon.sage {
    background: #e7f5ee;
    color: #2b7a5b;
  }

  .zsh-stat-icon.lavender {
    background: #f0ecfb;
    color: #6b56a8;
  }

  .zsh-stat-icon.gold {
    background: #fbf0d8;
    color: #9e7330;
  }

  .zsh-stat-label {
    display: block;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
  }

  .zsh-stat-val {
    margin: 5px 0 0;
    color: #363447;
    font-size: 25px;
    font-weight: 800;
  }

  /* ASSIGNED HOMEWORK PANEL */
  .zsh-section {
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsh-section {
      padding: 26px;
    }
  }

  .zsh-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 20px;
  }

  .zsh-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zsh-badge-icon {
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

  .zsh-section-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zsh-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zsh-count-chip {
    padding: 6px 12px;
    border: 1px solid #e4cfa3;
    border-radius: 999px;
    background: #f8edd5;
    color: #8b672e;
    font-size: 11.5px;
    font-weight: 800;
  }

  /* HOMEWORK GRID */
  .zsh-hw-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
  }

  @media (min-width: 820px) {
    .zsh-hw-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
    }
  }

  .zsh-hw-card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 19px 18px;
    border: 1px solid #ebe2d0;
    border-radius: 17px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
    overflow-wrap: anywhere;
  }

  @media (min-width: 640px) {
    .zsh-hw-card {
      padding: 21px;
    }
  }

  .zsh-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
  }

  .zsh-subj-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zsh-status-pill {
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid transparent;
    font-size: 10.5px;
    font-weight: 800;
  }

  .zsh-subj-tag {
    margin: 15px 0 4px;
    color: #9b7435;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .zsh-hw-title {
    margin: 0 0 10px;
    color: #363447;
    font-size: 18px;
    font-weight: 800;
    line-height: 1.3;
  }

  .zsh-hw-desc {
    margin: 0 0 14px;
    color: #6b687c;
    font-size: 13.5px;
    line-height: 1.65;
    white-space: pre-wrap;
  }

  .zsh-due-row {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 11px;
    border: 1px solid #e6d7b8;
    border-radius: 10px;
    background: #ffffff;
    color: #7d5c27;
    font-size: 12.5px;
    font-weight: 700;
    width: fit-content;
  }

  .zsh-detail-box {
    margin-top: 14px;
    padding: 12px 13px;
    border: 1px solid #ebe2d0;
    border-radius: 11px;
    background: #ffffff;
    color: #363447;
    font-size: 13px;
  }

  .zsh-detail-box strong {
    display: block;
    margin-bottom: 5px;
    color: #848799;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zsh-preserve {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    line-height: 1.55;
  }

  .zsh-att-link {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    margin-top: 11px;
    padding: 8px 12px;
    border: 1px solid #cdddf5;
    border-radius: 10px;
    background: #eef5fd;
    color: #2b6cb0;
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none;
    overflow-wrap: anywhere;
    width: fit-content;
  }

  .zsh-feedback-box {
    margin-top: 12px;
    padding: 12px 13px;
    border: 1px solid #c5e6d5;
    border-radius: 11px;
    background: #eefaf4;
    color: #236b4c;
    font-size: 13px;
  }

  .zsh-feedback-head {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 5px;
    font-size: 11.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }

  .zsh-marks-box {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    padding: 9px 13px;
    border: 1px solid #dcd3f7;
    border-radius: 10px;
    background: #f2eefc;
    color: #6b56a8;
    font-size: 13px;
    font-weight: 700;
    width: fit-content;
  }

  /* SUBMISSION FORM */
  .zsh-form-box {
    margin-top: 16px;
    padding: 15px;
    border: 1px solid #e2cfa9;
    border-radius: 14px;
    background: #ffffff;
  }

  .zsh-form-title {
    margin: 0 0 13px;
    color: #3a374c;
    font-size: 14.5px;
    font-weight: 800;
  }

  .zsh-label {
    display: block;
    margin-bottom: 6px;
    color: #6b687c;
    font-size: 11.5px;
    font-weight: 800;
    letter-spacing: 0.3px;
  }

  .zsh-textarea,
  .zsh-input {
    width: 100%;
    padding: 11px 12px;
    border: 1px solid #dfd2b8;
    border-radius: 10px;
    background: #fffdf9;
    color: #363447;
    font-family: inherit;
    font-size: 13.5px;
    outline: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }

  .zsh-textarea {
    min-height: 110px;
    resize: vertical;
    line-height: 1.6;
    margin-bottom: 13px;
  }

  .zsh-textarea:focus,
  .zsh-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.15);
  }

  .zsh-helper {
    margin: 6px 0 13px;
    color: #848799;
    font-size: 11.5px;
    line-height: 1.5;
  }

  .zsh-submit-btn {
    display: flex;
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
    box-shadow: 0 6px 16px rgba(185, 146, 80, 0.22);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  .zsh-submit-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(185, 146, 80, 0.3);
  }

  .zsh-submit-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  .zsh-locked-msg {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-top: 15px;
    padding: 12px 13px;
    border: 1px solid #c5e6d5;
    border-radius: 11px;
    background: #eefaf4;
    color: #236b4c;
    font-size: 12.5px;
    font-weight: 700;
    line-height: 1.5;
  }

  .zsh-card-footer {
    display: flex;
    align-items: center;
    gap: 7px;
    margin-top: auto;
    padding-top: 13px;
    border-top: 1px solid #ebe2d0;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsh-empty {
    padding: 42px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zsh-empty h3 {
    margin: 10px 0 5px;
    color: #3a374c;
    font-size: 16.5px;
  }

  .zsh-empty p {
    margin: 0;
    color: #848799;
    font-size: 13px;
  }

  .zsh-state-screen {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 20px;
    background: #faf8f3;
    color: #4b485c;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .zsh-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsh-spin {
    animation: zshSpin 1s linear infinite;
  }

  @keyframes zshSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function StudentHomeworkPage() {
  const router = useRouter();

  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [submittingId, setSubmittingId] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (
            bar &&
            !bar.closest(".zsh-shell") &&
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
        .select("role, institution_id")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (profileError || !profile || profile.role !== "student") {
        router.replace("/login");
        return;
      }

      let studentQuery = supabase
        .from("students")
        .select("id, full_name, class_id, institution_id")
        .eq("profile_id", authData.user.id);

      if (profile.institution_id) {
        studentQuery = studentQuery.eq("institution_id", profile.institution_id);
      }

      const { data: student, error: studentError } =
        await studentQuery.maybeSingle();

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

      const activeInstitutionId =
        student.institution_id || profile.institution_id || "";

      if (!activeInstitutionId) {
        if (active) {
          setNotice("Your student account is not linked to an institution.");
          setLoading(false);
        }
        return;
      }

      const { data: inst } = await supabase
        .from("institutions")
        .select("name")
        .eq("id", activeInstitutionId)
        .maybeSingle();

      if (!active) return;

      setInstitutionId(activeInstitutionId);
      if (inst?.name) setInstitutionName(inst.name);
      setStudentId(student.id);
      setStudentName(student.full_name || "Student");

      if (!student.class_id) {
        setNotice("You are not assigned to a class yet.");
        setLoading(false);
        return;
      }

      const { data: homeworkData, error: homeworkError } = await supabase
        .from("homework")
        .select("id, title, description, subject, due_date, created_at")
        .eq("institution_id", activeInstitutionId)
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

      const { data: submissionData, error: submissionError } = await supabase
        .from("homework_submissions")
        .select(
          "id, homework_id, student_id, submission_text, file_url, status, feedback, marks"
        )
        .eq("institution_id", activeInstitutionId)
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

    return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function getStatus(item: HomeworkItem) {
    if (!item.submission) return "not_submitted";
    return item.submission.status;
  }

  function getStatusStyle(status: string) {
    switch (status) {
      case "submitted":
        return {
          background: "#eef5fd",
          borderColor: "#cdddf5",
          color: "#2b6cb0",
          label: "Submitted",
        };
      case "late":
        return {
          background: "#fcf4e3",
          borderColor: "#e6d7b8",
          color: "#9b7435",
          label: "Late Submission",
        };
      case "reviewed":
        return {
          background: "#eefaf4",
          borderColor: "#c5e6d5",
          color: "#236b4c",
          label: "Reviewed",
        };
      case "returned":
        return {
          background: "#fff2f4",
          borderColor: "#f4cfd6",
          color: "#a83850",
          label: "Returned - Resubmission Required",
        };
      default:
        return {
          background: "#f5f3ee",
          borderColor: "#e2dccf",
          color: "#525064",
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
    if (!supabase || !studentId || !institutionId) return;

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
      homework.due_date && today > homework.due_date ? "late" : "submitted";

    const submissionValues = {
      institution_id: institutionId,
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
        .eq("institution_id", institutionId)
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
      getStatus(item) === "not_submitted" || getStatus(item) === "returned"
  ).length;

  if (loading) {
    return (
      <main className="zsh-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_HOMEWORK_CSS }}
        />
        <Loader2 size={32} color="#b99250" className="zsh-spin" />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Loading your homework...
        </p>
      </main>
    );
  }

  return (
    <main className="zsh-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_HOMEWORK_CSS }}
      />

      <div className="zsh-container">
        {/* TOP NAVIGATION */}
        <nav className="zsh-nav">
          <Link href="/student-dashboard" className="zsh-back-link">
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </Link>

          <div className="zsh-nav-brand">
            <BookOpen size={16} />
            <span>{institutionName}</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <header className="zsh-hero">
          <div>
            <span className="zsh-pill">
              <Sparkles size={12} />
              STUDENT ASSIGNMENTS
            </span>
            <h1 className="zsh-hero-title">My Homework</h1>
            <p className="zsh-hero-subtitle">
              Welcome, {studentName}. View instructions and submit your
              classwork.
            </p>
          </div>
        </header>

        {notice && (
          <div className="zsh-alert error">
            <AlertCircle size={19} style={{ flexShrink: 0 }} />
            <span>{notice}</span>
          </div>
        )}

        {successMessage && (
          <div className="zsh-alert success">
            <CheckCircle2 size={19} style={{ flexShrink: 0 }} />
            <span>{successMessage}</span>
          </div>
        )}

        {/* 4-CARD KPI SUMMARY */}
        <section className="zsh-stats-grid">
          <div className="zsh-stat-card azure">
            <div className="zsh-stat-icon azure">
              <BookOpen size={20} />
            </div>
            <span className="zsh-stat-label">Total Assignments</span>
            <h2 className="zsh-stat-val">{items.length}</h2>
          </div>

          <div className="zsh-stat-card sage">
            <div className="zsh-stat-icon sage">
              <CheckCircle2 size={20} />
            </div>
            <span className="zsh-stat-label">Recorded Submissions</span>
            <h2 className="zsh-stat-val">{submittedCount}</h2>
          </div>

          <div className="zsh-stat-card lavender">
            <div className="zsh-stat-icon lavender">
              <Award size={20} />
            </div>
            <span className="zsh-stat-label">Reviewed</span>
            <h2 className="zsh-stat-val">{reviewedCount}</h2>
          </div>

          <div className="zsh-stat-card gold">
            <div className="zsh-stat-icon gold">
              <Clock size={20} />
            </div>
            <span className="zsh-stat-label">Pending / Returned</span>
            <h2 className="zsh-stat-val">{pendingCount}</h2>
          </div>
        </section>

        {/* ASSIGNED HOMEWORK LIST */}
        <section className="zsh-section">
          <div className="zsh-section-head">
            <div className="zsh-title-group">
              <div className="zsh-badge-icon">
                <BookOpen size={20} />
              </div>
              <div>
                <h2>Assigned Homework</h2>
                <p>
                  Read the instructions and submit your work before the due date
                </p>
              </div>
            </div>

            <span className="zsh-count-chip">{items.length} Assignments</span>
          </div>

          {items.length === 0 ? (
            <div className="zsh-empty">
              <BookOpen size={38} style={{ margin: "0 auto" }} />
              <h3>No Homework Yet</h3>
              <p>
                Your teacher or administrator has not assigned any homework to
                your class.
              </p>
            </div>
          ) : (
            <div className="zsh-hw-grid">
              {items.map((item) => {
                const status = getStatus(item);
                const statusInfo = getStatusStyle(status);
                const draft = drafts[item.homework.id] || {
                  text: "",
                  fileUrl: "",
                };

                const canSubmit =
                  !item.submission || item.submission.status === "returned";

                return (
                  <article key={item.homework.id} className="zsh-hw-card">
                    <div className="zsh-card-top">
                      <div className="zsh-subj-icon">
                        <BookOpen size={19} />
                      </div>

                      <span
                        className="zsh-status-pill"
                        style={{
                          background: statusInfo.background,
                          borderColor: statusInfo.borderColor,
                          color: statusInfo.color,
                        }}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    <p className="zsh-subj-tag">
                      {item.homework.subject || "General"}
                    </p>

                    <h3 className="zsh-hw-title">{item.homework.title}</h3>

                    {item.homework.description && (
                      <p className="zsh-hw-desc">
                        {item.homework.description}
                      </p>
                    )}

                    <div className="zsh-due-row">
                      <CalendarDays size={15} />
                      <span>Due: {formatDate(item.homework.due_date)}</span>
                    </div>

                    {item.submission?.submission_text && (
                      <div className="zsh-detail-box">
                        <strong>Your Submitted Answer</strong>
                        <p className="zsh-preserve">
                          {item.submission.submission_text}
                        </p>
                      </div>
                    )}

                    {item.submission?.file_url && (
                      <a
                        href={item.submission.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="zsh-att-link"
                      >
                        <FileText size={16} />
                        <span>View Submitted Attachment</span>
                        <ExternalLink size={13} />
                      </a>
                    )}

                    {item.submission?.feedback && (
                      <div className="zsh-feedback-box">
                        <div className="zsh-feedback-head">
                          <MessageSquare size={15} />
                          <span>Teacher Feedback</span>
                        </div>
                        <p className="zsh-preserve">
                          {item.submission.feedback}
                        </p>
                      </div>
                    )}

                    {item.submission?.marks !== null &&
                      item.submission?.marks !== undefined && (
                        <div className="zsh-marks-box">
                          <Award size={17} />
                          <span>
                            Marks: <strong>{item.submission.marks}</strong>
                          </span>
                        </div>
                      )}

                    {canSubmit ? (
                      <div className="zsh-form-box">
                        <h4 className="zsh-form-title">
                          {item.submission
                            ? "Resubmit Your Work"
                            : "Submit Your Work"}
                        </h4>

                        <label className="zsh-label">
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
                          className="zsh-textarea"
                        />

                        <label className="zsh-label">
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
                          className="zsh-input"
                        />

                        <p className="zsh-helper">
                          You can paste a shareable link to your document or
                          file here.
                        </p>

                        <button
                          type="button"
                          onClick={() => void handleSubmit(item)}
                          disabled={submittingId === item.homework.id}
                          className="zsh-submit-btn"
                        >
                          {submittingId === item.homework.id ? (
                            <>
                              <Loader2 size={16} className="zsh-spin" />
                              <span>Submitting...</span>
                            </>
                          ) : (
                            <>
                              <Send size={16} />
                              <span>
                                {item.submission
                                  ? "Resubmit Assignment"
                                  : "Submit Assignment"}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="zsh-locked-msg">
                        <CheckCircle2 size={17} style={{ flexShrink: 0 }} />
                        <span>
                          {item.submission?.status === "reviewed"
                            ? "Your assignment has been reviewed."
                            : "Your assignment has been submitted and is awaiting teacher review."}
                        </span>
                      </div>
                    )}

                    <div className="zsh-card-footer">
                      <Clock size={14} />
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

        <footer className="zsh-footer">
          © 2026 ZAMORA · School &amp; College Management
        </footer>
      </div>
    </main>
  );
}
