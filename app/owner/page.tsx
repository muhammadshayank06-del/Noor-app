"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Copy,
  FileSignature,
  KeyRound,
  LogOut,
  Megaphone,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import ZamoraLogo from "../components/ZamoraLogo";
import OwnerInstitutionStatsCard from "../components/OwnerInstitutionStatsCard";
import OwnerDeveloperSettingsCard from "../components/OwnerDeveloperSettingsCard";

const AVAILABLE_MODULES = [
  { key: "students", label: "Students" },
  { key: "applications", label: "Student Applications" },
  { key: "teachers", label: "Teachers" },
  { key: "login_accounts", label: "Login Accounts" },
  { key: "classes", label: "Classes & Subjects" },
  { key: "attendance", label: "Attendance" },
  { key: "fees", label: "Fees" },
  { key: "fee_reports", label: "Fee Reports" },
  { key: "expenses", label: "Expenses" },
  { key: "examinations", label: "Examinations" },
  { key: "results", label: "Exam Results" },
  { key: "announcements", label: "Announcements" },
  { key: "homework", label: "Homework" },
  { key: "timetable", label: "Timetable" },
  { key: "messages", label: "Messages / WhatsApp Alerts" },
] as const;

type ModuleKey = (typeof AVAILABLE_MODULES)[number]["key"];
type BillingCycle = "monthly" | "yearly";
type CampusStatus = "active" | "grace" | "suspended" | "expired";

type Institution = {
  id: string;
  name: string;
  code: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  admin_username: string | null;
  admin_code: string | null;
  status: CampusStatus;
  created_at?: string | null;
  setup_fee: number;
  billing_cycle: BillingCycle;
  plan_amount: number;
  due_day: number;
  grace_days: number;
  last_paid_date: string | null;
  contract_start_date: string | null;
  contract_end_date: string | null;
  enabled_modules: string[];
  suspension_reason: string | null;
};

