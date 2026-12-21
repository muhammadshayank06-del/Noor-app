"use client";

import { useEffect, useState } from "react";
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
} from "lucide-react";
import StudentMasterRecordModal, {
  MasterStudentProfile,
} from "./components/StudentMasterRecordModal";
import TeacherMasterSalaryModal, {
  MasterTeacherProfile,
} from "./components/TeacherMasterSalaryModal";

export default function ZamoraAdminDashboard() {
  const [activeInstitutionId, setActiveInstitutionId] = useState<string>("");
  const [activeInstitutionName, setActiveInstitutionName] = useState<string>(
    "ZAMORA School & College"
  );
  const [bootLoading, setBootLoading] = useState<boolean>(true);

  // Dashboard Stats
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalTeachers: 0,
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

  // Selected Modals
  const [selectedStudentModal, setSelectedStudentModal] =
    useState<MasterStudentProfile | null>(null);
  const [selectedTeacherModal, setSelectedTeacherModal] =
    useState<MasterTeacherProfile | null>(null);

  // Load Active Institution & Counts on Startup
  useEffect(() => {
    let active = true;

    async function initDashboard() {
      const sb = supabase;
      if (!sb) {
        if (active) setBootLoading(false);
        return;
      }

      try {
        const {
          data: { user },
        } = await sb.auth.getUser();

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

        // Fallback to first institution if no user session or profile institution_id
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
          const [stuCountRes, tchCountRes] = await Promise.all([
            sb
              .from("students")
              .select("id", { count: "exact", head: true })
              .eq("institution_id", instId),
            sb
              .from("teachers")
              .select("id", { count: "exact", head: true })
              .eq("institution_id", instId),
          ]);

          if (!active) return;
          setStats({
            totalStudents: stuCountRes.count ?? 0,
            totalTeachers: tchCountRes.count ?? 0,
          });
        }
      } catch (err) {
        console.error("Dashboard initialization error:", err);
      } finally {
        if (active) setBootLoading(false);
      }
    }

    initDashboard();
    return () => {
      active = false;
    };
  }, []);

  // Dual Student + Teacher Universal Search (Schema-Safe)
  useEffect(() => {
    const q = searchQuery.trim();
    const sb = supabase;

    if (!q || !activeInstitutionId || !sb) {
      setMatchingStudents([]);
      setMatchingTeachers([]);
      setSearching(false);
      return;
    }

    let isCancelled = false;
    setSearching(true);

    const timer = setTimeout(async () => {
      try {
        const [studentRes, teachersRes, teacherProfilesRes] = await Promise.all([
          sb
            .from("students")
            .select("*")
            .eq("institution_id", activeInstitutionId)
            .or(
              `full_name.ilike.%${q}%,father_name.ilike.%${q}%,admission_no.ilike.%${q}%,roll_no.ilike.%${q}%,username.ilike.%${q}%,phone.ilike.%${q}%`
            )
            .limit(8),

          sb
            .from("teachers")
            .select("*")
            .eq("institution_id", activeInstitutionId)
            .limit(200),

          sb
            .from("profiles")
            .select("*")
            .eq("institution_id", activeInstitutionId)
            .in("role", ["teacher", "Teacher", "staff", "Staff"])
            .limit(200),
        ]);

        if (isCancelled) return;

        setMatchingStudents(
          (studentRes.data as MasterStudentProfile[]) || []
        );

        const term = q.toLowerCase();
        const profileMap = new Map<string, Record<string, unknown>>();
        (teacherProfilesRes.data || []).forEach((p: Record<string, unknown>) => {
          if (p.id) profileMap.set(String(p.id), p);
        });

        const rawTeachers = (teachersRes.data || []) as Array<
          Record<string, unknown>
        >;

        const combinedSource: MasterTeacherProfile[] =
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
            : (
                (teacherProfilesRes.data || []) as Array<
                  Record<string, unknown>
                >
              ).map((p) => ({
                id: String(p.id),
                profile_id: String(p.id),
                full_name: String(p.full_name || p.name || "Teacher"),
                father_name: (p.father_name || null) as string | null,
                designation: (p.designation || "Faculty") as string | null,
                subject: (p.subject || null) as string | null,
                monthly_salary: Number(p.monthly_salary ?? p.salary ?? 0),
                phone: (p.phone || null) as string | null,
                username: (p.username || null) as string | null,
              }));

        const filteredTeachers = combinedSource
          .filter((t) => {
            const searchableText = [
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
              .toLowerCase();

            return searchableText.includes(term);
          })
          .slice(0, 8);

        setMatchingTeachers(filteredTeachers);
      } catch (err) {
        console.error("Dashboard search error:", err);
      } finally {
        if (!isCancelled) setSearching(false);
      }
    }, 200);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, activeInstitutionId]);

  const hasResults =
    matchingStudents.length > 0 || matchingTeachers.length > 0;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #fbf8f1 0%, #f5efe2 100%)",
        color: "#2b2115",
        padding: "24px 16px 60px",
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
        {/* HEADER BAR */}
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
            background: "#ffffff",
            border: "1px solid #e4d6bc",
            borderRadius: 20,
            padding: "18px 22px",
            boxShadow: "0 10px 30px rgba(43, 33, 21, 0.05)",
            marginBottom: 20,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                background: "#2b2115",
                color: "#f4d58d",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Building2 size={24} />
            </div>
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: "#8f6922",
                }}
              >
                ZAMORA ADMIN COMMAND CENTER
              </div>
              <h1
                style={{
                  margin: "2px 0 0",
                  fontSize: 22,
                  fontWeight: 900,
                  color: "#2b2115",
                }}
              >
                {activeInstitutionName}
              </h1>
            </div>
          </div>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 13px",
              borderRadius: 12,
              background: "#f1faf5",
              border: "1px solid #bfe3cf",
              color: "#1f6b4e",
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            <ShieldCheck size={16} /> Student Fees &amp; Teacher Payroll Live
          </div>
        </header>

        {/* OVERVIEW KPI CARDS */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e4d6bc",
              borderRadius: 18,
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#7d705e" }}>
                Enrolled Students
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 900,
                  color: "#2b2115",
                  marginTop: 4,
                }}
              >
                {bootLoading ? "—" : stats.totalStudents.toLocaleString("en-PK")}
              </div>
            </div>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "#f8ecd1",
                color: "#8f6922",
                display: "grid",
                placeItems: "center",
              }}
            >
              <GraduationCap size={22} />
            </div>
          </div>

          <div
            style={{
              background: "#ffffff",
              border: "1px solid #bfe3cf",
              borderRadius: 18,
              padding: "16px 20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#276e56" }}>
                Faculty &amp; Teachers
              </div>
              <div
                style={{
                  fontSize: 26,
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
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "#dff0e7",
                color: "#1f6b4e",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Briefcase size={22} />
            </div>
          </div>
        </section>

        {/* UNIVERSAL STUDENT & TEACHER SEARCH CARD */}
        <section
          style={{
            background: "#ffffff",
            border: "1.5px solid #dfc99f",
            borderRadius: 22,
            padding: "22px",
            boxShadow: "0 14px 36px rgba(43, 33, 21, 0.06)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 14,
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 18,
                  fontWeight: 900,
                  color: "#2b2115",
                }}
              >
                Quick Student Fee &amp; Teacher Salary Search
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: 13, color: "#6d5c46" }}>
                Search any <strong>Student</strong> (fees &amp; advance credit) or{" "}
                <strong>Teacher</strong> (salary received, remaining payable &amp; next-month advance)
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: 8,
                fontSize: 11.5,
                fontWeight: 800,
              }}
            >
              <span
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "#f8ecd1",
                  color: "#8f6922",
                }}
              >
                Students
              </span>
              <span
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "#dff0e7",
                  color: "#1f6b4e",
                }}
              >
                Teachers
              </span>
            </div>
          </div>

          {/* SEARCH INPUT */}
          <div style={{ position: "relative" }}>
            <Search
              size={19}
              color="#8f6922"
              style={{
                position: "absolute",
                left: 15,
                top: "50%",
                transform: "translateY(-50%)",
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type student or teacher name, father name, roll/staff ID, phone, or username..."
              style={{
                width: "100%",
                padding: "14px 42px 14px 44px",
                borderRadius: 14,
                border: "2px solid #dfc99f",
                background: "#fffdf9",
                fontSize: 14.5,
                fontWeight: 600,
                color: "#2b2115",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            {searching && (
              <Loader2
                size={18}
                color="#8f6922"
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

          {/* SEARCH RESULTS LIST */}
          {searchQuery.trim() !== "" && (
            <div style={{ marginTop: 16 }}>
              {!searching && !hasResults ? (
                <div
                  style={{
                    padding: "16px",
                    borderRadius: 12,
                    background: "#faf6ee",
                    border: "1px dashed #dfc99f",
                    fontSize: 13.5,
                    color: "#6d5c46",
                    textAlign: "center",
                  }}
                >
                  No student or teacher matched &ldquo;
                  <strong>{searchQuery}</strong>&rdquo;. Try searching by
                  first name, father name, ID, or phone number.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {/* MATCHING STUDENTS */}
                  {matchingStudents.map((stu) => (
                    <div
                      key={`stu-${stu.id}`}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "12px 14px",
                        borderRadius: 14,
                        background: "#fffaf0",
                        border: "1px solid #e6d3ad",
                      }}
                    >
                      <div>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            textTransform: "uppercase",
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "#f8ecd1",
                            color: "#8f6922",
                            marginRight: 8,
                          }}
                        >
                          STUDENT
                        </span>
                        <strong style={{ fontSize: 14.5, color: "#2b2115" }}>
                          {stu.full_name}
                        </strong>
                        <div
                          style={{
                            fontSize: 12,
                            color: "#6d5c46",
                            marginTop: 2,
                          }}
                        >
                          Father: {stu.father_name || "—"} • Class:{" "}
                          {stu.class_name || "—"} • Roll/Adm:{" "}
                          {stu.roll_no || stu.admission_no || "—"}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedStudentModal(stu)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: 0,
                          background: "#8f6922",
                          color: "#ffffff",
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Users size={14} /> Open Fee Ledger{" "}
                        <ArrowUpRight size={14} />
                      </button>
                    </div>
                  ))}

                  {/* MATCHING TEACHERS */}
                  {matchingTeachers.map((tch) => (
                    <div
                      key={`tch-${tch.id}`}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "12px 14px",
                        borderRadius: 14,
                        background: "#f1faf5",
                        border: "1px solid #bfe3cf",
                      }}
                    >
                      <div>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            textTransform: "uppercase",
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "#dff0e7",
                            color: "#1f6b4e",
                            marginRight: 8,
                          }}
                        >
                          TEACHER
                        </span>
                        <strong style={{ fontSize: 14.5, color: "#1b3d2f" }}>
                          {tch.full_name}
                        </strong>
                        <div
                          style={{
                            fontSize: 12,
                            color: "#4e6b5d",
                            marginTop: 2,
                          }}
                        >
                          {tch.designation || tch.subject || "Faculty"} •
                          Monthly Salary: Rs.{" "}
                          {Number(tch.monthly_salary || 0).toLocaleString(
                            "en-PK"
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedTeacherModal(tch)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: 0,
                          background: "#32866a",
                          color: "#ffffff",
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <Wallet size={14} /> Open Salary &amp; Advance{" "}
                        <ArrowUpRight size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* STUDENT MASTER FEE & ADVANCE MODAL */}
      {selectedStudentModal && (
        <StudentMasterRecordModal
          student={selectedStudentModal}
          institutionId={activeInstitutionId}
          institutionName={activeInstitutionName}
          onClose={() => setSelectedStudentModal(null)}
        />
      )}

      {/* TEACHER MASTER SALARY & ADVANCE MODAL */}
      {selectedTeacherModal && (
        <TeacherMasterSalaryModal
          teacher={selectedTeacherModal}
          institutionId={activeInstitutionId}
          institutionName={activeInstitutionName}
          onClose={() => setSelectedTeacherModal(null)}
        />
      )}
    </main>
  );
}
