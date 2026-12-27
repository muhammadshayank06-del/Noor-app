"use client";

import { Fragment, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { sendFeeReceiptToGuardianWhatsApp } from "../../../lib/whatsappFeeReceipt";

type Institution = {
  id: string;
  name: string;
};

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Student = {
  id: string;
  full_name: string | null;
  father_name?: string | null;
  guardian_name?: string | null;
  admission_no: string | null;
  roll_no?: string | null;
  class_id: string | null;
  department?: string | null;
  phone?: string | null;
  guardian_phone?: string | null;
  monthly_fee: number;
  status: string;
};

type FeeRecord = {
  id: string;
  student_id: string;
  institution_id: string;
  amount: number;
  due_date: string | null;
  paid_at: string | null;
  status: "unpaid" | "partial" | "paid";
  receipt_no: string | null;
  billing_month?: string | null;
};

type Balance = {
  original_fee: number;
  total_fines: number;
  total_discounts: number;
  total_payments: number;
  total_due: number;
  balance: number;
};

type Payment = {
  id: string;
  fee_record_id: string;
  student_id: string;
  amount: number;
  payment_method: string;
  receipt_no: string;
  payment_date: string;
};

type StudentFeeSummary = {
  studentId: string;
  student: Student | undefined;
  records: FeeRecord[];
  totalBilled: number;
  totalPaid: number;
  totalBalance: number;
  overallStatus: "paid" | "partial" | "unpaid";
};

type SlipItem = {
  studentId: string;
  studentName: string;
  fatherName: string;
  admissionNo: string;
  rollNo: string;
  className: string;
  department: string;
  billingMonth: string;
  dueDate: string;
  receiptNo: string;
  currentMonthFee: number;
  previousArrears: number;
  totalPayable: number;
  paidAlready: number;
  status: string;
};

const CLASS_ORDER = [
  "Nursery",
  "Prep",
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const YEARS = Array.from({ length: 7 }, (_, i) =>
  String(new Date().getFullYear() - 1 + i)
);

const emptyBalance: Balance = {
  original_fee: 0,
  total_fines: 0,
  total_discounts: 0,
  total_payments: 0,
  total_due: 0,
  balance: 0,
};

const money = (value: number) =>
  `Rs. ${Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value: string | null) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function currentMonthYearLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function defaultTenthOfCurrentMonth(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}-10`;
}

function deriveRecordMonthLabel(record: FeeRecord): string {
  if (record.billing_month && record.billing_month.trim()) {
    return record.billing_month.trim();
  }
  if (record.due_date) {
    const parsed = new Date(record.due_date);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
    }
  }
  return "";
}

function normalizeWhatsappPhone(raw?: string | null): string {
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("03") && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith("3") && digits.length === 10) {
    digits = `92${digits}`;
  }
  return digits;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "object" && "message" in err) {
    const msg = String((err as { message: unknown }).message || "");
    const details =
      "details" in err && (err as { details: unknown }).details
        ? ` (${String((err as { details: unknown }).details)})`
        : "";
    if (msg) return `${msg}${details}`;
  }
  return fallback;
}

async function fetchAllFeeRecords(
  institutionId: string,
  client: NonNullable<typeof supabase>
) {
  const allRows: Array<Record<string, unknown>> = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await client
      .from("fee_records")
      .select("*")
      .eq("institution_id", institutionId)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) return { data: null, error };
    if (!data || data.length === 0) break;

    allRows.push(...(data as Array<Record<string, unknown>>));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return { data: allRows, error: null };
}

const ZAMORA_FEES_CSS = `
  .zamora-fees-page {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 24px 16px 60px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-fees-page *,
  .zamora-fees-page *::before,
  .zamora-fees-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-fees-page {
      padding: 32px 24px 72px;
    }
  }

  /* Hero Banner */
  .zf-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 20px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zf-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zf-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    margin-bottom: 10px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zf-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zf-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zf-title {
      font-size: 28px;
    }
  }

  .zf-subtitle {
    margin: 6px 0 0;
    max-width: 680px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Department Badge */
  .zf-dept-badge {
    display: inline-flex;
    align-items: center;
    margin-top: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background: #eef4ff;
    border: 1px solid #c7d9fc;
    color: #2c5282;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.2px;
  }

  /* Notice Banner */
  .zf-notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 600;
  }

  .zf-notice-close {
    border: 0;
    background: transparent;
    color: #8c682b;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* Buttons */
  .zf-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 20px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .zf-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zf-btn-primary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zf-btn-outline {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 36px;
    padding: 6px 12px;
    border: 1px solid #dfc99f;
    border-radius: 10px;
    background: #ffffff;
    color: #7c5e2c;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .zf-btn-outline:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zf-btn-outline:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zf-btn-danger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 46px;
    padding: 0 18px;
    border: 1px solid #fda4af;
    border-radius: 12px;
    background: linear-gradient(135deg, #fff1f2, #ffe4e6);
    color: #9f1239;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .zf-btn-danger:hover:not(:disabled) {
    background: #be123c;
    border-color: #be123c;
    color: #ffffff;
  }

  .zf-btn-danger:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zf-btn-danger-sm {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 28px;
    padding: 3px 9px;
    border: 1px solid #fecdd3;
    border-radius: 8px;
    background: #fff1f2;
    color: #be123c;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zf-btn-danger-sm:hover:not(:disabled) {
    background: #be123c;
    color: #ffffff;
  }

  .zf-btn-whatsapp {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 32px;
    padding: 4px 10px;
    border: 1px solid #16803c;
    border-radius: 9px;
    background: linear-gradient(135deg, #25d366, #128c7e);
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 800;
    text-decoration: none;
    cursor: pointer;
    box-shadow: 0 3px 10px rgba(18, 140, 126, 0.22);
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }

  .zf-btn-whatsapp:hover {
    transform: translateY(-1px);
    box-shadow: 0 5px 14px rgba(18, 140, 126, 0.34);
  }

  .zf-btn-emerald {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 46px;
    padding: 0 18px;
    border: 1px solid #225e43;
    border-radius: 12px;
    background: linear-gradient(135deg, #2f7d5b, #1e5b3f);
    color: #ffffff;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(30, 91, 63, 0.24);
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }

  .zf-btn-emerald:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(30, 91, 63, 0.32);
  }

  .zf-btn-emerald:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  /* KPI Summary Cards */
  .zf-stats-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 720px) {
    .zf-stats-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
  }

  @media (min-width: 1024px) {
    .zf-stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
  }

  .zf-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 20px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zf-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zf-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zf-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zf-stat-card.amber::before {
    background: linear-gradient(90deg, #e7a977, #c26a32);
  }

  .zf-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zf-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 21px;
    font-weight: 800;
    line-height: 1.15;
  }

  .zf-stat-sub {
    margin: 4px 0 0;
    font-size: 11.5px;
    font-weight: 600;
    color: #7d798a;
  }

  .zf-stat-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zf-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zf-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  .zf-stat-icon.amber {
    background: #fcebe0;
    color: #ba642d;
  }

  /* Forms Grid */
  .zf-forms-layout {
    display: grid;
    grid-template-columns: 1fr;
    gap: 18px;
    margin-bottom: 20px;
  }

  @media (min-width: 900px) {
    .zf-forms-layout {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
  }

  /* Bulk Generator Grid */
  .zf-bulk-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 16px;
  }

  @media (min-width: 640px) {
    .zf-bulk-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 960px) {
    .zf-bulk-grid {
      grid-template-columns: 1.35fr 1fr 1fr 0.9fr;
    }
  }

  /* Filter Toolbar */
  .zf-filter-bar {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
    padding: 14px 20px;
    border-bottom: 1px solid #ebe2d2;
    background: #fcfaf4;
  }

  @media (min-width: 768px) {
    .zf-filter-bar {
      grid-template-columns: 1.4fr repeat(4, minmax(0, 1fr));
    }
  }

  .zf-filter-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 10px 20px;
    border-bottom: 1px solid #ebe2d2;
    background: #fffefa;
  }

  .zf-pill-btn {
    padding: 5px 12px;
    border-radius: 999px;
    border: 1px solid #e3d8c5;
    background: #ffffff;
    color: #5c576b;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.14s ease;
  }

  .zf-pill-btn.active {
    background: #454258;
    border-color: #454258;
    color: #ffffff;
  }

  .zf-pill-btn.defaulter.active {
    background: #be123c;
    border-color: #be123c;
    color: #ffffff;
  }

  /* Panels */
  .zf-panel {
    padding: 20px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zf-forms-layout .zf-panel {
    margin-bottom: 0;
  }

  @media (min-width: 640px) {
    .zf-panel {
      padding: 24px;
    }
  }

  .zf-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zf-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  .zf-form-fields {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  .zf-two-col {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 520px) {
    .zf-two-col {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .zf-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 11.5px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zf-input,
  .zf-select {
    width: 100%;
    min-width: 0;
    min-height: 42px;
    padding: 9px 13px;
    border: 1px solid #e3d8c5;
    border-radius: 11px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 13.5px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zf-input:focus,
  .zf-select:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zf-selected-box {
    padding: 13px 15px;
    border: 1px solid #e2d2b5;
    border-radius: 12px;
    background: #fdf8ee;
    color: #454258;
    font-size: 13px;
  }

  .zf-selected-box p {
    margin: 5px 0 0;
    color: #8c682b;
  }

  /* Data Cards & Responsive Tables */
  .zf-list-card {
    overflow: hidden;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #fffefa;
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zf-list-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 20px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f8f2e6);
  }

  .zf-desktop-table-wrap {
    display: none;
  }

  .zf-mobile-list {
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 820px) {
    .zf-desktop-table-wrap {
      display: block;
      overflow-x: auto;
    }

    .zf-mobile-list {
      display: none;
    }
  }

  .zf-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }

  .zf-table th {
    padding: 12px 15px;
    border-bottom: 1px solid #ebe2d2;
    background: #faf5eb;
    color: #8b734b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .zf-table td {
    padding: 13px 15px;
    border-bottom: 1px solid #f2ece0;
    color: #3d3a4f;
    font-size: 13px;
    vertical-align: middle;
  }

  .zf-table tr:last-child td {
    border-bottom: 0;
  }

  .zf-table tr:hover td {
    background: #fffcf5;
  }

  /* Mobile Record Item */
  .zf-mobile-item {
    padding: 16px 18px;
    border-bottom: 1px solid #f2ece0;
  }

  .zf-mobile-item:last-child {
    border-bottom: 0;
  }

  .zf-mobile-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .zf-student-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 14.5px;
    font-weight: 800;
  }

  .zf-mobile-meta {
    margin: 4px 0 0;
    color: #85899b;
    font-size: 12px;
  }

  .zf-mobile-metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid #efe7d8;
    border-radius: 11px;
    background: #fcf9f2;
  }

  .zf-metric-label {
    display: block;
    color: #85899b;
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
  }

  .zf-metric-val {
    display: block;
    margin-top: 2px;
    color: #3d3a4f;
    font-size: 13px;
    font-weight: 800;
  }

  /* Expanded History Sub-card (Mobile) */
  .zf-mobile-history-card {
    padding: 10px 12px;
    margin-top: 8px;
    border: 1px solid #e5d8be;
    border-radius: 10px;
    background: #faf6ed;
  }

  /* Status Pills */
  .zf-status-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .zf-status-pill.paid {
    border: 1px solid #c5e6d5;
    background: #e4f4ec;
    color: #2b7556;
  }

  .zf-status-pill.partial {
    border: 1px solid #ecd8ac;
    background: #fdf6e7;
    color: #8c682b;
  }

  .zf-status-pill.unpaid {
    border: 1px solid #f4c7cb;
    background: #fff1f2;
    color: #b42318;
  }

  .zf-empty-msg {
    padding: 24px 20px;
    margin: 0;
    color: #85899b;
    font-size: 13.5px;
  }

  /* Print Styles */
  .receipt-print-root,
  .bulk-slips-print-root {
    display: none;
  }

  @page receiptA5 {
    size: A5 portrait;
    margin: 8mm;
  }

  @page receiptA6 {
    size: A6 portrait;
    margin: 5mm;
  }

  @page receipt80 {
    size: 80mm auto;
    margin: 3mm;
  }

  @page receipt58 {
    size: 58mm auto;
    margin: 2mm;
  }

  @page bulkSlipsA4 {
    size: A4 portrait;
    margin: 8mm;
  }

  @media print {
    body * {
      visibility: hidden !important;
    }

    body.print-mode-receipt .receipt-print-root,
    body.print-mode-receipt .receipt-print-root * {
      visibility: visible !important;
    }

    body.print-mode-slips .bulk-slips-print-root,
    body.print-mode-slips .bulk-slips-print-root * {
      visibility: visible !important;
    }

    body.print-mode-receipt .receipt-print-root {
      display: block !important;
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      margin: 0 !important;
      box-shadow: none !important;
      border: none !important;
      color: #111 !important;
      background: #fff !important;
    }

    body.print-mode-slips .bulk-slips-print-root {
      display: block !important;
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
      color: #111 !important;
      page: bulkSlipsA4;
    }

    .slip-cut-card {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .receipt-print-root.receipt-a5 {
      page: receiptA5;
      width: 148mm !important;
      padding: 4mm !important;
    }

    .receipt-print-root.receipt-a6 {
      page: receiptA6;
      width: 105mm !important;
      padding: 2mm !important;
    }

    .receipt-print-root.receipt-80mm {
      page: receipt80;
      width: 74mm !important;
      padding: 1mm !important;
      font-size: 11px !important;
    }

    .receipt-print-root.receipt-58mm {
      page: receipt58;
      width: 54mm !important;
      padding: 1mm !important;
      font-size: 10px !important;
    }

    .receipt-print-root h2 {
      font-size: 19px !important;
    }

    .receipt-print-root.receipt-80mm h2,
    .receipt-print-root.receipt-58mm h2 {
      font-size: 15px !important;
    }

    .receipt-print-root table {
      width: 100% !important;
      border-collapse: collapse !important;
    }

    .receipt-print-root td,
    .receipt-print-root th {
      padding: 5px 2px !important;
      border-bottom: 1px solid #bbb !important;
      text-align: left !important;
    }

    .receipt-print-root.receipt-80mm td,
    .receipt-print-root.receipt-80mm th,
    .receipt-print-root.receipt-58mm td,
    .receipt-print-root.receipt-58mm th {
      padding: 3px 1px !important;
      font-size: 9px !important;
    }

    .no-print {
      display: none !important;
    }
  }
`;

