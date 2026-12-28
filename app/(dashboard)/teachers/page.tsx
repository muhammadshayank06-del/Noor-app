"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import ProfilePhotoUploader from "../../components/ProfilePhotoUploader";

type Teacher = {
  id: string;
  profile_id?: string | null;
  employee_no: string;
  full_name: string;
  username?: string | null;
  email: string | null;
  phone: string | null;
  gender: string | null;
  designation: string | null;
  qualification: string | null;
  address: string | null;
  joining_date: string | null;
  salary: number | null;
  status: string | null;
  photo_url?: string | null;
  institution_id?: string | null;
};

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type AuthContext = {
  role: "platform_owner" | "admin";
  institutionId: string | null;
};

type TeacherForm = {
  employee_no: string;
  full_name: string;
  username: string;
  email: string;
  password: string;
  phone: string;
  gender: string;
  designation: string;
  qualification: string;
  address: string;
  joining_date: string;
  salary: string;
  status: string;
  photo_url: string | null;
};

const EMPTY_FORM: TeacherForm = {
  employee_no: "",
  full_name: "",
  username: "",
  email: "",
  password: "",
  phone: "",
  gender: "",
  designation: "",
  qualification: "",
  address: "",
  joining_date: "",
  salary: "",
  status: "active",
  photo_url: null,
};

const SUPABASE_UNAVAILABLE_ERROR =
  "Supabase client is not configured. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.";

function getHdPhotoUrl(url: string): string {
  if (url.includes("-thumb.webp")) {
    return url.replace("-thumb.webp", "-hd.webp");
  }
  return url;
}

const nullableText = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const nullableNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatSalary = (salary: number | null) =>
  salary !== null && salary !== undefined
    ? `Rs. ${salary.toLocaleString("en-PK")}`
    : "-";

