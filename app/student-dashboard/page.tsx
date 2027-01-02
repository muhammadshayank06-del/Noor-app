"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  BookOpen,
  CalendarCheck,
  Wallet,
  ClipboardList,
  Bell,
  LogOut,
  User,
  Loader2,
  Clock,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  CalendarDays,
  FileText,
  RefreshCw,
  Sparkles,
  Send,
  Layers,
  Download,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import InstitutionBrandingCard from "../components/InstitutionBrandingCard";

type StudentData = {
  id: string;
  full_name: string;
  admission_no: string;
  class_id: string | null;
  department?: string | null;
  institution_id?: string | null;
  photo_url?: string | null;
};

type HomeworkItem = {
  id: string;
  title: string;
  subject: string | null;
  due_date: string | null;
};

type ExamItem = {
  id: string;
  name: string;
  exam_date: string;
};

type ResultItem = {
  id: string;
  subject: string;
  total_marks: number;
  obtained_marks: number;
  created_at: string;
};

type AnnouncementItem = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

type TimetableItem = {
  id: string;
  subject: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

type FeeItem = {
  id: string;
  amount: number;
  status: string;
  due_date: string | null;
  fee_month: string | null;
  receipt_no: string | null;
};

type DashboardStats = {
  present: number;
  absent: number;
  late: number;
  leave: number;
  assignedHomework: number;
  pendingHomework: number;
  attendanceTotal: number;
};

type ModuleItem = {
  title: string;
  description: string;
  icon: typeof CalendarCheck;
  href: string;
  color: string;
  background: string;
};

const MODULES: ModuleItem[] = [
  {
    title: "My Attendance",
    description: "View your attendance record and monthly summary.",
    icon: CalendarCheck,
    href: "/student-dashboard/attendance",
    color: "#2b7a5b",
    background: "#e7f5ee",
  },
  {
    title: "My Fees",
    description: "Check your fee bills, payments and remaining balance.",
    icon: Wallet,
    href: "/student-dashboard/fees",
    color: "#2b6cb0",
    background: "#e8f1fc",
  },
  {
    title: "Examinations & Date Sheet",
    description: "View & print your class exam date sheet and official report card.",
    icon: CalendarDays,
    href: "/student-dashboard/examinations",
    color: "#8f6b32",
    background: "#fcf4e3",
  },
  {
    title: "Exam Results",
    description: "View your examination results and grades.",
    icon: ClipboardList,
    href: "/student-dashboard/results",
    color: "#6b56a8",
    background: "#f0ecfb",
  },
  {
    title: "Homework",
    description: "View homework assigned by your teachers.",
    icon: BookOpen,
    href: "/student-dashboard/homework",
    color: "#9e7330",
    background: "#fbf0d8",
  },
  {
    title: "Announcements",
    description: "Stay updated with important school announcements.",
    icon: Bell,
    href: "/student-dashboard/announcements",
    color: "#b34d66",
    background: "#fcecef",
  },
  {
    title: "My Timetable",
    description: "Check your class schedule and lesson timings.",
    icon: Clock,
    href: "/student-dashboard/timetable",
    color: "#1b7c82",
    background: "#e6f6f7",
  },
  {
    title: "Applications to Admin",
    description: "Submit leave, certificate, or fee requests and track status.",
    icon: Send,
    href: "/student-dashboard/applications",
    color: "#8f6b32",
    background: "#fcf4e3",
  },
];

function getHdPhotoUrl(url: string): string {
  if (url.includes("-thumb.webp")) {
    return url.replace("-thumb.webp", "-hd.webp");
  }
  return url;
}

// Temporary (1 hour) link, so photos can be kept private
async function signPhoto(url: string, hd = false): Promise<string | null> {
  const raw = url.split("/student-photos/")[1]?.split("?")[0];
  if (!supabase || !raw) return null;
  const path = decodeURIComponent(raw);
  const { data } = await supabase.storage
    .from("student-photos")
    .createSignedUrl(hd ? getHdPhotoUrl(path) : path, 3600);
  return data?.signedUrl ?? null;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }

  if (typeof err === "string") {
    return err;
  }

  if (typeof err === "object" && err !== null) {
    const details = err as Record<string, unknown>;

    const parts = [
      details.message,
      details.details,
      details.hint,
      details.code,
    ].filter(
      (value) =>
        typeof value === "string" && value.trim().length > 0
    );

    if (parts.length > 0) {
      return parts.join(" | ");
    }

    try {
      return JSON.stringify(err);
    } catch {
      return "An unknown database error occurred.";
    }
  }

  return String(err || "An unknown error occurred.");
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not scheduled";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value: string | null | undefined) {
  if (!value) return "—";

  const parts = value.split(":");
  const hour = Number(parts[0]);
  const minute = parts[1] || "00";

  if (Number.isNaN(hour)) return value;

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${minute} ${period}`;
}

function todayName() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
  });
}

const ZAMORA_STUDENT_PORTAL_CSS = `
  /* Ensure no global admin sidebar or "Back to Sidebar" bar appears on Student Portal */
  body:has(.zsd-shell) aside,
  body:has(.zsd-shell) [data-sidebar],
  body:has(.zsd-shell) .sidebar-back-bar,
  body:has(.zsd-shell) [aria-label*="sidebar" i],
  body:has(.zsd-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zsd-shell {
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

  .zsd-shell *,
  .zsd-shell *::before,
  .zsd-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zsd-shell {
      padding: 26px 24px 64px;
    }
  }

  .zsd-container {
    width: 100%;
    max-width: 1220px;
    margin: 0 auto;
  }

  /* TOP HEADER BAR */
  .zsd-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    margin-bottom: 18px;
    border: 1px solid #e7decb;
    border-radius: 16px;
    background: rgba(255, 254, 250, 0.92);
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 18px rgba(105, 86, 48, 0.04);
  }

  .zsd-brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .zsd-brand-icon {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    overflow: hidden;
    border-radius: 13px;
    border: 1px solid #dec694;
    background: linear-gradient(145deg, #fffaf0, #f3e2be);
    color: #8f6b32;
    display: grid;
    place-items: center;
    box-shadow: 0 4px 12px rgba(173, 138, 74, 0.14);
  }

  .zsd-brand-title {
    margin: 0;
    font-size: 19px;
    font-weight: 800;
    letter-spacing: 2px;
    color: #3d3a4f;
    line-height: 1.1;
  }

  .zsd-brand-sub {
    display: block;
    margin-top: 3px;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.6px;
    color: #9e7d45;
  }

  .zsd-top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .zsd-action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid #e2d6be;
    border-radius: 11px;
    background: linear-gradient(145deg, #ffffff, #f8f3e8);
    color: #4b475c;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s ease;
  }

  .zsd-action-btn.icon-only {
    width: 40px;
    padding: 0;
  }

  .zsd-action-btn:hover:not(:disabled) {
    border-color: #c7a25e;
    background: #fff9ed;
    color: #7d5c27;
  }

  .zsd-action-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  @media (max-width: 520px) {
    .zsd-logout-label {
      display: none;
    }
    .zsd-action-btn.logout-btn {
      width: 40px;
      padding: 0;
    }
  }

  /* LIGHT LUXURY WELCOME HERO */
  .zsd-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 24px 20px;
    margin-bottom: 18px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 30px rgba(132, 108, 63, 0.07), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zsd-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 32px 36px;
    }
  }

  .zsd-hero-content {
    min-width: 0;
    max-width: 640px;
  }

  .zsd-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    border: 1px solid #dec99d;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.9);
    color: #8f6d37;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zsd-hero-title {
    margin: 13px 0 8px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 33px);
    font-weight: 800;
    letter-spacing: -0.4px;
    line-height: 1.2;
  }

  .zsd-hero-text {
    margin: 0;
    color: #6f6c7e;
    font-size: 13.5px;
    line-height: 1.65;
  }

  .zsd-hero-meta-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 15px;
  }

  .zsd-hero-date {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 12px;
    border: 1px solid #e6d7b8;
    border-radius: 999px;
    background: rgba(255, 253, 248, 0.85);
    color: #7c653a;
    font-size: 12px;
    font-weight: 600;
  }

  .zsd-hero-dept {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border: 1px solid #c7d9fc;
    border-radius: 999px;
    background: #eef4ff;
    color: #2c5282;
    font-size: 12px;
    font-weight: 700;
  }

  .zsd-hero-apply-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 14px;
    border: 1px solid #b9985d;
    border-radius: 999px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(185, 146, 80, 0.22);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  .zsd-hero-apply-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 7px 16px rgba(185, 146, 80, 0.28);
  }

  .zsd-hero-emblem {
    display: none;
  }

  @media (min-width: 768px) {
    .zsd-hero-emblem {
      width: 104px;
      height: 104px;
      flex-shrink: 0;
      overflow: hidden;
      border-radius: 28px;
      border: 1px solid #e2cfa8;
      background: linear-gradient(145deg, #fffdf9, #f5e6c8);
      color: #a67f3e;
      display: grid;
      place-items: center;
      box-shadow: 0 10px 24px rgba(166, 127, 62, 0.14);
    }
  }

  /* SURFACE CARDS */
  .zsd-card-section {
    margin-bottom: 20px;
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsd-card-section {
      padding: 25px;
      margin-bottom: 24px;
    }
  }

  .zsd-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 18px;
  }

  .zsd-section-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zsd-section-badge-icon {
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

  .zsd-profile-avatar {
    width: 58px;
    height: 58px;
    border-radius: 50%;
    overflow: hidden;
    border: 2px solid #c59b43;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }

  .zsd-download-hd-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 13px;
    border-radius: 10px;
    border: 1px solid #c59b43;
    background: #fbf6ea;
    color: #7d5b1b;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zsd-download-hd-btn:hover:not(:disabled) {
    background: #f5ebd2;
    border-color: #a67f3e;
  }

  .zsd-download-hd-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  .zsd-section-head h2,
  .zsd-section-head h3 {
    margin: 0;
    color: #3a374c;
    font-size: 17.5px;
    font-weight: 800;
  }

  .zsd-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12px;
  }

  /* PROFILE GRID */
  .zsd-profile-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  @media (min-width: 820px) {
    .zsd-profile-grid {
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 14px;
    }
  }

  .zsd-detail-box {
    padding: 13px 14px;
    border: 1px solid #f0e8d8;
    border-radius: 13px;
    background: #fcfaf5;
    min-width: 0;
  }

  .zsd-detail-box span {
    display: block;
    margin-bottom: 5px;
    color: #8b8e9e;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zsd-detail-box strong {
    display: block;
    color: #38354a;
    font-size: 13.5px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  /* KPI STATS GRID */
  .zsd-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
    margin-bottom: 20px;
  }

  @media (min-width: 860px) {
    .zsd-stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 15px;
      margin-bottom: 24px;
    }
  }

  .zsd-stat-card {
    position: relative;
    overflow: hidden;
    min-width: 0;
    padding: 17px 16px;
    border: 1px solid #e8dfd0;
    border-radius: 17px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  .zsd-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zsd-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .zsd-stat-card.gold::before {
    background: linear-gradient(90deg, #ebd094, #c2954b);
  }

  .zsd-stat-card.lavender::before {
    background: linear-gradient(90deg, #b5a7de, #7b68b8);
  }

  .zsd-stat-card.azure::before {
    background: linear-gradient(90deg, #8ab7e8, #2b6cb0);
  }

  .zsd-stat-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    margin-bottom: 12px;
  }

  .zsd-stat-icon.sage {
    background: #e7f5ee;
    color: #2b7a5b;
  }

  .zsd-stat-icon.gold {
    background: #fbf0d8;
    color: #9e7330;
  }

  .zsd-stat-icon.lavender {
    background: #f0ecfb;
    color: #6b56a8;
  }

  .zsd-stat-icon.azure {
    background: #e8f1fc;
    color: #2b6cb0;
  }

  .zsd-stat-label {
    display: block;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
  }

  .zsd-stat-value {
    display: block;
    margin: 6px 0 4px;
    color: #363447;
    font-size: 23px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zsd-stat-sub {
    display: block;
    color: #8d90a2;
    font-size: 10.5px;
  }

  /* ATTENDANCE OVERVIEW */
  .zsd-att-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 18px;
  }

  @media (min-width: 760px) {
    .zsd-att-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 13px;
    }
  }

  .zsd-att-pill {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 13px 14px;
    border-radius: 13px;
    border: 1px solid transparent;
  }

  .zsd-att-pill strong {
    display: block;
    font-size: 19px;
    font-weight: 800;
    line-height: 1.1;
  }

  .zsd-att-pill span {
    display: block;
    margin-top: 3px;
    font-size: 11px;
    font-weight: 600;
    color: #6b6e80;
  }

  .zsd-att-pill.present {
    background: #eefaf4;
    border-color: #c5e6d5;
    color: #236b4c;
  }

  .zsd-att-pill.absent {
    background: #fff2f4;
    border-color: #f4cfd6;
    color: #a83850;
  }

  .zsd-att-pill.late {
    background: #fcf4e3;
    border-color: #e6d7b8;
    color: #9b7435;
  }

  .zsd-att-pill.leave {
    background: #f2eefc;
    border-color: #dcd3f7;
    color: #6b56a8;
  }

  .zsd-progress-track {
    height: 9px;
    border-radius: 999px;
    overflow: hidden;
    background: #f0e9db;
  }

  .zsd-progress-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #c7a25e, #3b8d6e);
    transition: width 0.3s ease;
  }

  .zsd-progress-meta {
    display: flex;
    justify-content: space-between;
    margin-top: 9px;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsd-progress-meta strong {
    color: #2b7a5b;
    font-weight: 800;
  }

  /* 2-COLUMN CONTENT CARDS */
  .zsd-content-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-bottom: 28px;
  }

  @media (min-width: 820px) {
    .zsd-content-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
    }
  }

  .zsd-panel {
    min-width: 0;
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 640px) {
    .zsd-panel {
      padding: 22px 24px;
    }
  }

  .zsd-list {
    display: flex;
    flex-direction: column;
  }

  .zsd-list-row {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid #f2eadb;
  }

  .zsd-list-row:last-child {
    border-bottom: 0;
  }

  .zsd-row-icon {
    width: 38px;
    height: 38px;
    border-radius: 11px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }

  .zsd-row-body {
    min-width: 0;
    flex: 1;
  }

  .zsd-row-body strong {
    display: block;
    color: #363447;
    font-size: 13.5px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .zsd-row-body span {
    display: block;
    margin-top: 4px;
    color: #848799;
    font-size: 11px;
    overflow-wrap: anywhere;
  }

  .zsd-ann-preview {
    margin: 6px 0 0;
    color: #6b687c;
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .zsd-chip-upcoming {
    padding: 4px 9px;
    border: 1px solid #e4cfa3;
    border-radius: 999px;
    background: #f8edd5;
    color: #8b672e;
    font-size: 10px;
    font-weight: 800;
    flex-shrink: 0;
  }

  .zsd-result-pct {
    color: #2b7a5b;
    font-size: 13.5px;
    font-weight: 800;
    flex-shrink: 0;
  }

  .zsd-fee-banner {
    padding: 15px 16px;
    margin-bottom: 8px;
    border: 1px solid #d5e2f5;
    border-radius: 14px;
    background: linear-gradient(145deg, #f4f8ff, #ebf2fc);
  }

  .zsd-fee-banner span,
  .zsd-fee-banner small {
    display: block;
    color: #5b7291;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsd-fee-banner strong {
    display: block;
    margin: 6px 0 4px;
    color: #245794;
    font-size: 24px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zsd-fee-badge {
    flex-shrink: 0;
    padding: 4px 9px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 800;
    text-transform: capitalize;
  }

  .zsd-fee-badge.paid {
    background: #eefaf4;
    border: 1px solid #c5e6d5;
    color: #236b4c;
  }

  .zsd-fee-badge.unpaid {
    background: #fcf4e3;
    border: 1px solid #e6d7b8;
    color: #9b7435;
  }

  .zsd-empty {
    min-height: 112px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 16px;
    border: 1px dashed #e2d5bc;
    border-radius: 13px;
    background: #fcfaf4;
    color: #9b7435;
    text-align: center;
  }

  .zsd-empty p {
    margin: 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zsd-panel-link {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    margin-top: auto;
    padding: 16px 0 0;
    border: 0;
    background: transparent;
    color: #967135;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    text-align: left;
    transition: color 0.16s ease;
  }

  .zsd-panel-link:hover {
    color: #6c4f21;
  }

  /* STUDENT SERVICES MODULES */
  .zsd-modules-section {
    margin-bottom: 24px;
  }

  .zsd-modules-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 13px;
  }

  @media (min-width: 600px) {
    .zsd-modules-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  @media (min-width: 960px) {
    .zsd-modules-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .zsd-module-card {
    min-width: 0;
    min-height: 185px;
    padding: 20px;
    border: 1px solid #e7decb;
    border-radius: 18px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 20px rgba(96, 78, 44, 0.04);
    text-align: left;
    display: flex;
    flex-direction: column;
    cursor: pointer;
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  }

  .zsd-module-card:hover {
    transform: translateY(-3px);
    border-color: #cfb074;
    box-shadow: 0 12px 28px rgba(150, 120, 66, 0.12);
  }

  .zsd-module-icon {
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
    border-radius: 14px;
    margin-bottom: 14px;
  }

  .zsd-module-card h3 {
    margin: 0 0 6px;
    color: #363447;
    font-size: 16px;
    font-weight: 800;
  }

  .zsd-module-card p {
    margin: 0;
    color: #7c7f91;
    font-size: 12.5px;
    line-height: 1.55;
  }

  .zsd-module-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: auto;
    padding-top: 14px;
    border-top: 1px solid #f2eadb;
    color: #967135;
    font-size: 11.5px;
    font-weight: 800;
  }

  /* FOOTER */
  .zsd-footer {
    margin-top: 34px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    text-align: center;
  }

  .zsd-footer p {
    margin: 0 0 4px;
    color: #5c596e;
    font-size: 12px;
    font-weight: 700;
  }

  .zsd-footer span {
    color: #9194a6;
    font-size: 11px;
  }

  /* LOADING & ERROR SCREENS */
  .zsd-state-screen {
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

  .zsd-error-card {
    width: 100%;
    max-width: 420px;
    padding: 32px 24px;
    border: 1px solid #e6d7b8;
    border-radius: 20px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 12px 32px rgba(105, 86, 48, 0.08);
  }

  .zsd-error-card h2 {
    margin: 14px 0 8px;
    color: #3a374c;
    font-size: 20px;
  }

  .zsd-error-card p {
    margin: 0 0 16px;
    color: #7c7f91;
    font-size: 13.5px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .zsd-btn-gold {
    width: 100%;
    border: 1px solid #b9985d;
    border-radius: 11px;
    padding: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .zsd-btn-light {
    width: 100%;
    border: 1px solid #e2d6be;
    border-radius: 11px;
    padding: 12px;
    margin-top: 10px;
    background: #faf6ed;
    color: #4b485c;
    font-weight: 700;
    cursor: pointer;
  }

  .zsd-spin {
    animation: zsdSpin 1s linear infinite;
  }

  @keyframes zsdSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function StudentDashboard() {
  const router = useRouter();

  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [institutionLogoUrl, setInstitutionLogoUrl] = useState<string | null>(
    null
  );
  const [student, setStudent] = useState<StudentData | null>(null);
  const [className, setClassName] = useState("Not assigned");
  const [section, setSection] = useState("");

  const [stats, setStats] = useState<DashboardStats>({
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    assignedHomework: 0,
    pendingHomework: 0,
    attendanceTotal: 0,
  });

  const [upcomingExams, setUpcomingExams] = useState<ExamItem[]>([]);
  const [latestResults, setLatestResults] = useState<ResultItem[]>([]);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [todayTimetable, setTodayTimetable] = useState<TimetableItem[]>([]);
  const [fees, setFees] = useState<FeeItem[]>([]);
  const [feesAvailable, setFeesAvailable] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingPhoto, setDownloadingPhoto] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (
            bar &&
            !bar.closest(".zsd-shell") &&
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

  async function handleDownloadHdPhoto() {
    if (!student?.photo_url || downloadingPhoto) return;
    setDownloadingPhoto(true);
    try {
      const hdUrl = await signPhoto(student.photo_url, true);
      let response = await fetch(hdUrl ?? student.photo_url);
      if (!response.ok) {
        response = await fetch(student.photo_url);
      }
      if (!response.ok) throw new Error("Failed to download photo.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const safeName = (student.full_name || student.admission_no || "student-photo")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");

      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeName}-HD.webp`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("HD photo download error:", err);
    } finally {
      setDownloadingPhoto(false);
    }
  }

  async function loadDashboard(isRefresh = false) {
    if (!supabase) {
      setError("Database connection is not configured.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (
        profile?.role === "admin" ||
        profile?.role === "platform_owner"
      ) {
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

      let studentBaseQuery = supabase
        .from("students")
        .select("id, full_name, admission_no, class_id, department, institution_id, photo_url")
        .eq("profile_id", user.id);

      if (profile.institution_id) {
        studentBaseQuery = studentBaseQuery.eq(
          "institution_id",
          profile.institution_id
        );
      }

      const { data: studentData, error: studentError } =
        await studentBaseQuery.maybeSingle();

      if (studentError) throw studentError;

      if (!studentData) {
        throw new Error(
          "Your student profile could not be found. Check that this login account is linked to the correct student record."
        );
      }

      const currentStudent: StudentData = {
        ...(studentData as StudentData),
        department:
          studentData.department && String(studentData.department).trim()
            ? String(studentData.department).trim()
            : null,
        photo_url:
          studentData.photo_url && String(studentData.photo_url).trim()
            ? String(studentData.photo_url).trim()
            : null,
      };
      const activeInstitutionId =
        currentStudent.institution_id || profile.institution_id || null;

      if (!activeInstitutionId) {
        throw new Error(
          "Your student record is not linked to an institution. Please contact your administrator."
        );
      }

      if (currentStudent.photo_url) {
        currentStudent.photo_url = await signPhoto(currentStudent.photo_url);
      }

      setStudent(currentStudent);
      setInstitutionId(activeInstitutionId);

      const { data: inst } = await supabase
        .from("institutions")
        .select("name, logo_url")
        .eq("id", activeInstitutionId)
        .maybeSingle();

      if (inst?.name) {
        setInstitutionName(inst.name);
      }
      setInstitutionLogoUrl(inst?.logo_url || null);

      let currentClassName = "Not assigned";
      let currentSection = "";

      if (currentStudent.class_id) {
        const { data: classData, error: classError } = await supabase
          .from("classes")
          .select("name, section")
          .eq("id", currentStudent.class_id)
          .eq("institution_id", activeInstitutionId)
          .maybeSingle();

        if (classError) {
          console.error("Class loading error:", classError);
        }

        if (classData) {
          currentClassName = classData.name || "Not assigned";
          currentSection = classData.section || "";
        }
      }

      setClassName(currentClassName);
      setSection(currentSection);

      const today = new Date().toISOString().slice(0, 10);
      const currentDay = todayName().toLowerCase();

      const attendanceQuery = supabase
        .from("attendance")
        .select("status, attendance_date")
        .eq("institution_id", activeInstitutionId)
        .eq("student_id", currentStudent.id)
        .order("attendance_date", { ascending: false });

      const homeworkQuery = currentStudent.class_id
        ? supabase
            .from("homework")
            .select("id, title, subject, due_date")
            .eq("institution_id", activeInstitutionId)
            .eq("class_id", currentStudent.class_id)
            .order("due_date", { ascending: true })
        : Promise.resolve({ data: [], error: null });

      const submissionsQuery = supabase
        .from("homework_submissions")
        .select("homework_id, status")
        .eq("institution_id", activeInstitutionId)
        .eq("student_id", currentStudent.id);

      const examsQuery = currentStudent.class_id
        ? supabase
            .from("examinations")
            .select("id, name, exam_date")
            .eq("institution_id", activeInstitutionId)
            .or(`class_id.eq.${currentStudent.class_id},class_id.is.null`)
            .gte("exam_date", today)
            .order("exam_date", { ascending: true })
        : supabase
            .from("examinations")
            .select("id, name, exam_date")
            .eq("institution_id", activeInstitutionId)
            .is("class_id", null)
            .gte("exam_date", today)
            .order("exam_date", { ascending: true });

      const resultsQuery = supabase
        .from("exam_results")
        .select("id, subject, total_marks, obtained_marks, created_at")
        .eq("institution_id", activeInstitutionId)
        .eq("student_id", currentStudent.id)
        .order("created_at", { ascending: false })
        .limit(5);

      const announcementsQuery = supabase
        .from("announcements")
        .select("id, title, body, created_at")
        .eq("institution_id", activeInstitutionId)
        .eq("published", true)
        .in("audience", ["all", "students"])
        .order("created_at", { ascending: false })
        .limit(5);

      const timetableQuery = currentStudent.class_id
        ? supabase
            .from("timetable")
            .select("id, subject, start_time, end_time, room, day_of_week")
            .eq("institution_id", activeInstitutionId)
            .eq("class_id", currentStudent.class_id)
            .order("start_time", { ascending: true })
        : Promise.resolve({ data: [], error: null });

      const feesQuery = supabase
        .from("fee_records")
        .select("id, amount, status, due_date, fee_month, receipt_no")
        .eq("institution_id", activeInstitutionId)
        .eq("student_id", currentStudent.id)
        .order("due_date", { ascending: false })
        .limit(20);

      const [
        attendanceResult,
        homeworkResult,
        submissionsResult,
        examsResult,
        resultsResult,
        announcementsResult,
        timetableResult,
        feesResult,
      ] = await Promise.all([
        attendanceQuery,
        homeworkQuery,
        submissionsQuery,
        examsQuery,
        resultsQuery,
        announcementsQuery,
        timetableQuery,
        feesQuery,
      ]);

      if (attendanceResult.error) {
        console.error("Attendance loading error:", attendanceResult.error);
      }

      if (homeworkResult.error) {
        console.error("Homework loading error:", homeworkResult.error);
      }

      if (submissionsResult.error) {
        console.error("Submission loading error:", submissionsResult.error);
      }

      if (examsResult.error) {
        console.error("Examination loading error:", examsResult.error);
      }

      if (resultsResult.error) {
        console.error("Results loading error:", resultsResult.error);
      }

      if (announcementsResult.error) {
        console.error("Announcements loading error:", announcementsResult.error);
      }

      if (timetableResult.error) {
        console.error("Timetable loading error:", timetableResult.error);
      }

      const attendanceRows = attendanceResult.data || [];

      const attendanceStats = {
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        attendanceTotal: attendanceRows.length,
      };

      attendanceRows.forEach((record) => {
        const status = String(record.status || "").toLowerCase();

        if (status === "present") attendanceStats.present++;
        else if (status === "absent") attendanceStats.absent++;
        else if (status === "late") attendanceStats.late++;
        else if (status === "leave") attendanceStats.leave++;
      });

      const homeworkRows = (homeworkResult.data || []) as HomeworkItem[];
      const submissionRows = submissionsResult.data || [];

      const submittedHomeworkIds = new Set(
        submissionRows
          .filter((item) =>
            ["submitted", "late", "reviewed"].includes(
              String(item.status).toLowerCase()
            )
          )
          .map((item) => item.homework_id)
      );

      const pendingHomework = homeworkRows.filter(
        (item) => !submittedHomeworkIds.has(item.id)
      );

      setStats({
        ...attendanceStats,
        assignedHomework: homeworkRows.length,
        pendingHomework: pendingHomework.length,
      });

      setHomework(pendingHomework.slice(0, 5));
      setUpcomingExams((examsResult.data || []) as ExamItem[]);
      setLatestResults((resultsResult.data || []) as ResultItem[]);
      setAnnouncements(
        (announcementsResult.data || []) as AnnouncementItem[]
      );

      const timetableRows = timetableResult.data || [];

      const todayLessons = timetableRows
        .filter((item) => {
          const day = String(item.day_of_week || "")
            .toLowerCase()
            .trim();

          return day === currentDay || day === currentDay.slice(0, 3);
        })
        .sort((a, b) =>
          String(a.start_time).localeCompare(String(b.start_time))
        );

      setTodayTimetable(todayLessons as TimetableItem[]);

      if (feesResult.error) {
        console.warn(
          "Student fee records are not available:",
          feesResult.error.message
        );
        setFees([]);
        setFeesAvailable(false);
      } else {
        setFees((feesResult.data || []) as FeeItem[]);
        setFeesAvailable(true);
      }
    } catch (err: unknown) {
      console.error("Student dashboard error:", err);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadDashboard();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    if (!supabase) return;

    setLoggingOut(true);

    await supabase.auth.signOut();

    router.replace("/login");
  }

  const outstandingFees = fees
    .filter((fee) => fee.status !== "paid")
    .reduce((total, fee) => total + Number(fee.amount || 0), 0);

  const unpaidFees = fees.filter((fee) => fee.status !== "paid").length;

  const attendancePercentage =
    stats.attendanceTotal > 0
      ? Math.round(
          ((stats.present + stats.late) / stats.attendanceTotal) * 100
        )
      : 0;

  if (loading) {
    return (
      <main className="zsd-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_PORTAL_CSS }}
        />
        <Loader2 className="zsd-spin" size={36} color="#b99250" />
        <p style={{ fontSize: 14, fontWeight: 600 }}>
          Loading your student portal...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="zsd-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_PORTAL_CSS }}
        />
        <div className="zsd-error-card">
          <GraduationCap size={42} color="#9e7634" style={{ margin: "0 auto" }} />
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>

          <button
            type="button"
            className="zsd-btn-gold"
            onClick={() => loadDashboard()}
          >
            <RefreshCw size={16} />
            <span>Try Again</span>
          </button>

          <button
            type="button"
            className="zsd-btn-light"
            onClick={handleLogout}
          >
            Back to Login
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="zsd-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_PORTAL_CSS }}
      />

      <div className="zsd-container">
        {/* TOP HEADER BAR */}
        <header className="zsd-topbar">
          <div className="zsd-brand">
            <div className="zsd-brand-icon">
              {institutionLogoUrl ? (
                <img
                  src={institutionLogoUrl}
                  alt={`${institutionName} Logo`}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <GraduationCap size={24} />
              )}
            </div>

            <div>
              <h1 className="zsd-brand-title">{institutionName}</h1>
              <span className="zsd-brand-sub">LEARN • GROW • SUCCEED</span>
            </div>
          </div>

          <div className="zsd-top-actions">
            <button
              type="button"
              className="zsd-action-btn icon-only"
              onClick={() => loadDashboard(true)}
              disabled={refreshing}
              aria-label="Refresh dashboard"
              title="Refresh dashboard"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "zsd-spin" : ""}
              />
            </button>

            <button
              type="button"
              className="zsd-action-btn logout-btn"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? (
                <Loader2 size={16} className="zsd-spin" />
              ) : (
                <LogOut size={16} />
              )}
              <span className="zsd-logout-label">
                {loggingOut ? "Signing out..." : "Logout"}
              </span>
            </button>
          </div>
        </header>

        {/* LIGHT LUXURY WELCOME HERO */}
        <section className="zsd-hero">
          <div className="zsd-hero-content">
            <span className="zsd-pill">
              <Sparkles size={12} />
              STUDENT PORTAL
            </span>
            <h2 className="zsd-hero-title">
              Welcome, {student?.full_name || "Student"}!
            </h2>
            <p className="zsd-hero-text">
              Your learning journey starts here. Stay informed, stay organized,
              and keep progressing across your classes.
            </p>
            <div className="zsd-hero-meta-row">
              <div className="zsd-hero-date">
                <CalendarDays size={14} />
                <span>
                  {new Date().toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              </div>

              {student?.department && (
                <div className="zsd-hero-dept">
                  <Layers size={13} />
                  <span>{student.department}</span>
                </div>
              )}

              <button
                type="button"
                className="zsd-hero-apply-btn"
                onClick={() => router.push("/student-dashboard/applications")}
              >
                <Send size={13} />
                <span>Send Application to Admin</span>
              </button>
            </div>
          </div>

          <div className="zsd-hero-emblem" aria-hidden="true">
            {institutionLogoUrl ? (
              <img
                src={institutionLogoUrl}
                alt={`${institutionName} Logo`}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <GraduationCap size={52} strokeWidth={1.5} />
            )}
          </div>
        </section>

        {/* MY PROFILE CARD */}
        <section className="zsd-card-section">
          <div className="zsd-section-head">
            <div className="zsd-section-title-group">
              <div className="zsd-profile-avatar">
                {student?.photo_url ? (
                  <img
                    src={student.photo_url}
                    alt={student.full_name || "Student"}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <User size={26} />
                )}
              </div>
              <div>
                <h3>My Profile</h3>
                <p>Your enrolled student details</p>
              </div>
            </div>

            {student?.photo_url && (
              <button
                type="button"
                className="zsd-download-hd-btn"
                onClick={() => void handleDownloadHdPhoto()}
                disabled={downloadingPhoto}
              >
                {downloadingPhoto ? (
                  <Loader2 size={14} className="zsd-spin" />
                ) : (
                  <Download size={14} />
                )}
                <span>
                  {downloadingPhoto ? "Downloading HD..." : "Download HD Photo"}
                </span>
              </button>
            )}
          </div>

          <div className="zsd-profile-grid">
            <div className="zsd-detail-box">
              <span>Student Name</span>
              <strong>{student?.full_name || "—"}</strong>
            </div>

            <div className="zsd-detail-box">
              <span>Admission Number</span>
              <strong>{student?.admission_no || "—"}</strong>
            </div>

            <div className="zsd-detail-box">
              <span>Class</span>
              <strong>{className}</strong>
            </div>

            <div className="zsd-detail-box">
              <span>Section</span>
              <strong>{section || "—"}</strong>
            </div>

            <div className="zsd-detail-box">
              <span>Department</span>
              <strong>{student?.department || "—"}</strong>
            </div>
          </div>
        </section>

        {/* OFFICIAL UNIFORM SAMPLE & DRESS CODE (READ-ONLY FROM ADMIN) */}
        {institutionId && (
          <InstitutionBrandingCard
            institutionId={institutionId}
            editable={false}
          />
        )}

        {/* KPI STATS GRID */}
        <section className="zsd-stats-grid">
          <div className="zsd-stat-card sage">
            <div className="zsd-stat-icon sage">
              <CalendarCheck size={20} />
            </div>
            <span className="zsd-stat-label">Attendance</span>
            <strong className="zsd-stat-value">{attendancePercentage}%</strong>
            <small className="zsd-stat-sub">
              {stats.present + stats.late} of {stats.attendanceTotal} records
            </small>
          </div>

          <div className="zsd-stat-card gold">
            <div className="zsd-stat-icon gold">
              <BookOpen size={20} />
            </div>
            <span className="zsd-stat-label">Pending Homework</span>
            <strong className="zsd-stat-value">{stats.pendingHomework}</strong>
            <small className="zsd-stat-sub">
              Out of {stats.assignedHomework} assigned
            </small>
          </div>

          <div className="zsd-stat-card lavender">
            <div className="zsd-stat-icon lavender">
              <ClipboardList size={20} />
            </div>
            <span className="zsd-stat-label">Upcoming Exams</span>
            <strong className="zsd-stat-value">{upcomingExams.length}</strong>
            <small className="zsd-stat-sub">Scheduled examinations</small>
          </div>

          <div className="zsd-stat-card azure">
            <div className="zsd-stat-icon azure">
              <Wallet size={20} />
            </div>
            <span className="zsd-stat-label">Outstanding Fees</span>
            <strong className="zsd-stat-value">
              {feesAvailable ? outstandingFees.toLocaleString() : "—"}
            </strong>
            <small className="zsd-stat-sub">
              {feesAvailable
                ? `${unpaidFees} unpaid or partial bills`
                : "Fee summary unavailable"}
            </small>
          </div>
        </section>

        {/* ATTENDANCE OVERVIEW */}
        <section className="zsd-card-section">
          <div className="zsd-section-head">
            <div className="zsd-section-title-group">
              <div className="zsd-section-badge-icon">
                <CalendarCheck size={20} />
              </div>
              <div>
                <h2>Attendance Overview</h2>
                <p>Your recorded class attendance</p>
              </div>
            </div>
          </div>

          <div className="zsd-att-grid">
            <div className="zsd-att-pill present">
              <CheckCircle2 size={19} />
              <div>
                <strong>{stats.present}</strong>
                <span>Present</span>
              </div>
            </div>

            <div className="zsd-att-pill absent">
              <XCircle size={19} />
              <div>
                <strong>{stats.absent}</strong>
                <span>Absent</span>
              </div>
            </div>

            <div className="zsd-att-pill late">
              <Clock size={19} />
              <div>
                <strong>{stats.late}</strong>
                <span>Late</span>
              </div>
            </div>

            <div className="zsd-att-pill leave">
              <AlertCircle size={19} />
              <div>
                <strong>{stats.leave}</strong>
                <span>Leave</span>
              </div>
            </div>
          </div>

          <div className="zsd-progress-track">
            <div
              className="zsd-progress-fill"
              style={{ width: `${attendancePercentage}%` }}
            />
          </div>

          <div className="zsd-progress-meta">
            <span>Attendance rate</span>
            <strong>{attendancePercentage}%</strong>
          </div>
        </section>

        {/* 2-COLUMN LIVE FEED GRID */}
        <section className="zsd-content-grid">
          {/* PENDING HOMEWORK */}
          <div className="zsd-panel">
            <div className="zsd-section-head">
              <div className="zsd-section-title-group">
                <div
                  className="zsd-section-badge-icon"
                  style={{
                    background: "#fbf0d8",
                    borderColor: "#e6d7b8",
                    color: "#9e7330",
                  }}
                >
                  <BookOpen size={19} />
                </div>
                <div>
                  <h2>Pending Homework</h2>
                  <p>Assignments awaiting submission</p>
                </div>
              </div>
            </div>

            {homework.length === 0 ? (
              <div className="zsd-empty">
                <CheckCircle2 size={26} />
                <p>You have no pending homework.</p>
              </div>
            ) : (
              <div className="zsd-list">
                {homework.map((item) => (
                  <div className="zsd-list-row" key={item.id}>
                    <div
                      className="zsd-row-icon"
                      style={{ background: "#fbf0d8", color: "#9e7330" }}
                    >
                      <FileText size={17} />
                    </div>
                    <div className="zsd-row-body">
                      <strong>{item.title}</strong>
                      <span>
                        {item.subject || "General"} · Due{" "}
                        {formatDate(item.due_date)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="zsd-panel-link"
              onClick={() => router.push("/student-dashboard/homework")}
            >
              <span>View all homework</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* UPCOMING EXAMINATIONS */}
          <div className="zsd-panel">
            <div className="zsd-section-head">
              <div className="zsd-section-title-group">
                <div
                  className="zsd-section-badge-icon"
                  style={{
                    background: "#f0ecfb",
                    borderColor: "#dcd3f7",
                    color: "#6b56a8",
                  }}
                >
                  <ClipboardList size={19} />
                </div>
                <div>
                  <h2>Upcoming Examinations</h2>
                  <p>Prepare for your next exams</p>
                </div>
              </div>
            </div>

            {upcomingExams.length === 0 ? (
              <div className="zsd-empty">
                <CalendarDays size={26} />
                <p>No upcoming examinations.</p>
              </div>
            ) : (
              <div className="zsd-list">
                {upcomingExams.slice(0, 5).map((exam) => (
                  <div className="zsd-list-row" key={exam.id}>
                    <div
                      className="zsd-row-icon"
                      style={{ background: "#f0ecfb", color: "#6b56a8" }}
                    >
                      <CalendarDays size={17} />
                    </div>
                    <div className="zsd-row-body">
                      <strong>{exam.name}</strong>
                      <span>{formatDate(exam.exam_date)}</span>
                    </div>
                    <span className="zsd-chip-upcoming">Upcoming</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="zsd-panel-link"
              onClick={() => router.push("/student-dashboard/examinations")}
            >
              <span>Open date sheet &amp; report card</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* LATEST RESULTS */}
          <div className="zsd-panel">
            <div className="zsd-section-head">
              <div className="zsd-section-title-group">
                <div
                  className="zsd-section-badge-icon"
                  style={{
                    background: "#e8f1fc",
                    borderColor: "#cdddf5",
                    color: "#2b6cb0",
                  }}
                >
                  <GraduationCap size={19} />
                </div>
                <div>
                  <h2>Latest Results</h2>
                  <p>Your recent examination performance</p>
                </div>
              </div>
            </div>

            {latestResults.length === 0 ? (
              <div className="zsd-empty">
                <ClipboardList size={26} />
                <p>No examination results available yet.</p>
              </div>
            ) : (
              <div className="zsd-list">
                {latestResults.map((result) => {
                  const percentage =
                    Number(result.total_marks) > 0
                      ? Math.round(
                          (Number(result.obtained_marks) /
                            Number(result.total_marks)) *
                            100
                        )
                      : 0;

                  return (
                    <div className="zsd-list-row" key={result.id}>
                      <div
                        className="zsd-row-icon"
                        style={{ background: "#e8f1fc", color: "#2b6cb0" }}
                      >
                        <ClipboardList size={17} />
                      </div>
                      <div className="zsd-row-body">
                        <strong>{result.subject}</strong>
                        <span>
                          {result.obtained_marks} / {result.total_marks} marks
                        </span>
                      </div>
                      <strong className="zsd-result-pct">
                        {percentage}%
                      </strong>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="zsd-panel-link"
              onClick={() => router.push("/student-dashboard/results")}
            >
              <span>View all results</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* TODAY'S TIMETABLE */}
          <div className="zsd-panel">
            <div className="zsd-section-head">
              <div className="zsd-section-title-group">
                <div
                  className="zsd-section-badge-icon"
                  style={{
                    background: "#e6f6f7",
                    borderColor: "#c5eaec",
                    color: "#1b7c82",
                  }}
                >
                  <Clock size={19} />
                </div>
                <div>
                  <h2>Today&apos;s Timetable</h2>
                  <p>{todayName()} · Your class schedule</p>
                </div>
              </div>
            </div>

            {todayTimetable.length === 0 ? (
              <div className="zsd-empty">
                <Clock size={26} />
                <p>No timetable entries for today.</p>
              </div>
            ) : (
              <div className="zsd-list">
                {todayTimetable.map((lesson) => (
                  <div className="zsd-list-row" key={lesson.id}>
                    <div
                      className="zsd-row-icon"
                      style={{ background: "#e6f6f7", color: "#1b7c82" }}
                    >
                      <BookOpen size={17} />
                    </div>
                    <div className="zsd-row-body">
                      <strong>{lesson.subject}</strong>
                      <span>
                        {formatTime(lesson.start_time)} –{" "}
                        {formatTime(lesson.end_time)}
                        {lesson.room ? ` · Room ${lesson.room}` : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="zsd-panel-link"
              onClick={() => router.push("/student-dashboard/timetable")}
            >
              <span>View full timetable</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* LATEST ANNOUNCEMENTS */}
          <div className="zsd-panel">
            <div className="zsd-section-head">
              <div className="zsd-section-title-group">
                <div
                  className="zsd-section-badge-icon"
                  style={{
                    background: "#fcecef",
                    borderColor: "#f3cfd6",
                    color: "#b34d66",
                  }}
                >
                  <Bell size={19} />
                </div>
                <div>
                  <h2>Latest Announcements</h2>
                  <p>Important school updates</p>
                </div>
              </div>
            </div>

            {announcements.length === 0 ? (
              <div className="zsd-empty">
                <Bell size={26} />
                <p>No new announcements.</p>
              </div>
            ) : (
              <div className="zsd-list">
                {announcements.map((announcement) => (
                  <div className="zsd-list-row" key={announcement.id}>
                    <div
                      className="zsd-row-icon"
                      style={{ background: "#fcecef", color: "#b34d66" }}
                    >
                      <Bell size={17} />
                    </div>
                    <div className="zsd-row-body">
                      <strong>{announcement.title}</strong>
                      <span>{formatDate(announcement.created_at)}</span>
                      <p className="zsd-ann-preview">{announcement.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="zsd-panel-link"
              onClick={() => router.push("/student-dashboard/announcements")}
            >
              <span>View announcements</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* FEE SUMMARY */}
          <div className="zsd-panel">
            <div className="zsd-section-head">
              <div className="zsd-section-title-group">
                <div
                  className="zsd-section-badge-icon"
                  style={{
                    background: "#e8f1fc",
                    borderColor: "#cdddf5",
                    color: "#2b6cb0",
                  }}
                >
                  <Wallet size={19} />
                </div>
                <div>
                  <h2>Fee Summary</h2>
                  <p>Your fee payment information</p>
                </div>
              </div>
            </div>

            {!feesAvailable ? (
              <div className="zsd-empty">
                <Wallet size={26} />
                <p>Fee information is not currently available.</p>
              </div>
            ) : fees.length === 0 ? (
              <div className="zsd-empty">
                <CheckCircle2 size={26} />
                <p>No fee bills found.</p>
              </div>
            ) : (
              <>
                <div className="zsd-fee-banner">
                  <span>Outstanding amount</span>
                  <strong>Rs. {outstandingFees.toLocaleString()}</strong>
                  <small>
                    {unpaidFees} unpaid or partial fee bills
                  </small>
                </div>

                <div className="zsd-list">
                  {fees.slice(0, 3).map((fee) => (
                    <div className="zsd-list-row" key={fee.id}>
                      <div
                        className="zsd-row-icon"
                        style={{ background: "#e8f1fc", color: "#2b6cb0" }}
                      >
                        <Wallet size={17} />
                      </div>
                      <div className="zsd-row-body">
                        <strong>
                          {fee.fee_month || fee.receipt_no || "Fee bill"}
                        </strong>
                        <span>
                          Rs. {Number(fee.amount).toLocaleString()} ·{" "}
                          {formatDate(fee.due_date)}
                        </span>
                      </div>
                      <span
                        className={`zsd-fee-badge ${
                          fee.status === "paid" ? "paid" : "unpaid"
                        }`}
                      >
                        {fee.status}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            <button
              type="button"
              className="zsd-panel-link"
              onClick={() => router.push("/student-dashboard/fees")}
            >
              <span>View fee details</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </section>

        {/* STUDENT SERVICES MODULES */}
        <section className="zsd-modules-section">
          <div className="zsd-section-head">
            <div className="zsd-section-title-group">
              <div className="zsd-section-badge-icon">
                <GraduationCap size={20} />
              </div>
              <div>
                <h2>Student Services</h2>
                <p>Access all your student portal modules</p>
              </div>
            </div>
          </div>

          <div className="zsd-modules-grid">
            {MODULES.map((module) => {
              const Icon = module.icon;

              return (
                <button
                  type="button"
                  key={module.title}
                  className="zsd-module-card"
                  onClick={() => router.push(module.href)}
                >
                  <div
                    className="zsd-module-icon"
                    style={{
                      color: module.color,
                      background: module.background,
                    }}
                  >
                    <Icon size={23} />
                  </div>

                  <div>
                    <h3>{module.title}</h3>
                    <p>{module.description}</p>
                  </div>

                  <div className="zsd-module-footer">
                    <span>Open Module</span>
                    <ArrowRight size={16} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <footer className="zsd-footer">
          <p>© 2026 {institutionName} · School &amp; College Management</p>
          <span>Contact your {institutionName} administrator for assistance.</span>
        </footer>
      </div>
    </main>
  );
}
