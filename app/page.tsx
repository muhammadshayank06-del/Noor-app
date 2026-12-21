"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import {
  Search,
  Users,
  GraduationCap,
  Briefcase,
  Wallet,
  ShieldCheck,
  Loader2,
  ArrowUpRight,
  Building2,
  LayoutDashboard,
  CalendarCheck,
  CreditCard,
  FileSpreadsheet,
  Megaphone,
  UserPlus,
  LogOut,
  Plus,
  CheckCircle2,
  Clock,
} from "lucide-react";
import StudentMasterRecordModal, {
  MasterStudentProfile,
} from "./components/StudentMasterRecordModal";
import TeacherMasterSalaryModal, {
  MasterTeacherProfile,
} from "./components/TeacherMasterSalaryModal";

type ActiveTab =
  | "overview"
  | "students"
  | "teachers"
  | "fees"
  | "salaries"
  | "attendance"
  | "exams"
  | "announcements";

export default function ZamoraFullAdminDashboard() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [activeInstitutionId, setActiveInstitutionId] = useState<string>("");
  const [activeInstitutionName, setActiveInstitutionName] = useState<string>(
    "ZAMORA School & College"
  );
  const [adminEmail, setAdminEmail] = useState<string>("");
  const [bootLoading, setBootLoading] = useState<boolean>(true);

  // Live Overview KPI Stats
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalTeachers: 0,
    totalFeeCollected: 0,
    pendingFeeCount: 0,
    totalSalaryPaid: 0,
    pendingSalaryCount: 0,
  });

  // Directory Lists for Tabs
  const [studentsList, setStudentsList] = useState<MasterStudentProfile[]>([]);
  const [teachersList, setTeachersList] = useState<MasterTeacherProfile[]>([]);
  const [announcements, setAnnouncements] = useState<
    Array<{ id: string; title: string; body: string; created_at: string }>
  >([]);
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: "",
    body: "",
  });

  // Universal Search State (Students + Teachers)
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searching, setSearching] = useState<boolean>(false);
  const [matchingStudents, setMatchingStudents] = useState<
    MasterStudentProfile[]
  >([]);
  const [matchingTeachers, setMatchingTeachers] = useState<
    MasterTeacherProfile[]
  >([]);

  // Master Modals
  const [selectedStudentModal, setSelectedStudentModal] =
    useState<MasterStudentProfile | null>(null);
  const [selectedTeacherModal, setSelectedTeacherModal] =
    useState<MasterTeacherProfile | null>(null);

  const loadDashboardData = useCallback(async (instId: string) => {
    const sb = supabase;
    if (!sb || !instId) return;

    const [
      stuRes,
      tchRes,
      profTchRes,
      feeRes,
      salRes,
      annRes,
    ] = await Promise.all([
      sb
        .from("students")
        .select("*")
        .eq("institution_id", instId)
        .order("created_at", { ascending: false })
        .limit(200),
      sb
        .from("teachers")
        .select("*")
        .eq("institution_id", instId)
        .order("created_at", { ascending: false })
        .limit(200),
      sb
        .from("profiles")
        .select("*")
        .eq("institution_id", instId)
        .in("role", ["teacher", "Teacher", "staff", "Staff"])
        .limit(200),
      sb.from("fee_records").select("*").eq("institution_id", instId).limit(500),
      sb
        .from("teacher_salaries")
        .select("*")
        .eq("institution_id", instId)
        .limit(500),
      sb
        .from("announcements")
        .select("*")
        .eq("institution_id", instId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const students = (stuRes.data as MasterStudentProfile[]) || [];
    setStudentsList(students);

    // Merge teachers + linked profiles safely
    const profileMap = new Map<string, Record<string, unknown>>();
    (profTchRes.data || []).forEach((p: Record<string, unknown>) => {
      if (p.id) profileMap.set(String(p.id), p);
    });

    const rawTeachers = (tchRes.data || []) as Array<Record<string, unknown>>;
    const normalizedTeachers: MasterTeacherProfile[] =
      rawTeachers.length > 0
        ? rawTeachers.map((t) => {
            const linked = t.profile_id
              ? profileMap.get(String(t.profile_id))
              : undefined;
            return {
              ...linked,
              ...t,
              id: String(t.id),
              full_name: String(
                t.full_name ||
                  t.name ||
                  linked?.full_name ||
                  linked?.name ||
                  "Teacher"
              ),
              father_name: (t.father_name ||
                linked?.father_name ||
                null) as string | null,
              employee_id: (t.employee_id ||
                t.staff_id ||
                null) as string | null,
              designation: (t.designation ||
                t.role_title ||
                null) as string | null,
              subject: (t.subject || t.department || null) as string | null,
              monthly_salary: Number(t.monthly_salary ?? t.salary ?? 0),
              phone: (t.phone || linked?.phone || null) as string | null,
              username: (t.username || linked?.username || null) as
                | string
                | null,
            };
          })
        : ((profTchRes.data || []) as Array<Record<string, unknown>>).map(
            (p) => ({
              id: String(p.id),
              profile_id: String(p.id),
              full_name: String(p.full_name || p.name || "Teacher"),
              father_name: (p.father_name || null) as string | null,
              designation: (p.designation || "Faculty") as string | null,
              subject: (p.subject || null) as string | null,
              monthly_salary: Number(p.monthly_salary ?? p.salary ?? 0),
              phone: (p.phone || null) as string | null,
              username: (p.username || null) as string | null,
            })
          );

    setTeachersList(normalizedTeachers);

    // Fee KPIs
    let totalFeeCollected = 0;
    let pendingFeeCount = 0;
    ((feeRes.data || []) as Array<Record<string, unknown>>).forEach((f) => {
      const amt = Number(f.amount || 0);
      const status = String(f.status || "").toLowerCase();
      const paid =
        f.paid_amount != null
          ? Number(f.paid_amount)
          : status === "paid"
          ? amt
          : 0;
      totalFeeCollected += paid;
      if (status !== "paid" && status !== "advance" && amt > paid) {
        pendingFeeCount += 1;
      }
    });

    // Salary KPIs
    let totalSalaryPaid = 0;
    let pendingSalaryCount = 0;
    ((salRes.data || []) as Array<Record<string, unknown>>).forEach((s) => {
      const amt = Number(s.amount || 0) + Number(s.bonus || 0) - Number(s.deduction || 0);
      const status = String(s.status || "").toLowerCase();
      const paid =
        s.paid_amount != null
          ? Number(s.paid_amount)
          : status === "paid" || status === "advance"
          ? amt
          : 0;
      totalSalaryPaid += paid;
      if (status !== "paid" && status !== "advance" && amt > paid) {
        pendingSalaryCount += 1;
      }
    });

    setStats({
      totalStudents: students.length,
      totalTeachers: normalizedTeachers.length,
      totalFeeCollected,
      pendingFeeCount,
      totalSalaryPaid,
      pendingSalaryCount,
    });

    if (!annRes.error && annRes.data) {
      setAnnouncements(
        (annRes.data as Array<Record<string, unknown>>).map((a) => ({
          id: String(a.id),
          title: String(a.title || "Notice"),
          body: String(a.body || a.content || ""),
          created_at: String(a.created_at || new Date().toISOString()),
        }))
      );
    }
  }, []);

  // Boot Institution & User Session
  useEffect(() => {
    let active = true;

    async function init() {
      const sb = supabase;
      if (!sb) {
        if (active) setBootLoading(false);
        return;
      }

      try {
        const {
          data: { user },
        } = await sb.auth.getUser();

        if (user?.email && active) {
          setAdminEmail(user.email);
        }

        let instId = "";
        let instName = "ZAMORA School & College";

        if (user) {
          const { data: profile } = await sb
            .from("profiles")
            .select("institution_id")
            .eq("id", user.id)
            .maybeSingle();

          if (profile?.institution_id) {
            instId = String(profile.institution_id);
          }
        }

        if (!instId) {
          const { data: instList } = await sb
            .from("institutions")
            .select("id, name")
            .limit(1);

          if (instList && instList.length > 0) {
            instId = String(instList[0].id);
            if (instList[0].name) instName = String(instList[0].name);
          }
        } else {
          const { data: instRow } = await sb
            .from("institutions")
            .select("name")
            .eq("id", instId)
            .maybeSingle();

          if (instRow?.name) instName = String(instRow.name);
        }

        if (!active) return;
        setActiveInstitutionId(instId);
        setActiveInstitutionName(instName);

        if (instId) {
          await loadDashboardData(instId);
        }
      } catch (err) {
        console.error("Init error:", err);
      } finally {
        if (active) setBootLoading(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [loadDashboardData]);

  // Dual Universal Search (Students + Teachers)
  useEffect(() => {
    const q = searchQuery.trim();
    const sb = supabase;

    if (!q || !activeInstitutionId || !sb) {
      setMatchingStudents([]);
      setMatchingTeachers([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(async () => {
      try {
        const term = q.toLowerCase();

        const stuMatches = studentsList
          .filter((s) =>
            [
              s.full_name,
              s.father_name,
              s.admission_no,
              s.roll_no,
              s.class_name,
              s.username,
              s.phone,
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(term)
          )
          .slice(0, 8);

        const tchMatches = teachersList
          .filter((t) =>
            [
              t.full_name,
              t.father_name,
              t.employee_id,
              t.designation,
              t.subject,
              t.username,
              t.phone,
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(term)
          )
          .slice(0, 8);

        if (!cancelled) {
          setMatchingStudents(stuMatches);
          setMatchingTeachers(tchMatches);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, activeInstitutionId, studentsList, teachersList]);

  async function handleSignOut() {
    const sb = supabase;
    if (!sb) return;
    await sb.auth.signOut();
    window.location.reload();
  }

  async function handlePostAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabase;
    if (!sb || !activeInstitutionId || !newAnnouncement.title.trim()) return;

    await sb.from("announcements").insert({
      institution_id: activeInstitutionId,
      title: newAnnouncement.title.trim(),
      body: newAnnouncement.body.trim(),
    });

    setNewAnnouncement({ title: "", body: "" });
    await loadDashboardData(activeInstitutionId);
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> =
    [
      { id: "overview", label: "Overview", icon: <LayoutDashboard size={17} /> },
      { id: "students", label: "Students & Admissions", icon: <GraduationCap size={17} /> },
      { id: "teachers", label: "Teachers & Faculty", icon: <Briefcase size={17} /> },
      { id: "fees", label: "Student Fee Ledger", icon: <CreditCard size={17} /> },
      { id: "salaries", label: "Teacher Payroll", icon: <Wallet size={17} /> },
      { id: "attendance", label: "Attendance", icon: <CalendarCheck size={17} /> },
      { id: "exams", label: "Exams & Results", icon: <FileSpreadsheet size={17} /> },
      { id: "announcements", label: "Announcements", icon: <Megaphone size={17} /> },
    ];

  const hasSearchResults =
    matchingStudents.length > 0 || matchingTeachers.length > 0;

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexWrap: "wrap",
        background: "#f7f2e7",
        color: "#2b2115",
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside
        style={{
          width: 260,
          flexShrink: 0,
          background: "#231a10",
          color: "#f8f1e3",
          padding: "20px 14px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 20,
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "6px 10px 18px",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
              marginBottom: 14,
            }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                background: "#d9a441",
                color: "#231a10",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Building2 size={20} />
            </div>
            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.14em",
                  color: "#e6be6a",
                }}
              >
                ZAMORA ERP
              </div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                {activeInstitutionName}
              </div>
            </div>
          </div>

          <nav style={{ display: "grid", gap: 4 }}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 11,
                    border: 0,
                    background: isActive ? "#d9a441" : "transparent",
                    color: isActive ? "#231a10" : "#e8decb",
                    fontSize: 13.5,
                    fontWeight: isActive ? 800 : 600,
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div
          style={{
            paddingTop: 14,
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          {adminEmail && (
            <div
              style={{
                fontSize: 11.5,
                color: "#c7b99e",
                marginBottom: 8,
                padding: "0 8px",
                wordBreak: "break-all",
              }}
            >
              Signed in: {adminEmail}
            </div>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              width: "100%",
              padding: "9px 12px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.15)",
              background: "transparent",
              color: "#f8decb",
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main style={{ flex: 1, minWidth: 300, padding: "22px 24px 60px" }}>
        {/* TOP HEADER */}
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 23, fontWeight: 900 }}>
              {navItems.find((n) => n.id === activeTab)?.label || "Overview"}
            </h1>
            <p style={{ margin: "2px 0 0", fontSize: 13, color: "#6d5c46" }}>
              {activeInstitutionName} • Real-Time Academic, Fee &amp; Payroll Command Center
            </p>
          </div>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 13px",
              borderRadius: 12,
              background: "#ffffff",
              border: "1px solid #dfc99f",
              fontSize: 12.5,
              fontWeight: 700,
              color: "#1f6b4e",
            }}
          >
            <ShieldCheck size={16} /> Portal Synced
          </div>
        </header>

        {/* UNIVERSAL STUDENT & TEACHER SEARCH BAR (ALWAYS ACCESSIBLE AT TOP) */}
        <section
          style={{
            background: "#ffffff",
            border: "1.5px solid #dfc99f",
            borderRadius: 18,
            padding: "16px 18px",
            marginBottom: 20,
            boxShadow: "0 8px 24px rgba(43, 33, 21, 0.05)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 10,
            }}
          >
            <span style={{ fontSize: 13.5, fontWeight: 800 }}>
              Instant Student Fee &amp; Teacher Salary Search
            </span>
            <div style={{ display: "flex", gap: 6, fontSize: 11, fontWeight: 800 }}>
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: 999,
                  background: "#f8ecd1",
                  color: "#8f6922",
                }}
              >
                Students ({stats.totalStudents})
              </span>
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: 999,
                  background: "#dff0e7",
                  color: "#1f6b4e",
                }}
              >
                Teachers ({stats.totalTeachers})
              </span>
            </div>
          </div>

          <div style={{ position: "relative" }}>
            <Search
              size={18}
              color="#8f6922"
              style={{
                position: "absolute",
                left: 14,
                top: "50%",
                transform: "translateY(-50%)",
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student or teacher by name, father name, roll/staff ID, phone, or username..."
              style={{
                width: "100%",
                padding: "12px 40px 12px 42px",
                borderRadius: 12,
                border: "1.5px solid #dfc99f",
                background: "#fffdf9",
                fontSize: 14,
                fontWeight: 600,
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            {searching && (
              <Loader2
                size={17}
                className="animate-spin"
                style={{
                  position: "absolute",
                  right: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                }}
              />
            )}
          </div>

          {searchQuery.trim() !== "" && (
            <div style={{ marginTop: 12 }}>
              {!searching && !hasSearchResults ? (
                <div
                  style={{
                    padding: "12px",
                    borderRadius: 10,
                    background: "#faf6ee",
                    fontSize: 13,
                    color: "#6d5c46",
                  }}
                >
                  No matching student or teacher found for &ldquo;
                  <strong>{searchQuery}</strong>&rdquo;.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {matchingStudents.map((stu) => (
                    <div
                      key={`search-stu-${stu.id}`}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "10px 14px",
                        borderRadius: 12,
                        background: "#fffaf0",
                        border: "1px solid #e6d3ad",
                      }}
                    >
                      <div>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: "#f8ecd1",
                            color: "#8f6922",
                            marginRight: 8,
                          }}
                        >
                          STUDENT
                        </span>
                        <strong>{stu.full_name}</strong>
                        <span
                          style={{
                            fontSize: 12,
                            color: "#6d5c46",
                            marginLeft: 8,
                          }}
                        >
                          • Father: {stu.father_name || "—"} • Class:{" "}
                          {stu.class_name || "—"}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedStudentModal(stu)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "7px 12px",
                          borderRadius: 9,
                          border: 0,
                          background: "#8f6922",
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Users size={14} /> Fee &amp; Advance Ledger{" "}
                        <ArrowUpRight size={13} />
                      </button>
                    </div>
                  ))}

                  {matchingTeachers.map((tch) => (
                    <div
                      key={`search-tch-${tch.id}`}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "10px 14px",
                        borderRadius: 12,
                        background: "#f1faf5",
                        border: "1px solid #bfe3cf",
                      }}
                    >
                      <div>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: "#dff0e7",
                            color: "#1f6b4e",
                            marginRight: 8,
                          }}
                        >
                          TEACHER
                        </span>
                        <strong>{tch.full_name}</strong>
                        <span
                          style={{
                            fontSize: 12,
                            color: "#4e6b5d",
                            marginLeft: 8,
                          }}
                        >
                          • {tch.designation || tch.subject || "Faculty"} •
                          Salary: Rs.{" "}
                          {Number(tch.monthly_salary || 0).toLocaleString(
                            "en-PK"
                          )}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedTeacherModal(tch)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "7px 12px",
                          borderRadius: 9,
                          border: 0,
                          background: "#32866a",
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Wallet size={14} /> Salary &amp; Advance{" "}
                        <ArrowUpRight size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* OVERVIEW KPI CARDS & QUICK DIRECTORY */}
        {activeTab === "overview" && (
          <>
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 14,
                marginBottom: 22,
              }}
            >
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e4d6bc",
                  borderRadius: 16,
                  padding: "16px 18px",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "#7d705e" }}>
                  Total Students
                </div>
                <div style={{ fontSize: 25, fontWeight: 900, marginTop: 4 }}>
                  {bootLoading ? "—" : stats.totalStudents.toLocaleString("en-PK")}
                </div>
              </div>

              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #bfe3cf",
                  borderRadius: 16,
                  padding: "16px 18px",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "#276e56" }}>
                  Total Teachers
                </div>
                <div
                  style={{
                    fontSize: 25,
                    fontWeight: 900,
                    color: "#1f6b4e",
                    marginTop: 4,
                  }}
                >
                  {bootLoading ? "—" : stats.totalTeachers.toLocaleString("en-PK")}
                </div>
              </div>

              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e4d6bc",
                  borderRadius: 16,
                  padding: "16px 18px",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "#8f6922" }}>
                  Student Fees Collected
                </div>
                <div
                  style={{
                    fontSize: 23,
                    fontWeight: 900,
                    color: "#8f6922",
                    marginTop: 4,
                  }}
                >
                  Rs. {stats.totalFeeCollected.toLocaleString("en-PK")}
                </div>
              </div>

              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #bfe3cf",
                  borderRadius: 16,
                  padding: "16px 18px",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "#276e56" }}>
                  Teacher Salaries Disbursed
                </div>
                <div
                  style={{
                    fontSize: 23,
                    fontWeight: 900,
                    color: "#1f6b4e",
                    marginTop: 4,
                  }}
                >
                  Rs. {stats.totalSalaryPaid.toLocaleString("en-PK")}
                </div>
              </div>
            </section>

            {/* QUICK ACCESS CARDS FOR ALL STUDENTS & TEACHERS */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                gap: 16,
              }}
            >
              {/* STUDENTS QUICK LIST */}
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e4d6bc",
                  borderRadius: 18,
                  padding: "18px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 12,
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                    Students Directory
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("students")}
                    style={{
                      border: 0,
                      background: "transparent",
                      color: "#8f6922",
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    View All →
                  </button>
                </div>

                {studentsList.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#7d705e" }}>
                    No students enrolled yet.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {studentsList.slice(0, 6).map((stu) => (
                      <div
                        key={stu.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "9px 12px",
                          borderRadius: 11,
                          background: "#fffaf0",
                          border: "1px solid #efe1c6",
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: 13.5 }}>
                            {stu.full_name}
                          </strong>
                          <div style={{ fontSize: 11.5, color: "#7d705e" }}>
                            Class {stu.class_name || "—"} •{" "}
                            {stu.father_name || "—"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedStudentModal(stu)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 8,
                            border: 0,
                            background: "#8f6922",
                            color: "#fff",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Open Ledger
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* TEACHERS QUICK LIST */}
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #bfe3cf",
                  borderRadius: 18,
                  padding: "18px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 12,
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                    Teachers &amp; Payroll Directory
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("teachers")}
                    style={{
                      border: 0,
                      background: "transparent",
                      color: "#1f6b4e",
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    View All →
                  </button>
                </div>

                {teachersList.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#7d705e" }}>
                    No teachers added yet.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {teachersList.slice(0, 6).map((tch) => (
                      <div
                        key={tch.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "9px 12px",
                          borderRadius: 11,
                          background: "#f1faf5",
                          border: "1px solid #cde9da",
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: 13.5 }}>
                            {tch.full_name}
                          </strong>
                          <div style={{ fontSize: 11.5, color: "#4e6b5d" }}>
                            {tch.designation || tch.subject || "Teacher"} • Rs.{" "}
                            {Number(tch.monthly_salary || 0).toLocaleString(
                              "en-PK"
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedTeacherModal(tch)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 8,
                            border: 0,
                            background: "#32866a",
                            color: "#fff",
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Open Salary
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* STUDENTS & FEE LEDGER TAB */}
        {(activeTab === "students" || activeTab === "fees") && (
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e4d6bc",
              borderRadius: 18,
              padding: "20px",
            }}
          >
            <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 800 }}>
              All Enrolled Students ({studentsList.length})
            </h2>
            <div style={{ display: "grid", gap: 8 }}>
              {studentsList.map((stu) => (
                <div
                  key={stu.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "11px 14px",
                    borderRadius: 12,
                    background: "#fffaf0",
                    border: "1px solid #efe1c6",
                  }}
                >
                  <div>
                    <strong>{stu.full_name}</strong>
                    <div style={{ fontSize: 12, color: "#6d5c46" }}>
                      Father: {stu.father_name || "—"} • Class:{" "}
                      {stu.class_name || "—"} • Roll:{" "}
                      {stu.roll_no || stu.admission_no || "—"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentModal(stu)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 9,
                      border: 0,
                      background: "#8f6922",
                      color: "#fff",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Manage Fee &amp; Advance
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TEACHERS & SALARY PAYROLL TAB */}
        {(activeTab === "teachers" || activeTab === "salaries") && (
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #bfe3cf",
              borderRadius: 18,
              padding: "20px",
            }}
          >
            <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 800 }}>
              All Faculty &amp; Teachers ({teachersList.length})
            </h2>
            <div style={{ display: "grid", gap: 8 }}>
              {teachersList.map((tch) => (
                <div
                  key={tch.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "11px 14px",
                    borderRadius: 12,
                    background: "#f1faf5",
                    border: "1px solid #cde9da",
                  }}
                >
                  <div>
                    <strong>{tch.full_name}</strong>
                    <div style={{ fontSize: 12, color: "#4e6b5d" }}>
                      {tch.designation || tch.subject || "Faculty"} • Monthly
                      Salary: Rs.{" "}
                      {Number(tch.monthly_salary || 0).toLocaleString("en-PK")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTeacherModal(tch)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 9,
                      border: 0,
                      background: "#32866a",
                      color: "#fff",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Manage Salary &amp; Advance
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ATTENDANCE & EXAMS INFO TABS */}
        {(activeTab === "attendance" || activeTab === "exams") && (
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e4d6bc",
              borderRadius: 18,
              padding: "22px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <CheckCircle2 size={20} color="#32866a" />
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
                {activeTab === "attendance"
                  ? "Student Attendance & Academic Records"
                  : "Exam Results & Report Cards"}
              </h2>
            </div>
            <p style={{ fontSize: 13.5, color: "#6d5c46", marginTop: 8 }}>
              Select any student below (or search by name at the top) to view
              and print their complete attendance record, exam results, and
              fee statement on a single page.
            </p>
            <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
              {studentsList.map((stu) => (
                <div
                  key={`att-${stu.id}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 14px",
                    borderRadius: 11,
                    background: "#fffaf0",
                    border: "1px solid #efe1c6",
                  }}
                >
                  <div>
                    <strong>{stu.full_name}</strong> — Class{" "}
                    {stu.class_name || "—"}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentModal(stu)}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 8,
                      border: 0,
                      background: "#8f6922",
                      color: "#fff",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Open Full Record
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ANNOUNCEMENTS TAB */}
        {activeTab === "announcements" && (
          <section
            style={{
              background: "#ffffff",
              border: "1px solid #e4d6bc",
              borderRadius: 18,
              padding: "22px",
            }}
          >
            <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>
              Campus Announcements &amp; Notices
            </h2>

            <form
              onSubmit={handlePostAnnouncement}
              style={{
                display: "grid",
                gap: 10,
                marginBottom: 18,
                padding: "14px",
                borderRadius: 12,
                background: "#faf6ee",
                border: "1px solid #e6d7b9",
              }}
            >
              <input
                type="text"
                required
                placeholder="Notice title..."
                value={newAnnouncement.title}
                onChange={(e) =>
                  setNewAnnouncement({
                    ...newAnnouncement,
                    title: e.target.value,
                  })
                }
                style={{
                  padding: "9px 12px",
                  borderRadius: 9,
                  border: "1px solid #dfc99f",
                  fontSize: 13.5,
                }}
              />
              <textarea
                rows={2}
                placeholder="Announcement message for students & teachers..."
                value={newAnnouncement.body}
                onChange={(e) =>
                  setNewAnnouncement({
                    ...newAnnouncement,
                    body: e.target.value,
                  })
                }
                style={{
                  padding: "9px 12px",
                  borderRadius: 9,
                  border: "1px solid #dfc99f",
                  fontSize: 13.5,
                }}
              />
              <button
                type="submit"
                style={{
                  justifySelf: "start",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 15px",
                  borderRadius: 9,
                  border: 0,
                  background: "#8f6922",
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Plus size={15} /> Publish Notice
              </button>
            </form>

            <div style={{ display: "grid", gap: 10 }}>
              {announcements.length === 0 ? (
                <p style={{ fontSize: 13, color: "#7d705e" }}>
                  No announcements published yet.
                </p>
              ) : (
                announcements.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 12,
                      border: "1px solid #e6d7b9",
                      background: "#fffdf9",
                    }}
                  >
                    <strong>{a.title}</strong>
                    <p style={{ margin: "4px 0", fontSize: 13 }}>{a.body}</p>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 11,
                        color: "#7d705e",
                      }}
                    >
                      <Clock size={12} />{" "}
                      {new Date(a.created_at).toLocaleDateString("en-PK")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>

      {/* STUDENT MASTER FEE & ADVANCE MODAL */}
      {selectedStudentModal && (
        <StudentMasterRecordModal
          student={selectedStudentModal}
          institutionId={activeInstitutionId}
          institutionName={activeInstitutionName}
          onClose={() => {
            setSelectedStudentModal(null);
            if (activeInstitutionId) loadDashboardData(activeInstitutionId);
          }}
        />
      )}

      {/* TEACHER MASTER SALARY & ADVANCE MODAL */}
      {selectedTeacherModal && (
        <TeacherMasterSalaryModal
          teacher={selectedTeacherModal}
          institutionId={activeInstitutionId}
          institutionName={activeInstitutionName}
          onClose={() => {
            setSelectedTeacherModal(null);
            if (activeInstitutionId) loadDashboardData(activeInstitutionId);
          }}
        />
      )}
    </div>
  );
}
