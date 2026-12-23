"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  GraduationCap,
  FileText,
  Loader2,
  Sparkles,
  CheckCircle2,
  Clock,
  XCircle,
  CalendarDays,
  AlertCircle,
  RefreshCw,
  Search,
  MessageSquare,
  User,
  Check,
  X,
} from "lucide-react";
import { supabase } from "../../../../lib/supabase";

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type ApplicationStatus = "Pending" | "Approved" | "Rejected";

type StudentApplication = {
  id: string;
  institution_id?: string | null;
  student_id: string;
  student_name: string;
  class_name: string | null;
  application_type: string;
  subject: string;
  message: string;
  status: ApplicationStatus;
  admin_remarks: string | null;
  created_at: string;
  updated_at?: string;
};

const FILTER_TABS: Array<"All" | ApplicationStatus> = [
  "All",
  "Pending",
  "Approved",
  "Rejected",
];

const ZAMORA_ADMIN_APPLICATIONS_CSS = `
  .zaap-shell {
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

  .zaap-shell *,
  .zaap-shell *::before,
  .zaap-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zaap-shell {
      padding: 26px 24px 64px;
    }
  }

  .zaap-container {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zaap-nav {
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

  .zaap-back-link {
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

  .zaap-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zaap-nav-right {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .zaap-nav-brand {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    text-transform: uppercase;
  }

  .zaap-refresh-btn {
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

  .zaap-refresh-btn:hover:not(:disabled) {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  /* HERO HEADER */
  .zaap-hero {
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
    .zaap-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zaap-pill {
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

  .zaap-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zaap-hero-subtitle {
    max-width: 580px;
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zaap-hero-crest {
    display: none;
  }

  @media (min-width: 768px) {
    .zaap-hero-crest {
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

  .zaap-campus-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    border: 1px solid #dec99d;
    border-radius: 13px;
    background: rgba(255, 255, 255, 0.9);
    min-width: 240px;
  }

  .zaap-campus-label {
    color: #8f6d37;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .zaap-campus-select {
    width: 100%;
    min-height: 40px;
    padding: 8px 12px;
    border: 1px solid #dfd2b8;
    border-radius: 10px;
    background: #ffffff;
    color: #363447;
    font-size: 13px;
    font-weight: 700;
    outline: none;
  }

  /* 4-CARD KPI SUMMARY */
  .zaap-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 22px;
  }

  @media (min-width: 768px) {
    .zaap-stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 15px;
    }
  }

  .zaap-stat-card {
    position: relative;
    overflow: hidden;
    padding: 16px 15px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  .zaap-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zaap-stat-card.gold::before {
    background: linear-gradient(90deg, #ebd094, #c2954b);
  }

  .zaap-stat-card.amber::before {
    background: linear-gradient(90deg, #f0c987, #c9862c);
  }

  .zaap-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .zaap-stat-card.rose::before {
    background: linear-gradient(90deg, #e89cae, #b44b66);
  }

  .zaap-stat-label {
    display: block;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
  }

  .zaap-stat-val {
    display: block;
    margin-top: 5px;
    color: #363447;
    font-size: clamp(20px, 3vw, 25px);
    font-weight: 800;
  }

  /* MAIN PANEL & FILTER BAR */
  .zaap-panel {
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zaap-panel {
      padding: 26px;
    }
  }

  .zaap-toolbar {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 820px) {
    .zaap-toolbar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zaap-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .zaap-tab {
    padding: 8px 14px;
    border: 1px solid #e5dac5;
    border-radius: 999px;
    background: #faf6ed;
    color: #6b687c;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zaap-tab:hover {
    border-color: #c5a05d;
    color: #5a431f;
  }

  .zaap-tab.active {
    border-color: #b9985d;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    box-shadow: 0 4px 12px rgba(185, 146, 80, 0.22);
  }

  .zaap-search-box {
    position: relative;
    width: 100%;
    max-width: 320px;
  }

  .zaap-search-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #8b8e9e;
    pointer-events: none;
  }

  .zaap-search-input {
    width: 100%;
    padding: 9px 13px 9px 36px;
    border: 1px solid #dfd2b8;
    border-radius: 11px;
    background: #fffdf9;
    color: #363447;
    font-size: 13px;
    outline: none;
  }

  .zaap-search-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.15);
  }

  /* FEEDBACK BANNERS */
  .zaap-banner-success {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 12px 14px;
    margin-bottom: 16px;
    border: 1px solid #bfe3d1;
    border-radius: 12px;
    background: #eefaf4;
    color: #216648;
    font-size: 12.5px;
    font-weight: 700;
  }

  .zaap-banner-error {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 12px 14px;
    margin-bottom: 16px;
    border: 1px solid #f0c2cc;
    border-radius: 12px;
    background: #fff3f5;
    color: #a83850;
    font-size: 12.5px;
    font-weight: 700;
  }

  /* APPLICATION REVIEW CARDS */
  .zaap-list {
    display: grid;
    gap: 15px;
  }

  .zaap-card {
    padding: 20px;
    border: 1px solid #ebe2d0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zaap-card:hover {
    border-color: #d7be8f;
    box-shadow: 0 8px 22px rgba(132, 108, 63, 0.06);
  }

  .zaap-card-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 12px;
  }

  .zaap-student-meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .zaap-student-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    border: 1px solid #e2d6be;
    border-radius: 999px;
    background: #ffffff;
    color: #363447;
    font-size: 12px;
    font-weight: 700;
  }

  .zaap-type-chip {
    padding: 5px 11px;
    border: 1px solid #e6d7b8;
    border-radius: 999px;
    background: #fcf4e3;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
  }

  .zaap-status-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 11px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
  }

  .zaap-status-badge.pending {
    border: 1px solid #efd5a1;
    background: #fff8eb;
    color: #9e6a1c;
  }

  .zaap-status-badge.approved {
    border: 1px solid #c5e6d5;
    background: #eefaf4;
    color: #236b4c;
  }

  .zaap-status-badge.rejected {
    border: 1px solid #f0c2cc;
    background: #fff3f5;
    color: #a83850;
  }

  .zaap-card h3 {
    margin: 0 0 8px;
    color: #363447;
    font-size: 17px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zaap-card-msg {
    margin: 0;
    padding: 14px 16px;
    border: 1px solid #efe7d6;
    border-radius: 12px;
    background: #ffffff;
    color: #4f4c61;
    font-size: 13.5px;
    line-height: 1.72;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .zaap-action-area {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid #ebe2d0;
    display: flex;
    flex-direction: column;
    gap: 11px;
  }

  @media (min-width: 768px) {
    .zaap-action-area {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }

  .zaap-remarks-input-wrap {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .zaap-remarks-icon {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #9b7435;
    pointer-events: none;
  }

  .zaap-remarks-input {
    width: 100%;
    padding: 9px 12px 9px 34px;
    border: 1px solid #dfd2b8;
    border-radius: 10px;
    background: #ffffff;
    color: #363447;
    font-size: 12.5px;
    outline: none;
  }

  .zaap-remarks-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.14);
  }

  .zaap-btn-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    flex-shrink: 0;
  }

  .zaap-btn-approve {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 9px 14px;
    border: 1px solid #2b7a5b;
    border-radius: 10px;
    background: #2b7a5b;
    color: #ffffff;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    transition: opacity 0.16s ease;
  }

  .zaap-btn-approve:hover:not(:disabled) {
    opacity: 0.9;
  }

  .zaap-btn-reject {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 9px 14px;
    border: 1px solid #e6b8c2;
    border-radius: 10px;
    background: #fff2f5;
    color: #a83850;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    transition: background 0.16s ease;
  }

  .zaap-btn-reject:hover:not(:disabled) {
    background: #ffe6ec;
  }

  .zaap-btn-approve:disabled,
  .zaap-btn-reject:disabled {
    opacity: 0.55;
    cursor: wait;
  }

  .zaap-date-line {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 10px;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  /* EMPTY, LOADING & ERROR */
  .zaap-empty {
    padding: 46px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zaap-empty h3 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 16.5px;
  }

  .zaap-empty p {
    max-width: 400px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  .zaap-state-screen {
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

  .zaap-error-card {
    width: 100%;
    max-width: 420px;
    padding: 30px 24px;
    border: 1px solid #e8dfd0;
    border-radius: 20px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 10px 28px rgba(96, 78, 44, 0.06);
  }

  .zaap-error-card h2 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 19px;
  }

  .zaap-error-card p {
    margin: 0 0 16px;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zaap-btn-gold {
    display: inline-flex;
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
  }

  .zaap-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zaap-spin {
    animation: zaapSpin 1s linear infinite;
  }

  @keyframes zaapSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function AdminStudentApplicationsPage() {
  const router = useRouter();

  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(
    null
  );
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");

  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [remarksDrafts, setRemarksDrafts] = useState<Record<string, string>>(
    {}
  );
  const [activeTab, setActiveTab] = useState<"All" | ApplicationStatus>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const fetchApplicationsForInstitution = useCallback(
    async (targetInstitutionId: string, isRefresh = false) => {
      if (!supabase || !targetInstitutionId) {
        setApplications([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setPageError("");

      try {
        const { data, error: fetchError } = await supabase
          .from("student_applications")
          .select("*")
          .eq("institution_id", targetInstitutionId)
          .order("created_at", { ascending: false });

        if (fetchError) throw fetchError;

        const list = (data || []) as StudentApplication[];
        setApplications(list);

        const initialDrafts: Record<string, string> = {};
        list.forEach((item) => {
          initialDrafts[item.id] = item.admin_remarks || "";
        });
        setRemarksDrafts(initialDrafts);
      } catch (err) {
        setPageError(
          err instanceof Error
            ? err.message
            : "Unable to load student applications."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  const initializePage = useCallback(async () => {
    try {
      setLoading(true);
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
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.role === "student") {
        router.replace("/student-dashboard");
        return;
      }

      if (profile?.role === "teacher") {
        router.replace("/teacher-dashboard");
        return;
      }

      if (profile?.role !== "admin" && profile?.role !== "platform_owner") {
        router.replace("/login");
        return;
      }

      const role = profile.role as "platform_owner" | "admin";
      setUserRole(role);

      if (role === "admin") {
        if (!profile.institution_id) {
          throw new Error(
            "Your administrator account is not linked to an institution."
          );
        }

        const { data: inst } = await supabase
          .from("institutions")
          .select("name")
          .eq("id", profile.institution_id)
          .maybeSingle();

        setSelectedInstitutionId(profile.institution_id);
        setInstitutionName(inst?.name || "ZAMORA");
        await fetchApplicationsForInstitution(profile.institution_id);
        return;
      }

      // Platform owner: fetch available campuses
      const { data: instList, error: instError } = await supabase
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (instError) throw instError;

      const available = (instList || []) as InstitutionOption[];
      setInstitutions(available);

      const defaultInst = available[0];
      if (defaultInst) {
        setSelectedInstitutionId(defaultInst.id);
        setInstitutionName(defaultInst.name);
        await fetchApplicationsForInstitution(defaultInst.id);
      } else {
        setApplications([]);
        setLoading(false);
      }
    } catch (err) {
      setPageError(
        err instanceof Error
          ? err.message
          : "Unable to load student applications."
      );
      setLoading(false);
    }
  }, [router, fetchApplicationsForInstitution]);

  useEffect(() => {
    void initializePage();
  }, [initializePage]);

  async function handleInstitutionChange(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    const chosen = institutions.find((i) => i.id === newInstitutionId);
    setInstitutionName(chosen?.name || "ZAMORA");
    setToastMessage("");
    setActionError("");
    await fetchApplicationsForInstitution(newInstitutionId, true);
  }

  async function handleStatusUpdate(
    appId: string,
    newStatus: "Approved" | "Rejected"
  ) {
    if (!supabase || !selectedInstitutionId) return;

    setToastMessage("");
    setActionError("");
    setUpdatingId(appId);

    const remarksText = (remarksDrafts[appId] || "").trim() || null;

    try {
      const { error: updateError } = await supabase
        .from("student_applications")
        .update({
          status: newStatus,
          admin_remarks: remarksText,
          updated_at: new Date().toISOString(),
        })
        .eq("id", appId)
        .eq("institution_id", selectedInstitutionId);

      if (updateError) throw updateError;

      setApplications((prev) =>
        prev.map((item) =>
          item.id === appId
            ? { ...item, status: newStatus, admin_remarks: remarksText }
            : item
        )
      );

      setToastMessage(`Application marked as ${newStatus}.`);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to update application status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredApplications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return applications.filter((app) => {
      const matchesTab = activeTab === "All" || app.status === activeTab;
      if (!matchesTab) return false;

      if (!query) return true;

      return (
        app.student_name.toLowerCase().includes(query) ||
        (app.class_name || "").toLowerCase().includes(query) ||
        app.application_type.toLowerCase().includes(query) ||
        app.subject.toLowerCase().includes(query) ||
        app.message.toLowerCase().includes(query)
      );
    });
  }, [applications, activeTab, searchQuery]);

  const pendingCount = applications.filter((a) => a.status === "Pending").length;
  const approvedCount = applications.filter(
    (a) => a.status === "Approved"
  ).length;
  const rejectedCount = applications.filter(
    (a) => a.status === "Rejected"
  ).length;

  if (loading) {
    return (
      <main className="zaap-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_ADMIN_APPLICATIONS_CSS }}
        />
        <Loader2 size={34} color="#b99250" className="zaap-spin" />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Loading student applications...
        </p>
      </main>
    );
  }

  if (pageError) {
    return (
      <main className="zaap-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_ADMIN_APPLICATIONS_CSS }}
        />
        <div className="zaap-error-card">
          <AlertCircle
            size={38}
            color="#a83850"
            style={{ margin: "0 auto" }}
          />
          <h2>Unable to load inbox</h2>
          <p>{pageError}</p>
          <button
            type="button"
            onClick={() => void initializePage()}
            className="zaap-btn-gold"
          >
            <RefreshCw size={15} />
            <span>Try Again</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="zaap-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_ADMIN_APPLICATIONS_CSS }}
      />

      <div className="zaap-container">
        {/* TOP NAVIGATION */}
        <nav className="zaap-nav">
          <Link href="/" className="zaap-back-link">
            <ArrowLeft size={15} />
            <span>Back to Admin Dashboard</span>
          </Link>

          <div className="zaap-nav-right">
            <button
              type="button"
              className="zaap-refresh-btn"
              onClick={() =>
                void fetchApplicationsForInstitution(
                  selectedInstitutionId,
                  true
                )
              }
              disabled={refreshing || !selectedInstitutionId}
              title="Refresh applications"
              aria-label="Refresh applications"
            >
              <RefreshCw
                size={15}
                className={refreshing ? "zaap-spin" : ""}
              />
            </button>

            <div className="zaap-nav-brand">
              <GraduationCap size={17} />
              <span>{institutionName}</span>
            </div>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zaap-hero">
          <div>
            <span className="zaap-pill">
              <Sparkles size={12} />
              ADMINISTRATION DESK
            </span>
            <h1 className="zaap-hero-title">Student Applications Inbox</h1>
            <p className="zaap-hero-subtitle">
              Review leave applications, certificate requests, and fee
              concessions submitted by students at {institutionName}, and
              publish official decisions.
            </p>
          </div>

          {userRole === "platform_owner" && institutions.length > 0 ? (
            <div className="zaap-campus-box">
              <label htmlFor="zaap-campus-select" className="zaap-campus-label">
                Viewing Institution Campus
              </label>
              <select
                id="zaap-campus-select"
                value={selectedInstitutionId}
                onChange={(e) => void handleInstitutionChange(e.target.value)}
                className="zaap-campus-select"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                    {inst.code ? ` (${inst.code})` : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="zaap-hero-crest">
              <FileText size={32} />
            </div>
          )}
        </section>

        {/* 4-CARD KPI SUMMARY */}
        <section className="zaap-stats-grid">
          <div className="zaap-stat-card gold">
            <span className="zaap-stat-label">Total Applications</span>
            <strong className="zaap-stat-val">{applications.length}</strong>
          </div>

          <div className="zaap-stat-card amber">
            <span className="zaap-stat-label">Awaiting Review</span>
            <strong className="zaap-stat-val">{pendingCount}</strong>
          </div>

          <div className="zaap-stat-card sage">
            <span className="zaap-stat-label">Approved</span>
            <strong className="zaap-stat-val">{approvedCount}</strong>
          </div>

          <div className="zaap-stat-card rose">
            <span className="zaap-stat-label">Rejected</span>
            <strong className="zaap-stat-val">{rejectedCount}</strong>
          </div>
        </section>

        {/* MAIN INBOX PANEL */}
        <section className="zaap-panel">
          <div className="zaap-toolbar">
            <div className="zaap-tabs">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`zaap-tab ${activeTab === tab ? "active" : ""}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                  {tab === "Pending" && pendingCount > 0
                    ? ` (${pendingCount})`
                    : ""}
                </button>
              ))}
            </div>

            <div className="zaap-search-box">
              <Search size={15} className="zaap-search-icon" />
              <input
                type="text"
                className="zaap-search-input"
                placeholder="Search student, class, subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {toastMessage && (
            <div className="zaap-banner-success">
              <CheckCircle2 size={16} />
              <span>{toastMessage}</span>
            </div>
          )}

          {actionError && (
            <div className="zaap-banner-error">
              <AlertCircle size={16} />
              <span>{actionError}</span>
            </div>
          )}

          {filteredApplications.length === 0 ? (
            <div className="zaap-empty">
              <FileText size={34} style={{ margin: "0 auto" }} />
              <h3>No matching applications</h3>
              <p>
                {applications.length === 0
                  ? "No student applications have been submitted yet for this institution."
                  : "Try switching the status filter or clearing your search query."}
              </p>
            </div>
          ) : (
            <div className="zaap-list">
              {filteredApplications.map((app) => {
                const statusLower = app.status.toLowerCase() as
                  | "pending"
                  | "approved"
                  | "rejected";
                const isUpdating = updatingId === app.id;

                return (
                  <article className="zaap-card" key={app.id}>
                    <div className="zaap-card-head">
                      <div className="zaap-student-meta">
                        <span className="zaap-student-pill">
                          <User size={13} color="#9b7435" />
                          <span>{app.student_name}</span>
                          {app.class_name ? ` · ${app.class_name}` : ""}
                        </span>

                        <span className="zaap-type-chip">
                          {app.application_type}
                        </span>
                      </div>

                      <span className={`zaap-status-badge ${statusLower}`}>
                        {app.status === "Approved" && (
                          <CheckCircle2 size={12} />
                        )}
                        {app.status === "Pending" && <Clock size={12} />}
                        {app.status === "Rejected" && <XCircle size={12} />}
                        <span>{app.status}</span>
                      </span>
                    </div>

                    <h3>{app.subject}</h3>
                    <div className="zaap-card-msg">{app.message}</div>

                    <div className="zaap-date-line">
                      <CalendarDays size={13} />
                      <span>
                        Submitted on{" "}
                        {new Date(app.created_at).toLocaleDateString("en-PK", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    <div className="zaap-action-area">
                      <div className="zaap-remarks-input-wrap">
                        <MessageSquare
                          size={14}
                          className="zaap-remarks-icon"
                        />
                        <input
                          type="text"
                          className="zaap-remarks-input"
                          placeholder="Optional remarks visible to student (e.g., Approved for 2 days)..."
                          value={remarksDrafts[app.id] ?? ""}
                          onChange={(e) =>
                            setRemarksDrafts((prev) => ({
                              ...prev,
                              [app.id]: e.target.value,
                            }))
                          }
                          disabled={isUpdating}
                        />
                      </div>

                      <div className="zaap-btn-group">
                        <button
                          type="button"
                          className="zaap-btn-approve"
                          disabled={isUpdating}
                          onClick={() =>
                            void handleStatusUpdate(app.id, "Approved")
                          }
                        >
                          {isUpdating ? (
                            <Loader2 size={14} className="zaap-spin" />
                          ) : (
                            <Check size={14} />
                          )}
                          <span>Approve</span>
                        </button>

                        <button
                          type="button"
                          className="zaap-btn-reject"
                          disabled={isUpdating}
                          onClick={() =>
                            void handleStatusUpdate(app.id, "Rejected")
                          }
                        >
                          {isUpdating ? (
                            <Loader2 size={14} className="zaap-spin" />
                          ) : (
                            <X size={14} />
                          )}
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="zaap-footer">
          © 2026 {institutionName} · School &amp; College Management
        </footer>
      </div>
    </main>
  );
}
