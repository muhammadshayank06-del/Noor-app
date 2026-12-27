"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
  academic_year: string;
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

type NoticeState = {
  type: "success" | "error" | "info";
  text: string;
} | null;

function getCurrentAcademicYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 7 = Aug
  return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const ZAMORA_CLASSES_CSS = `
  .zamora-classes-page {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 24px 16px 56px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-classes-page *,
  .zamora-classes-page *::before,
  .zamora-classes-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-classes-page {
      padding: 32px 24px 68px;
    }
  }

  /* Hero Banner */
  .zc-hero {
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
    .zc-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zc-hero-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  .zc-hero-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 40px;
    padding: 0 15px;
    border: 1px solid #dcc8a1;
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.9);
    color: #5b4a2f;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
  }

  .zc-hero-btn:hover:not(:disabled) {
    background: #fffdf7;
    border-color: #c5a05d;
    transform: translateY(-1px);
  }

  .zc-hero-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .zc-spin {
    animation: zcSpin 0.8s linear infinite;
  }

  @keyframes zcSpin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  .zc-badge {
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

  .zc-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zc-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zc-title {
      font-size: 28px;
    }
  }

  .zc-subtitle {
    margin: 6px 0 0;
    max-width: 580px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Tenant Context Bar */
  .zc-tenant-bar {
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
    .zc-tenant-bar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zc-tenant-label {
    font-size: 12px;
    font-weight: 800;
    color: #6b4f26;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zc-tenant-select {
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

  /* KPI Summary Cards */
  .zc-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 18px;
  }

  @media (min-width: 768px) {
    .zc-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zc-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 16px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zc-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zc-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zc-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zc-stat-card.blue::before {
    background: linear-gradient(90deg, #8ab4f8, #3b6fd8);
  }

  .zc-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zc-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.15;
  }

  @media (min-width: 640px) {
    .zc-stat-value {
      font-size: 25px;
    }
  }

  .zc-stat-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zc-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zc-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  .zc-stat-icon.blue {
    background: #e8f0fe;
    color: #2c5cc5;
  }

  /* Panels */
  .zc-panel {
    padding: 20px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .zc-panel {
      padding: 24px;
    }
  }

  .zc-panel-header {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  @media (min-width: 640px) {
    .zc-panel-header {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zc-mode-toggle {
    display: inline-flex;
    padding: 4px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #f6efe2;
    gap: 4px;
    width: fit-content;
  }

  .zc-mode-btn {
    padding: 7px 14px;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: #6b5f4b;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .zc-mode-btn.active {
    background: #ffffff;
    color: #454258;
    box-shadow: 0 2px 6px rgba(89, 72, 39, 0.12);
  }

  .zc-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zc-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  /* Form Elements */
  .zc-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  @media (min-width: 768px) {
    .zc-form-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zc-bulk-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  @media (min-width: 768px) {
    .zc-bulk-grid {
      grid-template-columns: 2fr 1fr;
      gap: 16px;
    }
  }

  .zc-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zc-hint {
    margin: 6px 0 0;
    color: #85899b;
    font-size: 12px;
    line-height: 1.45;
  }

  .zc-input {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 10px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zc-textarea {
    min-height: 150px;
    resize: vertical;
    line-height: 1.5;
  }

  .zc-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zc-form-actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 16px;
  }

  @media (min-width: 640px) {
    .zc-form-actions {
      flex-direction: row;
      align-items: center;
    }
  }

  .zc-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 22px;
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

  @media (min-width: 640px) {
    .zc-btn-primary {
      width: auto;
      min-width: 180px;
    }
  }

  .zc-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zc-btn-primary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zc-btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 18px;
    border: 1px solid #e1d5c0;
    border-radius: 12px;
    background: #ffffff;
    color: #5c5569;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    transition: border-color 0.18s ease, background 0.18s ease;
  }

  @media (min-width: 640px) {
    .zc-btn-secondary {
      width: auto;
    }
  }

  .zc-btn-secondary:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zc-notice {
    margin-top: 14px;
    padding: 12px 15px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 600;
  }

  .zc-notice.info {
    border: 1px solid #dfc99f;
    background: #fdf8ee;
    color: #6b4f26;
  }

  .zc-notice.success {
    border: 1px solid #a6d8bf;
    background: #effaf4;
    color: #1e6b4a;
  }

  .zc-notice.error {
    border: 1px solid #f2bcc2;
    background: #fff2f3;
    color: #a61d24;
  }

  /* Table & Mobile Cards */
  .zc-list-card {
    overflow: hidden;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #fffefa;
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zc-list-head {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f8f2e6);
  }

  .zc-list-head-top {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  @media (min-width: 640px) {
    .zc-list-head-top {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zc-filter-bar {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
  }

  @media (min-width: 640px) {
    .zc-filter-bar {
      grid-template-columns: 1.6fr 1fr auto;
      align-items: center;
    }
  }

  .zc-filter-input {
    width: 100%;
    min-height: 40px;
    padding: 8px 13px;
    border: 1px solid #dfd3bd;
    border-radius: 10px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 13.5px;
    outline: none;
  }

  .zc-filter-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.14);
  }

  .zc-export-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 40px;
    padding: 0 15px;
    border: 1px solid #d5c19b;
    border-radius: 10px;
    background: #ffffff;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .zc-export-btn:hover:not(:disabled) {
    background: #fff8e9;
    border-color: #c5a05d;
  }

  .zc-export-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zc-desktop-table-wrap {
    display: none;
  }

  .zc-mobile-list {
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 720px) {
    .zc-desktop-table-wrap {
      display: block;
      overflow-x: auto;
    }

    .zc-mobile-list {
      display: none;
    }
  }

  .zc-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }

  .zc-table th {
    padding: 14px 20px;
    border-bottom: 1px solid #ebe2d2;
    background: #faf5eb;
    color: #8b734b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.7px;
    text-transform: uppercase;
  }

  .zc-table td {
    padding: 15px 20px;
    border-bottom: 1px solid #f2ece0;
    color: #3d3a4f;
    font-size: 14px;
    vertical-align: middle;
  }

  .zc-table tr:last-child td {
    border-bottom: 0;
  }

  .zc-table tr:hover td {
    background: #fffcf5;
  }

  /* Mobile Class Card Item */
  .zc-mobile-item {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px 18px;
    border-bottom: 1px solid #f2ece0;
  }

  .zc-mobile-item:last-child {
    border-bottom: 0;
  }

  .zc-class-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
  }

  .zc-class-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 6px;
    color: #85899b;
    font-size: 12.5px;
  }

  .zc-section-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border: 1px solid #e2d3b5;
    border-radius: 999px;
    background: #faf2e1;
    color: #806131;
    font-size: 11px;
    font-weight: 700;
  }

  .zc-count-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border: 1px solid #d4e3f8;
    border-radius: 999px;
    background: #f0f6ff;
    color: #2659a8;
    font-size: 11px;
    font-weight: 700;
  }

  .zc-count-pill.empty {
    border-color: #e5e2dc;
    background: #f7f6f3;
    color: #7d798a;
  }

  .zc-actions-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .zc-btn-view {
    padding: 7px 12px;
    border: 1px solid #dfcfb0;
    border-radius: 9px;
    background: #fffaf0;
    color: #7a5c2d;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .zc-btn-view:hover {
    background: #f8eed9;
  }

  .zc-btn-edit {
    padding: 7px 13px;
    border: 1px solid #d5dff2;
    border-radius: 9px;
    background: #eff5ff;
    color: #2659a8;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .zc-btn-edit:hover:not(:disabled) {
    background: #e1ecff;
  }

  .zc-btn-delete {
    padding: 7px 13px;
    border: 1px solid #f4c7cb;
    border-radius: 9px;
    background: #fff1f2;
    color: #b42318;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .zc-btn-delete:hover:not(:disabled) {
    background: #ffe4e6;
  }

  .zc-btn-edit:disabled,
  .zc-btn-delete:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zc-empty-msg {
    padding: 24px 20px;
    margin: 0;
    color: #85899b;
    font-size: 13.5px;
  }
`;

