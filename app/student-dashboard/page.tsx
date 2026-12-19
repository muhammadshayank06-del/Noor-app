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
    { label: "My Attendance", icon: CalendarCheck, color: "#dff5eb" },
    { label: "My Fees", icon: Wallet, color: "#fff0d8" },
    { label: "Exam Results", icon: ClipboardList, color: "#e8eaff" },
    { label: "Homework", icon: BookOpen, color: "#fce7ef" },
    { label: "Announcements", icon: Bell, color: "#e4f2ff" },
    { label: "My Timetable", icon: Clock, color: "#f1eaff" },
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
            const isAvailable = module.label === "My Attendance";

            return (
              <button
                key={module.label}
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  if (isAvailable) {
                    router.push("/student-dashboard/attendance");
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

                <h3>{module.label}</h3>

                {isAvailable ? (
                  <span style={styles.openModule}>
                    Open Module <ArrowRight size={14} />
                  </span>
                ) : (
                  <span style={styles.comingSoon}>Coming soon</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <footer style={styles.footer}>
        <strong>LEARN • GROW • SUCCEED</strong>
        <p>© 2026 ZAMORA · School & College Management</p>
      </footer>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f4f8f6",
    padding: "24px",
    color: "#173c34",
    fontFamily: "Arial, sans-serif",
    boxSizing: "border-box",
  },

  loading: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "15px",
    background: "#f4f8f6",
    color: "#123c35",
    padding: "20px",
    textAlign: "center",
  },

  errorBox: {
    background: "#fff",
    padding: "30px",
    borderRadius: "18px",
    maxWidth: "420px",
    width: "100%",
    boxShadow: "0 8px 30px rgba(0,0,0,0.06)",
  },

  header: {
    maxWidth: "1200px",
    margin: "0 auto 35px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
  },

  brand: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  logo: {
    width: "48px",
    height: "48px",
    borderRadius: "14px",
    background: "#123c35",
    color: "#fff",
    display: "grid",
    placeItems: "center",
  },

  brandName: {
    margin: 0,
    fontSize: "23px",
    letterSpacing: "2px",
  },

  tagline: {
    fontSize: "9px",
    letterSpacing: "1px",
    color: "#78918a",
  },

  logout: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "#fff",
    border: "1px solid #e0e9e4",
    borderRadius: "10px",
    padding: "11px 15px",
    color: "#123c35",
    fontWeight: 700,
    cursor: "pointer",
  },

  welcome: {
    maxWidth: "1200px",
    margin: "0 auto 25px",
    padding: "35px",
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

  welcomeIcon: {
    width: "85px",
    height: "85px",
    borderRadius: "50%",
    background: "rgba(255,255,255,0.13)",
    display: "grid",
    placeItems: "center",
  },

  profileCard: {
    maxWidth: "1200px",
    margin: "0 auto 35px",
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "18px",
    padding: "23px",
    display: "flex",
    alignItems: "center",
    gap: "18px",
    flexWrap: "wrap",
  },

  profileIcon: {
    width: "55px",
    height: "55px",
    borderRadius: "15px",
    background: "#e4f3eb",
    display: "grid",
    placeItems: "center",
  },

  profileDetails: {
    display: "flex",
    gap: "30px",
    flexWrap: "wrap",
  },

  section: {
    maxWidth: "1200px",
    margin: "0 auto",
  },

  sectionHeading: {
    marginBottom: "20px",
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "17px",
  },

  moduleCard: {
    background: "#fff",
    borderRadius: "17px",
    padding: "22px",
    minHeight: "145px",
    boxShadow: "0 3px 12px rgba(15, 23, 42, 0.03)",
  },

  moduleIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "14px",
    display: "grid",
    placeItems: "center",
  },

  comingSoon: {
    color: "#82958d",
    fontSize: "12px",
  },

  openModule: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    color: "#168052",
    fontSize: "12px",
    fontWeight: 700,
  },

  button: {
    background: "#123c35",
    color: "#fff",
    border: 0,
    borderRadius: "9px",
    padding: "12px 18px",
    cursor: "pointer",
  },

  footer: {
    maxWidth: "1200px",
    margin: "55px auto 0",
    textAlign: "center",
    color: "#78918a",
    fontSize: "12px",
  },
};