export default function FeesPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulkGenerating, setBulkGenerating] = useState(false);
  const [deletingBatch, setDeletingBatch] = useState(false);
  const [notice, setNotice] = useState("");
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState<string | null>(null);

  const [userId, setUserId] = useState("");
  const [userRole, setUserRole] = useState("");

  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("");

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<FeeRecord[]>([]);
  const [balances, setBalances] = useState<Record<string, Balance>>({});
  const [payments, setPayments] = useState<Payment[]>([]);

  // Bulk Monthly Fee & Class-Wise Slip Generator States (Month + Year Dropdowns)
  const [bulkMonth, setBulkMonth] = useState(MONTHS[new Date().getMonth()]);
  const [bulkYear, setBulkYear] = useState(String(new Date().getFullYear()));
  const bulkMonthName = `${bulkMonth} ${bulkYear}`;

  const [bulkDueDate, setBulkDueDate] = useState(defaultTenthOfCurrentMonth());
  const [bulkClassId, setBulkClassId] = useState("");
  const [bulkDepartment, setBulkDepartment] = useState("");
  const [slipPackItems, setSlipPackItems] = useState<SlipItem[]>([]);
  const [slipPackTitle, setSlipPackTitle] = useState("");

  // Fee Records Advanced Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [filterDepartment, setFilterDepartment] = useState("");
  const [filterStatus, setFilterStatus] = useState<
    "all" | "unpaid" | "partial" | "paid"
  >("all");
  const [defaultersOnly, setDefaultersOnly] = useState(false);
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(
    null
  );

  // Single Fee Record States
  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");

  // Receive Payment States
  const [selectedFeeId, setSelectedFeeId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paymentNotes, setPaymentNotes] = useState("");

  // Printable receipt settings
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [receiptFormat, setReceiptFormat] = useState("a5");

  const classLabel = (classId: string | null) => {
    if (!classId) return "Unassigned";
    const cls = classes.find((c) => c.id === classId);
    if (!cls) return "Unassigned";
    return `${cls.name}${cls.section ? ` - ${cls.section}` : ""}`;
  };

  const getStudent = (id: string) => students.find((item) => item.id === id);

  const studentName = (id: string) => {
    const student = getStudent(id);

    return student
      ? `${student.full_name || "Unnamed"} (${
          student.admission_no || "No admission number"
        })`
      : "Student not found";
  };

  const getBalance = (id: string) => balances[id] || emptyBalance;

  const departmentOptions = Array.from(
    new Set(
      students
        .map((s) => (s.department || "").trim())
        .filter((d) => d.length > 0)
    )
  ).sort((a, b) => a.localeCompare(b));

  const monthOptions = Array.from(
    new Set(records.map((r) => deriveRecordMonthLabel(r)).filter(Boolean))
  );

  async function loadData(
    institutionId: string,
    client: NonNullable<typeof supabase>
  ) {
    if (!institutionId) {
      setClasses([]);
      setStudents([]);
      setRecords([]);
      setPayments([]);
      setBalances({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setBalances({});

    const [classResult, studentResult, feeResult, paymentResult] =
      await Promise.all([
        client
          .from("classes")
          .select("id, name, section")
          .eq("institution_id", institutionId)
          .order("name"),

        client
          .from("students")
          .select("*")
          .eq("institution_id", institutionId)
          .order("full_name"),

        fetchAllFeeRecords(institutionId, client),

        client
          .from("fee_payments")
          .select(
            "id, fee_record_id, student_id, amount, payment_method, receipt_no, payment_date"
          )
          .eq("institution_id", institutionId)
          .order("payment_date", { ascending: false }),
      ]);

    if (
      classResult.error ||
      studentResult.error ||
      feeResult.error ||
      paymentResult.error
    ) {
      setNotice(
        classResult.error?.message ||
          studentResult.error?.message ||
          feeResult.error?.message ||
          paymentResult.error?.message ||
          "Could not load fee information."
      );
      setLoading(false);
      return;
    }

    const loadedClasses = ((classResult.data ?? []) as SchoolClass[]).sort(
      (a, b) => {
        const idxA = CLASS_ORDER.indexOf(a.name);
        const idxB = CLASS_ORDER.indexOf(b.name);
        return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
      }
    );

    const rawStudents = (studentResult.data ?? []) as Array<
      Record<string, unknown>
    >;
    const loadedStudents: Student[] = rawStudents.map((row) => ({
      id: String(row.id ?? ""),
      full_name: row.full_name != null ? String(row.full_name) : null,
      father_name:
        row.father_name != null
          ? String(row.father_name)
          : row.guardian_name != null
          ? String(row.guardian_name)
          : null,
      guardian_name:
        row.guardian_name != null ? String(row.guardian_name) : null,
      admission_no:
        row.admission_no != null ? String(row.admission_no) : null,
      roll_no: row.roll_no != null ? String(row.roll_no) : null,
      class_id: row.class_id != null ? String(row.class_id) : null,
      department:
        row.department != null && String(row.department).trim()
          ? String(row.department).trim()
          : null,
      phone: row.phone != null ? String(row.phone) : null,
      guardian_phone:
        row.guardian_phone != null ? String(row.guardian_phone) : null,
      monthly_fee: Number(row.monthly_fee || 0),
      status: row.status != null ? String(row.status).toLowerCase() : "active",
    }));

    const loadedRecords = ((feeResult.data ?? []) as Array<
      Record<string, unknown>
    >).map((r) => ({
      id: String(r.id ?? ""),
      student_id: String(r.student_id ?? ""),
      institution_id: String(r.institution_id ?? ""),
      amount: Number(r.amount || 0),
      due_date: r.due_date != null ? String(r.due_date) : null,
      paid_at: r.paid_at != null ? String(r.paid_at) : null,
      status: (r.status as "unpaid" | "partial" | "paid") || "unpaid",
      receipt_no: r.receipt_no != null ? String(r.receipt_no) : null,
      billing_month:
        r.billing_month != null ? String(r.billing_month) : null,
    }));

    const loadedPayments = (paymentResult.data ?? []) as Payment[];

    setClasses(loadedClasses);
    setStudents(loadedStudents);
    setRecords(loadedRecords);
    setPayments(loadedPayments);

    let balanceError = "";
    const balanceMap: Record<string, Balance> = {};

    const chunkSize = 40;
    for (let i = 0; i < loadedRecords.length; i += chunkSize) {
      const chunk = loadedRecords.slice(i, i + chunkSize);
      const entries = await Promise.all(
        chunk.map(async (record) => {
          const { data, error } = await client.rpc("get_fee_balance", {
            p_fee_record_id: record.id,
          });

          if (error) {
            balanceError = error.message;
            return [record.id, null] as const;
          }

          const rawResult = Array.isArray(data) ? data[0] : data;
          const result = rawResult as Balance | null;

          if (!result) {
            balanceError = "Balance function returned no data.";
            return [record.id, null] as const;
          }

          return [
            record.id,
            {
              original_fee: Number(result.original_fee),
              total_fines: Number(result.total_fines),
              total_discounts: Number(result.total_discounts),
              total_payments: Number(result.total_payments),
              total_due: Number(result.total_due),
              balance: Number(result.balance),
            },
          ] as const;
        })
      );

      entries.forEach(([id, balance]) => {
        if (balance) {
          balanceMap[id] = balance;
        }
      });
    }

    setBalances(balanceMap);

    if (balanceError) {
      setNotice(`Balance loading error: ${balanceError}`);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      const client = supabase;

      if (!client) {
        setNotice("Supabase is not configured.");
        setLoading(false);
        return;
      }

      const { data: authData, error: authError } = await client.auth.getUser();

      if (authError || !authData.user) {
        await client.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        !["admin", "platform_owner"].includes(profile.role)
      ) {
        await client.auth.signOut();
        router.replace("/login");
        return;
      }

      if (!active) return;

      setUserId(authData.user.id);
      setUserRole(profile.role);
      setAuthorized(true);

      if (profile.role === "platform_owner") {
        const { data, error } = await client
          .from("institutions")
          .select("id, name")
          .order("name");

        if (!active) return;

        if (error) {
          setNotice(error.message);
          setLoading(false);
          return;
        }

        const institutionList = (data ?? []) as Institution[];
        setInstitutions(institutionList);

        if (institutionList.length > 0) {
          setSelectedInstitutionId(institutionList[0].id);
          setInstitutionName(institutionList[0].name);
          await loadData(institutionList[0].id, client);
        } else {
          setLoading(false);
        }
      } else {
        if (!profile.institution_id) {
          setNotice("Your administrator account has no institution assigned.");
          setLoading(false);
          return;
        }

        const { data: institution } = await client
          .from("institutions")
          .select("id, name")
          .eq("id", profile.institution_id)
          .maybeSingle();

        if (!active) return;

        setSelectedInstitutionId(profile.institution_id);
        setInstitutionName(institution?.name || "Institution");
        await loadData(profile.institution_id, client);
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function changeInstitution(institutionId: string) {
    setSelectedInstitutionId(institutionId);
    setBulkClassId("");
    setBulkDepartment("");
    setFilterDepartment("");
    setFilterClassId("");
    setFilterMonth("");
    setFilterStatus("all");
    setSearchQuery("");
    setDefaultersOnly(false);
    setExpandedStudentId(null);
    setStudentId("");
    setSelectedFeeId("");
    setReceiptPayment(null);
    setNotice("");
    setLastWhatsappUrl(null);

    const selectedInstitution = institutions.find(
      (item) => item.id === institutionId
    );

    setInstitutionName(selectedInstitution?.name || "");

    const client = supabase;
    if (client) {
      await loadData(institutionId, client);
    }
  }

  // --- ONE-CLICK BULK MONTHLY FEE GENERATOR ---
  async function handleGenerateBulkMonthlyFees() {
    const client = supabase;
    if (!client || !selectedInstitutionId) {
      setNotice("Please select an institution first.");
      return;
    }

    const cleanMonth = bulkMonthName.trim();

    const eligibleStudents = students.filter((st) => {
      if ((st.status || "active") !== "active") return false;
      if (bulkClassId && st.class_id !== bulkClassId) return false;
      if (
        bulkDepartment &&
        (st.department || "").trim().toLowerCase() !==
          bulkDepartment.trim().toLowerCase()
      ) {
        return false;
      }
      return Number(st.monthly_fee || 0) > 0;
    });

    if (eligibleStudents.length === 0) {
      setNotice(
        bulkClassId || bulkDepartment
          ? `No active students in the selected filter have a Monthly Fee set yet. Edit students in Student Directory to set their Monthly Fee.`
          : "No active students have a Monthly Fee set yet. Set each student's Monthly Fee in Student Directory first."
      );
      return;
    }

    const alreadyBilledStudentIds = new Set(
      records
        .filter(
          (r) =>
            deriveRecordMonthLabel(r).toLowerCase() === cleanMonth.toLowerCase()
        )
        .map((r) => r.student_id)
    );

    const studentsToBill = eligibleStudents.filter(
      (st) => !alreadyBilledStudentIds.has(st.id)
    );

    if (studentsToBill.length === 0) {
      setNotice(
        `All ${eligibleStudents.length} active student(s) with a Monthly Fee already have a bill generated for "${cleanMonth}"! Click "2. Download Slips" to get their slips.`
      );
      return;
    }

    setBulkGenerating(true);
    setNotice("");

    try {
      const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const makeReceiptNo = (idx: number) =>
        `BILL-${datePrefix}-${String(idx + 1).padStart(3, "0")}-${Math.random()
          .toString(36)
          .substring(2, 6)
          .toUpperCase()}`;

      const fullRows = studentsToBill.map((st, idx) => ({
        institution_id: selectedInstitutionId,
        student_id: st.id,
        amount: Number(st.monthly_fee),
        due_date: bulkDueDate || null,
        status: "unpaid" as const,
        billing_month: cleanMonth,
        receipt_no: makeReceiptNo(idx),
      }));

      let { error } = await client.from("fee_records").insert(fullRows);

      if (error && error.message?.includes("billing_month")) {
        const rowsWithoutMonth = fullRows.map(
          ({ billing_month: _bm, ...rest }) => rest
        );
        const retry1 = await client
          .from("fee_records")
          .insert(rowsWithoutMonth);
        error = retry1.error;
      }

      if (error && error.message?.includes("receipt_no")) {
        const rowsWithoutReceipt = fullRows.map(
          ({ receipt_no: _rn, billing_month: _bm, ...rest }) => rest
        );
        const retry2 = await client
          .from("fee_records")
          .insert(rowsWithoutReceipt);
        error = retry2.error;
      }

      if (error) {
        setNotice(
          `Fee generation error: ${extractErrorMessage(
            error,
            "Database rejected fee insert."
          )}`
        );
        setBulkGenerating(false);
        return;
      }

      const skippedCount = eligibleStudents.length - studentsToBill.length;
      setNotice(
        `Generated ${studentsToBill.length} monthly fee bill(s) for "${cleanMonth}"${
          skippedCount > 0 ? ` (${skippedCount} already billed skipped)` : ""
        }! All bills are now live in the Student Portal.`
      );

      await loadData(selectedInstitutionId, client);
    } catch (err: unknown) {
      setNotice(
        `Fee generation error: ${extractErrorMessage(
          err,
          "Failed to generate monthly fee bills."
        )}`
      );
    } finally {
      setBulkGenerating(false);
    }
  }

  // --- SAFE UNDO / DELETE UNPAID MONTHLY FEE BATCH ---
  async function handleDeleteWrongMonthBatch() {
    const client = supabase;
    if (!client || !selectedInstitutionId) {
      setNotice("Please select an institution first.");
      return;
    }

    const cleanMonth = bulkMonthName.trim();

    const matchingMonthRecords = records.filter((r) => {
      if (deriveRecordMonthLabel(r).toLowerCase() !== cleanMonth.toLowerCase())
        return false;
      const st = getStudent(r.student_id);
      if (bulkClassId && st?.class_id !== bulkClassId) return false;
      if (
        bulkDepartment &&
        (st?.department || "").trim().toLowerCase() !==
          bulkDepartment.trim().toLowerCase()
      ) {
        return false;
      }
      return true;
    });

    const unpaidToDelete = matchingMonthRecords.filter((r) => {
      const bal = getBalance(r.id);
      const hasPayments =
        r.status === "paid" ||
        r.status === "partial" ||
        bal.total_payments > 0;
      return !hasPayments;
    });

    const protectedCount = matchingMonthRecords.length - unpaidToDelete.length;

    if (unpaidToDelete.length === 0) {
      setNotice(
        protectedCount > 0
          ? `Found ${protectedCount} record(s) for "${cleanMonth}", but all already have payments and are protected from deletion.`
          : `No unpaid fee bills found for "${cleanMonth}"${
              bulkClassId ? ` in ${classLabel(bulkClassId)}` : ""
            }.`
      );
      return;
    }

    const scopeText = bulkClassId
      ? classLabel(bulkClassId)
      : bulkDepartment
      ? `Department: ${bulkDepartment}`
      : "ALL classes";

    const confirmed = window.confirm(
      `UNDO / DELETE WRONG MONTH:\n\nYou are about to delete ${unpaidToDelete.length} UNPAID fee bill(s) for "${cleanMonth}" (${scopeText}).\n\n` +
        (protectedCount > 0
          ? `${protectedCount} paid/partial receipt(s) will NOT be deleted and are completely safe.`
          : `No paid receipts exist for this selection.`) +
        `\n\nAre you sure you want to continue?`
    );

    if (!confirmed) return;

    setDeletingBatch(true);
    setNotice("");

    try {
      const idsToDelete = unpaidToDelete.map((r) => r.id);
      for (let i = 0; i < idsToDelete.length; i += 150) {
        const chunk = idsToDelete.slice(i, i + 150);
        const { error } = await client
          .from("fee_records")
          .delete()
          .eq("institution_id", selectedInstitutionId)
          .eq("status", "unpaid")
          .in("id", chunk);

        if (error) {
          throw error;
        }
      }

      setNotice(
        `Deleted ${unpaidToDelete.length} unpaid fee bill(s) for "${cleanMonth}".${
          protectedCount > 0
            ? ` (${protectedCount} paid/partial receipt(s) were safely kept.)`
            : ""
        }`
      );
      await loadData(selectedInstitutionId, client);
    } catch (err: unknown) {
      setNotice(
        `Could not delete month batch: ${extractErrorMessage(
          err,
          "Database error while deleting unpaid bills."
        )}`
      );
    } finally {
      setDeletingBatch(false);
    }
  }

  // --- DELETE SINGLE UNPAID FEE RECORD ---
  async function handleDeleteSingleRecord(record: FeeRecord) {
    const client = supabase;
    if (!client || !selectedInstitutionId) return;

    const bal = getBalance(record.id);
    if (
      record.status === "paid" ||
      record.status === "partial" ||
      bal.total_payments > 0
    ) {
      setNotice(
        "Paid or partially paid fee records cannot be deleted for accounting safety."
      );
      return;
    }

    const mLabel = deriveRecordMonthLabel(record) || "this month";
    const confirmed = window.confirm(
      `Delete unpaid fee bill (${money(record.amount)}) for ${studentName(
        record.student_id
      )} — ${mLabel}?`
    );
    if (!confirmed) return;

    const { error } = await client
      .from("fee_records")
      .delete()
      .eq("id", record.id)
      .eq("institution_id", selectedInstitutionId)
      .eq("status", "unpaid");

    if (error) {
      setNotice(`Could not delete bill: ${error.message}`);
      return;
    }

    setNotice(`Deleted unpaid fee bill for ${studentName(record.student_id)}.`);
    if (selectedFeeId === record.id) setSelectedFeeId("");
    await loadData(selectedInstitutionId, client);
  }

  // --- QUICK COLLECT ACTION ---
  function handleQuickCollect(record: FeeRecord) {
    const due = getBalance(record.id).balance;
    setSelectedFeeId(record.id);
    setPaymentAmount(due > 0 ? String(due) : "");
    const el = document.getElementById("zf-receive-payment-panel");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  // --- WHATSAPP PENDING FEE REMINDER ---
  function handleSendReminderWhatsApp(record: FeeRecord) {
    const st = getStudent(record.student_id);
    const phone = normalizeWhatsappPhone(st?.guardian_phone || st?.phone);
    const mLabel = deriveRecordMonthLabel(record) || currentMonthYearLabel();
    const dueAmount = getBalance(record.id).balance;
    const prevBal = getPreviousBalance(record);
    const totalPending = dueAmount + prevBal;

    const text =
      `*FEE REMINDER — ${institutionName || "ZAMORA"}*\n\n` +
      `Assalam-o-Alaikum,\n` +
      `This is a gentle reminder regarding the pending school fee for:\n\n` +
      `• *Student:* ${st?.full_name || "Student"}\n` +
      `• *Class:* ${classLabel(st?.class_id || null)}\n` +
      `• *Month:* ${mLabel}\n` +
      `• *Current Due:* ${money(dueAmount)}\n` +
      (prevBal > 0 ? `• *Previous Arrears:* ${money(prevBal)}\n` : "") +
      `• *Total Payable:* ${money(totalPending)}\n\n` +
      `Please submit the fee at the school office at your earliest convenience. Thank you!`;

    const waUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  // --- EXPORT FILTERED LEDGER TO CSV / EXCEL ---
  function handleExportCsv() {
    if (filteredRecords.length === 0) {
      setNotice("No fee records to export.");
      return;
    }

    const headers = [
      "Student Name",
      "Father Name",
      "Admission No",
      "Class",
      "Department",
      "Billing Month",
      "Bill / Receipt No",
      "Due Date",
      "Fee Amount (Rs)",
      "Paid (Rs)",
      "Previous Balance (Rs)",
      "Current Due (Rs)",
      "Status",
    ];

    const rows = filteredRecords.map((record) => {
      const st = getStudent(record.student_id);
      const bal = getBalance(record.id);
      return [
        st?.full_name || "Unknown",
        st?.father_name || st?.guardian_name || "",
        st?.admission_no || "",
        classLabel(st?.class_id || null),
        st?.department || "",
        deriveRecordMonthLabel(record),
        record.receipt_no || "",
        record.due_date || "",
        record.amount,
        bal.total_payments,
        getPreviousBalance(record),
        bal.balance,
        record.status.toUpperCase(),
      ];
    });

    const csvContent = [headers, ...rows]
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ZAMORA_Fee_Ledger_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice(
      `Exported ${filteredRecords.length} fee record(s) to CSV / Excel.`
    );
  }

  // --- BUILD CLASS-WISE FEE SLIPS ---
  function buildClassFeeSlips(): SlipItem[] {
    const cleanMonth = bulkMonthName.trim() || currentMonthYearLabel();
    const targetStudents = students
      .filter((st) => {
        if ((st.status || "active") !== "active") return false;
        if (bulkClassId && st.class_id !== bulkClassId) return false;
        if (
          bulkDepartment &&
          (st.department || "").trim().toLowerCase() !==
            bulkDepartment.trim().toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const clsA = classLabel(a.class_id);
        const clsB = classLabel(b.class_id);
        if (clsA !== clsB) return clsA.localeCompare(clsB);
        return (a.full_name || "").localeCompare(b.full_name || "");
      });

    return targetStudents.map((st) => {
      const studentBills = records.filter((r) => r.student_id === st.id);

      const currentMonthBill = studentBills.find(
        (r) =>
          deriveRecordMonthLabel(r).toLowerCase() === cleanMonth.toLowerCase()
      );

      const currentMonthFee = currentMonthBill
        ? Number(currentMonthBill.amount || 0)
        : Number(st.monthly_fee || 0);

      const previousArrears = studentBills
        .filter((r) => r.id !== currentMonthBill?.id)
        .reduce((sum, r) => {
          const bal = getBalance(r.id);
          const rem =
            balances[r.id] !== undefined
              ? bal.balance
              : r.status === "paid"
              ? 0
              : Number(r.amount || 0);
          return sum + Math.max(0, rem);
        }, 0);

      const paidOnCurrentMonth = currentMonthBill
        ? getBalance(currentMonthBill.id).total_payments
        : 0;

      const totalPayable = Math.max(
        0,
        currentMonthFee + previousArrears - paidOnCurrentMonth
      );

      return {
        studentId: st.id,
        studentName: st.full_name || "Unnamed Student",
        fatherName: st.father_name || st.guardian_name || "—",
        admissionNo: st.admission_no || "—",
        rollNo: st.roll_no || "—",
        className: classLabel(st.class_id),
        department: st.department || "—",
        billingMonth: cleanMonth,
        dueDate: currentMonthBill?.due_date || bulkDueDate || "—",
        receiptNo: currentMonthBill?.receipt_no || "PENDING-GEN",
        currentMonthFee,
        previousArrears,
        totalPayable,
        paidAlready: paidOnCurrentMonth,
        status: currentMonthBill?.status || "unpaid",
      };
    });
  }

  function handlePrintClassFeeSlips() {
    const slips = buildClassFeeSlips();
    if (slips.length === 0) {
      setNotice(
        "No active students found in the selected filter to print slips."
      );
      return;
    }

    const scopeParts = [
      bulkClassId ? classLabel(bulkClassId) : "All Active Classes",
      bulkDepartment ? `${bulkDepartment}` : null,
    ].filter(Boolean);
    setSlipPackItems(slips);
    setSlipPackTitle(
      `${scopeParts.join(" • ")} — ${
        bulkMonthName.trim() || currentMonthYearLabel()
      }`
    );

    document.body.classList.remove("print-mode-receipt");
    document.body.classList.add("print-mode-slips");

    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove("print-mode-slips");
      }, 600);
    }, 100);
  }

  function handleDownloadClassFeeSlipsOneFile() {
    const slips = buildClassFeeSlips();
    if (slips.length === 0) {
      setNotice("No active students found in the selected filter to download.");
      return;
    }

    const cleanMonth = bulkMonthName.trim() || currentMonthYearLabel();
    const scopeName = bulkClassId ? classLabel(bulkClassId) : "All_Classes";
    const deptSuffix = bulkDepartment ? `_${bulkDepartment}` : "";
    const safeFileName =
      `ZAMORA_Fee_Slips_${scopeName}${deptSuffix}_${cleanMonth}`
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");

    const slipCardsHtml = slips
      .map(
        (slip, idx) => `
      <div class="slip-card">
        <div class="slip-header">
          <div>
            <div class="school-name">${
              institutionName || "ZAMORA INSTITUTE OF EXCELLENCE"
            }</div>
            <div class="slip-tag">OFFICIAL MONTHLY FEE VOUCHER • ${slip.billingMonth.toUpperCase()}</div>
          </div>
          <div class="slip-meta-right">
            <div><strong>Bill No:</strong> ${slip.receiptNo}</div>
            <div><strong>Due Date:</strong> ${slip.dueDate}</div>
          </div>
        </div>

        <div class="student-grid">
          <div><span>Student Name:</span> <strong>${slip.studentName}</strong></div>
          <div><span>Father Name:</span> <strong>${slip.fatherName}</strong></div>
          <div><span>Admission No:</span> <strong>${slip.admissionNo}</strong></div>
          <div><span>Class / Roll:</span> <strong>${slip.className}${
          slip.rollNo !== "—" ? ` (Roll #${slip.rollNo})` : ""
        }</strong></div>
          <div><span>Department:</span> <strong>${slip.department}</strong></div>
        </div>

        <table class="fee-table">
          <thead>
            <tr>
              <th>Fee Description</th>
              <th style="text-align:right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Previous Remaining Balance (Arrears)</td>
              <td style="text-align:right;">${money(slip.previousArrears)}</td>
            </tr>
            <tr>
              <td>Monthly Tuition Fee (${slip.billingMonth})</td>
              <td style="text-align:right;">${money(slip.currentMonthFee)}</td>
            </tr>
            ${
              slip.paidAlready > 0
                ? `<tr>
              <td>Less: Paid Already</td>
              <td style="text-align:right;color:#1e5b3f;">- ${money(
                slip.paidAlready
              )}</td>
            </tr>`
                : ""
            }
            <tr class="total-row">
              <td><strong>TOTAL PAYABLE</strong></td>
              <td style="text-align:right;"><strong>${money(
                slip.totalPayable
              )}</strong></td>
            </tr>
          </tbody>
        </table>

        <div class="slip-footer">
          <span>Slip #${idx + 1} • Status: ${slip.status.toUpperCase()}</span>
          <span>Cashier / Principal Signature: ___________________</span>
        </div>
      </div>`
      )
      .join("\n");

    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${safeFileName}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      margin: 0;
      padding: 12px;
      background: #fff;
      color: #1a1a1a;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      margin-bottom: 14px;
      background: #faf6ed;
      border: 1px solid #d8c292;
      border-radius: 8px;
    }
    .print-btn {
      padding: 8px 16px;
      background: #9f782d;
      color: #fff;
      border: none;
      border-radius: 6px;
      font-weight: bold;
      cursor: pointer;
    }
    .slip-card {
      border: 1.5px solid #2b2115;
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 12px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .slip-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #ccc;
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .school-name { font-size: 15px; font-weight: 800; letter-spacing: 0.4px; }
    .slip-tag { font-size: 11px; font-weight: 700; color: #7a581c; margin-top: 2px; }
    .slip-meta-right { font-size: 11.5px; text-align: right; }
    .student-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px 14px;
      font-size: 12px;
      margin-bottom: 8px;
    }
    .student-grid span { color: #555; }
    .fee-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      margin-bottom: 8px;
    }
    .fee-table th, .fee-table td {
      border: 1px solid #ccc;
      padding: 4px 8px;
      text-align: left;
    }
    .fee-table th { background: #f5f1e8; }
    .total-row td { background: #faf6ed; font-size: 13px; }
    .slip-footer {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #444;
      margin-top: 10px;
    }
    @media print {
      .toolbar { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>${institutionName || "ZAMORA"}</strong> — ${scopeName.replace(
      /_/g,
      " "
    )}${
      bulkDepartment ? ` (${bulkDepartment})` : ""
    } Fee Slips (${cleanMonth}) • Total Slips: ${slips.length}
    </div>
    <button class="print-btn" onclick="window.print()">Print / Save All as PDF</button>
  </div>
  ${slipCardsHtml}
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeFileName}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice(
      `Downloaded 1-file Class Fee Slip Pack "${safeFileName}.html" with ${slips.length} student slip(s)! Open it and click Print / Save as PDF.`
    );
  }

  async function addFee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client || !selectedInstitutionId) {
      setNotice("Please select an institution.");
      return;
    }

    const feeAmount = Number(amount);

    if (!studentId || !Number.isFinite(feeAmount) || feeAmount <= 0) {
      setNotice("Select a student and enter a valid amount.");
      return;
    }

    const { data: authData } = await client.auth.getUser();

    if (!authData.user || authData.user.id !== userId) {
      router.replace("/login");
      return;
    }

    setSaving(true);
    setNotice("");
    setLastWhatsappUrl(null);

    const derivedMonth = dueDate
      ? new Date(dueDate).toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        })
      : currentMonthYearLabel();

    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const singleReceiptNo = `BILL-${datePrefix}-${Math.random()
      .toString(36)
      .substring(2, 7)
      .toUpperCase()}`;

    let { error } = await client.from("fee_records").insert({
      institution_id: selectedInstitutionId,
      student_id: studentId,
      amount: feeAmount,
      due_date: dueDate || null,
      status: "unpaid",
      billing_month: derivedMonth,
      receipt_no: singleReceiptNo,
    });

    if (error && error.message?.includes("billing_month")) {
      const retry1 = await client.from("fee_records").insert({
        institution_id: selectedInstitutionId,
        student_id: studentId,
        amount: feeAmount,
        due_date: dueDate || null,
        status: "unpaid",
        receipt_no: singleReceiptNo,
      });
      error = retry1.error;
    }

    if (error && error.message?.includes("receipt_no")) {
      const retry2 = await client.from("fee_records").insert({
        institution_id: selectedInstitutionId,
        student_id: studentId,
        amount: feeAmount,
        due_date: dueDate || null,
        status: "unpaid",
      });
      error = retry2.error;
    }

    if (error) {
      setNotice(error.message);
      setSaving(false);
      return;
    }

    setStudentId("");
    setAmount("");
    setDueDate("");
    setNotice("Fee record added successfully.");
    await loadData(selectedInstitutionId, client);
    setSaving(false);
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client || !selectedFeeId) {
      setNotice("Please select a fee record.");
      return;
    }

    const selectedRecord = records.find(
      (record) => record.id === selectedFeeId
    );

    if (!selectedRecord) {
      setNotice("Fee record not found.");
      return;
    }

    const balance = getBalance(selectedFeeId).balance;
    const amountToPay = Number(paymentAmount);

    if (
      !Number.isFinite(amountToPay) ||
      amountToPay <= 0 ||
      amountToPay > balance
    ) {
      setNotice(
        `Enter a valid payment amount. Outstanding balance: ${money(balance)}`
      );
      return;
    }

    const { data: authData } = await client.auth.getUser();

    if (!authData.user || authData.user.id !== userId) {
      router.replace("/login");
      return;
    }

    setSaving(true);
    setNotice("");
    setLastWhatsappUrl(null);

    const paymentIsoDate = new Date(`${paymentDate}T12:00:00`).toISOString();
    const cleanNotes = paymentNotes.trim() || undefined;

    const { data, error } = await client
      .from("fee_payments")
      .insert({
        institution_id: selectedRecord.institution_id,
        fee_record_id: selectedRecord.id,
        student_id: selectedRecord.student_id,
        amount: amountToPay,
        payment_method: paymentMethod,
        payment_date: paymentIsoDate,
        received_by: userId,
        notes: cleanNotes || null,
      })
      .select("receipt_no")
      .single();

    if (error) {
      setNotice(error.message);
    } else {
      const waResult = await sendFeeReceiptToGuardianWhatsApp({
        studentId: selectedRecord.student_id,
        feeRecordId: selectedRecord.id,
        paidAmount: amountToPay,
        paymentMethod,
        receiptNo: data?.receipt_no || undefined,
        paymentDate: paymentIsoDate,
        notes: cleanNotes,
      });

      if (waResult.whatsappUrl) {
        setLastWhatsappUrl(waResult.whatsappUrl);
      }

      setPaymentAmount("");
      setPaymentNotes("");
      setSelectedFeeId("");

      setNotice(
        waResult.ok
          ? `Payment recorded (Receipt: ${
              data?.receipt_no || "Generated"
            }). Opening Guardian's WhatsApp with full student & fee details...`
          : `Payment recorded (Receipt: ${
              data?.receipt_no || "Generated"
            }). ${waResult.error || ""}`
      );

      await loadData(selectedInstitutionId, client);
    }

    setSaving(false);
  }

  async function handleSendPaymentWhatsApp(payment: Payment) {
    const waResult = await sendFeeReceiptToGuardianWhatsApp({
      studentId: payment.student_id,
      feeRecordId: payment.fee_record_id,
      paidAmount: payment.amount,
      paymentMethod: payment.payment_method,
      receiptNo: payment.receipt_no,
      paymentDate: payment.payment_date,
    });

    if (!waResult.ok && waResult.error) {
      setNotice(waResult.error);
    } else if (waResult.whatsappUrl) {
      setLastWhatsappUrl(waResult.whatsappUrl);
    }
  }

  function printReceipt() {
    if (!receiptPayment) {
      setNotice("Please select a payment receipt first.");
      return;
    }

    document.body.classList.remove("print-mode-slips");
    document.body.classList.add("print-mode-receipt");

    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove("print-mode-receipt");
      }, 600);
    }, 80);
  }

  const totalCollected = records.reduce(
    (sum, record) => sum + getBalance(record.id).total_payments,
    0
  );

  const totalOutstanding = records.reduce(
    (sum, record) => sum + getBalance(record.id).balance,
    0
  );

  const totalBilled = totalCollected + totalOutstanding;
  const collectionRate =
    totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const reportMonthLabel = (
    bulkMonthName.trim() || currentMonthYearLabel()
  ).toLowerCase();

  const receivedForMonth = payments.reduce((sum, payment) => {
    if (!payment.payment_date) return sum;
    const pDate = new Date(payment.payment_date);
    if (Number.isNaN(pDate.getTime())) return sum;
    const pMonthLabel = pDate
      .toLocaleDateString("en-US", { month: "long", year: "numeric" })
      .toLowerCase();
    return pMonthLabel === reportMonthLabel
      ? sum + Number(payment.amount || 0)
      : sum;
  }, 0);

  const getPreviousBalance = (currentRecord: FeeRecord): number => {
    return records
      .filter(
        (r) =>
          r.student_id === currentRecord.student_id &&
          r.id !== currentRecord.id
      )
      .reduce((sum, r) => {
        const bal = getBalance(r.id);
        const rem =
          balances[r.id] !== undefined
            ? bal.balance
            : r.status === "paid"
            ? 0
            : Number(r.amount || 0);
        return sum + Math.max(0, rem);
      }, 0);
  };

  const activeStudentsInScope = students.filter((st) => {
    if ((st.status || "active") !== "active") return false;
    if (bulkClassId && st.class_id !== bulkClassId) return false;
    if (
      bulkDepartment &&
      (st.department || "").trim().toLowerCase() !==
        bulkDepartment.trim().toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  const billableStudentsCount = activeStudentsInScope.filter(
    (st) => Number(st.monthly_fee || 0) > 0
  ).length;

  const filteredRecords = records.filter((record) => {
    const st = getStudent(record.student_id);
    const bal = getBalance(record.id);

    if (filterMonth) {
      if (
        deriveRecordMonthLabel(record).toLowerCase() !==
        filterMonth.toLowerCase()
      ) {
        return false;
      }
    }

    if (filterClassId && st?.class_id !== filterClassId) return false;

    if (
      filterDepartment &&
      (st?.department || "").trim().toLowerCase() !==
        filterDepartment.trim().toLowerCase()
    ) {
      return false;
    }

    if (defaultersOnly && bal.balance <= 0) return false;
    if (filterStatus !== "all" && record.status !== filterStatus) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = [
        st?.full_name,
        st?.father_name,
        st?.guardian_name,
        st?.admission_no,
        st?.roll_no,
        record.receipt_no,
        deriveRecordMonthLabel(record),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  // Group all filtered records into 1 clean, expandable row per student
  const studentSummaries: StudentFeeSummary[] = Object.values(
    filteredRecords.reduce<Record<string, StudentFeeSummary>>((acc, record) => {
      const bal = getBalance(record.id);
      if (!acc[record.student_id]) {
        acc[record.student_id] = {
          studentId: record.student_id,
          student: getStudent(record.student_id),
          records: [],
          totalBilled: 0,
          totalPaid: 0,
          totalBalance: 0,
          overallStatus: "unpaid",
        };
      }

      const group = acc[record.student_id];
      group.records.push(record);
      group.totalBilled += Number(record.amount || 0);
      group.totalPaid += Number(bal.total_payments || 0);
      group.totalBalance += Number(bal.balance || 0);
      return acc;
    }, {})
  )
    .map((group) => ({
      ...group,
      overallStatus:
        group.totalBalance <= 0
          ? ("paid" as const)
          : group.totalPaid > 0
          ? ("partial" as const)
          : ("unpaid" as const),
    }))
    .sort((a, b) =>
      defaultersOnly
        ? b.totalBalance - a.totalBalance
        : (a.student?.full_name || "").localeCompare(b.student?.full_name || "")
    );

  const selectedFee = records.find((record) => record.id === selectedFeeId);
  const selectedBalance = selectedFee ? getBalance(selectedFee.id).balance : 0;

  const receiptFee = receiptPayment
    ? records.find((record) => record.id === receiptPayment.fee_record_id)
    : undefined;

  const receiptStudent = receiptPayment
    ? students.find((student) => student.id === receiptPayment.student_id)
    : undefined;

  const receiptBalance = receiptFee ? getBalance(receiptFee.id) : emptyBalance;

  if (!authorized) {
    return (
      <main className="zamora-fees-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_FEES_CSS }} />
        <section className="zf-hero">
          <div>
            <div className="zf-badge">
              <span className="zf-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="zf-title">Fee Management</h1>
            <p className="zf-subtitle">
              {notice || "Verifying administrator access..."}
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-fees-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_FEES_CSS }} />

      {/* HERO BANNER */}
      <section className="zf-hero no-print">
        <div>
          <div className="zf-badge">
            <span className="zf-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="zf-title">
            Fee Management &amp; Monthly Slip Generator
          </h1>
          <p className="zf-subtitle">
            One clean ledger row per student with expandable monthly history,
            one-click fee generation, safe wrong-month undo, printable slips,
            WhatsApp reminders, and Excel/CSV export.
          </p>
        </div>
      </section>

      {/* NOTICE BANNER */}
      {notice && (
        <div role="status" className="zf-notice no-print">
          <span style={{ flex: 1 }}>{notice}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {lastWhatsappUrl && (
              <a
                href={lastWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="zf-btn-whatsapp"
              >
                Open WhatsApp Receipt ↗
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setNotice("");
                setLastWhatsappUrl(null);
              }}
              className="zf-notice-close"
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* INSTITUTION SELECTOR FOR PLATFORM OWNER */}
      {userRole === "platform_owner" && (
        <section className="zf-panel no-print">
          <h2 className="zf-panel-title">Select Institution</h2>
          <p className="zf-panel-subtitle">
            Switch between institutions to view and manage fee ledgers.
          </p>
          <div style={{ marginTop: 14 }}>
            <select
              value={selectedInstitutionId}
              onChange={(event) => void changeInstitution(event.target.value)}
              className="zf-select"
            >
              <option value="">Select institution</option>
              {institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>
                  {institution.name}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {/* ONE-CLICK BULK MONTHLY FEE GENERATOR & UNDO WRONG MONTH */}
      <section
        className="zf-panel no-print"
        style={{
          border: "1.5px solid #c5a05d",
          background: "linear-gradient(145deg, #fffdf8 0%, #f9f3e6 100%)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div>
            <h2 className="zf-panel-title">
              One-Click Monthly Fee &amp; Class-Wise Slip Generator
            </h2>
            <p className="zf-panel-subtitle">
              Select the billing month and year below to generate fees, download
              slips in 1 file, print directly, or safely undo unpaid bills.
            </p>
          </div>
          <span
            style={{
              padding: "5px 11px",
              borderRadius: 999,
              background: "#e4f4ec",
              border: "1px solid #b7dec8",
              color: "#1e5b3f",
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            {billableStudentsCount} / {activeStudentsInScope.length} Active
            Students Have Monthly Fee Set
          </span>
        </div>

        <div className="zf-bulk-grid">
          <div>
            <label className="zf-label">Billing Month &amp; Year *</label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1.2fr 0.9fr",
                gap: 8,
              }}
            >
              <select
                value={bulkMonth}
                onChange={(e) => {
                  const m = e.target.value;
                  setBulkMonth(m);
                  const mm = String(MONTHS.indexOf(m) + 1).padStart(2, "0");
                  setBulkDueDate(`${bulkYear}-${mm}-10`);
                }}
                className="zf-select"
                aria-label="Select billing month"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={bulkYear}
                onChange={(e) => {
                  const y = e.target.value;
                  setBulkYear(y);
                  const mm = String(MONTHS.indexOf(bulkMonth) + 1).padStart(
                    2,
                    "0"
                  );
                  setBulkDueDate(`${y}-${mm}-10`);
                }}
                className="zf-select"
                aria-label="Select billing year"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="zf-label">
              Target Class (For Bills, Slips &amp; Undo)
            </label>
            <select
              value={bulkClassId}
              onChange={(e) => setBulkClassId(e.target.value)}
              className="zf-select"
            >
              <option value="">
                All Active Classes (
                {
                  students.filter((s) => (s.status || "active") === "active")
                    .length
                }{" "}
                students)
              </option>
              {classes.map((cls) => {
                const countInClass = students.filter(
                  (s) =>
                    s.class_id === cls.id &&
                    (s.status || "active") === "active"
                ).length;
                return (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} {cls.section ? `- ${cls.section}` : ""} (
                    {countInClass} active)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="zf-label">Target Department</label>
            <select
              value={bulkDepartment}
              onChange={(e) => setBulkDepartment(e.target.value)}
              className="zf-select"
            >
              <option value="">All Departments</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="zf-label">Due Date</label>
            <input
              type="date"
              value={bulkDueDate}
              onChange={(e) => setBulkDueDate(e.target.value)}
              className="zf-input"
            />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))",
            gap: 12,
            marginTop: 16,
          }}
        >
          <button
            type="button"
            className="zf-btn-primary"
            disabled={bulkGenerating || !selectedInstitutionId}
            onClick={() => void handleGenerateBulkMonthlyFees()}
          >
            {bulkGenerating
              ? "Generating Monthly Bills..."
              : `1. Generate (${bulkMonthName})`}
          </button>

          <button
            type="button"
            className="zf-btn-emerald"
            disabled={
              !selectedInstitutionId || activeStudentsInScope.length === 0
            }
            onClick={handleDownloadClassFeeSlipsOneFile}
          >
            2. Download Slips (1 File • {activeStudentsInScope.length})
          </button>

          <button
            type="button"
            className="zf-btn-outline"
            style={{ minHeight: 46, borderRadius: 12, fontSize: 13.5 }}
            disabled={
              !selectedInstitutionId || activeStudentsInScope.length === 0
            }
            onClick={handlePrintClassFeeSlips}
          >
            Print Slips Directly ({activeStudentsInScope.length})
          </button>

          <button
            type="button"
            className="zf-btn-danger"
            disabled={deletingBatch || !selectedInstitutionId}
            onClick={() => void handleDeleteWrongMonthBatch()}
          >
            {deletingBatch ? "Deleting..." : `Undo Unpaid (${bulkMonthName})`}
          </button>
        </div>
      </section>

      {/* KPI SUMMARY CARDS */}
      <section className="zf-stats-grid no-print">
        <div className="zf-stat-card gold">
          <div>
            <p className="zf-stat-label">Total Students Billed</p>
            <p className="zf-stat-value">
              {loading ? "-" : studentSummaries.length}
            </p>
            <p className="zf-stat-sub">
              Collection Rate: <strong>{collectionRate}%</strong> •{" "}
              {records.length} bills
            </p>
          </div>
          <div className="zf-stat-icon gold">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
        </div>

        <div className="zf-stat-card green">
          <div>
            <p className="zf-stat-label">Total Collected</p>
            <p className="zf-stat-value">
              {loading ? "-" : money(totalCollected)}
            </p>
            <p className="zf-stat-sub">All recorded payments</p>
          </div>
          <div className="zf-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
        </div>

        <div className="zf-stat-card green">
          <div>
            <p className="zf-stat-label">Received ({bulkMonthName})</p>
            <p className="zf-stat-value">
              {loading ? "-" : money(receivedForMonth)}
            </p>
            <p className="zf-stat-sub">Current selected month</p>
          </div>
          <div className="zf-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
          </div>
        </div>

        <div className="zf-stat-card amber">
          <div>
            <p className="zf-stat-label">Outstanding Balance</p>
            <p className="zf-stat-value">
              {loading ? "-" : money(totalOutstanding)}
            </p>
            <p className="zf-stat-sub">Pending recovery</p>
          </div>
          <div className="zf-stat-icon amber">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>
        </div>
      </section>

      {/* FORMS SECTION: ADD SINGLE FEE + RECEIVE PAYMENT */}
      <div className="zf-forms-layout no-print">
        {/* ADD SINGLE FEE RECORD */}
        <section className="zf-panel">
          <h2 className="zf-panel-title">Add Individual Fee Record</h2>
          <p className="zf-panel-subtitle">
            Create an extra or one-off fee bill for an individual student.
          </p>

          <form onSubmit={addFee} className="zf-form-fields">
            <div>
              <label className="zf-label">Student</label>
              <select
                required
                value={studentId}
                onChange={(event) => {
                  const sid = event.target.value;
                  setStudentId(sid);
                  const found = students.find((s) => s.id === sid);
                  if (found && found.monthly_fee > 0 && !amount) {
                    setAmount(String(found.monthly_fee));
                  }
                }}
                className="zf-select"
              >
                <option value="">Select student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.full_name || "Unnamed"} —{" "}
                    {student.admission_no || "No admission number"}
                    {student.department ? ` [${student.department}]` : ""}
                    {student.monthly_fee > 0
                      ? ` (${money(student.monthly_fee)}/mo)`
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="zf-two-col">
              <div>
                <label className="zf-label">Amount (Rs.)</label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="Enter amount"
                  className="zf-input"
                />
              </div>

              <div>
                <label className="zf-label">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="zf-input"
                />
              </div>
            </div>

            <button
              className="zf-btn-primary"
              type="submit"
              disabled={saving || !selectedInstitutionId}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {saving ? "Saving..." : "Add Fee Record"}
            </button>
          </form>
        </section>

        {/* RECEIVE PAYMENT */}
        <section className="zf-panel" id="zf-receive-payment-panel">
          <h2 className="zf-panel-title">Receive Payment</h2>
          <p className="zf-panel-subtitle">
            Accept full or partial payments. Automatically syncs with Student
            Portal &amp; sends receipt to guardian&apos;s WhatsApp.
          </p>

          <form onSubmit={recordPayment} className="zf-form-fields">
            <div>
              <label className="zf-label">Fee Record</label>
              <select
                required
                value={selectedFeeId}
                onChange={(event) => {
                  const id = event.target.value;
                  setSelectedFeeId(id);
                  const found = records.find((r) => r.id === id);
                  setPaymentAmount(
                    found ? String(getBalance(found.id).balance) : ""
                  );
                }}
                className="zf-select"
              >
                <option value="">Select fee record</option>
                {records
                  .filter((record) => getBalance(record.id).balance > 0)
                  .map((record) => {
                    const mLabel = deriveRecordMonthLabel(record);
                    const st = getStudent(record.student_id);
                    return (
                      <option key={record.id} value={record.id}>
                        {studentName(record.student_id)}
                        {st?.department ? ` [${st.department}]` : ""}
                        {mLabel ? ` [${mLabel}]` : ""} —{" "}
                        {money(getBalance(record.id).balance)} due
                      </option>
                    );
                  })}
              </select>
            </div>

            {selectedFee && (
              <div className="zf-selected-box">
                <strong>{studentName(selectedFee.student_id)}</strong>
                <p>
                  Outstanding Balance:{" "}
                  <strong>{money(selectedBalance)}</strong>
                </p>
              </div>
            )}

            <div className="zf-two-col">
              <div>
                <label className="zf-label">Payment Amount (Rs.)</label>
                <input
                  required
                  type="number"
                  min="0.01"
                  max={selectedBalance || undefined}
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  placeholder="Enter amount received"
                  className="zf-input"
                />
              </div>

              <div>
                <label className="zf-label">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  className="zf-select"
                >
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="online">Online</option>
                  <option value="card">Card</option>
                  <option value="cheque">Cheque</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="zf-two-col">
              <div>
                <label className="zf-label">Payment Date</label>
                <input
                  required
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  className="zf-input"
                />
              </div>

              <div>
                <label className="zf-label">Notes (Optional)</label>
                <input
                  value={paymentNotes}
                  onChange={(event) => setPaymentNotes(event.target.value)}
                  placeholder="Payment notes"
                  className="zf-input"
                />
              </div>
            </div>

            <button
              className="zf-btn-primary"
              type="submit"
              disabled={saving || !selectedFeeId}
            >
              {saving ? "Recording..." : "Record Payment & Send WhatsApp"}
            </button>
          </form>
        </section>
      </div>

      {/* PRINT & WHATSAPP RECEIPT PANEL */}
      {receiptPayment && (
        <section className="zf-panel no-print" style={{ borderColor: "#c5a05d" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <h2 className="zf-panel-title">Print or Send Payment Receipt</h2>
              <p className="zf-panel-subtitle">
                Receipt Number: <strong>{receiptPayment.receipt_no}</strong>
              </p>
            </div>

            <button
              type="button"
              className="zf-btn-outline"
              onClick={() => setReceiptPayment(null)}
            >
              Close
            </button>
          </div>

          <div className="zf-form-fields">
            <div>
              <label className="zf-label">Receipt Paper Size</label>
              <select
                value={receiptFormat}
                onChange={(event) => setReceiptFormat(event.target.value)}
                className="zf-select"
              >
                <option value="a5">A5 paper</option>
                <option value="a6">A6 paper</option>
                <option value="80mm">80mm thermal printer</option>
                <option value="58mm">58mm thermal printer</option>
              </select>
            </div>

            <div className="zf-two-col">
              <button
                type="button"
                className="zf-btn-primary"
                onClick={printReceipt}
              >
                Print Receipt
              </button>

              <button
                type="button"
                className="zf-btn-whatsapp"
                style={{ minHeight: 46, borderRadius: 12, fontSize: 14 }}
                onClick={() => void handleSendPaymentWhatsApp(receiptPayment)}
              >
                Send to Guardian WhatsApp
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STUDENT FEE LEDGER (1 ROW PER STUDENT + EXPANDABLE HISTORY) */}
      <section className="zf-list-card no-print">
        <div className="zf-list-head">
          <div>
            <h2 className="zf-panel-title">
              Student Fee Ledger ({studentSummaries.length} students)
            </h2>
            <p className="zf-panel-subtitle">
              Showing one combined row per student. Click{" "}
              <strong>View History ▼</strong> to see all monthly bills, collect
              fees, send reminders, or delete unpaid bills.
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="zf-btn-outline"
              onClick={handleExportCsv}
              disabled={filteredRecords.length === 0}
            >
              Export CSV / Excel
            </button>

            <button
              type="button"
              className="zf-btn-outline"
              onClick={() => {
                if (supabase && selectedInstitutionId) {
                  void loadData(selectedInstitutionId, supabase);
                }
              }}
            >
              Refresh
            </button>
          </div>
        </div>

        {/* SEARCH & DROPDOWN FILTERS */}
        <div className="zf-filter-bar">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, father, adm no, roll, bill no..."
            className="zf-input"
          />

          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="zf-select"
            aria-label="Filter by month"
          >
            <option value="">All Months</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="zf-select"
            aria-label="Filter by class"
          >
            <option value="">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name} {cls.section ? `- ${cls.section}` : ""}
              </option>
            ))}
          </select>

          <select
            value={filterDepartment}
            onChange={(e) => setFilterDepartment(e.target.value)}
            className="zf-select"
            aria-label="Filter by department"
          >
            <option value="">All Departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="zf-btn-outline"
            style={{ minHeight: 42 }}
            onClick={() => {
              setSearchQuery("");
              setFilterMonth("");
              setFilterClassId("");
              setFilterDepartment("");
              setFilterStatus("all");
              setDefaultersOnly(false);
              setExpandedStudentId(null);
            }}
          >
            Clear Filters
          </button>
        </div>

        {/* STATUS & DEFAULTERS PILLS */}
        <div className="zf-filter-pills">
          {(["all", "unpaid", "partial", "paid"] as const).map((status) => (
            <button
              key={status}
              type="button"
              className={`zf-pill-btn ${
                filterStatus === status && !defaultersOnly ? "active" : ""
              }`}
              onClick={() => {
                setFilterStatus(status);
                setDefaultersOnly(false);
              }}
            >
              {status === "all"
                ? "All"
                : status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}

          <button
            type="button"
            className={`zf-pill-btn defaulter ${
              defaultersOnly ? "active" : ""
            }`}
            onClick={() => {
              setDefaultersOnly((prev) => !prev);
              setFilterStatus("all");
            }}
          >
            Defaulters Only (Highest Due First)
          </button>
        </div>

        {loading ? (
          <p className="zf-empty-msg">Loading fee records...</p>
        ) : studentSummaries.length === 0 ? (
          <p className="zf-empty-msg">
            No students match your current search or filters.
          </p>
        ) : (
          <>
            {/* DESKTOP TABLE (1 ROW PER STUDENT) */}
            <div className="zf-desktop-table-wrap">
              <table className="zf-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Bills</th>
                    <th>Total Billed</th>
                    <th>Total Paid</th>
                    <th>Total Due</th>
                    <th>Status</th>
                    <th>History</th>
                  </tr>
                </thead>

                <tbody>
                  {studentSummaries.map((group) => {
                    const isOpen = expandedStudentId === group.studentId;
                    const st = group.student;

                    return (
                      <Fragment key={group.studentId}>
                        <tr>
                          <td>
                            <div style={{ fontWeight: 800 }}>
                              {studentName(group.studentId)}
                            </div>
                            <div style={{ fontSize: 11.5, color: "#7d798a" }}>
                              {classLabel(st?.class_id || null)}
                              {st?.father_name
                                ? ` • S/O ${st.father_name}`
                                : ""}
                            </div>
                            {st?.department && (
                              <span className="zf-dept-badge">
                                {st.department}
                              </span>
                            )}
                          </td>
                          <td>
                            <strong>{group.records.length}</strong>{" "}
                            {group.records.length === 1 ? "month" : "months"}
                          </td>
                          <td>{money(group.totalBilled)}</td>
                          <td style={{ color: "#2b7556", fontWeight: 700 }}>
                            {money(group.totalPaid)}
                          </td>
                          <td style={{ fontWeight: 800 }}>
                            {money(group.totalBalance)}
                          </td>
                          <td>
                            <span
                              className={`zf-status-pill ${group.overallStatus}`}
                            >
                              {group.overallStatus}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="zf-btn-outline"
                              style={{ minHeight: 32, padding: "4px 10px" }}
                              onClick={() =>
                                setExpandedStudentId(
                                  isOpen ? null : group.studentId
                                )
                              }
                            >
                              {isOpen ? "Hide History ▲" : "View History ▼"}
                            </button>
                          </td>
                        </tr>

                        {isOpen && (
                          <tr>
                            <td
                              colSpan={7}
                              style={{
                                background: "#faf6ed",
                                padding: "14px 18px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: 12,
                                  fontWeight: 800,
                                  marginBottom: 8,
                                  color: "#5c576b",
                                }}
                              >
                                All Monthly Fee Records for{" "}
                                {st?.full_name || "Student"}
                              </div>
                              <table
                                style={{
                                  width: "100%",
                                  borderCollapse: "collapse",
                                  fontSize: 12.5,
                                }}
                              >
                                <thead>
                                  <tr
                                    style={{
                                      borderBottom: "1px solid #dfd3bd",
                                      color: "#8b734b",
                                    }}
                                  >
                                    <th style={{ padding: "6px 8px" }}>
                                      Month
                                    </th>
                                    <th style={{ padding: "6px 8px" }}>
                                      Bill No
                                    </th>
                                    <th style={{ padding: "6px 8px" }}>
                                      Due Date
                                    </th>
                                    <th style={{ padding: "6px 8px" }}>Fee</th>
                                    <th style={{ padding: "6px 8px" }}>Paid</th>
                                    <th style={{ padding: "6px 8px" }}>
                                      Balance
                                    </th>
                                    <th style={{ padding: "6px 8px" }}>
                                      Status
                                    </th>
                                    <th style={{ padding: "6px 8px" }}>
                                      Actions
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {group.records.map((rec) => {
                                    const recBal = getBalance(rec.id);
                                    const isUnpaidOnly =
                                      rec.status === "unpaid" &&
                                      recBal.total_payments <= 0;

                                    return (
                                      <tr
                                        key={rec.id}
                                        style={{
                                          borderBottom: "1px solid #efe7d8",
                                        }}
                                      >
                                        <td style={{ padding: "7px 8px" }}>
                                          {deriveRecordMonthLabel(rec) || "—"}
                                        </td>
                                        <td style={{ padding: "7px 8px" }}>
                                          {rec.receipt_no || "—"}
                                        </td>
                                        <td style={{ padding: "7px 8px" }}>
                                          {rec.due_date || "—"}
                                        </td>
                                        <td style={{ padding: "7px 8px" }}>
                                          {money(rec.amount)}
                                        </td>
                                        <td
                                          style={{
                                            padding: "7px 8px",
                                            color: "#2b7556",
                                            fontWeight: 700,
                                          }}
                                        >
                                          {money(recBal.total_payments)}
                                        </td>
                                        <td
                                          style={{
                                            padding: "7px 8px",
                                            fontWeight: 800,
                                          }}
                                        >
                                          {money(recBal.balance)}
                                        </td>
                                        <td style={{ padding: "7px 8px" }}>
                                          <span
                                            className={`zf-status-pill ${rec.status}`}
                                          >
                                            {rec.status}
                                          </span>
                                        </td>
                                        <td style={{ padding: "7px 8px" }}>
                                          <div
                                            style={{
                                              display: "flex",
                                              gap: 6,
                                              flexWrap: "wrap",
                                            }}
                                          >
                                            {recBal.balance > 0 && (
                                              <>
                                                <button
                                                  type="button"
                                                  className="zf-btn-outline"
                                                  style={{
                                                    minHeight: 28,
                                                    padding: "2px 9px",
                                                  }}
                                                  onClick={() =>
                                                    handleQuickCollect(rec)
                                                  }
                                                >
                                                  Collect
                                                </button>
                                                <button
                                                  type="button"
                                                  className="zf-btn-whatsapp"
                                                  style={{
                                                    minHeight: 28,
                                                    padding: "2px 9px",
                                                  }}
                                                  onClick={() =>
                                                    handleSendReminderWhatsApp(
                                                      rec
                                                    )
                                                  }
                                                >
                                                  Remind
                                                </button>
                                              </>
                                            )}
                                            {isUnpaidOnly && (
                                              <button
                                                type="button"
                                                className="zf-btn-danger-sm"
                                                onClick={() =>
                                                  void handleDeleteSingleRecord(
                                                    rec
                                                  )
                                                }
                                              >
                                                Delete
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS (1 CARD PER STUDENT) */}
            <div className="zf-mobile-list">
              {studentSummaries.map((group) => {
                const isOpen = expandedStudentId === group.studentId;
                const st = group.student;

                return (
                  <div key={group.studentId} className="zf-mobile-item">
                    <div className="zf-mobile-top">
                      <div>
                        <p className="zf-student-title">
                          {studentName(group.studentId)}
                        </p>
                        {st?.department && (
                          <span className="zf-dept-badge">
                            {st.department}
                          </span>
                        )}
                        <p className="zf-mobile-meta">
                          {classLabel(st?.class_id || null)} •{" "}
                          {group.records.length}{" "}
                          {group.records.length === 1 ? "month" : "months"}
                        </p>
                      </div>
                      <span
                        className={`zf-status-pill ${group.overallStatus}`}
                      >
                        {group.overallStatus}
                      </span>
                    </div>

                    <div className="zf-mobile-metrics">
                      <div>
                        <span className="zf-metric-label">Total Billed</span>
                        <span className="zf-metric-val">
                          {money(group.totalBilled)}
                        </span>
                      </div>
                      <div>
                        <span className="zf-metric-label">Total Paid</span>
                        <span
                          className="zf-metric-val"
                          style={{ color: "#2b7556" }}
                        >
                          {money(group.totalPaid)}
                        </span>
                      </div>
                      <div style={{ gridColumn: "1 / -1" }}>
                        <span className="zf-metric-label">
                          Total Balance Due
                        </span>
                        <span className="zf-metric-val">
                          {money(group.totalBalance)}
                        </span>
                      </div>
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="zf-btn-outline"
                        style={{ width: "100%" }}
                        onClick={() =>
                          setExpandedStudentId(isOpen ? null : group.studentId)
                        }
                      >
                        {isOpen
                          ? "Hide Monthly History ▲"
                          : `View All ${group.records.length} Monthly Bill(s) ▼`}
                      </button>
                    </div>

                    {isOpen && (
                      <div style={{ marginTop: 10 }}>
                        {group.records.map((rec) => {
                          const recBal = getBalance(rec.id);
                          const isUnpaidOnly =
                            rec.status === "unpaid" &&
                            recBal.total_payments <= 0;

                          return (
                            <div
                              key={rec.id}
                              className="zf-mobile-history-card"
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: 8,
                                }}
                              >
                                <strong style={{ fontSize: 13 }}>
                                  {deriveRecordMonthLabel(rec) || "Bill"}
                                </strong>
                                <span
                                  className={`zf-status-pill ${rec.status}`}
                                >
                                  {rec.status}
                                </span>
                              </div>
                              <p className="zf-mobile-meta">
                                Fee: {money(rec.amount)} • Paid:{" "}
                                {money(recBal.total_payments)} • Due:{" "}
                                <strong>{money(recBal.balance)}</strong>
                              </p>
                              <p className="zf-mobile-meta">
                                Bill: {rec.receipt_no || "—"} • Due Date:{" "}
                                {rec.due_date || "—"}
                              </p>
                              <div
                                style={{
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: 6,
                                  marginTop: 8,
                                }}
                              >
                                {recBal.balance > 0 && (
                                  <>
                                    <button
                                      type="button"
                                      className="zf-btn-outline"
                                      onClick={() => handleQuickCollect(rec)}
                                    >
                                      Collect Fee
                                    </button>
                                    <button
                                      type="button"
                                      className="zf-btn-whatsapp"
                                      onClick={() =>
                                        handleSendReminderWhatsApp(rec)
                                      }
                                    >
                                      WhatsApp Remind
                                    </button>
                                  </>
                                )}
                                {isUnpaidOnly && (
                                  <button
                                    type="button"
                                    className="zf-btn-danger-sm"
                                    onClick={() =>
                                      void handleDeleteSingleRecord(rec)
                                    }
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* PAYMENT HISTORY SECTION */}
      <section className="zf-list-card no-print">
        <div className="zf-list-head">
          <div>
            <h2 className="zf-panel-title">Payment History</h2>
            <p className="zf-panel-subtitle">
              Separate receipts for every payment and installment received.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="zf-empty-msg">Loading payment history...</p>
        ) : payments.length === 0 ? (
          <p className="zf-empty-msg">No payments recorded yet.</p>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="zf-desktop-table-wrap">
              <table className="zf-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Receipt</th>
                    <th>Payment Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {payments.map((payment) => {
                    const st = getStudent(payment.student_id);
                    return (
                      <tr key={payment.id}>
                        <td>
                          <div style={{ fontWeight: 700 }}>
                            {studentName(payment.student_id)}
                          </div>
                          {st?.department && (
                            <span className="zf-dept-badge">
                              {st.department}
                            </span>
                          )}
                        </td>
                        <td style={{ color: "#2b7556", fontWeight: 700 }}>
                          {money(payment.amount)}
                        </td>
                        <td>{payment.payment_method.toUpperCase()}</td>
                        <td>{payment.receipt_no}</td>
                        <td>{formatDate(payment.payment_date)}</td>
                        <td>
                          <div style={{ display: "flex", gap: 8 }}>
                            <button
                              type="button"
                              className="zf-btn-outline"
                              onClick={() => {
                                setReceiptPayment(payment);
                                setReceiptFormat("a5");
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                            >
                              View Receipt
                            </button>

                            <button
                              type="button"
                              className="zf-btn-whatsapp"
                              onClick={() =>
                                void handleSendPaymentWhatsApp(payment)
                              }
                            >
                              WhatsApp
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="zf-mobile-list">
              {payments.map((payment) => {
                const st = getStudent(payment.student_id);
                return (
                  <div key={payment.id} className="zf-mobile-item">
                    <div className="zf-mobile-top">
                      <div>
                        <p className="zf-student-title">
                          {studentName(payment.student_id)}
                        </p>
                        {st?.department && (
                          <span className="zf-dept-badge">
                            {st.department}
                          </span>
                        )}
                        <p className="zf-mobile-meta">
                          {payment.receipt_no} •{" "}
                          {payment.payment_method.toUpperCase()} •{" "}
                          {formatDate(payment.payment_date)}
                        </p>
                        <p
                          style={{
                            margin: "6px 0 0",
                            color: "#2b7556",
                            fontSize: 14,
                            fontWeight: 800,
                          }}
                        >
                          {money(payment.amount)}
                        </p>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        <button
                          type="button"
                          className="zf-btn-outline"
                          onClick={() => {
                            setReceiptPayment(payment);
                            setReceiptFormat("a5");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                        >
                          Receipt
                        </button>

                        <button
                          type="button"
                          className="zf-btn-whatsapp"
                          onClick={() => void handleSendPaymentWhatsApp(payment)}
                        >
                          WhatsApp
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* PRINTABLE BULK CLASS FEE SLIPS ROOT */}
      {slipPackItems.length > 0 && (
        <div className="bulk-slips-print-root">
          <div
            style={{
              textAlign: "center",
              marginBottom: 10,
              borderBottom: "2px solid #2b2115",
              paddingBottom: 6,
            }}
          >
            <strong style={{ fontSize: 16 }}>
              {institutionName || "ZAMORA INSTITUTE OF EXCELLENCE"}
            </strong>
            <div style={{ fontSize: 12, color: "#444" }}>
              Class-Wise Monthly Fee Vouchers • {slipPackTitle} • Total Slips:{" "}
              {slipPackItems.length}
            </div>
          </div>

          {slipPackItems.map((slip, index) => (
            <div
              key={`${slip.studentId}-${index}`}
              className="slip-cut-card"
              style={{
                border: "1.5px solid #2b2115",
                borderRadius: 6,
                padding: "9px 12px",
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderBottom: "1px solid #ccc",
                  paddingBottom: 4,
                  marginBottom: 6,
                  fontSize: 12,
                }}
              >
                <div>
                  <strong>{institutionName || "ZAMORA"}</strong> —{" "}
                  <span>MONTHLY FEE SLIP ({slip.billingMonth})</span>
                </div>
                <div>
                  <strong>Bill:</strong> {slip.receiptNo} |{" "}
                  <strong>Due:</strong> {slip.dueDate}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "3px 12px",
                  fontSize: 11.5,
                  marginBottom: 6,
                }}
              >
                <div>
                  Student: <strong>{slip.studentName}</strong>
                </div>
                <div>
                  Father: <strong>{slip.fatherName}</strong>
                </div>
                <div>
                  Adm No: <strong>{slip.admissionNo}</strong>
                </div>
                <div>
                  Class: <strong>{slip.className}</strong>
                  {slip.rollNo !== "—" ? ` (Roll #${slip.rollNo})` : ""}
                </div>
                <div>
                  Department: <strong>{slip.department}</strong>
                </div>
              </div>

              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 11.5,
                }}
              >
                <tbody>
                  <tr>
                    <td style={{ border: "1px solid #ccc", padding: "3px 6px" }}>
                      Previous Remaining Balance (Arrears)
                    </td>
                    <td
                      style={{
                        border: "1px solid #ccc",
                        padding: "3px 6px",
                        textAlign: "right",
                      }}
                    >
                      {money(slip.previousArrears)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid #ccc", padding: "3px 6px" }}>
                      Monthly Tuition Fee ({slip.billingMonth})
                    </td>
                    <td
                      style={{
                        border: "1px solid #ccc",
                        padding: "3px 6px",
                        textAlign: "right",
                      }}
                    >
                      {money(slip.currentMonthFee)}
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        border: "1px solid #ccc",
                        padding: "3px 6px",
                        fontWeight: 700,
                        background: "#faf6ed",
                      }}
                    >
                      TOTAL PAYABLE
                    </td>
                    <td
                      style={{
                        border: "1px solid #ccc",
                        padding: "3px 6px",
                        textAlign: "right",
                        fontWeight: 700,
                        background: "#faf6ed",
                      }}
                    >
                      {money(slip.totalPayable)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 10.5,
                  marginTop: 8,
                }}
              >
                <span>
                  Slip #{index + 1} • Status: {slip.status.toUpperCase()}
                </span>
                <span>Authorized Signature: _____________________</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PRINTABLE RECEIPT ROOT */}
      {receiptPayment && receiptFee && (
        <div
          className={`receipt-print-root receipt-${receiptFormat}`}
          style={{
            boxSizing: "border-box",
            maxWidth: "100%",
            margin: "20px auto",
            padding: 24,
            background: "#fff",
            color: "#111",
            border: "1px solid #ddd",
            fontFamily: "Arial, sans-serif",
            fontSize: 13,
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <h2
              style={{
                margin: "0 0 6px",
                fontSize: 24,
                letterSpacing: 1,
              }}
            >
              ZAMORA
            </h2>

            <div style={{ fontSize: 11, letterSpacing: 2 }}>
              LEARN • GROW • SUCCEED
            </div>

            <h3 style={{ margin: "14px 0 4px" }}>{institutionName}</h3>

            <strong
              style={{
                display: "block",
                marginTop: 12,
                fontSize: 16,
                letterSpacing: 1,
              }}
            >
              PAYMENT RECEIPT
            </strong>
          </div>

          <div
            style={{
              borderTop: "1px solid #777",
              borderBottom: "1px solid #777",
              padding: "10px 0",
              marginBottom: 12,
            }}
          >
            <p style={{ margin: "4px 0" }}>
              <strong>Receipt No:</strong> {receiptPayment.receipt_no}
            </p>

            <p style={{ margin: "4px 0" }}>
              <strong>Payment Date:</strong>{" "}
              {formatDate(receiptPayment.payment_date)}
            </p>

            <p style={{ margin: "4px 0" }}>
              <strong>Student:</strong>{" "}
              {receiptStudent?.full_name || "Unknown student"}
            </p>

            {receiptStudent?.department && (
              <p style={{ margin: "4px 0" }}>
                <strong>Department:</strong> {receiptStudent.department}
              </p>
            )}

            <p style={{ margin: "4px 0" }}>
              <strong>Admission No:</strong>{" "}
              {receiptStudent?.admission_no || "—"}
            </p>

            <p style={{ margin: "4px 0" }}>
              <strong>Fee Bill No:</strong> {receiptFee.receipt_no || "—"}
            </p>
          </div>

          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              marginBottom: 12,
            }}
          >
            <tbody>
              <tr>
                <td>Original fee</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.original_fee)}
                </td>
              </tr>

              <tr>
                <td>Fine</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.total_fines)}
                </td>
              </tr>

              <tr>
                <td>Discount</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.total_discounts)}
                </td>
              </tr>

              <tr>
                <td>
                  <strong>Total fee after adjustments</strong>
                </td>
                <td style={{ textAlign: "right" }}>
                  <strong>{money(receiptBalance.total_due)}</strong>
                </td>
              </tr>

              <tr>
                <td>Previous and current payments total</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.total_payments)}
                </td>
              </tr>

              <tr>
                <td>
                  <strong>This payment received</strong>
                </td>
                <td style={{ textAlign: "right" }}>
                  <strong>{money(receiptPayment.amount)}</strong>
                </td>
              </tr>

              <tr>
                <td>
                  <strong>Current outstanding balance</strong>
                </td>
                <td style={{ textAlign: "right" }}>
                  <strong>{money(receiptBalance.balance)}</strong>
                </td>
              </tr>
            </tbody>
          </table>

          <div
            style={{
              borderTop: "1px solid #777",
              paddingTop: 10,
              marginTop: 12,
            }}
          >
            <p style={{ margin: "5px 0" }}>
              <strong>Payment method:</strong>{" "}
              {receiptPayment.payment_method.toUpperCase()}
            </p>

            <p style={{ margin: "5px 0" }}>
              <strong>Amount received:</strong>{" "}
              {money(receiptPayment.amount)}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 15,
              marginTop: 45,
            }}
          >
            <div
              style={{
                borderTop: "1px solid #555",
                width: "45%",
                paddingTop: 6,
                textAlign: "center",
                fontSize: 10,
              }}
            >
              Student / Parent
            </div>

            <div
              style={{
                borderTop: "1px solid #555",
                width: "45%",
                paddingTop: 6,
                textAlign: "center",
                fontSize: 10,
              }}
            >
              Authorized Signature
            </div>
          </div>

          <p
            style={{
              textAlign: "center",
              marginTop: 24,
              fontSize: 10,
            }}
          >
            Thank you.
            <br />
            Computer-generated receipt.
          </p>
        </div>
      )}
    </main>
  );
}
