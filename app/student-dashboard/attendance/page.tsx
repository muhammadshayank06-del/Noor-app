"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type AttendanceRecord = {
  id: string;
  attendance_date: string;
  status: string;
};

export default function StudentAttendancePage() {
  const router = useRouter();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [month, setMonth] = useState("all");

  async function loadAttendance() {
    setLoading(true);
    setError("");

    try {
      if (!supabase) throw new Error("Database connection unavailable.");

      const { data: { user }, error: authError } =
        await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        throw new Error("Unable to verify your account.");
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
        .single();

      if (studentError || !student) {
        throw new Error("Student record not found.");
      }

      const { data, error: attendanceError } = await supabase
        .from("attendance")
        .select("id, attendance_date, status")
        .eq("student_id", student.id)
        .order("attendance_date", { ascending: false });

      if (attendanceError) throw attendanceError;

      setRecords(data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load attendance."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = records.filter((r) =>
    month === "all" ? true : r.attendance_date.startsWith(month)
  );

  const count = (status: string) =>
    filtered.filter((r) => r.status.toLowerCase() === status).length;

  const present = count("present");
  const absent = count("absent");
  const late = count("late");
  const leave = count("leave");
  const percentage = filtered.length
    ? Math.round((present / filtered.length) * 100)
    : 0;

  const months = Array.from(
    new Set(records.map((r) => r.attendance_date.slice(0, 7)))
  ).sort((a, b) => b.localeCompare(a));

  const card: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e8edf3",
    borderRadius: 16,
    padding: 20,
    boxShadow: "0 4px 16px rgba(15,23,42,.04)",
  };

  const stats = [
    { label: "Attendance", value: `${percentage}%`, color: "#123c35" },
    { label: "Total Days", value: filtered.length, color: "#172554" },
    { label: "Present", value: present, color: "#15803d" },
    { label: "Absent", value: absent, color: "#dc2626" },
    { label: "Late", value: late, color: "#d97706" },
    { label: "Leave", value: leave, color: "#2563eb" },
  ];

  function badge(status: string) {
    const value = status.toLowerCase();

    if (value === "present")
      return { color: "#166534", bg: "#dcfce7", icon: <CheckCircle2 size={15} /> };

    if (value === "absent")
      return { color: "#991b1b", bg: "#fee2e2", icon: <XCircle size={15} /> };

    if (value === "late")
      return { color: "#92400e", bg: "#fef3c7", icon: <Clock size={15} /> };

    if (value === "leave")
      return { color: "#1e40af", bg: "#dbeafe", icon: <CalendarDays size={15} /> };

    return { color: "#475569", bg: "#f1f5f9", icon: <CalendarDays size={15} /> };
  }

  function dateText(value: string) {
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <main style={{ minHeight: "100vh", background: "#f4f7fb", padding: 24, color: "#172554" }}>
      <div style={{ maxWidth: 1150, margin: "0 auto" }}>
        <button
          onClick={() => router.push("/student-dashboard")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            border: 0,
            borderRadius: 10,
            padding: "11px 15px",
            background: "#e8eef8",
            color: "#1e3a8a",
            cursor: "pointer",
            fontWeight: 600,
            marginBottom: 22,
          }}
        >
          <ArrowLeft size={17} /> Back to Dashboard
        </button>

        <section style={{
          background: "linear-gradient(120deg,#123c35,#1d6255)",
          color: "#fff",
          borderRadius: 20,
          padding: 28,
          marginBottom: 24,
        }}>
          <h1 style={{ margin: 0, fontSize: 27 }}>My Attendance</h1>
          <p style={{ color: "#d5eee7", marginBottom: 0 }}>
            View your attendance record and monthly summary.
          </p>
        </section>

        {loading ? (
          <section style={{ ...card, textAlign: "center", padding: 45 }}>
            <RefreshCw size={28} />
            <p>Loading your attendance...</p>
          </section>
        ) : error ? (
          <section style={{ ...card, textAlign: "center", padding: 35 }}>
            <p style={{ color: "#b91c1c" }}>{error}</p>
            <button onClick={loadAttendance} style={{
              background: "#123c35",
              color: "#fff",
              border: 0,
              borderRadius: 9,
              padding: "11px 20px",
              cursor: "pointer",
            }}>
              Try Again
            </button>
          </section>
        ) : (
          <>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))",
              gap: 15,
              marginBottom: 22,
            }}>
              {stats.map((item) => (
                <div key={item.label} style={card}>
                  <p style={{ color: "#64748b", margin: "0 0 10px" }}>
                    {item.label}
                  </p>
                  <h2 style={{ color: item.color, fontSize: 30, margin: 0 }}>
                    {item.value}
                  </h2>
                </div>
              ))}
            </div>

            <section style={card}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 20,
              }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20 }}>Attendance History</h2>
                  <p style={{ color: "#64748b", marginBottom: 0 }}>
                    Your recorded attendance details.
                  </p>
                </div>

                <select
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  style={{
                    padding: 11,
                    border: "1px solid #dbe3ed",
                    borderRadius: 9,
                    background: "#fff",
                    color: "#172554",
                  }}
                >
                  <option value="all">All Months</option>
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {new Date(`${m}-01T00:00:00`).toLocaleDateString("en-PK", {
                        month: "long",
                        year: "numeric",
                      })}
                    </option>
                  ))}
                </select>
              </div>

              {filtered.length === 0 ? (
                <div style={{ textAlign: "center", padding: 40, color: "#64748b" }}>
                  <CalendarDays size={35} />
                  <p>No attendance records found.</p>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{
                    width: "100%",
                    minWidth: 470,
                    borderCollapse: "collapse",
                  }}>
                    <thead>
                      <tr style={{ background: "#f1f5f9" }}>
                        {["#", "Date", "Day", "Status"].map((heading) => (
                          <th key={heading} style={{
                            textAlign: "left",
                            padding: 13,
                            color: "#475569",
                            fontSize: 13,
                            borderBottom: "1px solid #e2e8f0",
                          }}>
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((record, index) => {
                        const style = badge(record.status);
                        return (
                          <tr key={record.id}>
                            <td style={cell}>{index + 1}</td>
                            <td style={cell}>{dateText(record.attendance_date)}</td>
                            <td style={cell}>
                              {new Date(`${record.attendance_date}T00:00:00`).toLocaleDateString("en-PK", {
                                weekday: "long",
                              })}
                            </td>
                            <td style={cell}>
                              <span style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "6px 10px",
                                borderRadius: 20,
                                background: style.bg,
                                color: style.color,
                                fontSize: 12,
                                fontWeight: 700,
                                textTransform: "capitalize",
                              }}>
                                {style.icon} {record.status}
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

            <p style={{
              textAlign: "center",
              color: "#94a3b8",
              fontSize: 12,
              marginTop: 25,
            }}>
              © 2026 ZAMORA · School & College Management
            </p>
          </>
        )}
      </div>

      <style jsx>{`
        @media (max-width: 600px) {
          main {
            padding: 14px !important;
          }
        }
      `}</style>
    </main>
  );
}

const cell: React.CSSProperties = {
  padding: "14px 13px",
  borderBottom: "1px solid #edf1f5",
  fontSize: 14,
  color: "#334155",
};
