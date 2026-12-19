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

type ModuleItem = {
  title: string;
  description: string;
  icon: typeof CalendarCheck;
  href: string | null;
  color: string;
  background: string;
};

export default function StudentDashboard() {
  const router = useRouter();

  const [student, setStudent] = useState<StudentData | null>(null);
  const [className, setClassName] = useState("Not assigned");
  const [section, setSection] = useState("");
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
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
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) {
          throw profileError;
        }

        if (
          profile?.role === "admin" ||
          profile?.role === "platform_owner"
        ) {
          router.replace("/");
          return;
        }

        if (profile?.role === "teacher") {
          router.replace("/teacher-dashboard");
          return;
        }

        if (profile?.role !== "student") {
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        const { data: studentData, error: studentError } = await supabase
          .from("students")
          .select("full_name, admission_no, class_id")
          .eq("profile_id", user.id)
          .maybeSingle();

        if (studentError) {
          throw studentError;
        }

        if (!studentData) {
          throw new Error("Your student profile could not be found.");
        }

        if (!active) return;

        setStudent(studentData as StudentData);

        if (studentData.class_id) {
          const { data: classData, error: classError } = await supabase
            .from("classes")
            .select("name, section")
            .eq("id", studentData.class_id)
            .maybeSingle();

          if (classError) {
            console.error("Class loading error:", classError);
          }

          if (active && classData) {
            setClassName(classData.name || "Not assigned");
            setSection(classData.section || "");
          }
        }
      } catch (err) {
        console.error("Student dashboard error:", err);

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your dashboard."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    if (!supabase) return;

    setLoggingOut(true);

    await supabase.auth.signOut();

    router.replace("/login");
  }

  const modules: ModuleItem[] = [
    {
      title: "My Attendance",
      description: "View your attendance record and monthly summary.",
      icon: CalendarCheck,
      href: "/student-dashboard/attendance",
      color: "#16794b",
      background: "#e9f8ef",
    },
    {
      title: "My Fees",
      description: "Check your fee bills, payments and remaining balance.",
      icon: Wallet,
      href: "/student-dashboard/fees",
      color: "#2563a6",
      background: "#eaf2ff",
    },
    {
      title: "Exam Results",
      description: "View your examination results and grades.",
      icon: ClipboardList,
      href: "/student-dashboard/results",
      color: "#8056b5",
      background: "#f3edff",
    },
    {
      title: "Homework",
      description: "View homework assigned by your teachers.",
      icon: BookOpen,
      href: "/student-dashboard/homework",
      color: "#c17a20",
      background: "#fff5e6",
    },
    {
      title: "Announcements",
      description: "Stay updated with important school announcements.",
      icon: Bell,
      href: "/student-dashboard/announcements",
      color: "#bd5570",
      background: "#fff0f3",
    },
    {
      title: "My Timetable",
      description: "Check your class schedule and lesson timings.",
      icon: Clock,
      href: "/student-dashboard/timetable",
      color: "#168b91",
      background: "#e8f8f8",
    },
  ];

  if (loading) {
    return (
      <main className="loading-screen">
        <Loader2 className="spinner" size={38} />
        <p>Loading your dashboard...</p>

        <style jsx>{`
          .loading-screen {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            gap: 14px;
            background: #f5f8f7;
            color: #31574c;
            font-family: Arial, sans-serif;
          }

          .spinner {
            animation: spin 1s linear infinite;
          }

          @keyframes spin {
            to {
              transform: rotate(360deg);
            }
          }

          p {
            font-size: 14px;
            font-weight: 600;
          }
        `}</style>
      </main>
    );
  }

  if (error) {
    return (
      <main className="error-screen">
        <div className="error-card">
          <GraduationCap size={42} color="#174c3d" />
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>
            Try Again
          </button>
          <button className="logout-button" onClick={handleLogout}>
            Back to Login
          </button>
        </div>

        <style jsx>{`
          .error-screen {
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 20px;
            background: #f5f8f7;
            font-family: Arial, sans-serif;
          }

          .error-card {
            width: 100%;
            max-width: 420px;
            padding: 35px 25px;
            border-radius: 20px;
            background: white;
            text-align: center;
            box-shadow: 0 10px 35px rgba(20, 60, 45, 0.08);
          }

          h2 {
            color: #173f33;
            margin: 18px 0 10px;
          }

          p {
            color: #718078;
            line-height: 1.6;
            font-size: 14px;
          }

          button {
            width: 100%;
            border: 0;
            border-radius: 10px;
            padding: 13px;
            margin-top: 12px;
            background: #174c3d;
            color: white;
            font-weight: 700;
            cursor: pointer;
          }

          .logout-button {
            background: #eaf0ed;
            color: #31574c;
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={27} />
          </div>

          <div>
            <h1>ZAMORA</h1>
            <span>LEARN • GROW • SUCCEED</span>
          </div>
        </div>

        <button
          className="logout"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <Loader2 size={17} className="button-spinner" />
          ) : (
            <LogOut size={17} />
          )}
          <span>{loggingOut ? "Signing out..." : "Logout"}</span>
        </button>
      </header>

      <section className="welcome-section">
        <div className="welcome-content">
          <span className="welcome-label">STUDENT PORTAL</span>
          <h2>Welcome, {student?.full_name || "Student"}!</h2>
          <p>
            Your learning journey starts here. Stay informed and keep
            progressing.
          </p>
        </div>

        <div className="welcome-icon">
          <GraduationCap size={75} strokeWidth={1.3} />
        </div>
      </section>

      <section className="profile-card">
        <div className="profile-heading">
          <div className="profile-icon">
            <User size={22} />
          </div>

          <div>
            <h3>My Profile</h3>
            <p>Your student information</p>
          </div>
        </div>

        <div className="profile-details">
          <div className="detail">
            <span>Student Name</span>
            <strong>{student?.full_name || "—"}</strong>
          </div>

          <div className="detail">
            <span>Admission Number</span>
            <strong>{student?.admission_no || "—"}</strong>
          </div>

          <div className="detail">
            <span>Class</span>
            <strong>{className}</strong>
          </div>

          <div className="detail">
            <span>Section</span>
            <strong>{section || "—"}</strong>
          </div>
        </div>
      </section>

      <section className="modules-section">
        <div className="section-heading">
          <div>
            <h2>My Dashboard</h2>
            <p>Access your student services</p>
          </div>
        </div>

        <div className="modules-grid">
          {modules.map((module) => {
            const Icon = module.icon;
            const enabled = Boolean(module.href);

            return (
              <button
                key={module.title}
                className={`module-card ${enabled ? "enabled" : "disabled"}`}
                onClick={() => {
                  if (module.href) {
                    router.push(module.href);
                  }
                }}
                disabled={!enabled}
              >
                <div
                  className="module-icon"
                  style={{
                    color: module.color,
                    background: module.background,
                  }}
                >
                  <Icon size={25} />
                </div>

                <div className="module-text">
                  <h3>{module.title}</h3>
                  <p>{module.description}</p>
                </div>

                <div className="module-footer">
                  <span>{enabled ? "Open Module" : "Coming Soon"}</span>
                  {enabled && <ArrowRight size={17} />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <footer>
        <p>© 2026 ZAMORA · School & College Management</p>
        <span>Contact your ZAMORA administrator for assistance.</span>
      </footer>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .dashboard {
          min-height: 100vh;
          padding: 24px;
          background: #f4f8f6;
          color: #193d32;
          font-family: Arial, Helvetica, sans-serif;
        }

        .topbar {
          max-width: 1200px;
          margin: 0 auto 28px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .brand-icon {
          width: 48px;
          height: 48px;
          border-radius: 14px;
          background: #174c3d;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .brand h1 {
          margin: 0;
          font-size: 22px;
          font-weight: 800;
          letter-spacing: 2px;
          color: #174c3d;
        }

        .brand span {
          display: block;
          margin-top: 4px;
          font-size: 9px;
          letter-spacing: 1.5px;
          font-weight: 700;
          color: #9a8250;
        }

        .logout {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 1px solid #dce7e1;
          background: white;
          color: #31574c;
          border-radius: 10px;
          padding: 11px 16px;
          font-weight: 700;
          cursor: pointer;
        }

        .logout:disabled {
          opacity: 0.7;
          cursor: wait;
        }

        .button-spinner {
          animation: spin 1s linear infinite;
        }

        .welcome-section {
          max-width: 1200px;
          min-height: 205px;
          margin: 0 auto 24px;
          padding: 32px 38px;
          border-radius: 22px;
          background: linear-gradient(115deg, #174c3d, #28765d);
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
          overflow: hidden;
          position: relative;
        }

        .welcome-content {
          position: relative;
          z-index: 1;
        }

        .welcome-label {
          display: inline-block;
          padding: 7px 12px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.14);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .welcome-section h2 {
          margin: 17px 0 9px;
          font-size: clamp(24px, 4vw, 34px);
        }

        .welcome-section p {
          margin: 0;
          max-width: 520px;
          color: #e0eee8;
          font-size: 14px;
          line-height: 1.7;
        }

        .welcome-icon {
          width: 125px;
          height: 125px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(255, 255, 255, 0.85);
          background: rgba(255, 255, 255, 0.1);
          flex-shrink: 0;
        }

        .profile-card {
          max-width: 1200px;
          margin: 0 auto 30px;
          padding: 25px;
          border: 1px solid #e6eee9;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 20px rgba(24, 65, 48, 0.035);
        }

        .profile-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 23px;
        }

        .profile-icon {
          width: 43px;
          height: 43px;
          display: flex;
          justify-content: center;
          align-items: center;
          border-radius: 12px;
          background: #eaf5ef;
          color: #28765d;
        }

        .profile-heading h3 {
          margin: 0;
          font-size: 17px;
        }

        .profile-heading p {
          margin: 5px 0 0;
          font-size: 12px;
          color: #87958e;
        }

        .profile-details {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 18px;
        }

        .detail {
          padding: 15px;
          border-radius: 12px;
          background: #f7faf8;
          min-width: 0;
        }

        .detail span {
          display: block;
          margin-bottom: 9px;
          color: #829088;
          font-size: 11px;
        }

        .detail strong {
          display: block;
          color: #244c3e;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .modules-section {
          max-width: 1200px;
          margin: 0 auto;
        }

        .section-heading {
          margin-bottom: 18px;
        }

        .section-heading h2 {
          margin: 0;
          font-size: 22px;
          color: #193d32;
        }

        .section-heading p {
          margin: 7px 0 0;
          font-size: 13px;
          color: #85928b;
        }

        .modules-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 17px;
        }

        .module-card {
          min-width: 0;
          min-height: 205px;
          padding: 21px;
          border: 1px solid #e5eee8;
          border-radius: 17px;
          background: white;
          text-align: left;
          display: flex;
          flex-direction: column;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .module-card.enabled {
          cursor: pointer;
        }

        .module-card.enabled:hover {
          transform: translateY(-3px);
          box-shadow: 0 9px 24px rgba(25, 70, 50, 0.09);
        }

        .module-card.disabled {
          opacity: 0.72;
          cursor: not-allowed;
        }

        .module-icon {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 14px;
          margin-bottom: 16px;
        }

        .module-text h3 {
          margin: 0 0 8px;
          color: #244c3e;
          font-size: 16px;
        }

        .module-text p {
          margin: 0;
          color: #849189;
          font-size: 12px;
          line-height: 1.65;
        }

        .module-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: auto;
          padding-top: 17px;
          color: #28765d;
          font-size: 11px;
          font-weight: 800;
        }

        .disabled .module-footer {
          color: #a1aaa5;
        }

        footer {
          max-width: 1200px;
          margin: 35px auto 0;
          padding: 20px 0 5px;
          border-top: 1px solid #e2ebe5;
          text-align: center;
        }

        footer p {
          margin: 0 0 7px;
          color: #547267;
          font-size: 12px;
          font-weight: 700;
        }

        footer span {
          color: #99a49e;
          font-size: 11px;
        }

        .error-screen {
          font-family: Arial, sans-serif;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 850px) {
          .profile-details {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .modules-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 520px) {
          .dashboard {
            padding: 15px;
          }

          .topbar {
            margin-bottom: 20px;
          }

          .brand-icon {
            width: 42px;
            height: 42px;
          }

          .brand h1 {
            font-size: 19px;
          }

          .brand span {
            font-size: 8px;
          }

          .logout {
            padding: 10px;
          }

          .logout span {
            display: none;
          }

          .welcome-section {
            min-height: 175px;
            padding: 25px 21px;
            border-radius: 17px;
          }

          .welcome-section h2 {
            font-size: 25px;
          }

          .welcome-section p {
            font-size: 12px;
          }

          .welcome-icon {
            width: 65px;
            height: 65px;
          }

          .welcome-icon :global(svg) {
            width: 42px;
            height: 42px;
          }

          .profile-card {
            padding: 18px;
          }

          .profile-details {
            gap: 10px;
          }

          .detail {
            padding: 12px;
          }

          .detail strong {
            font-size: 12px;
          }

          .modules-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }

          .module-card {
            min-height: 185px;
          }

          .section-heading h2 {
            font-size: 20px;
          }
        }
      `}</style>
    </main>
  );
}