type StudentStats = {
  active_students: number;
  inactive_students: number;
  total_students: number;
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function addOneYearISO(dateStr: string) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

function formatRs(amount: number) {
  return `Rs. ${Number(amount || 0).toLocaleString("en-PK")}`;
}

function getDaysUntil(dateStr: string | null) {
  if (!dateStr) return null;
  const end = new Date(dateStr);
  if (Number.isNaN(end.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function normalizeModules(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v));
  }
  return AVAILABLE_MODULES.map((m) => m.key);
}

export default function PlatformOwnerInstitutionsPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [studentStats, setStudentStats] = useState<Record<string, StudentStats>>({});

  // New Institution + Admin + Agreement Form
  const [instName, setInstName] = useState("");
  const [instCode, setInstCode] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [adminFullName, setAdminFullName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminCode, setAdminCode] = useState("");

  // Agreement Terms (Creation)
  const [setupFee, setSetupFee] = useState("0");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [planAmount, setPlanAmount] = useState("0");
  const [dueDay, setDueDay] = useState("5");
  const [graceDays, setGraceDays] = useState("7");
  const [contractStartDate, setContractStartDate] = useState(todayISO());
  const [contractEndDate, setContractEndDate] = useState(addOneYearISO(todayISO()));
  const [enabledModules, setEnabledModules] = useState<string[]>(
    AVAILABLE_MODULES.map((m) => m.key)
  );

  // Agreement Edit Modal State
  const [editingInst, setEditingInst] = useState<Institution | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editStatus, setEditStatus] = useState<CampusStatus>("active");
  const [editSetupFee, setEditSetupFee] = useState("0");
  const [editBillingCycle, setEditBillingCycle] = useState<BillingCycle>("monthly");
  const [editPlanAmount, setEditPlanAmount] = useState("0");
  const [editDueDay, setEditDueDay] = useState("5");
  const [editGraceDays, setEditGraceDays] = useState("7");
  const [editLastPaidDate, setEditLastPaidDate] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editModules, setEditModules] = useState<string[]>([]);
  const [editSuspensionReason, setEditSuspensionReason] = useState("");

  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function verifyPlatformOwner() {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return false;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, institution_id")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      profile.role !== "platform_owner" ||
      profile.institution_id !== null
    ) {
      router.replace("/");
      return false;
    }

    return true;
  }

  async function loadInstitutions() {
    if (!supabase) return;
    setLoading(true);

    const instRes = await supabase
      .from("institutions")
      .select(
        "id, name, code, city, phone, email, admin_username, status, created_at, setup_fee, billing_cycle, plan_amount, due_day, grace_days, last_paid_date, contract_start_date, contract_end_date, enabled_modules, suspension_reason"
      )
      .order("created_at", { ascending: false });

    const passwordRes = await supabase
      .from("institution_admin_passwords")
      .select("institution_id, password");
    const passwords = new Map<string, string>(
      (
        (passwordRes.data || []) as Array<{ institution_id: string; password: string }>
      ).map((p) => [p.institution_id, p.password])
    );

    if (instRes.error) {
      setNotice({ type: "err", text: instRes.error.message });
    } else {
      const normalized: Institution[] = (
        (instRes.data || []) as Record<string, unknown>[]
      ).map((row) => ({
        id: String(row.id ?? ""),
        name: String(row.name ?? "Unnamed Institution"),
        code: row.code != null ? String(row.code) : null,
        city: row.city != null ? String(row.city) : null,
        phone: row.phone != null ? String(row.phone) : null,
        email: row.email != null ? String(row.email) : null,
        admin_username: row.admin_username != null ? String(row.admin_username) : null,
        admin_code: passwords.get(String(row.id)) || null,
        status: (row.status != null ? String(row.status) : "active") as CampusStatus,
        created_at: row.created_at != null ? String(row.created_at) : null,
        setup_fee: Number(row.setup_fee ?? 0),
        billing_cycle: (row.billing_cycle === "yearly" ? "yearly" : "monthly") as BillingCycle,
        plan_amount: Number(row.plan_amount ?? 0),
        due_day: Number(row.due_day ?? 5),
        grace_days: Number(row.grace_days ?? 7),
        last_paid_date: row.last_paid_date != null ? String(row.last_paid_date) : null,
        contract_start_date:
          row.contract_start_date != null ? String(row.contract_start_date) : null,
        contract_end_date:
          row.contract_end_date != null ? String(row.contract_end_date) : null,
        enabled_modules: normalizeModules(row.enabled_modules),
        suspension_reason:
          row.suspension_reason != null ? String(row.suspension_reason) : null,
      }));
      setInstitutions(normalized);
    }

    const statsRes = await supabase.rpc("get_institution_student_counts");
    if (statsRes.error) {
      const msg = `Student stats RPC error: ${statsRes.error.message}`;
      setNotice({ type: "err", text: msg });
    } else if (statsRes.data) {
      const map: Record<string, StudentStats> = {};
      for (const row of statsRes.data as Record<string, unknown>[]) {
        const instId = String(row.institution_id ?? "");
        if (instId) {
          map[instId] = {
            active_students: Number(row.active_students ?? 0),
            inactive_students: Number(row.inactive_students ?? 0),
            total_students: Number(row.total_students ?? 0),
          };
        }
      }
      setStudentStats(map);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const ok = await verifyPlatformOwner();
      if (!active) return;
      if (ok) {
        setAuthorized(true);
        await loadInstitutions();
      }
    }
    void init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
    } finally {
      router.replace("/login");
    }
  }

  function generateCodes() {
    const num = String(institutions.length + 1).padStart(2, "0");
    const slug = instName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 10);
    const code = `INST-${new Date().getFullYear()}-${num}`;
    const user = slug ? `${slug}_admin` : `admin_${num}`;
    const randomPass = `Zamora#${Math.floor(1000 + Math.random() * 9000)}`;

    setInstCode(code);
    setAdminUsername(user);
    setAdminCode(randomPass);
  }

  function toggleModuleInList(list: string[], key: ModuleKey, setter: (v: string[]) => void) {
    if (list.includes(key)) {
      setter(list.filter((k) => k !== key));
    } else {
      setter([...list, key]);
    }
  }

  async function handleCreateInstitution(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || saving) return;

    const cleanName = instName.trim();
    const cleanCode = instCode.trim().toUpperCase();
    const cleanAdminUser = adminUsername.trim().toLowerCase();
    const cleanAdminCode = adminCode.trim();

    if (!cleanName || !cleanCode) {
      setNotice({ type: "err", text: "Institution Name and Institution Code are required." });
      return;
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(cleanAdminUser)) {
      setNotice({
        type: "err",
        text: "Admin Username must be 3–30 characters (letters, numbers, dots, underscores, or hyphens).",
      });
      return;
    }

    if (cleanAdminCode.length < 8) {
      setNotice({
        type: "err",
        text: "Admin Code / Password must be at least 8 characters.",
      });
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your platform owner session expired. Please log in again.");
      }

      const { data: newInst, error: instError } = await supabase
        .from("institutions")
        .insert({
          name: cleanName,
          code: cleanCode,
          city: city.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          admin_username: cleanAdminUser,
          admin_code: cleanAdminCode,
          status: "active",
          setup_fee: Number(setupFee || 0),
          billing_cycle: billingCycle,
          plan_amount: Number(planAmount || 0),
          due_day: Math.min(28, Math.max(1, Number(dueDay || 5))),
          grace_days: Math.max(0, Number(graceDays || 7)),
          contract_start_date: contractStartDate || null,
          contract_end_date: contractEndDate || null,
          enabled_modules: enabledModules,
        })
        .select("id")
        .single();

      if (instError || !newInst) {
        throw new Error(instError?.message || "Failed to create institution.");
      }

      const response = await fetch("/api/login-accounts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          institution_id: newInst.id,
          full_name: adminFullName.trim() || `${cleanName} Admin`,
          username: cleanAdminUser,
          password: cleanAdminCode,
          account_type: "admin",
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        await supabase.from("institutions").delete().eq("id", newInst.id);
        throw new Error(
          result.error || "Failed to create Admin login account for this institution."
        );
      }

      setNotice({
        type: "ok",
        text: `Institution "${cleanName}" created! Admin Username: ${cleanAdminUser} | Admin Code: ${cleanAdminCode}`,
      });

      setInstName("");
      setInstCode("");
      setCity("");
      setPhone("");
      setEmail("");
      setAdminFullName("");
      setAdminUsername("");
      setAdminCode("");
      setSetupFee("0");
      setBillingCycle("monthly");
      setPlanAmount("0");
      setDueDay("5");
      setGraceDays("7");
      const today = todayISO();
      setContractStartDate(today);
      setContractEndDate(addOneYearISO(today));
      setEnabledModules(AVAILABLE_MODULES.map((m) => m.key));

      await loadInstitutions();
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Unable to add institution.",
      });
    } finally {
      setSaving(false);
    }
  }

  function openAgreementModal(inst: Institution) {
    setEditingInst(inst);
    setEditStatus(inst.status);
    setEditSetupFee(String(inst.setup_fee ?? 0));
    setEditBillingCycle(inst.billing_cycle);
    setEditPlanAmount(String(inst.plan_amount ?? 0));
    setEditDueDay(String(inst.due_day ?? 5));
    setEditGraceDays(String(inst.grace_days ?? 7));
    setEditLastPaidDate(inst.last_paid_date || "");
    setEditStartDate(inst.contract_start_date || "");
    setEditEndDate(inst.contract_end_date || "");
    setEditModules(inst.enabled_modules);
    setEditSuspensionReason(inst.suspension_reason || "");
  }

  async function saveAgreementChanges(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !editingInst || editSaving) return;

    setEditSaving(true);
    setNotice(null);

    const { error } = await supabase
      .from("institutions")
      .update({
        status: editStatus,
        setup_fee: Number(editSetupFee || 0),
        billing_cycle: editBillingCycle,
        plan_amount: Number(editPlanAmount || 0),
        due_day: Math.min(28, Math.max(1, Number(editDueDay || 5))),
        grace_days: Math.max(0, Number(editGraceDays || 7)),
        last_paid_date: editLastPaidDate || null,
        contract_start_date: editStartDate || null,
        contract_end_date: editEndDate || null,
        enabled_modules: editModules,
        suspension_reason: editSuspensionReason.trim() || null,
      })
      .eq("id", editingInst.id);

    setEditSaving(false);

    if (error) {
      setNotice({ type: "err", text: error.message });
      return;
    }

    setNotice({
      type: "ok",
      text: `Updated agreement & billing settings for "${editingInst.name}".`,
    });
    setEditingInst(null);
    await loadInstitutions();
  }

  async function markPaidToday(inst: Institution) {
    if (!supabase) return;
    const today = todayISO();
    const { error } = await supabase
      .from("institutions")
      .update({
        last_paid_date: today,
        status: "active",
        suspension_reason: null,
      })
      .eq("id", inst.id);

    if (error) {
      setNotice({ type: "err", text: error.message });
    } else {
      setNotice({
        type: "ok",
        text: `Marked "${inst.name}" as PAID (${today}) and ACTIVE.`,
      });
      await loadInstitutions();
    }
  }

  async function toggleInstitutionStatus(inst: Institution) {
    if (!supabase) return;
    const nextStatus: CampusStatus = inst.status === "active" ? "suspended" : "active";
    const reason =
      nextStatus === "suspended"
        ? "Account suspended due to pending dues or agreement hold."
        : null;

    const { error } = await supabase
      .from("institutions")
      .update({ status: nextStatus, suspension_reason: reason })
      .eq("id", inst.id);

    if (error) {
      setNotice({ type: "err", text: error.message });
    } else {
      setNotice({
        type: "ok",
        text: `Institution "${inst.name}" is now ${nextStatus.toUpperCase()}.`,
      });
      await loadInstitutions();
    }
  }

  async function deleteInstitution(inst: Institution) {
    if (!supabase) return;

    if (inst.status === "active") {
      const msg = `Suspend "${inst.name}" first before deleting to prevent accidental removal of an active campus.`;
      setNotice({ type: "err", text: msg });
      window.alert(msg);
      return;
    }

    const confirmed = window.confirm(
      `Delete suspended institution "${inst.name}" (${inst.code || ""})? This action cannot be undone.`
    );
    if (!confirmed) return;

    setNotice(null);

    const { data, error } = await supabase
      .from("institutions")
      .delete()
      .eq("id", inst.id)
      .select("id");

    if (error) {
      const msg = `Delete failed: ${error.message}`;
      setNotice({ type: "err", text: msg });
      window.alert(msg);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (!data || data.length === 0) {
      const msg = `Could not delete "${inst.name}". Permission blocked (RLS DELETE policy on "institutions" table is blocking this user).`;
      setNotice({ type: "err", text: msg });
      window.alert(msg);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setInstitutions((prev) => prev.filter((item) => item.id !== inst.id));
    setNotice({ type: "ok", text: `Deleted institution "${inst.name}".` });
    await loadInstitutions();
  }

  async function resetAdminPassword(inst: Institution) {
    if (!supabase) return;

    const newPassword = window
      .prompt(`New admin password for "${inst.name}" (at least 8 characters):`)
      ?.trim();
    if (!newPassword) return;
    if (newPassword.length < 8) {
      setNotice({ type: "err", text: "Password must be at least 8 characters." });
      return;
    }

    setNotice(null);

    const { data: admins, error } = await supabase
      .from("profiles")
      .select("id, email")
      .eq("institution_id", inst.id)
      .eq("role", "admin");

    const loginEmail = `${inst.admin_username}@zamora-login.example.com`;
    const admin =
      admins?.find((a) => a.email === loginEmail) ??
      (admins?.length === 1 ? admins[0] : null);

    if (error || !admin) {
      setNotice({
        type: "err",
        text: error?.message || "Could not find this institution's admin account.",
      });
      return;
    }

    const response = await fetch("/api/login-accounts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: admin.id, password: newPassword }),
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "err", text: result.error || "Password reset failed." });
      return;
    }

    await loadInstitutions();
    setNotice({ type: "ok", text: `Admin password updated for "${inst.name}".` });
  }

  function copyCredentials(inst: Institution) {
    const text = [
      `Institution: ${inst.name}`,
      `Code: ${inst.code || "—"}`,
      `Admin Username: ${inst.admin_username || "—"}`,
      `Admin Code / Password: ${inst.admin_code || "—"}`,
      `Plan: ${formatRs(inst.plan_amount)} / ${inst.billing_cycle} (Due day: ${inst.due_day}, Grace: ${inst.grace_days} days)`,
      `Contract: ${inst.contract_start_date || "—"} to ${inst.contract_end_date || "—"}`,
    ].join("\n");
    navigator.clipboard?.writeText(text);
    setNotice({
      type: "ok",
      text: `Copied Login Credentials & Agreement summary for "${inst.name}"!`,
    });
  }

  if (!authorized) {
    return (
      <div style={{ padding: 40, background: "#faf8f3", minHeight: "100vh", color: "#5c4d3c" }}>
        Verifying Platform Owner access...
      </div>
    );
  }

  const activeCount = institutions.filter((i) => i.status === "active").length;
  const suspendedCount = institutions.filter((i) => i.status === "suspended").length;
  const expiringSoonCount = institutions.filter((i) => {
    const d = getDaysUntil(i.contract_end_date);
    return d !== null && d <= 30;
  }).length;

  return (
    <div style={pageShell}>
      <div style={containerStyle}>
        {/* PLATFORM OWNER HERO */}
        <header style={headerCard}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flex: "1 1 300px" }}>
              <div style={crestWrap}>
                <ZamoraLogo size={54} alt="ZAMORA Crest" />
              </div>
              <div>
                <div style={eyebrowBadge}>
                  <ShieldCheck size={14} /> ZAMORA PLATFORM OWNER CONSOLE
                </div>
                <h1 style={titleStyle}>Institutions, Agreements &amp; Billing</h1>
                <p style={subtitleStyle}>
                  Register schools &amp; colleges, issue unique <strong>Admin Codes</strong>,
                  enforce <strong>agreement modules</strong>, track payment due dates, and manage
                  campus suspension.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <a href="#developer-contact-settings" style={goldOutlineBtn}>
                <Megaphone size={15} /> Developer Contact
              </a>
              <Link href="/users" style={backBtn}>
                <Users size={15} /> Admin Accounts
              </Link>
              <Link href="/settings" style={backBtn}>
                <Settings size={15} /> Settings
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                style={logoutBtn}
              >
                <LogOut size={15} /> {signingOut ? "Signing out..." : "Sign Out"}
              </button>
            </div>
          </div>

          <div style={kpiGrid}>
            <div style={kpiBox}>
              <span style={kpiLabel}>Total Institutions</span>
              <strong style={kpiValue}>{loading ? "—" : institutions.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Active Campuses</span>
              <strong style={{ ...kpiValue, color: "#1e5b3f" }}>
                {loading ? "—" : activeCount}
              </strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Suspended Campuses</span>
              <strong style={{ ...kpiValue, color: "#992626" }}>
                {loading ? "—" : suspendedCount}
              </strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Expiring (≤ 30 days)</span>
              <strong style={{ ...kpiValue, color: "#8f6922" }}>
                {loading ? "—" : expiringSoonCount}
              </strong>
            </div>
          </div>
        </header>

        {notice && (
          <div
            role="status"
            style={{
              ...noticeBanner,
              background: notice.type === "ok" ? "#f4fbf7" : "#fff5f5",
              borderColor: notice.type === "ok" ? "#b7dec8" : "#f1c2c2",
              color: notice.type === "ok" ? "#1e5b3f" : "#992626",
            }}
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              style={{ border: 0, background: "transparent", color: "inherit", fontWeight: 700, fontSize: 18, cursor: "pointer" }}
            >
              ×
            </button>
          </div>
        )}

        <OwnerInstitutionStatsCard />

        <div id="developer-contact-settings">
          <OwnerDeveloperSettingsCard />
        </div>

        {/* REGISTER NEW INSTITUTION + AGREEMENT + ADMIN CODE FORM */}
        <section style={cardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div>
              <h2 style={sectionHeading}>
                <Building2 size={20} color="#b68d40" />
                <span>Add New Institution &amp; Agreement Terms</span>
              </h2>
              <p style={mutedText}>
                Configure campus identity, Admin login code, billing cycle, due/grace days, contract dates, and allowed modules.
              </p>
            </div>
            <button type="button" onClick={generateCodes} style={goldOutlineBtn}>
              <Sparkles size={15} /> Auto-Generate Codes
            </button>
          </div>

          <form onSubmit={handleCreateInstitution}>
            <div style={formGrid}>
              <label style={labelStyle}>
                Institution / School Name *
                <input
                  required
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  placeholder="e.g., ZAMORA Model High School"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Institution Code *
                <input
                  required
                  value={instCode}
                  onChange={(e) => setInstCode(e.target.value)}
                  placeholder="e.g., INST-2026-01"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                City / Campus Location
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g., Timergara, Dir Lower"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Official Phone
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g., 0300-1234567"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Official Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="principal@school.edu.pk"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Institution Admin Full Name
                <input
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="e.g., Principal Ahmad Khan"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Admin Login Username *
                <input
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[a-zA-Z0-9._-]+"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="e.g., zamora_admin01"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Admin Access Code / Password *
                <input
                  required
                  minLength={8}
                  value={adminCode}
                  onChange={(e) => setAdminCode(e.target.value)}
                  placeholder="Minimum 8 characters"
                  style={inputStyle}
                />
              </label>
            </div>

            {/* AGREEMENT & BILLING TERMS SUB-SECTION */}
            <div style={agreementSubBox}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, fontSize: 13.5, color: "#5c4217", marginBottom: 12 }}>
                <FileSignature size={16} color="#9f782d" />
                Software Service Agreement Terms
              </div>

              <div style={formGrid}>
                <label style={labelStyle}>
                  Setup Fee (Rs.)
                  <input
                    type="number"
                    min={0}
                    value={setupFee}
                    onChange={(e) => setSetupFee(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Billing Cycle
                  <select
                    value={billingCycle}
                    onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                    style={inputStyle}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </label>

                <label style={labelStyle}>
                  Plan Fee (Rs. / {billingCycle === "yearly" ? "Year" : "Month"})
                  <input
                    type="number"
                    min={0}
                    value={planAmount}
                    onChange={(e) => setPlanAmount(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Due Day (of Month)
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Grace Days Before Suspend
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={graceDays}
                    onChange={(e) => setGraceDays(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Contract Start Date
                  <input
                    type="date"
                    value={contractStartDate}
                    onChange={(e) => {
                      setContractStartDate(e.target.value);
                      if (e.target.value) setContractEndDate(addOneYearISO(e.target.value));
                    }}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Contract End Date
                  <input
                    type="date"
                    value={contractEndDate}
                    onChange={(e) => setContractEndDate(e.target.value)}
                    style={inputStyle}
                  />
                </label>
              </div>

              <div style={{ marginTop: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                  <span style={{ ...labelStyle, marginBottom: 0 }}>
                    Enabled Modules for This Campus ({enabledModules.length}/{AVAILABLE_MODULES.length})
                  </span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setEnabledModules(AVAILABLE_MODULES.map((m) => m.key))}
                      style={goldOutlineBtnSmall}
                    >
                      Enable All
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnabledModules([])}
                      style={goldOutlineBtnSmall}
                    >
                      Clear All
                    </button>
                  </div>
                </div>
                <div style={modulePillWrap}>
                  {AVAILABLE_MODULES.map((mod) => {
                    const checked = enabledModules.includes(mod.key);
                    return (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() => toggleModuleInList(enabledModules, mod.key, setEnabledModules)}
                        style={checked ? modulePillActive : modulePillInactive}
                      >
                        {checked ? "✓ " : "+ "}
                        {mod.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <button type="submit" disabled={saving} style={goldPrimaryBtn}>
                <Plus size={16} />
                {saving ? "Provisioning Institution..." : "Create Institution & Admin Account"}
              </button>
            </div>
          </form>
        </section>

        {/* REGISTERED INSTITUTIONS DIRECTORY */}
        <section style={cardStyle}>
          <div style={{ marginBottom: 14 }}>
            <h2 style={sectionHeading}>
              <KeyRound size={20} color="#b68d40" />
              <span>Registered Institutions ({institutions.length})</span>
            </h2>
            <p style={mutedText}>
              Manage campus agreements, enabled modules, payment tracking, and access status from one table.
            </p>
          </div>

          {loading ? (
            <p style={mutedText}>Loading institutions...</p>
          ) : institutions.length === 0 ? (
            <p style={mutedText}>
              No institutions added yet. Use the form above to register your first institution and issue its Admin Code.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={{ background: "#f7f2e7" }}>
                    <th style={thStyle}>Code</th>
                    <th style={thStyle}>Institution &amp; City</th>
                    <th style={thStyle}>Students</th>
                    <th style={thStyle}>Plan &amp; Agreement</th>
                    <th style={thStyle}>Modules</th>
                    <th style={thStyle}>Admin Login</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Owner Controls</th>
                  </tr>
                </thead>
                <tbody>
                  {institutions.map((inst) => {
                    const st = studentStats[inst.id] || {
                      active_students: 0,
                      inactive_students: 0,
                      total_students: 0,
                    };
                    const daysLeft = getDaysUntil(inst.contract_end_date);
                    const isExpired = daysLeft !== null && daysLeft < 0;
                    const isExpiringSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 30;

                    return (
                      <tr key={inst.id}>
                        <td style={tdStyle}>
                          <span style={codePill}>{inst.code || "—"}</span>
                        </td>
                        <td style={tdStyle}>
                          <strong>{inst.name}</strong>
                          <div style={{ fontSize: 12, color: "#7a6850" }}>
                            {inst.city || "—"} {inst.phone ? `• ${inst.phone}` : ""}
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                            <span style={statusActive}>Active: {st.active_students}</span>
                            <span style={statusSuspended}>Inactive: {st.inactive_students}</span>
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: "#2b2115" }}>
                            {formatRs(inst.plan_amount)}{" "}
                            <span style={{ fontWeight: 500, color: "#7a6850", fontSize: 12 }}>
                              / {inst.billing_cycle}
                            </span>
                          </div>
                          <div style={{ fontSize: 11.5, color: "#6d5c46" }}>
                            Due day {inst.due_day} • Grace {inst.grace_days}d
                          </div>
                          {inst.contract_end_date && (
                            <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 4, fontSize: 11.5 }}>
                              <CalendarClock size={12} color="#8f6922" />
                              <span>Ends {inst.contract_end_date}</span>
                              {isExpired && <span style={statusSuspended}>EXPIRED</span>}
                              {isExpiringSoon && <span style={statusGrace}>{daysLeft}d left</span>}
                            </div>
                          )}
                          {inst.last_paid_date && (
                            <div style={{ fontSize: 11, color: "#1e5b3f", marginTop: 2 }}>
                              Last paid: {inst.last_paid_date}
                            </div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <span style={codePill}>
                            {inst.enabled_modules.length} / {AVAILABLE_MODULES.length}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: "#1e5b3f" }}>
                            <KeyRound size={12} style={{ marginRight: 4, verticalAlign: "middle" }} />
                            {inst.admin_username || "—"}
                          </div>
                          <div style={{ fontSize: 12, fontFamily: "monospace", color: "#735318" }}>
                            {inst.admin_code || "Not saved"}
                          </div>
                          <button
                            type="button"
                            onClick={() => void resetAdminPassword(inst)}
                            style={{ ...goldOutlineBtnSmall, marginTop: 6 }}
                          >
                            Reset password
                          </button>
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={
                              inst.status === "active"
                                ? statusActive
                                : inst.status === "grace"
                                  ? statusGrace
                                  : statusSuspended
                            }
                          >
                            {inst.status.toUpperCase()}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              onClick={() => openAgreementModal(inst)}
                              style={goldOutlineBtnSmall}
                              title="Edit Agreement, Modules & Status"
                            >
                              Agreement
                            </button>
                            <button
                              type="button"
                              onClick={() => markPaidToday(inst)}
                              style={greenBtnSmall}
                              title="Mark paid today & activate"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleInstitutionStatus(inst)}
                              style={goldOutlineBtnSmall}
                            >
                              {inst.status === "active" ? "Suspend" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyCredentials(inst)}
                              style={iconActionBtn}
                              title="Copy Admin Credentials"
                            >
                              <Copy size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteInstitution(inst)}
                              style={iconDeleteBtn}
                              title="Delete Suspended Institution"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* AGREEMENT & MODULES EDIT MODAL */}
      {editingInst && (
        <div style={modalBackdrop} role="dialog" aria-modal="true">
          <div style={modalCard}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, color: "#2b2115" }}>
                  Agreement Settings — {editingInst.name}
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#6d5c46" }}>
                  Update billing terms, contract duration, campus status, and allowed modules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingInst(null)}
                style={iconActionBtn}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={saveAgreementChanges}>
              <div style={formGrid}>
                <label style={labelStyle}>
                  Campus Status
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as CampusStatus)}
                    style={inputStyle}
                  >
                    <option value="active">Active</option>
                    <option value="grace">Grace Period</option>
                    <option value="suspended">Suspended</option>
                    <option value="expired">Expired</option>
                  </select>
                </label>

                <label style={labelStyle}>
                  Last Paid Date
                  <input
                    type="date"
                    value={editLastPaidDate}
                    onChange={(e) => setEditLastPaidDate(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Setup Fee (Rs.)
                  <input
                    type="number"
                    min={0}
                    value={editSetupFee}
                    onChange={(e) => setEditSetupFee(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Billing Cycle
                  <select
                    value={editBillingCycle}
                    onChange={(e) => setEditBillingCycle(e.target.value as BillingCycle)}
                    style={inputStyle}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </label>

                <label style={labelStyle}>
                  Plan Fee (Rs.)
                  <input
                    type="number"
                    min={0}
                    value={editPlanAmount}
                    onChange={(e) => setEditPlanAmount(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Due Day (of Month)
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={editDueDay}
                    onChange={(e) => setEditDueDay(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Grace Days
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={editGraceDays}
                    onChange={(e) => setEditGraceDays(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Contract Start Date
                  <input
                    type="date"
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Contract End Date
                  <input
                    type="date"
                    value={editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    style={inputStyle}
                  />
                </label>
              </div>

              <label style={{ ...labelStyle, marginTop: 12 }}>
                Suspension / Hold Reason (shown if suspended)
                <input
                  value={editSuspensionReason}
                  onChange={(e) => setEditSuspensionReason(e.target.value)}
                  placeholder="e.g., Monthly fee overdue past 7-day grace period"
                  style={inputStyle}
                />
              </label>

              <div style={{ marginTop: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                  <span style={{ ...labelStyle, marginBottom: 0 }}>
                    Enabled Modules ({editModules.length}/{AVAILABLE_MODULES.length})
                  </span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setEditModules(AVAILABLE_MODULES.map((m) => m.key))}
                      style={goldOutlineBtnSmall}
                    >
                      Enable All
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditModules([])}
                      style={goldOutlineBtnSmall}
                    >
                      Clear All
                    </button>
                  </div>
                </div>
                <div style={modulePillWrap}>
                  {AVAILABLE_MODULES.map((mod) => {
                    const checked = editModules.includes(mod.key);
                    return (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() => toggleModuleInList(editModules, mod.key, setEditModules)}
                        style={checked ? modulePillActive : modulePillInactive}
                      >
                        {checked ? "✓ " : "+ "}
                        {mod.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
                <button
                  type="button"
                  onClick={() => setEditingInst(null)}
                  style={backBtn}
                >
                  Cancel
                </button>
                <button type="submit" disabled={editSaving} style={goldPrimaryBtn}>
                  {editSaving ? "Saving..." : "Save Agreement Settings"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const pageShell: React.CSSProperties = {
  minHeight: "100vh",
  background: "linear-gradient(180deg, #faf8f3 0%, #f3ede0 100%)",
  color: "#2b2115",
  padding: "20px 14px 56px",
  fontFamily: "system-ui, -apple-system, sans-serif",
};

const containerStyle: React.CSSProperties = {
  maxWidth: 1280,
  margin: "0 auto",
  display: "grid",
  gap: 18,
};

const headerCard: React.CSSProperties = {
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "22px 18px",
  boxShadow: "0 10px 30px rgba(84, 63, 30, 0.06)",
};

const crestWrap: React.CSSProperties = {
  width: 54,
  height: 54,
  flexShrink: 0,
  borderRadius: 14,
  overflow: "hidden",
  border: "1px solid #dfc99f",
  background: "#fffdf7",
};

const eyebrowBadge: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 11px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#8f6922",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.8,
  marginBottom: 8,
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 26,
  fontWeight: 800,
  color: "#2b2115",
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: "#6d5c46",
  fontSize: 14,
  lineHeight: 1.5,
};

const kpiGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
  gap: 12,
  marginTop: 18,
};

const kpiBox: React.CSSProperties = {
  background: "#faf6ed",
  border: "1px solid #eadec6",
  borderRadius: 12,
  padding: "12px 14px",
};

const kpiLabel: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  color: "#7a6850",
  fontWeight: 600,
};

const kpiValue: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 800,
  color: "#2b2115",
};

const cardStyle: React.CSSProperties = {
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 18px",
  boxShadow: "0 8px 24px rgba(84, 63, 30, 0.05)",
};

const agreementSubBox: React.CSSProperties = {
  marginTop: 16,
  padding: "14px 16px",
  borderRadius: 14,
  border: "1px solid #eadec6",
  background: "#fbf6ea",
};

const modulePillWrap: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
};

const modulePillActive: React.CSSProperties = {
  padding: "6px 12px",
  borderRadius: 999,
  border: "1px solid #9f782d",
  background: "#e7f6ee",
  color: "#1e5b3f",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const modulePillInactive: React.CSSProperties = {
  padding: "6px 12px",
  borderRadius: 999,
  border: "1px solid #dccfb8",
  background: "#ffffff",
  color: "#6d5c46",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const sectionHeading: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 18,
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const mutedText: React.CSSProperties = {
  margin: 0,
  fontSize: 13.5,
  color: "#6d5c46",
};

const formGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
  gap: 12,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  fontWeight: 600,
  color: "#4a3b28",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "9px 11px",
  marginTop: 5,
  border: "1px solid #dccfb8",
  borderRadius: 10,
  background: "#ffffff",
  color: "#2b2115",
  fontSize: 13.5,
  boxSizing: "border-box",
};

const goldPrimaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "10px 16px",
  borderRadius: 10,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13.5,
  cursor: "pointer",
};

const goldOutlineBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 13px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
};

const goldOutlineBtnSmall: React.CSSProperties = {
  padding: "5px 9px",
  borderRadius: 8,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 11.5,
  cursor: "pointer",
};

const greenBtnSmall: React.CSSProperties = {
  padding: "5px 9px",
  borderRadius: 8,
  border: "1px solid #b7dec8",
  background: "#e7f6ee",
  color: "#1e5b3f",
  fontWeight: 700,
  fontSize: 11.5,
  cursor: "pointer",
};

const backBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 13px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  fontWeight: 600,
  fontSize: 13,
  textDecoration: "none",
  cursor: "pointer",
};

const logoutBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 14px",
  borderRadius: 10,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
};

const noticeBanner: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "13px 14px",
  borderRadius: 12,
  border: "1px solid",
  fontSize: 13.5,
  fontWeight: 600,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 1020,
};

const thStyle: React.CSSProperties = {
  padding: "11px 10px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
};

const tdStyle: React.CSSProperties = {
  padding: "11px 10px",
  fontSize: 13,
  borderBottom: "1px solid #f0e8d8",
  verticalAlign: "top",
};

const codePill: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 9px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#735318",
  fontWeight: 700,
  fontSize: 12,
  whiteSpace: "nowrap",
};

const statusActive: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 9px",
  borderRadius: 999,
  background: "#e7f6ee",
  border: "1px solid #b7dec8",
  color: "#1e5b3f",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
};

const statusGrace: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 9px",
  borderRadius: 999,
  background: "#fff7e6",
  border: "1px solid #f0d394",
  color: "#9a6309",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
};

const statusSuspended: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 9px",
  borderRadius: 999,
  background: "#fff4f4",
  border: "1px solid #f0caca",
  color: "#a82828",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
};

const iconActionBtn: React.CSSProperties = {
  padding: "6px 8px",
  borderRadius: 8,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const iconDeleteBtn: React.CSSProperties = {
  padding: "6px 8px",
  borderRadius: 8,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const modalBackdrop: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "rgba(43, 33, 21, 0.45)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const modalCard: React.CSSProperties = {
  width: "100%",
  maxWidth: 720,
  maxHeight: "90vh",
  overflowY: "auto",
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "22px 20px",
  boxShadow: "0 20px 50px rgba(43, 33, 21, 0.25)",
};
