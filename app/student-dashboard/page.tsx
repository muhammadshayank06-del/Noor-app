```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  BookOpen,
  CalendarCheck,
  Wallet,
  ClipboardList,
  Bell,
  LogOut,
  User,
  Loader2,
  Clock,
  ArrowRight,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type StudentData = {
  full_name: string;
  admission_no: string;
  class_id: string | null;
};

type ClassData = {
  name: string;
  section: string | null;
};

export default function StudentDashboard() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<StudentData | null>(null);
  const [classInfo, setClassInfo] = useState<ClassData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadStudentDashboard() {
      if (!supabase) {
        router.replace("/login");
        return;
      }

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
          if (active) {
            setError("Your account profile could not be found.");
          }
          return;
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

        const { data: studentData, error: studentError } = await supabase
          .from("students")
          .select("full_name, admission_no, class_id")
          .eq("profile_id", user.id)
          .maybeSingle();

        if (studentError || !studentData) {
          if (active) {
            setError(
              "Your student record could not be found. Please contact your ZAMORA administrator."
            );
          }
          return;
        }

        if (!active) return;

        setStudent(studentData);

        if (studentData.class_id) {
          const { data: classData } = await supabase
            .from("classes")
            .select("name, section")
            .eq("id", studentData.class_id)
            .maybeSingle();

          if (active && classData) {
            setClassInfo(classData);
          }
        }
      } catch (err) {
        console.error("Student dashboard error:", err);

        if (active) {
          setError("Unable to load your dashboard. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadStudentDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    if (!supabase) return;

    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  if (loading) {
    return (
      <main style={styles.loading}>
        <Loader2 size={35} />
        <p>Loading your ZAMORA dashboard...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main style={styles.loading}>
        <div style={styles.errorBox}>
          <h2>Unable to open dashboard</h2>
          <p>{error}</p>
          <button style={styles.button} onClick={handleLogout}>
            Return to Login
          </button>
        </div>
      </main>
    );
  }

  if (!student) return null;

  const studentName = student.full_name || "Student";

  const modules = [
    {
      label: "My Attendance",
      icon: CalendarCheck,
      color: "#dff5eb",
      href: "/student-dashboard/attendance",
    },
    {
      label: "My Fees",
      icon: Wallet,
      color: "#fff0d8",
      href: "/student-dashboard/fees",
    },
    {
      label: "Exam Results",
      icon: ClipboardList,
      color: "#e8eaff",
      href: null,
    },
    {
      label: "Homework",
      icon: BookOpen,
      color: "#fce7ef",
      href: null,
    },
    {
      label: "Announcements",
      icon: Bell,
      color: "#e4f2ff",
      href: null,
    },
    {
      label: "My Timetable",
      icon: Clock,
      color: "#f1eaff",
      href: null,
    },
  ];

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div style={styles.brand}>
          <div style={styles.logo}>
            <GraduationCap size={27} />
          </div>

          <div>
            <h2 style={styles.brandName}>ZAMORA</h2>
            <small style={styles.tagline}>LEARN • GROW • SUCCEED</small>
          </div>
        </div>

        <button style={styles.logout} onClick={handleLogout}>
          <LogOut size={17} />
          Logout
        </button>
      </header>

      <section style={styles.welcome}>
        <div>
          <span style={styles.eyebrow}>STUDENT WORKSPACE</span>
          <h1>Welcome, {studentName}!</h1>
          <p>Your learning journey starts here.</p>
        </div>

        <div style={styles.welcomeIcon}>
          <GraduationCap size={48} />
        </div>
      </section>

      <section style={styles.profileCard}>
        <div style={styles.profileIcon}>
          <User size={28} />
        </div>

        <div style={{ flex: 1 }}>
          <h2>{studentName}</h2>
          <p>Student Account</p>
        </div>

        <div style={styles.profileDetails}>
          <div>
            <small>Admission Number</small>
            <strong>{student.admission_no || "Not assigned"}</strong>
          </div>

          <div>
            <small>Class</small>
            <strong>
              {classInfo
                ? `${classInfo.name}${
                    classInfo.section ? ` - ${classInfo.section}` : ""
                  }`
                : "Not assigned"}
            </strong>
          </div>
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeading}>
          <h2>My Learning Modules</h2>
          <p>Access your academic information.</p>
        </div>

        <div style={styles.grid}>
          {modules.map((module) => {
            const Icon = module.icon;
            const isAvailable = Boolean(module.href);

            return (
              <button
                key={module.label}
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  if (module.href) {
                    router.push(module.href);
                  }
                }}
                style={{
                  ...styles.moduleCard,
                  cursor: isAvailable ? "pointer" : "default",
                  textAlign: "left",
                  fontFamily: "Arial, sans-serif",
                  width: "100%",
                  opacity: 1,
                  border: isAvailable
                    ? "1px solid #a9d9c4"
                    : "1px solid #e7eee9",
                }}
              >
                <div
                  style={{
                    ...styles.moduleIcon,
                    background: module.color,
                  }}
                >
                  <Icon size={25} color="#123c35" />
                </div>

                <h
