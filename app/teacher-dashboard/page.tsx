"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  GraduationCap,
  User,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Bell,
  LogOut,
  Loader2,
  Clock,
  Users,
  MapPin,
  Briefcase,
  ArrowRight,
  Sparkles,
  Download,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import InstitutionBrandingCard from "../components/InstitutionBrandingCard";

type TeacherData = {
  id: string;
  institution_id?: string | null;
  full_name: string;
  employee_no: string;
  designation: string | null;
  qualification: string | null;
  email: string | null;
  phone: string | null;
  status: string | null;
  photo_url?: string | null;
};

type ClassData = {
  id: string;
  name: string;
  section: string | null;
};

type Lesson = {
  id: string;
  class_id: string;
  subject: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string | null;
  className: string;
  section: string;
};

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function getHdPhotoUrl(url: string): string {
  if (url.includes("-thumb.webp")) {
    return url.replace("-thumb.webp", "-hd.webp");
  }
  return url;
}

// Temporary (1 hour) link, so photos can be kept private
async function signPhoto(url: string, hd = false): Promise<string | null> {
  const match = url.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/([^?]+)/);
  if (!supabase || !match) return null;
  const path = decodeURIComponent(match[2]);
  const { data } = await supabase.storage
    .from(match[1])
    .createSignedUrl(hd ? getHdPhotoUrl(path) : path, 3600);
  return data?.signedUrl ?? null;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (typeof err === "object" && err !== null) {
    const details = err as Record<string, unknown>;
    const parts = [
      details.message,
      details.details,
      details.hint,
      details.code,
    ].filter(
      (value) => typeof value === "string" && value.trim().length > 0
    );
    if (parts.length > 0) return parts.join(" | ");
    try {
      return JSON.stringify(err);
    } catch {
      return "An unknown database error occurred.";
    }
  }
  return String(err || "An unknown error occurred.");
}

