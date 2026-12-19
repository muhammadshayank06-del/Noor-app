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

const tableCell = {
  padding: "14px 13px",
  borderBottom: "1px solid #edf1f5",
  fontSize: "14px",
  color: "#334155",
} as const;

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
            marginBottom: "24
