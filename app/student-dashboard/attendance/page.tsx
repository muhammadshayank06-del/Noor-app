"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarCheck,
  Loader2,
  RefreshCw,
  GraduationCap,
} from "lucide-react";
import { supabase } from "../../../../lib/supabase";

type AttendanceRecord = {
  id: string;
  attendance_date: string;
  status: string;
};

const statusStyles: Record<string, { label: string; color: string; background: string }> = {
  present: { label: "Present", color: "#16734b", background: "#e1f5e9" },
  absent: { label: "Absent", color: "#c0392b", background: "#fde8e6" },
  late: { label: "Late", color: "#a66a00", background: "#fff2d5" },
  leave: { label: "Leave", color: "#5265a5", background: "#e9edff" },
};

export default function StudentAttendancePage() {
  const router = useRouter();

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("all");

  async function loadAttendance() {
    if (!supabase) {
      setError("Unable to connect to ZAMORA.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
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
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile) {
        throw new Error("Your account profile could not be verified.");
      }

      if (profile.role !== "student") {
        if (profile.role === "admin" || profile.role === "platform_owner") {
          router.replace("/");
        } else if (profile.role === "teacher") {
          router.replace("/teacher-dashboard");
        } else {
          await supabase.auth.signOut();
          router.replace("/login");
        }
        return;
      }

      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (studentError || !student) {
        throw new Error("Your student record could not be found.");
      }

      const { data, error: attendanceError } = await supabase
        .from("attendance")
        .select("id, attendance_date, status")
        .eq("student_id", student.id)
        .order("attendance_date", { ascending: false });

      if (attendanceError) {
        throw new Error("Unable to retrieve your attendance records.");
      }

      setRecords(data || []);
    } catch (err) {
      console.error("Student attendance error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading attendance."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAttendance();
  }, []);

  const months = useMemo(() => {
    const uniqueMonths = Array.from(
      new Set(records.map((record) => record.attendance_date.slice(0, 7)))
    );

    return uniqueMonths.sort((a, b) => b.localeCompare(a));
  }, [records]);

  const filteredRecords = useMemo(() => {
    if (selectedMonth === "all") return records;

    return records.filter(
      (record) => record.attendance_date.slice(0, 7) === selectedMonth
    );
  }, [records, selectedMonth]);

  const present = filteredRecords.filter((r) => r.status === "present").length;
  const absent = filteredRecords.filter((r) => r.status === "absent").length;
  const late = filteredRecords.filter((r) => r.status === "late").length;
  const leave = filteredRecords.filter((r) => r.status === "leave").length;
  const total = filteredRecords.length;

  const percentage =
    total > 0 ? Math.round((present / total) * 100) : 0;

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function formatMonth(month: string) {
    return new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
    });
  }

  async function handleLogout() {
    if (!supabase) return;
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  if (loading) {
    return (
      <main style={styles.center}>
        <Loader2 size={38} className="attendance-spin" />
        <p>Loading your attendance...</p>
        <style>{`
          .attendance-spin {
            animation: attendance-spin 1s linear infinite;
          }
          @keyframes attendance-spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <button
          style={styles.backButton}
          onClick={() => router.push("/student-dashboard")}
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </button>

        <div style={styles.brand}>
          <GraduationCap size={25} />
          <strong>ZAMORA</strong>
        </div>
      </header>

      <section style={styles.hero}>
        <div>
          <span style={styles.eyebrow}>STUDENT WORKSPACE</span>
          <h1>My Attendance</h1>
          <p>Track your attendance and academic presence.</p>
        </div>

        <div style={styles.heroIcon}>
          <CalendarCheck size={43} />
        </div>
      </section>

      {error ? (
        <section style={styles.errorBox}>
          <h3>Unable to load attendance</h3>
          <p>{error}</p>
          <button style={styles.primaryButton} onClick={loadAttendance}>
            <RefreshCw size={16} />
            Try Again
          </button>
        </section>
      ) : (
        <>
          <section style={styles.filterRow}>
            <div style={styles.filterLabel}>
              <CalendarDays size={19} />
              <strong>Attendance Period</strong>
            </div>

            <select
              style={styles.select}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              <option value="all">All Months</option>
              {months.map((month) => (
                <option key={month} value={month}>
                  {formatMonth(month)}
                </option>
              ))}
            </select>
          </section>

          <section style={styles.statsGrid}>
            <StatCard
              title="Total Days"
              value={total}
              icon={<CalendarDays size={23} />}
              color="#315e9b"
              background="#e8f0ff"
            />

            <StatCard
              title="Present"
              value={present}
              icon={<CheckCircle2 size={23} />}
              color="#16734b"
              background="#e1f5e9"
            />

            <StatCard
              title="Absent"
              value={absent}
              icon={<XCircle size={23} />}
              color="#c0392b"
              background="#fde8e6"
            />

            <StatCard
              title="Late"
              value={late}
              icon={<Clock size={23} />}
              color="#a66a00"
              background="#fff2d5"
            />
          </section>

          <section style={styles.summaryCard}>
            <div>
              <span style={styles.summaryLabel}>Attendance Percentage</span>
              <h2>{percentage}%</h2>
              <p>
                {total === 0
                  ? "No attendance records available."
                  : `${present} present out of ${total} recorded days.`}
              </p>
            </div>

            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressFill,
                  width: `${percentage}%`,
                }}
              />
            </div>
          </section>

          <section style={styles.historyCard}>
            <div style={styles.historyHeading}>
              <div>
                <h2>Attendance History</h2>
                <p>Your daily attendance records</p>
              </div>

              <span style={styles.recordCount}>
                {filteredRecords.length} Records
              </span>
            </div>

            {filteredRecords.length === 0 ? (
              <div style={styles.empty}>
                <CalendarDays size={38} />
                <h3>No Attendance Records</h3>
                <p>Your attendance history will appear here.</p>
              </div>
            ) : (
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Day</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredRecords.map((record) => {
                      const status =
                        statusStyles[record.status.toLowerCase()] || {
                          label: record.status,
                          color: "#52616b",
                          background: "#edf1f3",
                        };

                      const day = new Date(
                        `${record.attendance_date}T00:00:00`
                      ).toLocaleDateString("en-US", {
                        weekday: "long",
                      });

                      return (
                        <tr key={record.id}>
                          <td>{formatDate(record.attendance_date)}</td>
                          <td>{day}</td>
                          <td>
                            <span
                              style={{
                                ...styles.statusBadge,
                                color: status.color,
                                background: status.background,
                              }}
                            >
                              {status.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section style={styles.extraSummary}>
            <div>
              <span>Leave Days</span>
              <strong>{leave}</strong>
            </div>
            <div>
              <span>Recorded Days</span>
              <strong>{total}</strong>
            </div>
          </section>
        </>
      )}

      <footer style={styles.footer}>
        <strong>LEARN • GROW • SUCCEED</strong>
        <p>© 2026 ZAMORA · School & College Management</p>
      </footer>
    </main>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
  background,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  background: string;
}) {
  return (
    <div style={styles.statCard}>
      <div
        style={{
          ...styles.statIcon,
          color,
          background,
        }}
      >
        {icon}
      </div>
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: "24px",
    background: "#f4f8f6",
    color: "#173c34",
    fontFamily: "Arial, sans-serif",
    boxSizing: "border-box",
  },
  center: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "12px",
    background: "#f4f8f6",
    color: "#123c35",
  },
  header: {
    maxWidth: "1200px",
    margin: "0 auto 30px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    flexWrap: "wrap",
  },
  backButton: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    border: "1px solid #dce9e1",
    background: "#fff",
    color: "#123c35",
    padding: "11px 15px",
    borderRadius: "10px",
    fontWeight: 700,
    cursor: "pointer",
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    color: "#123c35",
    letterSpacing: "2px",
    fontSize: "19px",
  },
  hero: {
    maxWidth: "1200px",
    margin: "0 auto 25px",
    padding: "32px",
    borderRadius: "22px",
    background: "linear-gradient(120deg, #123c35, #286b59)",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "20px",
  },
  eyebrow: {
    fontSize: "11px",
    letterSpacing: "2px",
    color: "#c6e8d8",
    fontWeight: 700,
  },
  heroIcon: {
    width: "75px",
    height: "75px",
    borderRadius: "50%",
    background: "rgba(255,255,255,0.13)",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
  },
  filterRow: {
    maxWidth: "1200px",
    margin: "0 auto 22px",
    padding: "16px 20px",
    borderRadius: "14px",
    background: "#fff",
    border: "1px solid #e7eee9",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    flexWrap: "wrap",
  },
  filterLabel: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
  },
  select: {
    padding: "11px 14px",
    border: "1px solid #dce9e1",
    borderRadius: "9px",
    background: "#fff",
    color: "#173c34",
    minWidth: "155px",
  },
  statsGrid: {
    maxWidth: "1200px",
    margin: "0 auto 22px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "15px",
  },
  statCard: {
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "17px",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "9px",
  },
  statIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "13px",
    display: "grid",
    placeItems: "center",
  },
  summaryCard: {
    maxWidth: "1200px",
    margin: "0 auto 22px",
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "17px",
    padding: "23px",
  },
  summaryLabel: {
    color: "#71867c",
    fontSize: "13px",
  },
  progressTrack: {
    height: "12px",
    borderRadius: "20px",
    background: "#e8eee9",
    overflow: "hidden",
    marginTop: "18px",
  },
  progressFill: {
    height: "100%",
    borderRadius: "20px",
    background: "linear-gradient(90deg, #286b59, #62b78b)",
    transition: "width 0.3s ease",
  },
  historyCard: {
    maxWidth: "1200px",
    margin: "0 auto 22px",
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "17px",
    padding: "23px",
  },
  historyHeading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    flexWrap: "wrap",
    marginBottom: "20px",
  },
  recordCount: {
    background: "#e4f3eb",
    color: "#16734b",
    padding: "7px 12px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: 700,
  },
  tableWrapper: {
    width: "100%",
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "left",
    minWidth: "400px",
  },
  statusBadge: {
    display: "inline-block",
    padding: "7px 12px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: 700,
  },
  empty: {
    textAlign: "center",
    padding: "45px 15px",
    color: "#82958d",
  },
  extraSummary: {
    maxWidth: "1200px",
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "15px",
  },
  errorBox: {
    maxWidth: "1200px",
    margin: "0 auto",
    background: "#fff",
    border: "1px solid #f1d2ce",
    borderRadius: "17px",
    padding: "25px",
    color: "#a83227",
  },
  primaryButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    background: "#123c35",
    color: "#fff",
    border: 0,
    borderRadius: "9px",
    padding: "11px 16px",
    cursor: "pointer",
  },
  footer: {
    maxWidth: "1200px",
    margin: "45px auto 0",
    textAlign: "center",
    color: "#78918a",
    fontSize: "12px",
  },
};