const ZAMORA_TEACHER_PORTAL_CSS = `
  /* Ensure no global admin sidebar or "Back to Sidebar" bar appears on Teacher Portal */
  body:has(.ztd-shell) aside,
  body:has(.ztd-shell) [data-sidebar],
  body:has(.ztd-shell) .sidebar-back-bar,
  body:has(.ztd-shell) [aria-label*="sidebar" i],
  body:has(.ztd-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .ztd-shell {
    min-height: 100vh;
    width: 100%;
    overflow-x: hidden;
    background:
      radial-gradient(circle at 12% 0%, #fcf7ec 0%, transparent 45%),
      radial-gradient(circle at 92% 14%, #f4eff8 0%, transparent 42%),
      #faf8f3;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding: 16px 14px 52px;
  }

  .ztd-shell *,
  .ztd-shell *::before,
  .ztd-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .ztd-shell {
      padding: 26px 24px 64px;
    }
  }

  .ztd-container {
    width: 100%;
    max-width: 1220px;
    margin: 0 auto;
  }

  /* TOP BAR */
  .ztd-topbar {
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

  .ztd-brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .ztd-brand-icon {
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

  .ztd-brand-title {
    margin: 0;
    font-size: 19px;
    font-weight: 800;
    letter-spacing: 2px;
    color: #3d3a4f;
    line-height: 1.1;
  }

  .ztd-brand-sub {
    display: block;
    margin-top: 3px;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.6px;
    color: #9e7d45;
  }

  .ztd-logout-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 15px;
    border: 1px solid #e2d6be;
    border-radius: 11px;
    background: linear-gradient(145deg, #ffffff, #f8f3e8);
    color: #4b475c;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s ease;
    flex-shrink: 0;
  }

  .ztd-logout-btn:hover:not(:disabled) {
    border-color: #c7a25e;
    background: #fff9ed;
    color: #7d5c27;
  }

  .ztd-logout-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  /* LIGHT LUXURY WELCOME HERO */
  .ztd-hero {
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
    .ztd-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 32px 36px;
    }
  }

  .ztd-hero-content {
    min-width: 0;
    max-width: 620px;
  }

  .ztd-pill {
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

  .ztd-hero-title {
    margin: 13px 0 8px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 33px);
    font-weight: 800;
    letter-spacing: -0.4px;
    line-height: 1.2;
  }

  .ztd-hero-text {
    margin: 0;
    color: #6f6c7e;
    font-size: 13.5px;
    line-height: 1.65;
  }

  .ztd-hero-emblem {
    display: none;
  }

  @media (min-width: 768px) {
    .ztd-hero-emblem {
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

  /* COMPACT 3-COLUMN KPI STRIP */
  .ztd-stats-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 20px;
  }

  @media (min-width: 640px) {
    .ztd-stats-grid {
      gap: 16px;
      margin-bottom: 24px;
    }
  }

  .ztd-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    padding: 14px 12px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .ztd-stat-card {
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: 15px;
      padding: 20px;
      border-radius: 18px;
    }
  }

  .ztd-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .ztd-stat-card.gold::before {
    background: linear-gradient(90deg, #ebd094, #c2954b);
  }

  .ztd-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .ztd-stat-card.lavender::before {
    background: linear-gradient(90deg, #b5a7de, #7b68b8);
  }

  .ztd-stat-icon {
    width: 36px;
    height: 36px;
    flex-shrink: 0;
    border-radius: 11px;
    display: grid;
    place-items: center;
  }

  @media (min-width: 640px) {
    .ztd-stat-icon {
      width: 46px;
      height: 46px;
      border-radius: 13px;
    }
  }

  .ztd-stat-icon.gold {
    background: #fbf0d8;
    color: #9e7634;
  }

  .ztd-stat-icon.sage {
    background: #e6f5ee;
    color: #2f7d5e;
  }

  .ztd-stat-icon.lavender {
    background: #f0ecfb;
    color: #6b56a8;
  }

  .ztd-stat-label {
    display: block;
    color: #848799;
    font-size: 9.5px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  @media (min-width: 640px) {
    .ztd-stat-label {
      font-size: 11px;
      margin-bottom: 4px;
    }
  }

  .ztd-stat-value {
    display: block;
    margin-top: 3px;
    color: #363447;
    font-size: 18px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  @media (min-width: 640px) {
    .ztd-stat-value {
      font-size: 23px;
      margin-top: 0;
    }
  }

  /* SECTIONS */
  .ztd-card-section {
    margin-bottom: 24px;
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .ztd-card-section {
      padding: 26px;
      margin-bottom: 28px;
    }
  }

  .ztd-section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
  }

  .ztd-section-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .ztd-section-badge-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
    overflow: hidden;
  }

  .ztd-section-head h2,
  .ztd-section-head h3 {
    margin: 0;
    color: #3a374c;
    font-size: 18px;
    font-weight: 800;
  }

  @media (min-width: 640px) {
    .ztd-section-head h2,
    .ztd-section-head h3 {
      font-size: 20px;
    }
  }

  .ztd-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  /* TEACHER PROFILE PHOTO BAR */
  .ztd-profile-photo-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    margin-bottom: 16px;
    border: 1px solid #ebe2d0;
    border-radius: 14px;
    background: linear-gradient(145deg, #fffefb, #faf5ea);
  }

  .ztd-profile-avatar {
    width: 64px;
    height: 64px;
    flex-shrink: 0;
    border-radius: 50%;
    overflow: hidden;
    border: 2px solid #c59b43;
    background: #ffffff;
    display: grid;
    place-items: center;
    color: #9c8a70;
  }

  .ztd-profile-avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .ztd-profile-photo-meta {
    flex: 1;
    min-width: 160px;
  }

  .ztd-profile-photo-meta strong {
    display: block;
    color: #363447;
    font-size: 14.5px;
    font-weight: 800;
  }

  .ztd-profile-photo-meta span {
    display: block;
    margin-top: 2px;
    color: #7c7f91;
    font-size: 12px;
  }

  .ztd-download-photo-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 13px;
    border-radius: 10px;
    border: 1px solid #c59b43;
    background: #fbf6ea;
    color: #7d5b1b;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s ease;
  }

  .ztd-download-photo-btn:hover:not(:disabled) {
    background: #f4e8ca;
  }

  .ztd-download-photo-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  /* PROFILE GRID */
  .ztd-profile-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
  }

  @media (min-width: 560px) {
    .ztd-profile-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
  }

  @media (min-width: 900px) {
    .ztd-profile-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  .ztd-detail-box {
    padding: 13px 14px;
    border: 1px solid #f0e8d8;
    border-radius: 13px;
    background: #fcfaf5;
    min-width: 0;
  }

  .ztd-detail-box span {
    display: block;
    margin-bottom: 5px;
    color: #8b8e9e;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .ztd-detail-box strong {
    display: block;
    color: #38354a;
    font-size: 13.5px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .ztd-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    background: #e6f5ee;
    border: 1px solid #c5e6d5;
    color: #287354;
    font-size: 12px;
    font-weight: 700;
    text-transform: capitalize;
  }

  /* TIMETABLE: MOBILE CARDS + DESKTOP TABLE (ZERO OVERFLOW) */
  .ztd-lesson-cards {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }

  @media (min-width: 820px) {
    .ztd-lesson-cards {
      display: none;
    }
  }

  .ztd-lesson-card {
    padding: 15px 16px;
    border: 1px solid #ebe2d0;
    border-radius: 15px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
  }

  .ztd-lesson-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
  }

  .ztd-day-chip {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 8px;
    background: #f8edd5;
    border: 1px solid #e4cfa3;
    color: #8b672e;
    font-size: 11px;
    font-weight: 800;
  }

  .ztd-time-chip {
    color: #5c596e;
    font-size: 12px;
    font-weight: 700;
  }

  .ztd-lesson-subject {
    margin: 0 0 4px;
    color: #363447;
    font-size: 15px;
    font-weight: 800;
  }

  .ztd-lesson-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    color: #7c7f91;
    font-size: 12px;
  }

  .ztd-table-wrap {
    display: none;
  }

  @media (min-width: 820px) {
    .ztd-table-wrap {
      display: block;
      overflow: hidden;
      border: 1px solid #ebe2d0;
      border-radius: 15px;
      background: #ffffff;
    }
  }

  .ztd-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 13px;
  }

  .ztd-table th {
    padding: 14px 16px;
    border-bottom: 1px solid #ebe2d0;
    background: #faf5ea;
    color: #7d6d52;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }

  .ztd-table td {
    padding: 14px 16px;
    border-bottom: 1px solid #f3ede1;
    color: #4b485c;
    vertical-align: middle;
  }

  .ztd-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .ztd-table tbody tr:hover {
    background: #fcf9f2;
  }

  .ztd-room-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #6b687c;
    font-size: 12.5px;
    font-weight: 600;
  }

  .ztd-empty {
    padding: 36px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .ztd-empty h3 {
    margin: 10px 0 6px;
    color: #3a374c;
    font-size: 16px;
  }

  .ztd-empty p {
    max-width: 420px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  /* TEACHER SERVICES CARDS (NO UNDERLINED LINKS!) */
  .ztd-tools-section {
    margin-bottom: 24px;
  }

  .ztd-tools-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 13px;
  }

  @media (min-width: 600px) {
    .ztd-tools-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  @media (min-width: 960px) {
    .ztd-tools-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .ztd-tool-card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-width: 0;
    padding: 20px;
    border: 1px solid #e7decb;
    border-radius: 18px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 20px rgba(96, 78, 44, 0.04);
    text-decoration: none !important;
    color: inherit;
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  }

  .ztd-tool-card:hover {
    transform: translateY(-3px);
    border-color: #cfb074;
    box-shadow: 0 12px 28px rgba(150, 120, 66, 0.12);
    text-decoration: none !important;
  }

  .ztd-tool-top {
    display: flex;
    align-items: flex-start;
    gap: 14px;
  }

  .ztd-tool-icon {
    width: 46px;
    height: 46px;
    flex-shrink: 0;
    border-radius: 14px;
    display: grid;
    place-items: center;
  }

  .ztd-tool-title {
    margin: 0 0 5px;
    color: #363447;
    font-size: 15.5px;
    font-weight: 800;
    text-decoration: none !important;
  }

  .ztd-tool-desc {
    margin: 0;
    color: #7c7f91;
    font-size: 12.5px;
    line-height: 1.55;
    text-decoration: none !important;
  }

  .ztd-tool-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid #f2eadb;
    color: #967135;
    font-size: 11.5px;
    font-weight: 800;
    letter-spacing: 0.3px;
  }

  /* FOOTER */
  .ztd-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    text-align: center;
  }

  .ztd-footer p {
    margin: 0 0 4px;
    color: #5c596e;
    font-size: 12px;
    font-weight: 700;
  }

  .ztd-footer span {
    color: #9194a6;
    font-size: 11px;
  }

  /* LOADING & ERROR SCREENS */
  .ztd-state-screen {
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

  .ztd-error-card {
    width: 100%;
    max-width: 420px;
    padding: 32px 24px;
    border: 1px solid #e6d7b8;
    border-radius: 20px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 12px 32px rgba(105, 86, 48, 0.08);
  }

  .ztd-error-card h2 {
    margin: 14px 0 8px;
    color: #3a374c;
    font-size: 20px;
  }

  .ztd-error-card p {
    margin: 0 0 16px;
    color: #7c7f91;
    font-size: 13.5px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .ztd-btn-gold {
    width: 100%;
    border: 1px solid #b9985d;
    border-radius: 11px;
    padding: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-weight: 700;
    cursor: pointer;
  }

  .ztd-btn-light {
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

  .ztd-spin {
    animation: ztdSpin 1s linear infinite;
  }

  @keyframes ztdSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function TeacherDashboard() {
  const router = useRouter();

  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [institutionLogoUrl, setInstitutionLogoUrl] = useState<string | null>(
    null
  );
  const [teacher, setTeacher] = useState<TeacherData | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [downloadingPhoto, setDownloadingPhoto] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Remove any injected "Back to Sidebar" bar/button rendered by a global layout wrapper
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (bar && !bar.closest(".ztd-shell") && (bar.textContent?.trim().length ?? 0) < 60) {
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

    async function loadDashboard() {
      try {
        const client = supabase;

        if (!client) {
          throw new Error("Database connection is not configured.");
        }

        const {
          data: { user },
          error: authError,
        } = await client.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await client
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

        if (profile?.role === "student") {
          router.replace("/student-dashboard");
          return;
        }

        if (profile?.role !== "teacher") {
          await client.auth.signOut();
          router.replace("/login");
          return;
        }

        let teacherQuery = client
          .from("teachers")
          .select(
            "id, institution_id, full_name, employee_no, designation, qualification, email, phone, status, photo_url"
          )
          .eq("profile_id", user.id);

        if (profile.institution_id) {
          teacherQuery = teacherQuery.eq("institution_id", profile.institution_id);
        }

        const { data: teacherData, error: teacherError } =
          await teacherQuery.maybeSingle();

        if (teacherError) throw teacherError;

        if (!teacherData) {
          throw new Error(
            "Your teacher profile could not be found. Please contact your institution administrator."
          );
        }

        const activeInstitutionId =
          (teacherData as TeacherData).institution_id ||
          profile.institution_id ||
          null;

        if (!activeInstitutionId) {
          throw new Error(
            "Your teacher account is not linked to an institution. Please contact your administrator."
          );
        }

        const { data: inst } = await client
          .from("institutions")
          .select("name, logo_url")
          .eq("id", activeInstitutionId)
          .maybeSingle();

        const storedPhoto = (teacherData as TeacherData).photo_url;
        const photoLink = storedPhoto
          ? (await signPhoto(storedPhoto)) ?? storedPhoto
          : null;

        if (active) {
          setInstitutionId(activeInstitutionId);
          if (inst?.name) {
            setInstitutionName(inst.name);
          }
          setInstitutionLogoUrl(inst?.logo_url || null);
          setTeacher({ ...(teacherData as TeacherData), photo_url: photoLink });
        }

        const { data: lessonData, error: lessonError } = await client
          .from("timetable")
          .select(
            "id, class_id, subject, day_of_week, start_time, end_time, room"
          )
          .eq("institution_id", activeInstitutionId)
          .eq("teacher_id", teacherData.id);

        if (lessonError) throw lessonError;

        const timetableRows = lessonData ?? [];

        const classIds = Array.from(
          new Set(
            timetableRows.map((lesson) => lesson.class_id).filter(Boolean)
          )
        );

        let classMap = new Map<string, ClassData>();

        if (classIds.length > 0) {
          const { data: classData, error: classError } = await client
            .from("classes")
            .select("id, name, section")
            .eq("institution_id", activeInstitutionId)
            .in("id", classIds);

          if (classError) throw classError;

          classMap = new Map(
            (classData ?? []).map((item) => [item.id, item as ClassData])
          );
        }

        const formattedLessons: Lesson[] = timetableRows.map((lesson) => {
          const classInfo = classMap.get(lesson.class_id);

          return {
            id: lesson.id,
            class_id: lesson.class_id,
            subject: lesson.subject || "Subject not specified",
            day_of_week: lesson.day_of_week,
            start_time: lesson.start_time,
            end_time: lesson.end_time,
            room: lesson.room,
            className: classInfo?.name || "Class",
            section: classInfo?.section || "",
          };
        });

        const dayOrder = (day: string) => {
          const index = DAYS.findIndex(
            (item) => item.toLowerCase() === day.toLowerCase()
          );
          return index === -1 ? 99 : index;
        };

        formattedLessons.sort((a, b) => {
          const dayDifference =
            dayOrder(a.day_of_week) - dayOrder(b.day_of_week);
          if (dayDifference !== 0) return dayDifference;
          return a.start_time.localeCompare(b.start_time);
        });

        if (active) {
          setLessons(formattedLessons);
        }
      } catch (err: unknown) {
        console.error("Teacher dashboard error:", err);
        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    const client = supabase;
    if (!client) return;
    setLoggingOut(true);
    await client.auth.signOut();
    router.replace("/login");
  }

  async function handleDownloadPhoto() {
    if (!teacher?.photo_url || downloadingPhoto) return;
    setDownloadingPhoto(true);
    try {
      const hdUrl = await signPhoto(teacher.photo_url, true);
      let response = await fetch(hdUrl ?? teacher.photo_url);
      if (!response.ok) {
        response = await fetch(teacher.photo_url);
      }
      if (!response.ok) throw new Error("Failed to download photo.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const safeName = (teacher.full_name || teacher.employee_no || "teacher-photo")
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

  const assignedClasses = Array.from(
    new Set(lessons.map((lesson) => lesson.class_id))
  );

  const tools = [
    {
      title: "Student Attendance",
      description: "Mark and manage attendance for your classes.",
      icon: CalendarCheck,
      color: "#2b7a5b",
      background: "#e7f5ee",
      href: "/teacher-attendance",
    },
    {
      title: "Homework & Assignments",
      description: "Create assignments and manage student work.",
      icon: BookOpen,
      color: "#9e7330",
      background: "#fbf0d8",
      href: "/teacher-homework",
    },
    {
      title: "Examination Marks",
      description: "Enter and manage examination marks.",
      icon: ClipboardList,
      color: "#6b56a8",
      background: "#f0ecfb",
      href: "/teacher-examinations",
    },
    {
      title: "Student Submissions",
      description: "Review homework submitted by students.",
      icon: Users,
      color: "#2b6cb0",
      background: "#e8f1fc",
      href: "/teacher-submissions",
    },
    {
      title: "Announcements",
      description: "Stay informed about school announcements.",
      icon: Bell,
      color: "#b34d66",
      background: "#fcecef",
      href: "/teacher-announcements",
    },
  ];

  if (loading) {
    return (
      <main className="ztd-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_PORTAL_CSS }}
        />
        <Loader2 className="ztd-spin" size={36} color="#b99250" />
        <p style={{ fontSize: 14, fontWeight: 600 }}>
          Loading your teacher portal...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="ztd-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_PORTAL_CSS }}
        />
        <div className="ztd-error-card">
          <GraduationCap size={42} color="#9e7634" style={{ margin: "0 auto" }} />
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>

          <button
            type="button"
            className="ztd-btn-gold"
            onClick={() => window.location.reload()}
          >
            Try Again
          </button>

          <button
            type="button"
            className="ztd-btn-light"
            onClick={handleLogout}
          >
            Back to Login
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="ztd-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_PORTAL_CSS }}
      />

      <div className="ztd-container">
        {/* TOP HEADER BAR */}
        <header className="ztd-topbar">
          <div className="ztd-brand">
            <div className="ztd-brand-icon">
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
              <h1 className="ztd-brand-title">{institutionName}</h1>
              <span className="ztd-brand-sub">LEARN • GROW • SUCCEED</span>
            </div>
          </div>

          <button
            type="button"
            className="ztd-logout-btn"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? (
              <Loader2 size={16} className="ztd-spin" />
            ) : (
              <LogOut size={16} />
            )}
            <span>{loggingOut ? "Signing out..." : "Logout"}</span>
          </button>
        </header>

        {/* LIGHT LUXURY WELCOME HERO */}
        <section className="ztd-hero">
          <div className="ztd-hero-content">
            <span className="ztd-pill">
              <Sparkles size={12} />
              TEACHER PORTAL
            </span>
            <h2 className="ztd-hero-title">
              Welcome, {teacher?.full_name || "Teacher"}!
            </h2>
            <p className="ztd-hero-text">
              Manage your teaching activities, view your weekly timetable, and
              support your students&apos; learning journey.
            </p>
          </div>

          <div className="ztd-hero-emblem" aria-hidden="true">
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

        {/* COMPACT 3-COLUMN KPI STRIP */}
        <section className="ztd-stats-grid">
          <div className="ztd-stat-card gold">
            <div className="ztd-stat-icon gold">
              <Briefcase size={20} />
            </div>
            <div>
              <span className="ztd-stat-label">Employee No.</span>
              <strong className="ztd-stat-value">
                {teacher?.employee_no || "—"}
              </strong>
            </div>
          </div>

          <div className="ztd-stat-card sage">
            <div className="ztd-stat-icon sage">
              <Users size={20} />
            </div>
            <div>
              <span className="ztd-stat-label">Classes</span>
              <strong className="ztd-stat-value">
                {assignedClasses.length}
              </strong>
            </div>
          </div>

          <div className="ztd-stat-card lavender">
            <div className="ztd-stat-icon lavender">
              <BookOpen size={20} />
            </div>
            <div>
              <span className="ztd-stat-label">Lessons</span>
              <strong className="ztd-stat-value">{lessons.length}</strong>
            </div>
          </div>
        </section>

        {/* MY PROFILE CARD */}
        <section className="ztd-card-section">
          <div className="ztd-section-head">
            <div className="ztd-section-title-group">
              <div className="ztd-section-badge-icon">
                <User size={20} />
              </div>
              <div>
                <h3>My Profile</h3>
                <p>Your verified faculty credentials</p>
              </div>
            </div>
          </div>

          <div className="ztd-profile-photo-bar">
            <div className="ztd-profile-avatar">
              {teacher?.photo_url ? (
                <img
                  src={teacher.photo_url}
                  alt={teacher.full_name || "Teacher photo"}
                />
              ) : (
                <User size={28} />
              )}
            </div>

            <div className="ztd-profile-photo-meta">
              <strong>{teacher?.full_name || "Teacher"}</strong>
              <span>
                {teacher?.photo_url
                  ? "Official profile picture"
                  : "No profile picture uploaded yet"}
              </span>
            </div>

            {teacher?.photo_url && (
              <button
                type="button"
                className="ztd-download-photo-btn"
                onClick={() => void handleDownloadPhoto()}
                disabled={downloadingPhoto}
              >
                {downloadingPhoto ? (
                  <Loader2 size={14} className="ztd-spin" />
                ) : (
                  <Download size={14} />
                )}
                <span>
                  {downloadingPhoto ? "Downloading HD..." : "Download HD Photo"}
                </span>
              </button>
            )}
          </div>

          <div className="ztd-profile-grid">
            <div className="ztd-detail-box">
              <span>Teacher Name</span>
              <strong>{teacher?.full_name || "—"}</strong>
            </div>

            <div className="ztd-detail-box">
              <span>Employee Number</span>
              <strong>{teacher?.employee_no || "—"}</strong>
            </div>

            <div className="ztd-detail-box">
              <span>Designation</span>
              <strong style={{ textTransform: "capitalize" }}>
                {teacher?.designation || "—"}
              </strong>
            </div>

            <div className="ztd-detail-box">
              <span>Qualification</span>
              <strong>{teacher?.qualification || "—"}</strong>
            </div>

            <div className="ztd-detail-box">
              <span>Email</span>
              <strong>{teacher?.email || "—"}</strong>
            </div>

            <div className="ztd-detail-box">
              <span>Phone</span>
              <strong>{teacher?.phone || "—"}</strong>
            </div>

            <div className="ztd-detail-box">
              <span>Employment Status</span>
              <div>
                <span className="ztd-status-pill">
                  {teacher?.status || "Active"}
                </span>
              </div>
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

        {/* MY TIMETABLE SECTION */}
        <section className="ztd-card-section" id="my-timetable">
          <div className="ztd-section-head">
            <div className="ztd-section-title-group">
              <div className="ztd-section-badge-icon">
                <Clock size={20} />
              </div>
              <div>
                <h2>My Timetable</h2>
                <p>Your assigned classes and weekly lesson schedule</p>
              </div>
            </div>
          </div>

          {lessons.length === 0 ? (
            <div className="ztd-empty">
              <CalendarCheck size={34} style={{ margin: "0 auto" }} />
              <h3>No lessons assigned yet</h3>
              <p>
                Your administrator has not assigned any timetable lessons to
                your teacher account.
              </p>
            </div>
          ) : (
            <>
              {/* MOBILE & TABLET SCHEDULE CARDS */}
              <div className="ztd-lesson-cards">
                {lessons.map((lesson) => (
                  <article key={lesson.id} className="ztd-lesson-card">
                    <div className="ztd-lesson-top">
                      <span className="ztd-day-chip">
                        {lesson.day_of_week}
                      </span>
                      <span className="ztd-time-chip">
                        {lesson.start_time?.slice(0, 5)} –{" "}
                        {lesson.end_time?.slice(0, 5)}
                      </span>
                    </div>
                    <h4 className="ztd-lesson-subject">{lesson.subject}</h4>
                    <div className="ztd-lesson-meta">
                      <span>
                        <strong>{lesson.className}</strong>
                        {lesson.section ? ` (Sec ${lesson.section})` : ""}
                      </span>
                      {lesson.room && (
                        <span className="ztd-room-badge">
                          <MapPin size={13} />
                          Room {lesson.room}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              {/* DESKTOP SCHEDULE TABLE */}
              <div className="ztd-table-wrap">
                <table className="ztd-table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Time</th>
                      <th>Class</th>
                      <th>Subject</th>
                      <th>Room</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lessons.map((lesson) => (
                      <tr key={lesson.id}>
                        <td>
                          <span className="ztd-day-chip">
                            {lesson.day_of_week}
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                          {lesson.start_time?.slice(0, 5)} –{" "}
                          {lesson.end_time?.slice(0, 5)}
                        </td>
                        <td>
                          <strong style={{ color: "#363447" }}>
                            {lesson.className}
                          </strong>
                          {lesson.section && (
                            <span
                              style={{
                                display: "block",
                                fontSize: 11,
                                color: "#848799",
                              }}
                            >
                              Section {lesson.section}
                            </span>
                          )}
                        </td>
                        <td style={{ fontWeight: 600 }}>{lesson.subject}</td>
                        <td>
                          {lesson.room ? (
                            <span className="ztd-room-badge">
                              <MapPin size={13} />
                              {lesson.room}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* TEACHER SERVICES */}
        <section className="ztd-tools-section">
          <div className="ztd-section-head">
            <div className="ztd-section-title-group">
              <div className="ztd-section-badge-icon">
                <GraduationCap size={20} />
              </div>
              <div>
                <h2>Teacher Services</h2>
                <p>Quick access to your daily classroom tools</p>
              </div>
            </div>
          </div>

          <div className="ztd-tools-grid">
            {tools.map((tool) => {
              const Icon = tool.icon;

              return (
                <Link
                  href={tool.href}
                  className="ztd-tool-card"
                  key={tool.title}
                >
                  <div className="ztd-tool-top">
                    <div
                      className="ztd-tool-icon"
                      style={{
                        color: tool.color,
                        background: tool.background,
                      }}
                    >
                      <Icon size={22} />
                    </div>

                    <div>
                      <h3 className="ztd-tool-title">{tool.title}</h3>
                      <p className="ztd-tool-desc">{tool.description}</p>
                    </div>
                  </div>

                  <div className="ztd-tool-footer">
                    <span>Open service</span>
                    <ArrowRight size={15} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <footer className="ztd-footer">
          <p>© 2026 {institutionName} · School &amp; College Management</p>
          <span>Contact your {institutionName} administrator for assistance.</span>
        </footer>
      </div>
    </main>
  );
}
