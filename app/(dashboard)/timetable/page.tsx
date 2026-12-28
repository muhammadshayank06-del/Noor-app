"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Teacher = {
  id: string;
  full_name: string | null;
};

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type TimetableEntry = {
  id: string;
  class_id: string;
  teacher_id: string | null;
  subject: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

type PrintMode = "today" | "all" | "filtered" | null;

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const emptyForm = {
  class_id: "",
  teacher_id: "",
  subject: "",
  day_of_week: "Monday",
  start_time: "08:00",
  end_time: "08:40",
  room: "",
};

const toMinutes = (time: string) => {
  const [h, m] = time.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
};

const ZAMORA_TIMETABLE_CSS = `
  .zamora-timetable-page {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 24px 16px 64px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-timetable-page *,
  .zamora-timetable-page *::before,
  .zamora-timetable-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-timetable-page {
      padding: 32px 24px 76px;
    }
  }

  /* Hero Banner */
  .zt-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 18px;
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

  @media (min-width: 860px) {
    .zt-hero {
      padding: 30px 34px;
    }
  }

  .zt-badge {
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

  .zt-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zt-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zt-title {
      font-size: 28px;
    }
  }

  .zt-subtitle {
    margin: 6px 0 0;
    max-width: 580px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Tenant Campus Switcher */
  .zt-campus-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 18px;
    margin-bottom: 18px;
    border: 1px solid #e3d5ba;
    border-radius: 14px;
    background: #fffdf7;
  }

  .zt-campus-label {
    font-size: 12px;
    font-weight: 800;
    color: #6b4f26;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }

  /* Hero Action Buttons */
  .zt-hero-actions {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
  }

  @media (min-width: 680px) {
    .zt-hero-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
  }

  .zt-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 42px;
    padding: 0 18px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .zt-btn-gold:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zt-btn-pearl {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 42px;
    padding: 0 16px;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.92);
    color: #6b4f26;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.18s ease, border-color 0.18s ease;
  }

  .zt-btn-pearl:hover:not(:disabled) {
    background: #fffdf7;
    border-color: #c5a05d;
  }

  /* Notice Banners */
  .zt-notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 14px;
    font-size: 13px;
    font-weight: 600;
  }

  .zt-notice.success {
    border: 1px solid #dfc99f;
    background: #fdf8ee;
    color: #6b4f26;
  }

  .zt-notice.error {
    border: 1px solid #f4c7cb;
    background: #fff1f2;
    color: #b42318;
  }

  .zt-notice-close {
    border: 0;
    background: transparent;
    color: inherit;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* KPI Summary Cards */
  .zt-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 720px) {
    .zt-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zt-stat-card {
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

  .zt-stat-card.span-mobile {
    grid-column: span 2;
  }

  @media (min-width: 720px) {
    .zt-stat-card.span-mobile {
      grid-column: span 1;
    }
  }

  .zt-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zt-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zt-stat-card.indigo::before {
    background: linear-gradient(90deg, #8e86b8, #584e87);
  }

  .zt-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zt-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zt-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
  }

  .zt-stat-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zt-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zt-stat-icon.indigo {
    background: #eae7f5;
    color: #5c538a;
  }

  .zt-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  /* Panels */
  .zt-panel {
    padding: 20px;
    margin-bottom: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .zt-panel {
      padding: 24px 26px;
    }
  }

  .zt-panel-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 18px;
  }

  .zt-panel-head-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .zt-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zt-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  .zt-editing-badge {
    display: inline-flex;
    align-items: center;
    padding: 4px 11px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: #fdf6e7;
    color: #8c682b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.5px;
  }

  .zt-reset-link {
    border: 0;
    background: transparent;
    color: #9e7b42;
    font-size: 12px;
    font-weight: 700;
    text-decoration: underline;
    cursor: pointer;
  }

  /* Form Grid */
  .zt-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 720px) {
    .zt-form-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
  }

  @media (min-width: 1024px) {
    .zt-form-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  .zt-time-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  @media (min-width: 720px) {
    .zt-time-row {
      display: contents;
    }
  }

  .zt-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zt-label span {
    color: #b88a43;
  }

  .zt-control {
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

  .zt-control:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zt-form-footer {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid #ebe2d2;
  }

  .zt-btn-submit {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 24px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
  }

  @media (min-width: 640px) {
    .zt-btn-submit {
      width: auto;
    }
  }

  .zt-btn-submit:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  /* Filter Grid */
  .zt-filter-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 18px;
  }

  @media (min-width: 680px) {
    .zt-filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 1024px) {
    .zt-filter-grid {
      grid-template-columns: 1.5fr 1fr 1fr 1fr;
    }
  }

  /* Desktop Table vs Mobile Cards */
  .zt-desktop-table-wrap {
    display: none;
  }

  .zt-mobile-cards {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  @media (min-width: 860px) {
    .zt-desktop-table-wrap {
      display: block;
      overflow-x: auto;
      border: 1px solid #ebe2d2;
      border-radius: 14px;
      background: #ffffff;
    }

    .zt-mobile-cards {
      display: none;
    }
  }

  .zt-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }

  .zt-table th {
    padding: 13px 16px;
    border-bottom: 1px solid #ebe2d2;
    background: #faf5eb;
    color: #8b734b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.7px;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .zt-table td {
    padding: 14px 16px;
    border-bottom: 1px solid #f2ece0;
    color: #3d3a4f;
    font-size: 13.5px;
    vertical-align: middle;
  }

  .zt-table tr:last-child td {
    border-bottom: 0;
  }

  .zt-table tr:hover td {
    background: #fffcf5;
  }

  .zt-day-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border: 1px solid #d5d0e8;
    border-radius: 999px;
    background: #f3f1fa;
    color: #4b4376;
    font-size: 11.5px;
    font-weight: 800;
    white-space: nowrap;
  }

  .zt-time-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border: 1px solid #e4d8c3;
    border-radius: 8px;
    background: #faf4e8;
    color: #7c5e2c;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }

  /* Mobile Schedule Card */
  .zt-mobile-item {
    padding: 16px 18px;
    border: 1px solid #ebe2d2;
    border-radius: 14px;
    background: #ffffff;
  }

  .zt-mobile-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .zt-mobile-subject {
    margin: 0;
    color: #3d3a4f;
    font-size: 16px;
    font-weight: 800;
  }

  .zt-mobile-class {
    margin: 4px 0 0;
    color: #7d798a;
    font-size: 13px;
    font-weight: 600;
  }

  .zt-mobile-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    margin-top: 12px;
  }

  .zt-meta-tag {
    display: inline-flex;
    align-items: center;
    padding: 4px 9px;
    border: 1px solid #ece4d5;
    border-radius: 8px;
    background: #fbf8f1;
    color: #5c576b;
    font-size: 12px;
    font-weight: 600;
  }

  .zt-action-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .zt-mobile-actions {
    display: flex;
    gap: 8px;
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid #f2ece0;
  }

  .zt-btn-edit {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid #d5d0e8;
    border-radius: 10px;
    background: #f3f1fa;
    color: #4b4376;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zt-btn-edit:hover {
    background: #e7e3f6;
  }

  .zt-btn-delete {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid #f4c7cb;
    border-radius: 10px;
    background: #fff1f2;
    color: #b42318;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zt-btn-delete:hover {
    background: #ffe4e6;
  }

  .zt-panel-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid #ebe2d2;
    color: #85899b;
    font-size: 12px;
    font-weight: 600;
  }

  .zt-empty-msg {
    padding: 24px 18px;
    margin: 0;
    color: #85899b;
    font-size: 13.5px;
    text-align: center;
  }

  /* Print Styles */
  .print-only {
    display: none;
  }

  @media print {
    @page {
      size: A4 landscape;
      margin: 12mm;
    }

    body {
      background: white !important;
      color: black !important;
    }

    body * {
      visibility: hidden !important;
    }

    .print-only,
    .print-only * {
      visibility: visible !important;
    }

    .print-only {
      display: block !important;
      position: absolute;
      left: 0;
      top: 0;
      width: 100%;
      background: white !important;
      color: black !important;
    }

    .print-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10pt;
    }

    .print-table th,
    .print-table td {
      border: 1px solid black !important;
      padding: 8px;
      text-align: left;
    }

    .print-table th {
      background: #eeeeee !important;
      color: black !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .print-heading {
      text-align: center;
      margin-bottom: 20px;
    }

    .print-heading h1 {
      font-size: 22pt;
      font-weight: bold;
      margin: 0;
    }

    .print-heading h2 {
      margin: 5px 0 0;
      font-size: 15pt;
      font-weight: bold;
    }

    .print-heading p {
      margin: 5px 0 0;
      font-size: 11pt;
    }

    tr {
      page-break-inside: avoid;
    }
  }
`;

export default function TimetablePage() {
  const router = useRouter();

  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(
    null
  );
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");

  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterDay, setFilterDay] = useState("");
  const [filterTeacher, setFilterTeacher] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [printMode, setPrintMode] = useState<PrintMode>(null);

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
  });

  const todayDate = new Date().toLocaleDateString("en-PK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const loadData = useCallback(async (activeInstitutionId: string) => {
    if (!supabase || !activeInstitutionId) {
      setClasses([]);
      setTeachers([]);
      setEntries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const [classResult, teacherResult, timetableResult] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, section")
        .eq("institution_id", activeInstitutionId)
        .order("name"),
      supabase
        .from("teachers")
        .select("id, full_name")
        .eq("institution_id", activeInstitutionId)
        .order("full_name"),
      supabase
        .from("timetable")
        .select("*")
        .eq("institution_id", activeInstitutionId)
        .order("day_of_week")
        .order("start_time"),
    ]);

    if (classResult.error) {
      setError("Could not load classes: " + classResult.error.message);
    } else {
      setClasses(classResult.data || []);
    }

    if (teacherResult.error) {
      setError("Could not load teachers: " + teacherResult.error.message);
    } else {
      setTeachers(teacherResult.data || []);
    }

    if (timetableResult.error) {
      setError("Could not load timetable: " + timetableResult.error.message);
    } else {
      setEntries(timetableResult.data || []);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    async function checkAdmin() {
      if (!supabase) {
        setError(
          "Supabase configuration is missing. Please check environment variables."
        );
        setLoading(false);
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
        .single();

      if (
        profileError ||
        !profile ||
        !["admin", "platform_owner"].includes(profile.role)
      ) {
        router.replace("/login");
        return;
      }

      if (!active) return;

      const role = profile.role as "platform_owner" | "admin";
      setUserRole(role);

      if (role === "admin") {
        const instId = profile.institution_id || "";
        if (!instId) {
          setError(
            "Your account is not linked to an institution. Contact your administrator."
          );
          setLoading(false);
          return;
        }
        setInstitutionId(instId);

        const { data: inst } = await supabase
          .from("institutions")
          .select("name")
          .eq("id", instId)
          .maybeSingle();

        if (active && inst?.name) {
          setInstitutionName(inst.name);
        }

        await loadData(instId);
        return;
      }

      // Platform Owner: load all institutions for campus switcher
      const { data: instList, error: instError } = await supabase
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

      const defaultInst = available[0];
      if (!defaultInst) {
        setError(
          "No institutions found yet. Create an institution in the Platform Owner Console first."
        );
        setLoading(false);
        return;
      }

      setInstitutionId(defaultInst.id);
      setInstitutionName(defaultInst.name);
      await loadData(defaultInst.id);
    }

    void checkAdmin();

    return () => {
      active = false;
    };
  }, [router, loadData]);

  useEffect(() => {
    if (!printMode) return;

    const handleAfterPrint = () => {
      setPrintMode(null);
    };

    window.addEventListener("afterprint", handleAfterPrint);

    const printTimer = window.setTimeout(() => {
      window.print();
    }, 300);

    return () => {
      window.clearTimeout(printTimer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [printMode]);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    const selected = institutions.find((i) => i.id === newInstitutionId);
    setInstitutionId(newInstitutionId);
    setInstitutionName(selected?.name || "ZAMORA");
    setForm(emptyForm);
    setEditingId(null);
    setSearch("");
    setFilterClass("");
    setFilterDay("");
    setFilterTeacher("");
    setError("");
    setMessage("");
    await loadData(newInstitutionId);
  }

  function getClassName(classId: string) {
    const item = classes.find((c) => c.id === classId);
    if (!item) return "Unknown class";
    return item.section ? `${item.name} - ${item.section}` : item.name;
  }

  function getTeacherName(teacherId: string | null) {
    if (!teacherId) return "Not assigned";

    return (
      teachers.find((t) => t.id === teacherId)?.full_name || "Unknown teacher"
    );
  }

  function formatTime(time: string) {
    if (!time) return "";
    const clean = time.slice(0, 5);
    const [hourText, minute] = clean.split(":");
    const hour = Number(hourText);
    if (!Number.isFinite(hour) || !minute) return time;
    const period = hour >= 12 ? "PM" : "AM";

    return `${hour % 12 || 12}:${minute} ${period}`;
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function resetFilters() {
    setSearch("");
    setFilterClass("");
    setFilterDay("");
    setFilterTeacher("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!supabase || !institutionId) {
      setError("Supabase client or institution context is not available.");
      return;
    }

    if (!form.class_id || !form.subject.trim()) {
      setError("Please select a class and enter a subject.");
      return;
    }

    if (form.end_time <= form.start_time) {
      setError("End time must be later than start time.");
      return;
    }

    // Conflict detection: check overlapping periods on the same day
    const newStart = toMinutes(form.start_time);
    const newEnd = toMinutes(form.end_time);

    const sameDayEntries = entries.filter(
      (entry) =>
        entry.day_of_week === form.day_of_week && entry.id !== editingId
    );

    const classConflict = sameDayEntries.find((entry) => {
      if (entry.class_id !== form.class_id) return false;
      const eStart = toMinutes(entry.start_time);
      const eEnd = toMinutes(entry.end_time);
      return newStart < eEnd && newEnd > eStart;
    });

    if (classConflict) {
      setError(
        `Class conflict: ${getClassName(form.class_id)} already has "${classConflict.subject}" scheduled from ${formatTime(classConflict.start_time)} to ${formatTime(classConflict.end_time)} on ${form.day_of_week}.`
      );
      return;
    }

    if (form.teacher_id) {
      const teacherConflict = sameDayEntries.find((entry) => {
        if (entry.teacher_id !== form.teacher_id) return false;
        const eStart = toMinutes(entry.start_time);
        const eEnd = toMinutes(entry.end_time);
        return newStart < eEnd && newEnd > eStart;
      });

      if (teacherConflict) {
        setError(
          `Teacher conflict: ${getTeacherName(form.teacher_id)} is already assigned to ${getClassName(teacherConflict.class_id)} (${teacherConflict.subject}) from ${formatTime(teacherConflict.start_time)} to ${formatTime(teacherConflict.end_time)} on ${form.day_of_week}.`
        );
        return;
      }
    }

    setSaving(true);

    const payload = {
      institution_id: institutionId,
      class_id: form.class_id,
      teacher_id: form.teacher_id || null,
      subject: form.subject.trim(),
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      end_time: form.end_time,
      room: form.room.trim() || null,
    };

    const result = editingId
      ? await supabase
          .from("timetable")
          .update(payload)
          .eq("id", editingId)
          .eq("institution_id", institutionId)
      : await supabase.from("timetable").insert(payload);

    if (result.error) {
      setError("Could not save timetable: " + result.error.message);
      setSaving(false);
      return;
    }

    setMessage(
      editingId
        ? "Timetable updated successfully."
        : "Timetable entry added successfully."
    );

    resetForm();
    await loadData(institutionId);
    setSaving(false);
  }

  function startEdit(entry: TimetableEntry) {
    setEditingId(entry.id);

    setForm({
      class_id: entry.class_id,
      teacher_id: entry.teacher_id || "",
      subject: entry.subject,
      day_of_week: entry.day_of_week,
      start_time: entry.start_time.slice(0, 5),
      end_time: entry.end_time.slice(0, 5),
      room: entry.room || "",
    });

    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteEntry(id: string) {
    if (!supabase || !institutionId) {
      setError("Supabase client or institution context is not available.");
      return;
    }

    if (
      !window.confirm("Are you sure you want to delete this timetable entry?")
    ) {
      return;
    }

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("timetable")
      .delete()
      .eq("id", id)
      .eq("institution_id", institutionId);

    if (deleteError) {
      setError("Could not delete entry: " + deleteError.message);
      return;
    }

    if (editingId === id) resetForm();

    setMessage("Timetable entry deleted successfully.");
    await loadData(institutionId);
  }

  const hasActiveFilters = Boolean(
    search.trim() || filterClass || filterDay || filterTeacher
  );

  const filteredEntries = useMemo(() => {
    return entries
      .filter((entry) => {
        const className = getClassName(entry.class_id).toLowerCase();
        const teacherName = getTeacherName(entry.teacher_id).toLowerCase();
        const searchText = search.toLowerCase();

        const matchesSearch =
          entry.subject.toLowerCase().includes(searchText) ||
          className.includes(searchText) ||
          teacherName.includes(searchText) ||
          (entry.room || "").toLowerCase().includes(searchText);

        return (
          matchesSearch &&
          (!filterClass || entry.class_id === filterClass) &&
          (!filterDay || entry.day_of_week === filterDay) &&
          (!filterTeacher || entry.teacher_id === filterTeacher)
        );
      })
      .sort((a, b) => {
        const dayDifference =
          DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week);

        if (dayDifference !== 0) return dayDifference;
        return a.start_time.localeCompare(b.start_time);
      });
  }, [
    entries,
    classes,
    teachers,
    search,
    filterClass,
    filterDay,
    filterTeacher,
  ]);

  const printEntries = useMemo(() => {
    const selectedEntries =
      printMode === "today"
        ? entries.filter((entry) => entry.day_of_week === today)
        : printMode === "filtered"
        ? filteredEntries
        : entries;

    return [...selectedEntries].sort((a, b) => {
      const dayDifference =
        DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week);

      if (dayDifference !== 0) return dayDifference;
      return a.start_time.localeCompare(b.start_time);
    });
  }, [entries, filteredEntries, printMode, today]);

  function escapeCSV(value: string) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  function downloadExcel() {
    const headings = [
      "Day",
      "Class",
      "Subject",
      "Teacher",
      "Start Time",
      "End Time",
      "Room",
    ];

    const rows = filteredEntries.map((entry) => [
      entry.day_of_week,
      getClassName(entry.class_id),
      entry.subject,
      getTeacherName(entry.teacher_id),
      formatTime(entry.start_time),
      formatTime(entry.end_time),
      entry.room || "-",
    ]);

    const csvContent = [
      headings.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${institutionName.replace(/\s+/g, "_")}-Timetable.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    setMessage("Excel-compatible timetable file downloaded.");
  }

  const todayCount = entries.filter(
    (entry) => entry.day_of_week === today
  ).length;

  if (loading) {
    return (
      <main className="zamora-timetable-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_TIMETABLE_CSS }} />
        <section className="zt-hero">
          <div>
            <div className="zt-badge">
              <span className="zt-badge-dot" />
              {institutionName} Management
            </div>
            <h1 className="zt-title">Timetable Management</h1>
            <p className="zt-subtitle">
              Loading class schedules and teaching periods...
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="zamora-timetable-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_TIMETABLE_CSS }} />

        {/* HERO BANNER */}
        <header className="zt-hero">
          <div>
            <div className="zt-badge">
              <span className="zt-badge-dot" />
              {institutionName} Management
            </div>
            <h1 className="zt-title">Timetable Management</h1>
            <p className="zt-subtitle">
              Organize class schedules, prevent period conflicts, and prepare
              printable or Excel-ready timetable records.
            </p>
          </div>

          <div className="zt-hero-actions">
            <button
              type="button"
              onClick={() => {
                if (todayCount === 0) {
                  setMessage(`No timetable entries found for ${today}.`);
                  return;
                }
                setPrintMode("today");
              }}
              className="zt-btn-gold"
            >
              Print Today&apos;s Timetable
            </button>

            <button
              type="button"
              onClick={() => {
                if (hasActiveFilters) {
                  if (filteredEntries.length === 0) {
                    setMessage("No filtered timetable entries to print.");
                    return;
                  }
                  setPrintMode("filtered");
                  return;
                }
                if (entries.length === 0) {
                  setMessage("There are no timetable entries to print.");
                  return;
                }
                setPrintMode("all");
              }}
              className="zt-btn-pearl"
            >
              {hasActiveFilters ? "Print Filtered Timetable" : "Print Full Timetable"}
            </button>

            <button
              type="button"
              onClick={downloadExcel}
              className="zt-btn-pearl"
            >
              Download Excel
            </button>
          </div>
        </header>

        {/* PLATFORM OWNER INSTITUTION CAMPUS SELECTOR */}
        {userRole === "platform_owner" && institutions.length > 0 && (
          <section className="zt-campus-bar">
            <span className="zt-campus-label">Viewing Institution Campus</span>
            <select
              className="zt-control"
              style={{ width: "auto", minWidth: "240px", fontWeight: 700 }}
              value={institutionId}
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

        {/* NOTICE BANNERS */}
        {error && (
          <div role="alert" className="zt-notice error">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="zt-notice-close"
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}

        {message && (
          <div role="status" className="zt-notice success">
            <span>{message}</span>
            <button
              type="button"
              onClick={() => setMessage("")}
              className="zt-notice-close"
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>
        )}

        {/* KPI SUMMARY CARDS */}
        <section className="zt-stats-grid">
          <div className="zt-stat-card gold">
            <div>
              <p className="zt-stat-label">Total Periods</p>
              <p className="zt-stat-value">{entries.length}</p>
            </div>
            <div className="zt-stat-icon gold">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
          </div>

          <div className="zt-stat-card indigo">
            <div>
              <p className="zt-stat-label">Classes</p>
              <p className="zt-stat-value">{classes.length}</p>
            </div>
            <div className="zt-stat-icon indigo">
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

          <div className="zt-stat-card green span-mobile">
            <div>
              <p className="zt-stat-label">Today ({today})</p>
              <p className="zt-stat-value">{todayCount}</p>
            </div>
            <div className="zt-stat-icon green">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
            </div>
          </div>
        </section>

        {/* ADD / EDIT TIMETABLE ENTRY */}
        <section className="zt-panel">
          <div className="zt-panel-head">
            <div>
              <h2 className="zt-panel-title">
                {editingId ? "Edit Timetable Entry" : "Add Timetable Entry"}
              </h2>
              <p className="zt-panel-subtitle">
                Enter the class, subject, teacher, and period details. Overlaps
                are checked automatically.
              </p>
            </div>

            {editingId && (
              <span className="zt-editing-badge">EDITING RECORD</span>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="zt-form-grid">
              <div>
                <label className="zt-label">
                  Class <span>*</span>
                </label>
                <select
                  value={form.class_id}
                  onChange={(e) =>
                    setForm({ ...form, class_id: e.target.value })
                  }
                  required
                  className="zt-control"
                >
                  <option value="">Select class</option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.section
                        ? `${item.name} - ${item.section}`
                        : item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="zt-label">
                  Subject <span>*</span>
                </label>
                <input
                  value={form.subject}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  placeholder="Enter subject name"
                  required
                  className="zt-control"
                />
              </div>

              <div>
                <label className="zt-label">Teacher</label>
                <select
                  value={form.teacher_id}
                  onChange={(e) =>
                    setForm({ ...form, teacher_id: e.target.value })
                  }
                  className="zt-control"
                >
                  <option value="">Select teacher (optional)</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.full_name || "Unnamed teacher"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="zt-label">
                  Day <span>*</span>
                </label>
                <select
                  value={form.day_of_week}
                  onChange={(e) =>
                    setForm({ ...form, day_of_week: e.target.value })
                  }
                  className="zt-control"
                >
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>

              <div className="zt-time-row">
                <div>
                  <label className="zt-label">
                    Start Time <span>*</span>
                  </label>
                  <input
                    type="time"
                    value={form.start_time}
                    onChange={(e) =>
                      setForm({ ...form, start_time: e.target.value })
                    }
                    required
                    className="zt-control"
                  />
                </div>

                <div>
                  <label className="zt-label">
                    End Time <span>*</span>
                  </label>
                  <input
                    type="time"
                    value={form.end_time}
                    onChange={(e) =>
                      setForm({ ...form, end_time: e.target.value })
                    }
                    required
                    className="zt-control"
                  />
                </div>
              </div>

              <div>
                <label className="zt-label">Room / Classroom</label>
                <input
                  value={form.room}
                  onChange={(e) => setForm({ ...form, room: e.target.value })}
                  placeholder="e.g. Room 1"
                  className="zt-control"
                />
              </div>
            </div>

            <div className="zt-form-footer">
              <button
                type="submit"
                disabled={saving}
                className="zt-btn-submit"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Entry"
                  : "+ Add Entry"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="zt-btn-pearl"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        {/* TIMETABLE RECORDS */}
        <section className="zt-panel">
          <div className="zt-panel-head">
            <div>
              <h2 className="zt-panel-title">Timetable Records</h2>
              <p className="zt-panel-subtitle">
                Search, filter, edit, and manage saved timetable entries.
              </p>
            </div>

            <div className="zt-panel-head-right">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="zt-reset-link"
                >
                  Reset Filters
                </button>
              )}
              <span className="zt-editing-badge">
                TOTAL RECORDS: {filteredEntries.length}
              </span>
            </div>
          </div>

          <div className="zt-filter-grid">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, teacher, room..."
              className="zt-control"
            />

            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="zt-control"
            >
              <option value="">All Classes</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.section
                    ? `${item.name} - ${item.section}`
                    : item.name}
                </option>
              ))}
            </select>

            <select
              value={filterDay}
              onChange={(e) => setFilterDay(e.target.value)}
              className="zt-control"
            >
              <option value="">All Days</option>
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>

            <select
              value={filterTeacher}
              onChange={(e) => setFilterTeacher(e.target.value)}
              className="zt-control"
            >
              <option value="">All Teachers</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.full_name || "Unnamed teacher"}
                </option>
              ))}
            </select>
          </div>

          {filteredEntries.length === 0 ? (
            <p className="zt-empty-msg">No timetable entries found.</p>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <div className="zt-desktop-table-wrap">
                <table className="zt-table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Class</th>
                      <th>Subject</th>
                      <th>Teacher</th>
                      <th>Time Window</th>
                      <th>Room</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredEntries.map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          <span className="zt-day-pill">
                            {entry.day_of_week}
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {getClassName(entry.class_id)}
                        </td>
                        <td style={{ fontWeight: 800, color: "#3d3a4f" }}>
                          {entry.subject}
                        </td>
                        <td>{getTeacherName(entry.teacher_id)}</td>
                        <td>
                          <span className="zt-time-pill">
                            {formatTime(entry.start_time)} –{" "}
                            {formatTime(entry.end_time)}
                          </span>
                        </td>
                        <td>{entry.room || "-"}</td>
                        <td>
                          <div className="zt-action-group">
                            <button
                              type="button"
                              onClick={() => startEdit(entry)}
                              className="zt-btn-edit"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => void deleteEntry(entry.id)}
                              className="zt-btn-delete"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE SCHEDULE CARDS */}
              <div className="zt-mobile-cards">
                {filteredEntries.map((entry) => (
                  <article key={entry.id} className="zt-mobile-item">
                    <div className="zt-mobile-top">
                      <div>
                        <h3 className="zt-mobile-subject">{entry.subject}</h3>
                        <p className="zt-mobile-class">
                          {getClassName(entry.class_id)}
                        </p>
                      </div>
                      <span className="zt-day-pill">{entry.day_of_week}</span>
                    </div>

                    <div className="zt-mobile-tags">
                      <span className="zt-time-pill">
                        {formatTime(entry.start_time)} –{" "}
                        {formatTime(entry.end_time)}
                      </span>
                      <span className="zt-meta-tag">
                        Teacher: {getTeacherName(entry.teacher_id)}
                      </span>
                      <span className="zt-meta-tag">
                        Room: {entry.room || "Not set"}
                      </span>
                    </div>

                    <div className="zt-mobile-actions">
                      <button
                        type="button"
                        onClick={() => startEdit(entry)}
                        className="zt-btn-edit"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteEntry(entry.id)}
                        className="zt-btn-delete"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          <div className="zt-panel-footer">
            <span>{institutionName} • Timetable Management</span>
            <button
              type="button"
              onClick={() => void loadData(institutionId)}
              className="zt-btn-pearl"
            >
              ↻ Refresh Records
            </button>
          </div>
        </section>
      </main>

      {/* A4 LANDSCAPE PRINT VIEW */}
      <div className="print-only">
        <div className="print-heading">
          <h1>{institutionName.toUpperCase()}</h1>
          <h2>Academic Timetable Schedule</h2>
          <p>
            {printMode === "today"
              ? `Today's Timetable — ${today}`
              : printMode === "filtered"
              ? "Filtered Timetable Schedule"
              : "Weekly Class Timetable"}
          </p>
          <p>Printed on: {todayDate}</p>
        </div>

        <table className="print-table">
          <thead>
            <tr>
              <th>Day</th>
              <th>Class</th>
              <th>Subject</th>
              <th>Teacher</th>
              <th>Start Time</th>
              <th>End Time</th>
              <th>Room</th>
            </tr>
          </thead>

          <tbody>
            {printEntries.length === 0 ? (
              <tr>
                <td colSpan={7}>No timetable entries found.</td>
              </tr>
            ) : (
              printEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.day_of_week}</td>
                  <td>{getClassName(entry.class_id)}</td>
                  <td>{entry.subject}</td>
                  <td>{getTeacherName(entry.teacher_id)}</td>
                  <td>{formatTime(entry.start_time)}</td>
                  <td>{formatTime(entry.end_time)}</td>
                  <td>{entry.room || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <p style={{ marginTop: "25px", fontSize: "10pt" }}>
          Authorized Signature: __________________________
        </p>
      </div>
    </>
  );
}