export default function ClassesPage() {
  const router = useRouter();
  const defaultYear = useMemo(() => getCurrentAcademicYear(), []);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [studentCounts, setStudentCounts] = useState<Record<string, number>>({});
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");
  const [authContext, setAuthContext] = useState<AuthContext | null>(null);

  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [name, setName] = useState("");
  const [section, setSection] = useState("");
  const [bulkInput, setBulkInput] = useState("");
  const [academicYear, setAcademicYear] = useState(defaultYear);
  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState("all");

  const [notice, setNotice] = useState<NoticeState>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const userRole = authContext?.role ?? null;

  function showNotice(type: "success" | "error" | "info", text: string) {
    setNotice({ type, text });
  }

  async function verifyAdmin(): Promise<AuthContext | null> {
    if (!supabase) {
      showNotice("error", "Supabase is not configured.");
      return null;
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError || !userData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, institution_id")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const ctx: AuthContext = {
      role: profile.role as "platform_owner" | "admin",
      institutionId: profile.institution_id ?? null,
    };

    setAuthContext(ctx);
    setAuthorized(true);
    return ctx;
  }

  async function fetchClassesForInstitution(targetInstitutionId: string) {
    if (!supabase) return;

    if (!targetInstitutionId) {
      setClasses([]);
      setStudentCounts({});
      return;
    }

    const [classesRes, studentsRes] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, section, academic_year, institution_id")
        .eq("institution_id", targetInstitutionId)
        .order("name", { ascending: true }),
      supabase
        .from("students")
        .select("class_id")
        .eq("institution_id", targetInstitutionId),
    ]);

    if (classesRes.error) {
      showNotice("error", classesRes.error.message);
      return;
    }

    setClasses(classesRes.data || []);

    if (!studentsRes.error && studentsRes.data) {
      const counts: Record<string, number> = {};
      for (const row of studentsRes.data) {
        if (row.class_id) {
          counts[row.class_id] = (counts[row.class_id] || 0) + 1;
        }
      }
      setStudentCounts(counts);
    }
  }

  async function initializePage() {
    if (!supabase) {
      showNotice("error", "Supabase is not configured.");
      setLoading(false);
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) {
      setLoading(false);
      return;
    }

    if (auth.role === "admin") {
      if (!auth.institutionId) {
        showNotice(
          "error",
          "Your admin account is not linked to an institution. Please contact the Platform Owner."
        );
        setLoading(false);
        return;
      }

      setSelectedInstitutionId(auth.institutionId);
      await fetchClassesForInstitution(auth.institutionId);
      setLoading(false);
      return;
    }

    const { data: instList, error: instError } = await supabase
      .from("institutions")
      .select("id, name, code")
      .order("name", { ascending: true });

    if (instError) {
      showNotice("error", instError.message);
      setLoading(false);
      return;
    }

    const available = instList || [];
    setInstitutions(available);

    const defaultInstId = available[0]?.id || "";
    setSelectedInstitutionId(defaultInstId);

    if (defaultInstId) {
      await fetchClassesForInstitution(defaultInstId);
    } else {
      showNotice(
        "info",
        "No institutions found yet. Create an institution in the Platform Owner Console first."
      );
    }

    setLoading(false);
  }

  useEffect(() => {
    initializePage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRefresh() {
    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;
    if (!activeInstitutionId) return;

    setRefreshing(true);
    setNotice(null);
    await fetchClassesForInstitution(activeInstitutionId);
    setRefreshing(false);
  }

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    setEditingId(null);
    setName("");
    setSection("");
    setBulkInput("");
    setSearchQuery("");
    setYearFilter("all");
    setNotice(null);
    setLoading(true);
    await fetchClassesForInstitution(newInstitutionId);
    setLoading(false);
  }

  function startEditing(schoolClass: SchoolClass) {
    setMode("single");
    setEditingId(schoolClass.id);
    setName(schoolClass.name);
    setSection(schoolClass.section || "");
    setAcademicYear(schoolClass.academic_year);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditing() {
    setEditingId(null);
    setName("");
    setSection("");
    setNotice(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedSection = section.trim();
    const trimmedYear = academicYear.trim();

    if (!supabase || !trimmedName || !trimmedYear) {
      showNotice("error", "Please enter the class name and academic year.");
      return;
    }

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      showNotice("error", "Please select an institution before saving a class.");
      return;
    }

    // Duplicate prevention on single add/edit
    const duplicate = classes.find(
      (c) =>
        c.id !== editingId &&
        c.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        (c.section || "").trim().toLowerCase() === trimmedSection.toLowerCase() &&
        c.academic_year.trim().toLowerCase() === trimmedYear.toLowerCase()
    );

    if (duplicate) {
      showNotice(
        "error",
        `"${trimmedName}${trimmedSection ? ` - ${trimmedSection}` : ""}" already exists for ${trimmedYear}.`
      );
      return;
    }

    setSaving(true);
    setNotice(null);

    const classData = {
      name: trimmedName,
      section: trimmedSection || null,
      academic_year: trimmedYear,
      institution_id: activeInstitutionId,
    };

    const result = editingId
      ? await supabase
          .from("classes")
          .update(classData)
          .eq("id", editingId)
          .eq("institution_id", activeInstitutionId)
      : await supabase.from("classes").insert(classData);

    if (result.error) {
      showNotice("error", result.error.message);
    } else {
      showNotice(
        "success",
        editingId ? "Class updated successfully." : "Class added successfully."
      );
      setEditingId(null);
      setName("");
      setSection("");
      await fetchClassesForInstitution(activeInstitutionId);
    }

    setSaving(false);
  }

  async function handleBulkSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const year = academicYear.trim();

    if (!supabase || !year) {
      showNotice("error", "Please enter the academic year.");
      return;
    }

    const rawLines = bulkInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (rawLines.length === 0) {
      showNotice("error", "Please enter at least one class name (one per line).");
      return;
    }

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      showNotice("error", "Please select an institution before adding classes.");
      return;
    }

    setSaving(true);
    setNotice(null);

    const existingKeys = new Set(
      classes.map(
        (c) =>
          `${c.name.trim().toLowerCase()}|${(c.section || "").trim().toLowerCase()}|${c.academic_year.trim().toLowerCase()}`
      )
    );

    const newRows: Array<{
      name: string;
      section: string | null;
      academic_year: string;
      institution_id: string;
    }> = [];
    let skipped = 0;

    for (const line of rawLines) {
      const parts = line.split(/\s*[-,|]\s*/).filter(Boolean);
      const className = (parts[0] || "").trim();
      const classSection = parts.length > 1 ? parts.slice(1).join(" ").trim() : null;

      if (!className) continue;

      const key = `${className.toLowerCase()}|${(classSection || "").toLowerCase()}|${year.toLowerCase()}`;
      if (existingKeys.has(key)) {
        skipped++;
        continue;
      }

      existingKeys.add(key);
      newRows.push({
        name: className,
        section: classSection,
        academic_year: year,
        institution_id: activeInstitutionId,
      });
    }

    if (newRows.length === 0) {
      showNotice(
        "info",
        `All ${skipped} class(es) already exist for ${year}—nothing new to add.`
      );
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("classes").insert(newRows);

    if (error) {
      showNotice("error", error.message);
    } else {
      showNotice(
        "success",
        `Successfully created ${newRows.length} class(es)!${
          skipped > 0 ? ` (${skipped} duplicate(s) skipped)` : ""
        }`
      );
      setBulkInput("");
      await fetchClassesForInstitution(activeInstitutionId);
    }

    setSaving(false);
  }

  async function deleteClass(schoolClass: SchoolClass) {
    if (!supabase) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${schoolClass.name}${
        schoolClass.section ? ` - ${schoolClass.section}` : ""
      }?`
    );

    if (!confirmed) return;

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      showNotice("error", "Institution context missing.");
      return;
    }

    setDeletingId(schoolClass.id);
    setNotice(null);

    const [studentRes, examRes] = await Promise.all([
      supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("class_id", schoolClass.id)
        .eq("institution_id", activeInstitutionId),
      supabase
        .from("examinations")
        .select("id", { count: "exact", head: true })
        .eq("class_id", schoolClass.id)
        .eq("institution_id", activeInstitutionId),
    ]);

    if (studentRes.error) {
      showNotice("error", studentRes.error.message);
      setDeletingId(null);
      return;
    }

    if (examRes.error) {
      showNotice("error", examRes.error.message);
      setDeletingId(null);
      return;
    }

    if ((studentRes.count || 0) > 0 || (examRes.count || 0) > 0) {
      showNotice(
        "error",
        "This class cannot be deleted because students or examinations are linked to it."
      );
      setDeletingId(null);
      return;
    }

    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("id", schoolClass.id)
      .eq("institution_id", activeInstitutionId);

    if (error) {
      showNotice("error", error.message);
    } else {
      showNotice("success", "Class deleted successfully.");
      if (editingId === schoolClass.id) {
        cancelEditing();
      }
      await fetchClassesForInstitution(activeInstitutionId);
    }

    setDeletingId(null);
  }

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(classes.map((c) => c.academic_year))).sort(
      (a, b) => b.localeCompare(a)
    );
    return years;
  }, [classes]);

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classes.filter((c) => {
      if (yearFilter !== "all" && c.academic_year !== yearFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.section || "").toLowerCase().includes(q) ||
        c.academic_year.toLowerCase().includes(q)
      );
    });
  }, [classes, searchQuery, yearFilter]);

  const totalEnrolledStudents = useMemo(
    () => Object.values(studentCounts).reduce((sum, count) => sum + count, 0),
    [studentCounts]
  );

  function handleExportCsv() {
    if (filteredClasses.length === 0) return;

    const header = ["Class Name", "Section", "Academic Year", "Students"];
    const rows = filteredClasses.map((c) => [
      escapeCsvCell(c.name),
      escapeCsvCell(c.section || ""),
      escapeCsvCell(c.academic_year),
      escapeCsvCell(studentCounts[c.id] || 0),
    ]);

    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zamora-classes-${academicYear || defaultYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  if (!authorized && loading) {
    return (
      <main className="zamora-classes-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_CLASSES_CSS }} />
        <section className="zc-hero">
          <div>
            <div className="zc-badge">
              <span className="zc-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="zc-title">Class Management</h1>
            <p className="zc-subtitle">Verifying administrator access...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-classes-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_CLASSES_CSS }} />

      {/* HERO BANNER */}
      <section className="zc-hero">
        <div>
          <div className="zc-badge">
            <span className="zc-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="zc-title">Class Management</h1>
          <p className="zc-subtitle">
            Create and manage institution classes, sections, student counts, and
            active academic years.
          </p>
        </div>

        <div className="zc-hero-actions">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="zc-hero-btn"
          >
            ← Dashboard
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading || refreshing || !selectedInstitutionId}
            className="zc-hero-btn"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className={refreshing ? "zc-spin" : undefined}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </section>

      {/* PLATFORM OWNER INSTITUTION SELECTOR */}
      {userRole === "platform_owner" && institutions.length > 0 && (
        <section className="zc-tenant-bar">
          <span className="zc-tenant-label">Viewing Institution Campus</span>
          <select
            className="zc-tenant-select"
            value={selectedInstitutionId}
            onChange={(e) => handleInstitutionSwitch(e.target.value)}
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

      {/* KPI SUMMARY CARDS */}
      <section className="zc-stats-grid">
        <div className="zc-stat-card gold">
          <div>
            <p className="zc-stat-label">Total Classes</p>
            <p className="zc-stat-value">{loading ? "-" : classes.length}</p>
          </div>
          <div className="zc-stat-icon gold">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
        </div>

        <div className="zc-stat-card blue">
          <div>
            <p className="zc-stat-label">Enrolled Students</p>
            <p className="zc-stat-value">
              {loading ? "-" : totalEnrolledStudents}
            </p>
          </div>
          <div className="zc-stat-icon blue">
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

        <div className="zc-stat-card green">
          <div>
            <p className="zc-stat-label">Academic Session</p>
            <p className="zc-stat-value">{academicYear || defaultYear}</p>
          </div>
          <div className="zc-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
        </div>
      </section>

      {/* ADD / EDIT / BULK CREATE CLASS FORM */}
      <section className="zc-panel">
        <div className="zc-panel-header">
          <div>
            <h2 className="zc-panel-title">
              {editingId
                ? "Edit Class"
                : mode === "bulk"
                ? "Create Multiple Classes at Once"
                : "Add New Class"}
            </h2>
            <p className="zc-panel-subtitle">
              {editingId
                ? "Update the selected class name, section, or academic year."
                : mode === "bulk"
                ? "Enter one class per line. Add optional sections with a dash or comma (e.g., Class 9 - A)."
                : "Enter class details below to add a new class to the portal."}
            </p>
          </div>

          {!editingId && (
            <div
              className="zc-mode-toggle"
              role="tablist"
              aria-label="Class creation mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "single"}
                onClick={() => {
                  setMode("single");
                  setNotice(null);
                }}
                className={`zc-mode-btn${mode === "single" ? " active" : ""}`}
              >
                Single Class
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "bulk"}
                onClick={() => {
                  setMode("bulk");
                  setNotice(null);
                }}
                className={`zc-mode-btn${mode === "bulk" ? " active" : ""}`}
              >
                Multiple Classes
              </button>
            </div>
          )}
        </div>

        {mode === "single" || editingId ? (
          <form onSubmit={handleSubmit}>
            <div className="zc-form-grid">
              <div>
                <label className="zc-label">Class Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Class 12"
                  className="zc-input"
                />
              </div>

              <div>
                <label className="zc-label">Section (Optional)</label>
                <input
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g. A or B"
                  className="zc-input"
                />
              </div>

              <div>
                <label className="zc-label">Academic Year</label>
                <input
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder={defaultYear}
                  className="zc-input"
                />
              </div>
            </div>

            <div className="zc-form-actions">
              <button
                type="submit"
                disabled={saving || !selectedInstitutionId}
                className="zc-btn-primary"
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
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Class"
                  : "Add Class"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className="zc-btn-secondary"
                >
                  Cancel Editing
                </button>
              )}
            </div>
          </form>
        ) : (
          <form onSubmit={handleBulkSubmit}>
            <div className="zc-bulk-grid">
              <div>
                <label className="zc-label">Class Names (One Per Line)</label>
                <textarea
                  required
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder={
                    "Nursery\nPrep\nClass 1\nClass 2\nClass 9 - A\nClass 9 - B"
                  }
                  className="zc-input zc-textarea"
                />
                <p className="zc-hint">
                  Duplicate classes for the same academic year are automatically
                  skipped.
                </p>
              </div>

              <div>
                <label className="zc-label">Academic Year</label>
                <input
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder={defaultYear}
                  className="zc-input"
                />
              </div>
            </div>

            <div className="zc-form-actions">
              <button
                type="submit"
                disabled={saving || !selectedInstitutionId}
                className="zc-btn-primary"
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
                {saving ? "Creating Classes..." : "Create All Classes"}
              </button>

              <button
                type="button"
                onClick={() => setBulkInput("")}
                disabled={saving || !bulkInput}
                className="zc-btn-secondary"
              >
                Clear List
              </button>
            </div>
          </form>
        )}

        {notice && (
          <div role="status" className={`zc-notice ${notice.type}`}>
            {notice.text}
          </div>
        )}
      </section>

      {/* EXISTING CLASSES LIST */}
      <section className="zc-list-card">
        <div className="zc-list-head">
          <div className="zc-list-head-top">
            <div>
              <h2 className="zc-panel-title">Existing Classes</h2>
              <p className="zc-panel-subtitle">
                All active classes, sections, and enrolled student counts in
                this institution.
              </p>
            </div>
          </div>

          <div className="zc-filter-bar">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by class name, section, or year..."
              className="zc-filter-input"
              aria-label="Search classes"
            />

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="zc-filter-input"
              aria-label="Filter by academic year"
            >
              <option value="all">All Academic Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredClasses.length === 0}
              className="zc-export-btn"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export CSV
            </button>
          </div>
        </div>

        {loading ? (
          <p className="zc-empty-msg">Loading classes...</p>
        ) : filteredClasses.length === 0 ? (
          <p className="zc-empty-msg">
            {classes.length === 0
              ? "No classes found for this institution."
              : "No classes match your current search or year filter."}
          </p>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="zc-desktop-table-wrap">
              <table className="zc-table">
                <thead>
                  <tr>
                    <th>Class Name</th>
                    <th>Section</th>
                    <th>Students</th>
                    <th>Academic Year</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClasses.map((schoolClass) => {
                    const count = studentCounts[schoolClass.id] || 0;
                    return (
                      <tr key={schoolClass.id}>
                        <td style={{ fontWeight: 700 }}>{schoolClass.name}</td>
                        <td>
                          {schoolClass.section ? (
                            <span className="zc-section-pill">
                              Section {schoolClass.section}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <span
                            className={`zc-count-pill${count === 0 ? " empty" : ""}`}
                          >
                            {count} {count === 1 ? "student" : "students"}
                          </span>
                        </td>
                        <td>{schoolClass.academic_year}</td>
                        <td>
                          <div className="zc-actions-row">
                            <button
                              type="button"
                              onClick={() => router.push("/students")}
                              className="zc-btn-view"
                            >
                              Students
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditing(schoolClass)}
                              disabled={!!deletingId}
                              className="zc-btn-edit"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteClass(schoolClass)}
                              disabled={deletingId === schoolClass.id}
                              className="zc-btn-delete"
                            >
                              {deletingId === schoolClass.id
                                ? "Deleting..."
                                : "Delete"}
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
            <div className="zc-mobile-list">
              {filteredClasses.map((schoolClass) => {
                const count = studentCounts[schoolClass.id] || 0;
                return (
                  <div key={schoolClass.id} className="zc-mobile-item">
                    <div>
                      <p className="zc-class-title">{schoolClass.name}</p>
                      <div className="zc-class-meta">
                        {schoolClass.section && (
                          <span className="zc-section-pill">
                            Section {schoolClass.section}
                          </span>
                        )}
                        <span
                          className={`zc-count-pill${count === 0 ? " empty" : ""}`}
                        >
                          {count} {count === 1 ? "student" : "students"}
                        </span>
                        <span>{schoolClass.academic_year}</span>
                      </div>
                    </div>

                    <div className="zc-actions-row">
                      <button
                        type="button"
                        onClick={() => router.push("/students")}
                        className="zc-btn-view"
                      >
                        Students
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditing(schoolClass)}
                        disabled={!!deletingId}
                        className="zc-btn-edit"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteClass(schoolClass)}
                        disabled={deletingId === schoolClass.id}
                        className="zc-btn-delete"
                      >
                        {deletingId === schoolClass.id ? "..." : "Delete"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