// Parse YYYY-MM-DD in local time to prevent UTC timezone day-shift bugs
const formatJoiningDate = (value: string | null) => {
  if (!value) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  const parsed = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const escapeCsvCell = (value: string | number | null | undefined) => {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const getNextMonthLabel = () => {
  const nextMonth = new Date();
  nextMonth.setDate(1);
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  return nextMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
};

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const ZAMORA_TEACHERS_CSS = `
  .zamora-teachers-page {
    width: 100%;
    max-width: 1320px;
    margin: 0 auto;
    padding: 18px 14px 48px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-teachers-page *,
  .zamora-teachers-page *::before,
  .zamora-teachers-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-teachers-page {
      padding: 28px 24px 64px;
    }
  }

  .zt-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 22px 20px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zt-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 28px 32px;
    }
  }

  .zt-hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .zt-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 11px;
    margin-bottom: 8px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.88);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zt-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zt-title {
    margin: 0;
    color: #454258;
    font-size: 23px;
    font-weight: 800;
    letter-spacing: -0.4px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zt-title {
      font-size: 28px;
    }
  }

  .zt-subtitle {
    margin: 5px 0 0;
    max-width: 600px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.5;
  }

  /* Tenant Context Bar */
  .zt-tenant-bar {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 18px;
    margin-bottom: 18px;
    border: 1px solid #e3d5ba;
    border-radius: 14px;
    background: #fffdf7;
  }

  @media (min-width: 640px) {
    .zt-tenant-bar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zt-tenant-label {
    font-size: 12px;
    font-weight: 800;
    color: #6b4f26;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zt-tenant-select {
    min-height: 40px;
    padding: 8px 12px;
    border: 1px solid #d9c6a3;
    border-radius: 10px;
    background: #ffffff;
    color: #30344b;
    font-size: 13.5px;
    font-weight: 600;
    outline: none;
  }

  .zt-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 43px;
    padding: 0 20px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
    white-space: nowrap;
  }

  .zt-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zt-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .zt-btn-green {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 43px;
    padding: 0 18px;
    border: 1px solid #276e56;
    border-radius: 12px;
    background: linear-gradient(135deg, #3f9678, #2d7c61);
    color: #ffffff;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(45, 124, 97, 0.24);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
    white-space: nowrap;
  }

  .zt-btn-green:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(45, 124, 97, 0.34);
  }

  .zt-btn-green:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .zt-btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid #e1d5c0;
    border-radius: 11px;
    background: linear-gradient(145deg, #fffefa, #f8f3e9);
    color: #454258;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: border-color 0.18s ease, background 0.18s ease;
  }

  .zt-btn-secondary:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zt-btn-secondary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zt-btn-gold-outline {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 12px;
    border: 1px solid #c59b43;
    border-radius: 11px;
    background: #fbf6ea;
    color: #7d5b1b;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.18s ease;
  }

  .zt-btn-gold-outline:hover:not(:disabled) {
    background: #f4e8ca;
  }

  .zt-btn-gold-outline:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .zt-btn-danger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid #f2cfd6;
    border-radius: 11px;
    background: #fff6f8;
    color: #b84a62;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.18s ease, border-color 0.18s ease;
  }

  .zt-btn-danger:hover:not(:disabled) {
    border-color: #e4a6b4;
    background: #ffecef;
  }

  .zt-alert {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 16px;
    border-radius: 12px;
    font-size: 13px;
    line-height: 1.5;
  }

  .zt-alert-error {
    border: 1px solid #f1c6ce;
    background: #fff4f6;
    color: #a3384f;
  }

  .zt-alert-success {
    border: 1px solid #c6e5d5;
    background: #f1fbf6;
    color: #266b4e;
  }

  .zt-alert-dismiss {
    border: 0;
    background: transparent;
    color: inherit;
    font-size: 12px;
    font-weight: 700;
    text-decoration: underline;
    cursor: pointer;
    flex-shrink: 0;
  }

  /* Compact 3-Column KPI Strip */
  .zt-stats-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 16px;
  }

  @media (min-width: 640px) {
    .zt-stats-grid {
      gap: 14px;
      margin-bottom: 20px;
    }
  }

  .zt-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    padding: 13px 12px;
    border: 1px solid #e8dfd0;
    border-radius: 15px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 5px 16px rgba(89, 72, 39, 0.04);
  }

  @media (min-width: 640px) {
    .zt-stat-card {
      flex-direction: row;
      align-items: center;
      padding: 18px 20px;
      border-radius: 16px;
    }
  }

  .zt-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 12px;
    right: 12px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zt-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zt-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zt-stat-card.slate::before {
    background: linear-gradient(90deg, #b8becf, #7d859c);
  }

  .zt-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 9.5px;
    font-weight: 800;
    letter-spacing: 0.7px;
    text-transform: uppercase;
  }

  @media (min-width: 640px) {
    .zt-stat-label {
      font-size: 11px;
    }
  }

  .zt-stat-value {
    margin: 4px 0 0;
    color: #3d3a4f;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.1;
  }

  @media (min-width: 640px) {
    .zt-stat-value {
      font-size: 28px;
      margin-top: 6px;
    }
  }

  .zt-stat-icon {
    display: none;
  }

  @media (min-width: 640px) {
    .zt-stat-icon {
      width: 44px;
      height: 44px;
      flex-shrink: 0;
      display: grid;
      place-items: center;
      border-radius: 13px;
    }
  }

  .zt-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zt-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  .zt-stat-icon.slate {
    background: #eceef5;
    color: #6b7287;
  }

  .zt-toolbar {
    padding: 14px 16px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.04);
  }

  @media (min-width: 640px) {
    .zt-toolbar {
      padding: 16px 18px;
      margin-bottom: 20px;
    }
  }

  .zt-toolbar-controls {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  @media (min-width: 640px) {
    .zt-toolbar-controls {
      flex-direction: row;
      align-items: center;
      gap: 12px;
    }
  }

  .zt-search-wrap {
    position: relative;
    flex: 1;
  }

  .zt-search-icon {
    position: absolute;
    left: 13px;
    top: 50%;
    transform: translateY(-50%);
    color: #9b95a3;
    pointer-events: none;
  }

  .zt-input,
  .zt-select,
  .zt-textarea {
    width: 100%;
    min-width: 0;
    padding: 10px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 11px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 13px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zt-search-wrap .zt-input {
    padding-left: 38px;
  }

  .zt-input:focus,
  .zt-select:focus,
  .zt-textarea:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zt-filter-select {
    width: 100%;
  }

  @media (min-width: 640px) {
    .zt-filter-select {
      width: 190px;
      flex-shrink: 0;
    }
  }

  .zt-toolbar-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-top: 11px;
    padding-top: 11px;
    border-top: 1px solid #f0e9dc;
    color: #85899b;
    font-size: 12px;
  }

  .zt-toolbar-meta-left {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
  }

  .zt-toolbar-meta-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .zt-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    text-transform: capitalize;
    white-space: nowrap;
  }

  .zt-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }

  .zt-status.active {
    background: #e4f4ec;
    color: #2b7556;
    border: 1px solid #c5e6d5;
  }

  .zt-status.active .zt-status-dot {
    background: #36946d;
  }

  .zt-status.inactive {
    background: #f0f1f6;
    color: #676c80;
    border: 1px solid #dfe2ec;
  }

  .zt-status.inactive .zt-status-dot {
    background: #8b90a3;
  }

  .zt-cards-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 680px) {
    .zt-cards-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 1024px) {
    .zt-cards-grid {
      display: none;
    }
  }

  .zt-card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 18px;
    border: 1px solid #e6dac4;
    border-radius: 18px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 8px 22px rgba(89, 72, 39, 0.06);
  }

  .zt-card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .zt-teacher-identity {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .zt-avatar {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    border: 1px solid #dfc693;
    border-radius: 13px;
    background: linear-gradient(145deg, #f7e8c9, #e3c88b);
    color: #6b4f26;
    font-size: 15px;
    font-weight: 800;
  }

  .zt-avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .zt-teacher-name {
    margin: 0;
    color: #3d3a4f;
    font-size: 15.5px;
    font-weight: 800;
    word-break: break-word;
  }

  .zt-teacher-role {
    margin: 2px 0 0;
    color: #85899b;
    font-size: 12px;
    text-transform: capitalize;
  }

  .zt-card-details {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin: 15px 0;
    padding: 13px 14px;
    border: 1px solid #efe7d8;
    border-radius: 13px;
    background: #fcfaf4;
  }

  .zt-detail-full {
    grid-column: span 2;
  }

  .zt-detail-label {
    display: block;
    color: #9396a6;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zt-detail-value {
    display: block;
    margin-top: 3px;
    color: #3d3a4f;
    font-size: 13px;
    font-weight: 700;
    word-break: break-word;
  }

  .zt-card-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .zt-card-actions > button {
    flex: 1;
    min-width: 90px;
  }

  .zt-table-wrap {
    display: none;
  }

  @media (min-width: 1024px) {
    .zt-table-wrap {
      display: block;
      overflow: hidden;
      border: 1px solid #e8dfd0;
      border-radius: 16px;
      background: #fffefa;
      box-shadow: 0 8px 24px rgba(89, 72, 39, 0.05);
    }
  }

  .zt-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 13px;
  }

  .zt-table th {
    padding: 15px 18px;
    border-bottom: 1px solid #e8dfd0;
    background: #f8f3e8;
    color: #7c6d53;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }

  .zt-table td {
    padding: 15px 18px;
    border-bottom: 1px solid #f2ece0;
    color: #454258;
    vertical-align: middle;
  }

  .zt-table tbody tr:hover {
    background: #fcf8ef;
  }

  .zt-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .zt-table-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }

  .zt-empty {
    padding: 44px 20px;
    border: 1px dashed #dccda8;
    border-radius: 16px;
    background: #fffdf8;
    text-align: center;
  }

  .zt-empty h3 {
    margin: 0;
    color: #454258;
    font-size: 16px;
  }

  .zt-empty p {
    margin: 6px 0 0;
    color: #85899b;
    font-size: 13px;
  }

  .zt-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 0;
    background: rgba(34, 31, 46, 0.58);
    backdrop-filter: blur(3px);
  }

  @media (min-width: 640px) {
    .zt-modal-backdrop {
      align-items: center;
      padding: 16px;
    }
  }

  .zt-modal {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 720px;
    max-height: 94dvh;
    overflow: hidden;
    border: 1px solid #e2d3b5;
    border-radius: 22px 22px 0 0;
    background: #fffdf8;
    box-shadow: 0 24px 60px rgba(34, 31, 46, 0.25);
  }

  @media (min-width: 640px) {
    .zt-modal {
      max-height: 90dvh;
      border-radius: 22px;
    }
  }

  .zt-modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 22px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f7f0e2);
  }

  .zt-modal-eyebrow {
    display: block;
    color: #a1844e;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.4px;
    text-transform: uppercase;
  }

  .zt-modal-title {
    margin: 3px 0 0;
    color: #454258;
    font-size: 19px;
    font-weight: 800;
  }

  .zt-modal-close {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border: 1px solid #e2d5be;
    border-radius: 50%;
    background: #ffffff;
    color: #6b6478;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
  }

  .zt-modal-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 20px 22px;
  }

  .zt-info-box {
    padding: 13px 15px;
    margin-bottom: 18px;
    border: 1px solid #e6d5b2;
    border-radius: 12px;
    background: #fbf4e4;
    color: #74582b;
    font-size: 12.5px;
    line-height: 1.55;
  }

  .zt-info-box-green {
    padding: 13px 15px;
    margin-bottom: 18px;
    border: 1px solid #bfe3cf;
    border-radius: 12px;
    background: #f1faf5;
    color: #1f6b4e;
    font-size: 12.5px;
    line-height: 1.55;
  }

  .zt-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 15px;
  }

  @media (min-width: 640px) {
    .zt-form-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .zt-field-full {
    grid-column: 1 / -1;
  }

  .zt-label {
    display: block;
    margin-bottom: 6px;
    color: #5c576b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .zt-hint {
    display: block;
    margin-top: 5px;
    color: #8b8e9e;
    font-size: 11px;
  }

  .zt-password-wrap {
    position: relative;
  }

  .zt-password-wrap .zt-input {
    padding-right: 60px;
  }

  .zt-password-toggle {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    border: 0;
    background: transparent;
    color: #9e7b42;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  }

  .zt-modal-footer {
    display: flex;
    flex-direction: column-reverse;
    gap: 10px;
    padding: 16px 22px;
    border-top: 1px solid #ebe2d2;
    background: #faf6ed;
  }

  @media (min-width: 640px) {
    .zt-modal-footer {
      flex-direction: row;
      justify-content: flex-end;
    }
  }
`;

export default function TeachersPage() {
  const router = useRouter();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");
  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(null);
  const [authorized, setAuthorized] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingPhotoId, setDownloadingPhotoId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState<TeacherForm>(EMPTY_FORM);

  // Bulk Next-Month Salary Generator State
  const [salaryModalOpen, setSalaryModalOpen] = useState(false);
  const [salaryMonthLabel, setSalaryMonthLabel] = useState<string>(() =>
    getNextMonthLabel()
  );
  const [generatingSalaries, setGeneratingSalaries] = useState(false);
  const [salaryModalError, setSalaryModalError] = useState<string | null>(null);

  const verifyAdmin = useCallback(async (): Promise<AuthContext | null> => {
    const client = supabase;

    if (!client) {
      setError(SUPABASE_UNAVAILABLE_ERROR);
      return null;
    }

    const { data: userData, error: userError } = await client.auth.getUser();

    if (userError || !userData.user) {
      await client.auth.signOut();
      router.replace("/login");
      return null;
    }

    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("role, institution_id")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await client.auth.signOut();
      router.replace("/login");
      return null;
    }

    const role = profile.role as "platform_owner" | "admin";
    setUserRole(role);
    setAuthorized(true);

    return {
      role,
      institutionId: profile.institution_id ?? null,
    };
  }, [router]);

  const fetchTeachersForInstitution = useCallback(
    async (targetInstitutionId: string) => {
      setLoading(true);
      setError(null);

      const client = supabase;

      if (!client) {
        setError(SUPABASE_UNAVAILABLE_ERROR);
        setTeachers([]);
        setLoading(false);
        return;
      }

      if (!targetInstitutionId) {
        setTeachers([]);
        setLoading(false);
        return;
      }

      // Join profiles to fetch each teacher's login username
      const { data, error: fetchError } = await client
        .from("teachers")
        .select("*, profiles:profile_id(username)")
        .eq("institution_id", targetInstitutionId)
        .order("full_name", { ascending: true });

      if (fetchError) {
        const { data: plainData, error: plainError } = await client
          .from("teachers")
          .select("*")
          .eq("institution_id", targetInstitutionId)
          .order("full_name", { ascending: true });

        if (plainError) {
          setError(plainError.message);
          setTeachers([]);
        } else {
          setTeachers((plainData as Teacher[]) ?? []);
        }
      } else {
        const mapped = (data ?? []).map((row: Record<string, unknown>) => {
          const profileObj = row.profiles as { username?: string | null } | null;
          return {
            ...(row as unknown as Teacher),
            username:
              profileObj?.username ??
              (typeof row.username === "string" ? row.username : null),
          };
        });
        setTeachers(mapped);
      }

      setLoading(false);
    },
    []
  );

  useEffect(() => {
    let active = true;

    async function init() {
      const client = supabase;
      if (!client) {
        setError(SUPABASE_UNAVAILABLE_ERROR);
        setLoading(false);
        return;
      }

      const auth = await verifyAdmin();
      if (!active || !auth) {
        if (active) setLoading(false);
        return;
      }

      if (auth.role === "admin") {
        if (!auth.institutionId) {
          setError(
            "Your admin account is not linked to an institution. Please contact the Platform Owner."
          );
          setLoading(false);
          return;
        }

        setSelectedInstitutionId(auth.institutionId);
        await fetchTeachersForInstitution(auth.institutionId);
        return;
      }

      // Platform Owner: load available institutions so they can manage any campus
      const { data: instList, error: instError } = await client
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (!active) return;

      if (instError) {
        setError(instError.message);
        setLoading(false);
        return;
      }

      const available = (instList as InstitutionOption[]) || [];
      setInstitutions(available);

      const defaultInstId = available[0]?.id || "";
      setSelectedInstitutionId(defaultInstId);

      if (defaultInstId) {
        await fetchTeachersForInstitution(defaultInstId);
      } else {
        setError(
          "No institutions found yet. Create an institution in the Platform Owner Console first."
        );
        setLoading(false);
      }
    }

    void init();

    return () => {
      active = false;
    };
  }, [verifyAdmin, fetchTeachersForInstitution]);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    setModalOpen(false);
    setSalaryModalOpen(false);
    setEditingTeacher(null);
    setForm(EMPTY_FORM);
    setSalaryModalError(null);
    setSuccess(null);
    setError(null);
    await fetchTeachersForInstitution(newInstitutionId);
  }

  async function handleDownloadHdPhoto(teacher: Teacher) {
    if (!teacher.photo_url || downloadingPhotoId) return;
    setDownloadingPhotoId(teacher.id);
    try {
      const hdUrl = getHdPhotoUrl(teacher.photo_url);
      let response = await fetch(hdUrl);
      if (!response.ok && hdUrl !== teacher.photo_url) {
        response = await fetch(teacher.photo_url);
      }
      if (!response.ok) throw new Error("Failed to download HD photo.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const safeName = (
        teacher.full_name ||
        teacher.employee_no ||
        "teacher-photo"
      )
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
      setError(
        err instanceof Error ? err.message : "Failed to download HD photo."
      );
    } finally {
      setDownloadingPhotoId(null);
    }
  }

  useEffect(() => {
    if (!modalOpen && !salaryModalOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !generatingSalaries) {
        setModalOpen(false);
        setSalaryModalOpen(false);
        setEditingTeacher(null);
        setForm(EMPTY_FORM);
        setError(null);
        setSalaryModalError(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalOpen, salaryModalOpen, saving, generatingSalaries]);

  const filteredTeachers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return teachers.filter((teacher) => {
      const matchesStatus =
        statusFilter === "all" ||
        (teacher.status ?? "").toLowerCase() === statusFilter;

      if (!matchesStatus) return false;
      if (!query) return true;

      const searchableText = [
        teacher.id,
        teacher.full_name,
        teacher.employee_no,
        teacher.username,
        teacher.email,
        teacher.phone,
        teacher.designation,
        teacher.qualification,
        teacher.address,
        teacher.gender,
        teacher.joining_date,
        teacher.status,
        teacher.salary !== null && teacher.salary !== undefined
          ? String(teacher.salary)
          : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [teachers, search, statusFilter]);

  const activeCount = useMemo(
    () =>
      teachers.filter(
        (teacher) => (teacher.status ?? "").toLowerCase() === "active"
      ).length,
    [teachers]
  );

  const inactiveCount = useMemo(
    () =>
      teachers.filter(
        (teacher) => (teacher.status ?? "").toLowerCase() === "inactive"
      ).length,
    [teachers]
  );

  const eligibleSalaryTeachers = useMemo(
    () =>
      teachers.filter(
        (t) =>
          (t.status ?? "").toLowerCase() === "active" &&
          Number(t.salary ?? 0) > 0
      ),
    [teachers]
  );

  const eligibleSalaryTotal = useMemo(
    () =>
      eligibleSalaryTeachers.reduce(
        (sum, t) => sum + Number(t.salary ?? 0),
        0
      ),
    [eligibleSalaryTeachers]
  );

  const handleExportCsv = () => {
    if (filteredTeachers.length === 0) return;

    const headers = [
      "Employee No",
      "Full Name",
      "Username",
      "Designation",
      "Qualification",
      "Gender",
      "Phone",
      "Email",
      "Joining Date",
      "Salary (PKR)",
      "Status",
      "Address",
    ];

    const rows = filteredTeachers.map((t) =>
      [
        t.employee_no,
        t.full_name,
        t.username ?? "",
        t.designation ?? "",
        t.qualification ?? "",
        t.gender ?? "",
        t.phone ?? "",
        t.email ?? "",
        t.joining_date ?? "",
        t.salary ?? "",
        t.status ?? "",
        t.address ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const dateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const link = document.createElement("a");
    link.href = url;
    link.download = `teachers-directory-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openGenerateSalariesModal = () => {
    setSalaryMonthLabel(getNextMonthLabel());
    setSalaryModalError(null);
    setError(null);
    setSuccess(null);
    setSalaryModalOpen(true);
  };

  const handleGenerateNextMonthSalaries = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    const client = supabase;
    if (!client) {
      setSalaryModalError(SUPABASE_UNAVAILABLE_ERROR);
      return;
    }

    const targetMonth = salaryMonthLabel.trim();
    if (!targetMonth) {
      setSalaryModalError("Please enter a target month (e.g. January 2027).");
      return;
    }

    if (!selectedInstitutionId) {
      setSalaryModalError("No institution selected.");
      return;
    }

    if (eligibleSalaryTeachers.length === 0) {
      setSalaryModalError(
        "No active teachers with a monthly salary greater than Rs. 0 were found."
      );
      return;
    }

    setGeneratingSalaries(true);
    setSalaryModalError(null);

    // Match TeacherMasterSalaryModal: try teacher_salaries first, fallback to staff_salaries
    let tableUsed = "teacher_salaries";
    let existingRes = await client
      .from("teacher_salaries")
      .select("teacher_id, title, month, status")
      .eq("institution_id", selectedInstitutionId)
      .eq("month", targetMonth);

    if (existingRes.error) {
      tableUsed = "staff_salaries";
      existingRes = await client
        .from("staff_salaries")
        .select("teacher_id, title, month, status")
        .eq("institution_id", selectedInstitutionId)
        .eq("month", targetMonth);
    }

    if (existingRes.error) {
      setGeneratingSalaries(false);
      setSalaryModalError(
        `Could not check existing salaries: ${existingRes.error.message}`
      );
      return;
    }

    const alreadyGeneratedTeacherIds = new Set<string>();
    (existingRes.data ?? []).forEach((row) => {
      const titleLower = String(row.title ?? "").toLowerCase();
      const statusLower = String(row.status ?? "").toLowerCase();
      // Ignore advance salary entries so they don't block monthly salary billing
      if (statusLower === "advance" || titleLower.includes("advance salary")) {
        return;
      }
      if (row.teacher_id) {
        alreadyGeneratedTeacherIds.add(String(row.teacher_id));
      }
    });

    const teachersToBill = eligibleSalaryTeachers.filter(
      (t) => !alreadyGeneratedTeacherIds.has(t.id)
    );

    if (teachersToBill.length === 0) {
      setGeneratingSalaries(false);
      setSalaryModalOpen(false);
      setSuccess(
        `All ${eligibleSalaryTeachers.length} active teacher(s) already have a salary entry for ${targetMonth}. No duplicates created.`
      );
      return;
    }

    const rowsToInsert = teachersToBill.map((t) => ({
      institution_id: selectedInstitutionId,
      teacher_id: t.id,
      title: "Monthly Salary",
      month: targetMonth,
      amount: Number(t.salary ?? 0),
      bonus: 0,
      deduction: 0,
      paid_amount: 0,
      status: "pending",
      paid_at: null,
      remarks: `Auto-generated monthly salary for ${targetMonth}`,
    }));

    const { error: insertError } = await client
      .from(tableUsed)
      .insert(rowsToInsert);

    setGeneratingSalaries(false);

    if (insertError) {
      setSalaryModalError(
        `Failed to generate salaries: ${insertError.message}`
      );
      return;
    }

    const skippedCount = eligibleSalaryTeachers.length - teachersToBill.length;
    setSalaryModalOpen(false);
    setSuccess(
      `Generated ${targetMonth} salary for ${teachersToBill.length} teacher(s)${
        skippedCount > 0 ? ` (${skippedCount} already existed and were skipped)` : ""
      }.`
    );
  };

  const openCreateModal = () => {
    setEditingTeacher(null);
    setForm(EMPTY_FORM);
    setShowPassword(false);
    setError(null);
    setSuccess(null);
    setModalOpen(true);
  };

  const openEditModal = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setShowPassword(false);

    setForm({
      employee_no: teacher.employee_no ?? "",
      full_name: teacher.full_name ?? "",
      username: teacher.username ?? "",
      email: teacher.email ?? "",
      password: "",
      phone: teacher.phone ?? "",
      gender: teacher.gender ?? "",
      designation: teacher.designation ?? "",
      qualification: teacher.qualification ?? "",
      address: teacher.address ?? "",
      joining_date: teacher.joining_date ?? "",
      salary:
        teacher.salary !== null && teacher.salary !== undefined
          ? String(teacher.salary)
          : "",
      status: teacher.status ?? "active",
      photo_url: teacher.photo_url ?? null,
    });

    setError(null);
    setSuccess(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingTeacher(null);
    setForm(EMPTY_FORM);
    setShowPassword(false);
    setError(null);
  };

  const updateField = <K extends keyof TeacherForm>(
    key: K,
    value: TeacherForm[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSaving(true);
    setError(null);
    setSuccess(null);

    if (!supabase) {
      setError(SUPABASE_UNAVAILABLE_ERROR);
      setSaving(false);
      return;
    }

    if (!selectedInstitutionId) {
      setError("Please select an institution before saving a teacher.");
      setSaving(false);
      return;
    }

    const username = form.username.trim().toLowerCase();

    if (!editingTeacher) {
      if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
        setError(
          "Username must be 3-30 characters and contain only letters, numbers, dots, underscores, or hyphens."
        );
        setSaving(false);
        return;
      }

      if (form.password.length < 8) {
        setError("The password must contain at least 8 characters.");
        setSaving(false);
        return;
      }
    } else {
      if (username && !/^[a-z0-9._-]{3,30}$/.test(username)) {
        setError(
          "Username must be 3-30 characters and contain only letters, numbers, dots, underscores, or hyphens."
        );
        setSaving(false);
        return;
      }

      if (form.password && form.password.length < 8) {
        setError("The new password must contain at least 8 characters.");
        setSaving(false);
        return;
      }
    }

    const payload = {
      employee_no: form.employee_no.trim(),
      full_name: form.full_name.trim(),
      email: nullableText(form.email)?.toLowerCase() ?? null,
      phone: nullableText(form.phone),
      gender: nullableText(form.gender),
      designation: nullableText(form.designation),
      qualification: nullableText(form.qualification),
      address: nullableText(form.address),
      joining_date: nullableText(form.joining_date),
      salary: nullableNumber(form.salary),
      status: nullableText(form.status) ?? "active",
      photo_url: form.photo_url || null,
      institution_id: selectedInstitutionId,
    };

    if (!payload.employee_no || !payload.full_name) {
      setError("Employee number and full name are required.");
      setSaving(false);
      return;
    }

    if (editingTeacher) {
      try {
        const response = await fetch("/api/teachers", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: editingTeacher.id,
            profile_id: editingTeacher.profile_id ?? null,
            ...payload,
            ...(username ? { username } : {}),
            ...(form.password ? { password: form.password } : {}),
          }),
        });

        const result = (await response.json()) as {
          error?: string;
          message?: string;
        };

        if (!response.ok) {
          throw new Error(
            result.error ||
              result.message ||
              "Failed to update teacher profile."
          );
        }

        setSuccess(`Updated ${payload.full_name}'s profile successfully.`);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "An unexpected error occurred while updating the teacher."
        );

        setSaving(false);
        return;
      }
    } else {
      try {
        const response = await fetch("/api/teachers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...payload,
            username,
            password: form.password,
          }),
        });

        const result = (await response.json()) as {
          error?: string;
          message?: string;
          username?: string;
        };

        if (!response.ok) {
          throw new Error(
            result.error ||
              result.message ||
              "Failed to create teacher account."
          );
        }

        setSuccess(
          `Teacher and login account created successfully. Username: ${
            result.username ?? username
          }`
        );
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "An unexpected error occurred while creating the teacher."
        );

        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setModalOpen(false);
    setEditingTeacher(null);
    setForm(EMPTY_FORM);

    await fetchTeachersForInstitution(selectedInstitutionId);
  };

  const handleDelete = async (teacher: Teacher) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${teacher.full_name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError(null);
    setSuccess(null);

    if (!supabase) {
      setError(SUPABASE_UNAVAILABLE_ERROR);
      return;
    }

    if (!selectedInstitutionId) {
      setError("Institution context missing.");
      return;
    }

    const { error: deleteError } = await supabase
      .from("teachers")
      .delete()
      .eq("id", teacher.id)
      .eq("institution_id", selectedInstitutionId);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setSuccess(`Deleted ${teacher.full_name} from records.`);
    await fetchTeachersForInstitution(selectedInstitutionId);
  };

  const renderStatus = (status: string | null) => {
    const isActive = (status ?? "").toLowerCase() === "active";
    return (
      <span className={`zt-status ${isActive ? "active" : "inactive"}`}>
        <span className="zt-status-dot" />
        {status || "Unknown"}
      </span>
    );
  };

  const renderAvatar = (teacher: Teacher) => (
    <div className="zt-avatar">
      {teacher.photo_url ? (
        <img src={teacher.photo_url} alt={teacher.full_name} />
      ) : (
        getInitials(teacher.full_name)
      )}
    </div>
  );

  if (!authorized && loading) {
    return (
      <main className="zamora-teachers-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHERS_CSS }} />
        <section className="zt-hero">
          <div>
            <div className="zt-badge">
              <span className="zt-badge-dot" />
              ZAMORA MANAGEMENT
            </div>
            <h1 className="zt-title">Teachers Directory</h1>
            <p className="zt-subtitle">Verifying administrator access...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-teachers-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHERS_CSS }} />

      {/* HERO HEADER */}
      <section className="zt-hero">
        <div>
          <div className="zt-badge">
            <span className="zt-badge-dot" />
            ZAMORA MANAGEMENT
          </div>
          <h1 className="zt-title">Teachers Directory</h1>
          <p className="zt-subtitle">
            Manage teacher profiles, login credentials, employment records, and
            active staff status in one place.
          </p>
        </div>

        <div className="zt-hero-actions">
          <button
            type="button"
            onClick={openGenerateSalariesModal}
            disabled={!selectedInstitutionId || eligibleSalaryTeachers.length === 0}
            className="zt-btn-green"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            Generate Next Month&apos;s Salary
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            disabled={!selectedInstitutionId}
            className="zt-btn-primary"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add New Teacher
          </button>
        </div>
      </section>

      {/* PLATFORM OWNER INSTITUTION SELECTOR */}
      {userRole === "platform_owner" && institutions.length > 0 && (
        <section className="zt-tenant-bar">
          <span className="zt-tenant-label">Viewing Institution Campus</span>
          <select
            className="zt-tenant-select"
            value={selectedInstitutionId}
            onChange={(e) => void handleInstitutionSwitch(e.target.value)}
          >
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
                {inst.code ? ` (${inst.code})` : ""}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* ALERTS */}
      {error && !modalOpen && (
        <div role="alert" className="zt-alert zt-alert-error">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="zt-alert-dismiss"
          >
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div role="status" className="zt-alert zt-alert-success">
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            className="zt-alert-dismiss"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* COMPACT KPI SUMMARY STRIP */}
      <section className="zt-stats-grid">
        <div className="zt-stat-card gold">
          <div>
            <p className="zt-stat-label">Total Staff</p>
            <p className="zt-stat-value">{loading ? "-" : teachers.length}</p>
          </div>
          <div className="zt-stat-icon gold">
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>

        <div className="zt-stat-card green">
          <div>
            <p className="zt-stat-label">Active</p>
            <p className="zt-stat-value">{loading ? "-" : activeCount}</p>
          </div>
          <div className="zt-stat-icon green">
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
        </div>

        <div className="zt-stat-card slate">
          <div>
            <p className="zt-stat-label">Inactive</p>
            <p className="zt-stat-value">{loading ? "-" : inactiveCount}</p>
          </div>
          <div className="zt-stat-icon slate">
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>
        </div>
      </section>

      {/* SEARCH & FILTER TOOLBAR */}
      <section className="zt-toolbar">
        <div className="zt-toolbar-controls">
          <div className="zt-search-wrap">
            <svg
              width="16"
              height="16"
              className="zt-search-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, username, email, phone, qualification..."
              className="zt-input"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="zt-select zt-filter-select"
            aria-label="Filter teachers by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        <div className="zt-toolbar-meta">
          <div className="zt-toolbar-meta-left">
            <span>
              Showing <strong>{loading ? "-" : filteredTeachers.length}</strong>{" "}
              of <strong>{loading ? "-" : teachers.length}</strong> teachers
            </span>
            {!loading && eligibleSalaryTotal > 0 && (
              <span>
                Active Monthly Payroll:{" "}
                <strong>
                  Rs. {eligibleSalaryTotal.toLocaleString("en-PK")}
                </strong>
              </span>
            )}
          </div>

          <div className="zt-toolbar-meta-right">
            {(search || statusFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
                className="zt-alert-dismiss"
              >
                Reset filters
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || filteredTeachers.length === 0}
              className="zt-btn-secondary"
              style={{ minHeight: 34, padding: "0 12px", fontSize: 12 }}
            >
              Export CSV
            </button>
          </div>
        </div>
      </section>

      {/* MOBILE & TABLET CARDS */}
      <section className="zt-cards-grid">
        {loading ? (
          <div className="zt-empty" style={{ gridColumn: "1 / -1" }}>
            <p>Loading teachers directory...</p>
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="zt-empty" style={{ gridColumn: "1 / -1" }}>
            <h3>No teachers found</h3>
            <p>Try changing your search query or add a new teacher.</p>
          </div>
        ) : (
          filteredTeachers.map((teacher) => (
            <article key={teacher.id} className="zt-card">
              <div>
                <div className="zt-card-top">
                  <div className="zt-teacher-identity">
                    {renderAvatar(teacher)}
                    <div>
                      <h3 className="zt-teacher-name">{teacher.full_name}</h3>
                      <p className="zt-teacher-role">
                        {teacher.designation || "Teacher"}
                      </p>
                    </div>
                  </div>
                  {renderStatus(teacher.status)}
                </div>

                <div className="zt-card-details">
                  <div>
                    <span className="zt-detail-label">Employee No.</span>
                    <span className="zt-detail-value">
                      {teacher.employee_no || "-"}
                    </span>
                  </div>

                  <div>
                    <span className="zt-detail-label">Username</span>
                    <span className="zt-detail-value">
                      {teacher.username || "-"}
                    </span>
                  </div>

                  <div>
                    <span className="zt-detail-label">Phone</span>
                    <span className="zt-detail-value">
                      {teacher.phone || "-"}
                    </span>
                  </div>

                  <div>
                    <span className="zt-detail-label">Salary</span>
                    <span className="zt-detail-value">
                      {formatSalary(teacher.salary)}
                    </span>
                  </div>

                  <div className="zt-detail-full">
                    <span className="zt-detail-label">Email</span>
                    <span className="zt-detail-value">
                      {teacher.email || "-"}
                    </span>
                  </div>

                  <div>
                    <span className="zt-detail-label">Qualification</span>
                    <span className="zt-detail-value">
                      {teacher.qualification || "-"}
                    </span>
                  </div>

                  {teacher.joining_date && (
                    <div>
                      <span className="zt-detail-label">Joined</span>
                      <span className="zt-detail-value">
                        {formatJoiningDate(teacher.joining_date)}
                      </span>
                    </div>
                  )}

                  {teacher.gender && (
                    <div>
                      <span className="zt-detail-label">Gender</span>
                      <span
                        className="zt-detail-value"
                        style={{ textTransform: "capitalize" }}
                      >
                        {teacher.gender}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="zt-card-actions">
                {teacher.photo_url && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadHdPhoto(teacher)}
                    disabled={downloadingPhotoId === teacher.id}
                    className="zt-btn-gold-outline"
                  >
                    {downloadingPhotoId === teacher.id
                      ? "Downloading..."
                      : "HD Photo"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEditModal(teacher)}
                  className="zt-btn-secondary"
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(teacher)}
                  className="zt-btn-danger"
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* DESKTOP TABLE */}
      <section className="zt-table-wrap">
        <table className="zt-table">
          <thead>
            <tr>
              <th>Teacher</th>
              <th>Emp. No.</th>
              <th>Username</th>
              <th>Designation</th>
              <th>Contact</th>
              <th>Salary</th>
              <th>Status</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: "40px" }}>
                  Loading teachers directory...
                </td>
              </tr>
            ) : filteredTeachers.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: "40px" }}>
                  No teachers match your search criteria.
                </td>
              </tr>
            ) : (
              filteredTeachers.map((teacher) => (
                <tr key={teacher.id}>
                  <td>
                    <div className="zt-teacher-identity">
                      {renderAvatar(teacher)}
                      <div>
                        <div className="zt-teacher-name">
                          {teacher.full_name}
                        </div>
                        {teacher.qualification && (
                          <div className="zt-teacher-role">
                            {teacher.qualification}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <strong>{teacher.employee_no || "-"}</strong>
                  </td>
                  <td>{teacher.username || "-"}</td>
                  <td>{teacher.designation || "-"}</td>
                  <td>
                    <div>{teacher.phone || "-"}</div>
                    {teacher.email && (
                      <div className="zt-teacher-role">{teacher.email}</div>
                    )}
                  </td>
                  <td>
                    <strong>{formatSalary(teacher.salary)}</strong>
                  </td>
                  <td>{renderStatus(teacher.status)}</td>
                  <td>
                    <div className="zt-table-actions">
                      {teacher.photo_url && (
                        <button
                          type="button"
                          onClick={() => void handleDownloadHdPhoto(teacher)}
                          disabled={downloadingPhotoId === teacher.id}
                          className="zt-btn-gold-outline"
                        >
                          {downloadingPhotoId === teacher.id
                            ? "..."
                            : "HD Photo"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(teacher)}
                        className="zt-btn-secondary"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(teacher)}
                        className="zt-btn-danger"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* GENERATE NEXT MONTH'S SALARY MODAL */}
      {salaryModalOpen && (
        <div
          className="zt-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !generatingSalaries) {
              setSalaryModalOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="generate-salary-title"
            className="zt-modal"
            style={{ maxWidth: 520 }}
          >
            <div className="zt-modal-header">
              <div>
                <span className="zt-modal-eyebrow">ZAMORA Bulk Payroll</span>
                <h2 id="generate-salary-title" className="zt-modal-title">
                  Generate Next Month&apos;s Salary
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSalaryModalOpen(false)}
                disabled={generatingSalaries}
                aria-label="Close modal"
                className="zt-modal-close"
              >
                X
              </button>
            </div>

            <div className="zt-modal-body">
              <div className="zt-info-box-green">
                This will create a <strong>pending</strong> Monthly Salary entry
                in the ledger for all <strong>{eligibleSalaryTeachers.length}</strong>{" "}
                active teacher(s) with a fixed salary above Rs. 0 (total:{" "}
                <strong>Rs. {eligibleSalaryTotal.toLocaleString("en-PK")}</strong>
                ). Any teacher who already has a salary entry for the selected
                month will be skipped automatically.
              </div>

              {salaryModalError && (
                <div role="alert" className="zt-alert zt-alert-error">
                  <span>{salaryModalError}</span>
                </div>
              )}

              <form
                id="generate-salaries-form"
                onSubmit={handleGenerateNextMonthSalaries}
              >
                <label className="zt-label" htmlFor="salary-month-input">
                  Target Salary Month *
                </label>
                <input
                  id="salary-month-input"
                  required
                  type="text"
                  value={salaryMonthLabel}
                  onChange={(e) => setSalaryMonthLabel(e.target.value)}
                  placeholder="e.g. January 2027"
                  className="zt-input"
                />
                <span className="zt-hint">
                  Matches the month format used in Teacher Salary &amp; Advance
                  Slips.
                </span>
              </form>
            </div>

            <div className="zt-modal-footer">
              <button
                type="button"
                onClick={() => setSalaryModalOpen(false)}
                disabled={generatingSalaries}
                className="zt-btn-secondary"
              >
                Cancel
              </button>

              <button
                type="submit"
                form="generate-salaries-form"
                disabled={generatingSalaries}
                className="zt-btn-green"
              >
                {generatingSalaries
                  ? "Generating..."
                  : `Generate for ${eligibleSalaryTeachers.length} Teacher(s)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT MODAL */}
      {modalOpen && (
        <div
          className="zt-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="teacher-modal-title"
            className="zt-modal"
          >
            <div className="zt-modal-header">
              <div>
                <span className="zt-modal-eyebrow">ZAMORA Staff Portal</span>
                <h2 id="teacher-modal-title" className="zt-modal-title">
                  {editingTeacher ? "Edit Teacher Profile" : "Add New Teacher"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
                className="zt-modal-close"
              >
                X
              </button>
            </div>

            <div className="zt-modal-body">
              <div className="zt-info-box">
                {editingTeacher ? (
                  <>
                    Update any profile details below. Enter a new{" "}
                    <strong>username</strong> or <strong>password</strong> only
                    if you want to change the teacher&apos;s login credentials.
                  </>
                ) : (
                  <>
                    Assign a <strong>login username</strong> and{" "}
                    <strong>password</strong> so this teacher can sign in to
                    ZAMORA immediately. Email is optional.
                  </>
                )}
              </div>

              {error && (
                <div role="alert" className="zt-alert zt-alert-error">
                  <span>{error}</span>
                </div>
              )}

              <form
                id="teacher-form"
                onSubmit={handleSubmit}
                className="zt-form-grid"
              >
                <div className="zt-field-full">
                  <ProfilePhotoUploader
                    value={form.photo_url}
                    onChange={(url) => updateField("photo_url", url)}
                    folder="teachers"
                    label="Teacher Photo (Optional — Upload, Camera, or Download)"
                    targetMaxKb={4}
                    downloadFileName={
                      form.full_name || form.employee_no || "teacher-photo"
                    }
                  />
                </div>

                <div>
                  <label className="zt-label">Employee No *</label>
                  <input
                    required
                    type="text"
                    value={form.employee_no}
                    onChange={(e) =>
                      updateField("employee_no", e.target.value)
                    }
                    className="zt-input"
                    placeholder="e.g. EMP-001"
                  />
                </div>

                <div>
                  <label className="zt-label">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={form.full_name}
                    onChange={(e) => updateField("full_name", e.target.value)}
                    className="zt-input"
                    placeholder="Enter full name"
                  />
                </div>

                <div>
                  <label className="zt-label">
                    {editingTeacher
                      ? "Login Username (Editable)"
                      : "Login Username *"}
                  </label>
                  <input
                    required={!editingTeacher}
                    type="text"
                    minLength={3}
                    maxLength={30}
                    value={form.username}
                    onChange={(e) =>
                      updateField(
                        "username",
                        e.target.value.toLowerCase().replace(/\s/g, "")
                      )
                    }
                    placeholder={
                      editingTeacher
                        ? "Enter new username or keep current"
                        : "e.g. teacher001"
                    }
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="zt-input"
                  />
                  <span className="zt-hint">
                    3-30 chars (letters, numbers, dots, underscores, hyphens).
                  </span>
                </div>

                <div>
                  <label className="zt-label">
                    {editingTeacher
                      ? "New Password (Optional)"
                      : "Login Password *"}
                  </label>
                  <div className="zt-password-wrap">
                    <input
                      required={!editingTeacher}
                      type={showPassword ? "text" : "password"}
                      minLength={8}
                      value={form.password}
                      onChange={(e) =>
                        updateField("password", e.target.value)
                      }
                      autoComplete="new-password"
                      placeholder={
                        editingTeacher
                          ? "Leave blank to keep current password"
                          : "Minimum 8 characters"
                      }
                      className="zt-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="zt-password-toggle"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <span className="zt-hint">At least 8 characters.</span>
                </div>

                <div>
                  <label className="zt-label">Email (Optional)</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    autoComplete="email"
                    placeholder="teacher@school.edu"
                    className="zt-input"
                  />
                </div>

                <div>
                  <label className="zt-label">Phone</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="e.g. 03001234567"
                    className="zt-input"
                  />
                </div>

                <div>
                  <label className="zt-label">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => updateField("gender", e.target.value)}
                    className="zt-select"
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="zt-label">Designation</label>
                  <input
                    type="text"
                    value={form.designation}
                    onChange={(e) =>
                      updateField("designation", e.target.value)
                    }
                    placeholder="e.g. Senior Teacher"
                    className="zt-input"
                  />
                </div>

                <div>
                  <label className="zt-label">Qualification</label>
                  <input
                    type="text"
                    value={form.qualification}
                    onChange={(e) =>
                      updateField("qualification", e.target.value)
                    }
                    placeholder="e.g. M.Sc, B.Ed"
                    className="zt-input"
                  />
                </div>

                <div>
                  <label className="zt-label">Joining Date</label>
                  <input
                    type="date"
                    value={form.joining_date}
                    onChange={(e) =>
                      updateField("joining_date", e.target.value)
                    }
                    className="zt-input"
                  />
                </div>

                <div>
                  <label className="zt-label">Salary</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.salary}
                    onChange={(e) => updateField("salary", e.target.value)}
                    placeholder="Enter monthly salary"
                    className="zt-input"
                  />
                </div>

                <div>
                  <label className="zt-label">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => updateField("status", e.target.value)}
                    className="zt-select"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div className="zt-field-full">
                  <label className="zt-label">Address</label>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    placeholder="Enter residential address"
                    className="zt-textarea"
                  />
                </div>
              </form>
            </div>

            <div className="zt-modal-footer">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="zt-btn-secondary"
              >
                Cancel
              </button>

              <button
                type="submit"
                form="teacher-form"
                disabled={saving}
                className="zt-btn-primary"
              >
                {saving
                  ? "Saving..."
                  : editingTeacher
                    ? "Save Changes"
                    : "Create Teacher & Login"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
