"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  ClipboardCheck,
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
  const [selectedMonth, setSelectedMonth] = useState("all");

  async function loadAttendance() {
    setLoading(true);
    setError("");

    try {
      if (!supabase) {
        throw new Error("Unable to connect to the database.");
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
        throw new Error("Your student record could not be found.");
      }

      const { data: attendance, error: attendanceError } = await supabase
        .from("attendance")
        .select("id, attendance_date, status")
        .eq("student_id", student.id)
        .order("attendance_date", { ascending: false });

      if (attendanceError) {
        throw new Error(attendanceError.message);
      }

      setRecords(attendance || []);
    } catch (err) {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const months = Array.from(
    new Set(records.map((record) => record.attendance_date.slice(0, 7)))
  ).sort((a, b) => b.localeCompare(a));

  const filteredRecords =
    selectedMonth === "all"
      ? records
      : records.filter((record) =>
          record.attendance_date.startsWith(selectedMonth)
        );

  const total = filteredRecords.length;
  const present = filteredRecords.filter(
    (record) => record.status.toLowerCase() === "present"
  ).length;
  const absent = filteredRecords.filter(
    (record) => record.status.toLowerCase() === "absent"
  ).length;
  const late = filteredRecords.filter(
    (record) => record.status.toLowerCase() === "late"
  ).length;
  const leave = filteredRecords.filter(
    (record) => record.status.toLowerCase() === "leave"
  ).length;

  const percentage =
    total > 0 ? Math.round((present / total) * 100) : 0;

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function formatMonth(month: string) {
    return new Date(`${month}-01T00:00:00`).toLocaleDateString("en-PK", {
      month: "long",
      year: "numeric",
    });
  }

  function statusStyle(status: string) {
    switch (status.toLowerCase()) {
      case "present":
        return {
          background: "#dcfce7",
          color: "#166534",
          icon: <CheckCircle2 size={15} />,
        };
      case "absent":
        return {
          background: "#fee2e2",
          color: "#991b1b",
          icon: <XCircle size={15} />,
        };
      case "late":
        return {
          background: "#fef3c7",
          color: "#92400e",
          icon: <Clock size={15} />,
        };
      case "leave":
        return {
          background: "#dbeafe",
          color: "#1e40af",
          icon: <CalendarDays size={15} />,
        };
      default:
        return {
          background: "#f1f5f9",
          color: "#475569",
          icon: <ClipboardCheck size={15} />,
        };
    }
  }

  const cardStyle = {
    background: "#ffffff",
    border: "1px solid #e8edf3",
    borderRadius: "16px",
    padding: "20px",
    boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
  } as const;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f4f7fb",
        padding: "24px",
        color: "#172554",
      }}
    >
      <div style={{ maxWidth: "1150px", margin: "0 auto" }}>
        <button
          onClick={() => router.push("/student-dashboard")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            border: "none",
            background: "#e8eef8",
            color: "#1e3a8a",
            borderRadius: "10px",
            padding: "10px 15px",
            cursor: "pointer",
            fontWeight: 600,
            marginBottom: "22px",
          }}
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </button>

        <section
          style={{
            background: "linear-gradient(120deg, #123c35, #1d6255)",
            color: "#ffffff",
            borderRadius: "20px",
            padding: "28px",
            marginBottom: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <CalendarDays size={30} />
            <div>
              <h1 style={{ margin: 0, fontSize: "27px" }}>
                My Attendance
              </h1>
              <p style={{ margin: "6px 0 0", color: "#d5eee7" }}>
                View your attendance record and monthly summary.
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <div style={{ ...cardStyle, textAlign: "center", padding: "50px" }}>
            <RefreshCw
              size={28}
              style={{ animation: "spin 1s linear infinite" }}
            />
            <p>Loading your attendance...</p>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        ) : error ? (
          <div style={{ ...cardStyle, textAlign: "center", padding: "35px" }}>
            <p style={{ color: "#b91c1c" }}>{error}</p>
            <button
              onClick={loadAttendance}
              style={{
                border: "none",
                borderRadius: "9px",
                padding: "11px 18px",
                background: "#123c35",
                color: "#ffffff",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: "15px",
                marginBottom: "22px",
              }}
            >
              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: "0 0 10px" }}>
                  Attendance
                </p>
                <h2 style={{ margin: 0, fontSize: "30px", color: "#123c35" }}>
                  {percentage}%
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: "0 0 10px" }}>
                  Total Days
                </p>
                <h2 style={{ margin: 0, fontSize: "30px" }}>{total}</h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: "0 0 10px" }}>
                  Present
                </p>
                <h2 style={{ margin: 0, fontSize: "30px", color: "#15803d" }}>
                  {present}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: "0 0 10px" }}>
                  Absent
                </p>
                <h2 style={{ margin: 0, fontSize: "30px", color: "#dc2626" }}>
                  {absent}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: "0 0 10px" }}>
                  Late
                </p>
                <h2 style={{ margin: 0, fontSize: "30px", color: "#d97706" }}>
                  {late}
                </h2>
              </div>

              <div style={cardStyle}>
                <p style={{ color: "#64748b", margin: "0 0 10px" }}>
                  Leave
                </p>
                <h2 style={{ margin: 0, fontSize: "30px", color: "#2563eb" }}>
                  {leave}
                </h2>
              </div>
            </div>

            <section style={cardStyle}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "14px",
                  marginBottom: "20px",
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: "20px" }}>
                    Attendance History
                  </h2>
                  <p style={{ color: "#64748b", margin: "6px 0 0" }}>
                    Your recorded attendance details.
                  </p>
                </div>

                <select
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  style={{
                    padding: "11px 13px",
                    border: "1px solid #dbe3ed",
                    borderRadius: "9px",
                    background: "#ffffff",
                    color: "#172554",
                    minWidth: "170px",
                  }}
                >
                  <option value="all">All Months</option>
                  {months.map((month) => (
                    <option key={month} value={month}>
                      {formatMonth(month)}
                    </option>
                  ))}
                </select>
              </div>

              {filteredRecords.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "45px 15px",
                    color: "#64748b",
                  }}
                >
                  <CalendarDays
                    size={35}
                    style={{ marginBottom: "10px", opacity: 0.6 }}
                  />
                  <p style={{ margin: 0 }}>No attendance records found.</p>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      minWidth: "480px",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f1f5f9" }}>
                        {["#", "Date", "Day", "Status"].map((heading) => (
                          <th
                            key={heading}
                            style={{
                              padding: "13px",
                              textAlign: "left",
                              fontSize: "13px",
                              color: "#475569",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRecords.map((record, index) => {
                        const badge = statusStyle(record.status);

                        return (
                          <tr key={record.id}>
                            <td style={tableCell}>{index + 1}</td>
                            <td style={tableCell}>
                              {formatDate(record.attendance_date)}
                            </td>
                            <td style={tableCell}>
                              {new Date(
                                `${record.attendance_date}T00:00:00`
                              ).toLocaleDateString("en-PK", {
                                weekday: "long",
                              })}
                            </td>
                            <td style={tableCell}>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  padding: "6px 10px",
                                  borderRadius: "20px",
                                  background: badge.background,
                                  color: badge.color,
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  textTransform: "capitalize",
                                }}
                              >
                                {badge.icon}
                                {record.status}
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

            <p
              style={{
                textAlign: "center",
                color: "#94a3b8",
                fontSize: "12px",
                marginTop: "25px
