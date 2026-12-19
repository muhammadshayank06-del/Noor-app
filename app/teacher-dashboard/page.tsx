
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  GraduationCap,
  User,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Bell,
  LogOut,
  Loader2,
  Clock,
  Users,
  MapPin,
  Briefcase,
  ArrowRight,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type TeacherData = {
  id: string;
  full_name: string;
  employee_no: string;
  designation: string | null;
  qualification: string | null;
  email: string | null;
  phone: string | null;
  status: string | null;
};

type ClassData = {
  id: string;
  name: string;
  section: string | null;
};

type Lesson = {
  id: string;
  class_id: string;
  subject: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string | null;
  className: string;
  section: string;
};

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

// Extract useful messages from JavaScript and Supabase errors.
function getErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }

  if (typeof err === "string") {
    return err;
  }

  if (typeof err === "object" && err !== null) {
    const details = err as Record<string, unknown>;

    const parts = [
      details.message,
      details.details,
      details.hint,
      details.code,
    ].filter(
      (value) =>
        typeof value === "string" && value.trim().length > 0
    );

    if (parts.length > 0) {
      return parts.join(" | ");
    }

    try {
      return JSON.stringify(err);
    } catch {
      return "An unknown database error occurred.";
    }
  }

  return String(err || "An unknown error occurred.");
}

export default function TeacherDashboard() {
  const router = useRouter();

  const [teacher, setTeacher] = useState<TeacherData | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const client = supabase;

        if (!client) {
          throw new Error("Database connection is not configured.");
        }

        const {
          data: { user },
          error: authError,
        } = await client.auth.getUser();

        if (authError) {
          throw authError;
        }

        if (!user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await client
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;

        if (
          profile?.role === "admin" ||
          profile?.role === "platform_owner"
        ) {
          router.replace("/");
          return;
        }

        if (profile?.role === "student") {
          router.replace("/student-dashboard");
          return;
        }

        if (profile?.role !== "teacher") {
          await client.auth.signOut();
          router.replace("/login");
          return;
        }

        const { data: teacherData, error: teacherError } = await client
          .from("teachers")
          .select(
            "id, full_name, employee_no, designation, qualification, email, phone, status"
          )
          .eq("profile_id", user.id)
          .maybeSingle();

        if (teacherError) throw teacherError;

        if (!teacherData) {
          throw new Error(
            "Your teacher profile could not be found. Please contact your ZAMORA administrator."
          );
        }

        if (active) {
          setTeacher(teacherData as TeacherData);
        }

        const { data: lessonData, error: lessonError } = await client
          .from("timetable")
          .select(
            "id, class_id, subject, day_of_week, start_time, end_time, room"
          )
          .eq("teacher_id", teacherData.id);

        if (lessonError) throw lessonError;

        const timetableRows = lessonData ?? [];

        const classIds = Array.from(
          new Set(
            timetableRows
              .map((lesson) => lesson.class_id)
              .filter(Boolean)
          )
        );

        let classMap = new Map<string, ClassData>();

        if (classIds.length > 0) {
          const { data: classData, error: classError } = await client
            .from("classes")
            .select("id, name, section")
            .in("id", classIds);

          if (classError) throw classError;

          classMap = new Map(
            (classData ?? []).map((item) => [
              item.id,
              item as ClassData,
            ])
          );
        }

        const formattedLessons: Lesson[] = timetableRows.map((lesson) => {
          const classInfo = classMap.get(lesson.class_id);

          return {
            id: lesson.id,
            class_id: lesson.class_id,
            subject: lesson.subject || "Subject not specified",
            day_of_week: lesson.day_of_week,
            start_time: lesson.start_time,
            end_time: lesson.end_time,
            room: lesson.room,
            className: classInfo?.name || "Class",
            section: classInfo?.section || "",
          };
        });

        const dayOrder = (day: string) => {
          const index = DAYS.findIndex(
            (item) => item.toLowerCase() === day.toLowerCase()
          );

          return index === -1 ? 99 : index;
        };

        formattedLessons.sort((a, b) => {
          const dayDifference =
            dayOrder(a.day_of_week) - dayOrder(b.day_of_week);

          if (dayDifference !== 0) return dayDifference;

          return a.start_time.localeCompare(b.start_time);
        });

        if (active) {
          setLessons(formattedLessons);
        }
      } catch (err: unknown) {
        console.error("Teacher dashboard error:", err);

        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    const client = supabase;

    if (!client) return;

    setLoggingOut(true);

    await client.auth.signOut();

    router.replace("/login");
  }

  const assignedClasses = Array.from(
    new Set(lessons.map((lesson) => lesson.class_id))
  );

  const tools = [
    {
      title: "Student Attendance",
      description: "Mark and manage attendance for your classes.",
      icon: CalendarCheck,
      color: "#16794b",
      background: "#e9f8ef",
      href: "/teacher-attendance",
    },
    {
      title: "Homework & Assignments",
      description: "Create assignments and manage student work.",
      icon: BookOpen,
      color: "#c17a20",
      background: "#fff5e6",
      href: "/teacher-homework",
    },
    {
      title: "Examination Marks",
      description: "Enter and manage examination marks.",
      icon: ClipboardList,
      color: "#8056b5",
      background: "#f3edff",
      href: "/teacher-examinations",
    },
    {
      title: "Student Submissions",
      description: "Review homework submitted by students.",
      icon: Users,
      color: "#2563a6",
      background: "#eaf2ff",
      href: "/teacher-submissions",
    },
    {
      title: "Announcements",
      description: "Stay informed about school announcements.",
      icon: Bell,
      color: "#bd5570",
      background: "#fff0f3",
      href: "/teacher-announcements",
    },
  ];

  if (loading) {
    return (
      <main className="loading-screen">
        <Loader2 className="spinner" size={38} />
        <p>Loading your teacher dashboard...</p>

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
        `}</style>
      </main>
    );
  }

  if (error) {
    return (
      <main className="error-screen">
        <div className="error-card">
          <GraduationCap size={45} color="#174c3d" />
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>

          <button onClick={() => window.location.reload()}>
            Try Again
          </button>

          <button className="secondary" onClick={handleLogout}>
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
            overflow-wrap: anywhere;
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

          .secondary {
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
            <Loader2 size={17} className="spinner" />
          ) : (
            <LogOut size={17} />
          )}
          <span>{loggingOut ? "Signing out..." : "Logout"}</span>
        </button>
      </header>

      <section className="welcome-section">
        <div className="welcome-content">
          <span className="welcome-label">TEACHER PORTAL</span>
          <h2>Welcome, {teacher?.full_name || "Teacher"}!</h2>
          <p>
            Manage your teaching activities, view your timetable,
            and support your students' learning journey.
          </p>
        </div>

        <div className="welcome-icon">
          <GraduationCap size={75} strokeWidth={1.3} />
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon green">
            <Briefcase size={23} />
          </div>
          <div>
            <span>Employee Number</span>
            <strong>{teacher?.employee_no || "—"}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">
            <Users size={23} />
          </div>
          <div>
            <span>Assigned Classes</span>
            <strong>{assignedClasses.length}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <BookOpen size={23} />
          </div>
          <div>
            <span>Scheduled Lessons</span>
            <strong>{lessons.length}</strong>
          </div>
        </div>
      </section>

      <section className="profile-card">
        <div className="profile-heading">
          <div className="profile-icon">
            <User size={22} />
          </div>

          <div>
            <h3>My Profile</h3>
            <p>Your teacher information</p>
          </div>
        </div>

        <div className="profile-details">
          <div className="detail">
            <span>Teacher Name</span>
            <strong>{teacher?.full_name || "—"}</strong>
          </div>

          <div className="detail">
            <span>Employee Number</span>
            <strong>{teacher?.employee_no || "—"}</strong>
          </div>

          <div className="detail">
            <span>Designation</span>
            <strong>{teacher?.designation || "—"}</strong>
          </div>

          <div className="detail">
            <span>Qualification</span>
            <strong>{teacher?.qualification || "—"}</strong>
          </div>

          <div className="detail">
            <span>Email</span>
            <strong>{teacher?.email || "—"}</strong>
          </div>

          <div className="detail">
            <span>Phone</span>
            <strong>{teacher?.phone || "—"}</strong>
          </div>

          <div className="detail">
            <span>Employment Status</span>
            <strong className="capitalize">
              {teacher?.status || "—"}
            </strong>
          </div>
        </div>
      </section>

      <section className="timetable-section" id="my-timetable">
        <div className="section-heading">
          <div>
            <h2>My Timetable</h2>
            <p>Your assigned classes and lesson schedule</p>
          </div>

          <div className="heading-icon">
            <Clock size={22} />
          </div>
        </div>

        {lessons.length === 0 ? (
          <div className="empty-state">
            <CalendarCheck size={35} />
            <h3>No lessons assigned yet</h3>
            <p>
              Your administrator has not assigned any timetable
              lessons to your teacher account.
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Room</th>
                </tr>
              </thead>

              <tbody>
                {lessons.map((lesson) => (
                  <tr key={lesson.id}>
                    <td>
                      <span className="day-badge">
                        {lesson.day_of_week}
                      </span>
                    </td>

                    <td className="time-cell">
                      {lesson.start_time?.slice(0, 5)} –{" "}
                      {lesson.end_time?.slice(0, 5)}
                    </td>

                    <td>
                      <strong>{lesson.className}</strong>
                      {lesson.section && (
                        <span className="section-name">
                          Section {lesson.section}
                        </span>
                      )}
                    </td>

                    <td>{lesson.subject}</td>

                    <td>
                      {lesson.room ? (
                        <span className="room">
                          <MapPin size={13} />
                          {lesson.room}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="tools-section">
        <div className="section-heading">
          <div>
            <h2>Teacher Services</h2>
            <p>Your teaching tools and services</p>
          </div>
        </div>

        <div className="tools-grid">
          {tools.map((tool) => {
            const Icon = tool.icon;

            return (
              <Link
                href={tool.href}
                className="tool-card"
                key={tool.title}
              >
                <div
                  className="tool-icon"
                  style={{
                    color: tool.color,
                    background: tool.background,
                  }}
                >
                  <Icon size={25} />
                </div>

                <div className="tool-text">
                  <h3>{tool.title}</h3>
                  <p>{tool.description}</p>
                </div>

                <div className="tool-footer">
                  <span>Open service</span>
                  <ArrowRight size={16} />
                </div>
              </Link>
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

        .spinner {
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
          gap: 15px;
          overflow: hidden;
        }

        .welcome-content {
          min-width: 0;
        }

        .welcome-label {
          display: inline-block;
          padding: 7px 12px;
          border-radius: 20px;
          background: rgba(255,255,255,0.14);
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
          color: rgba(255,255,255,0.85);
          background: rgba(255,255,255,0.1);
          flex-shrink: 0;
        }

        .stats-grid {
          max-width: 1200px;
          margin: 0 auto 24px;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
        }

        .stat-card {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          padding: 19px;
          border: 1px solid #e6eee9;
          border-radius: 16px;
          background: white;
        }

        .stat-icon {
          width: 46px;
          height: 46px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
        }

        .green {
          color: #16794b;
          background: #e9f8ef;
        }

        .blue {
          color: #2563a6;
          background: #eaf2ff;
        }

        .purple {
          color: #8056b5;
          background: #f3edff;
        }

        .stat-card span {
          display: block;
          margin-bottom: 6px;
          color: #829088;
          font-size: 11px;
        }

        .stat-card strong {
          display: block;
          color: #244c3e;
          font-size: 20px;
          overflow-wrap: anywhere;
        }

        .profile-card,
        .timetable-section,
        .tools-section {
          max-width: 1200px;
          margin: 0 auto 28px;
        }

        .profile-card {
          padding: 25px;
          border: 1px solid #e6eee9;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 20px rgba(24,65,48,0.035);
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
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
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

        .capitalize {
          text-transform: capitalize;
        }

        .section-heading {
          margin-bottom: 17px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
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

        .heading-icon {
          width: 43px;
          height: 43px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          color: #28765d;
          background: #e9f8ef;
        }

        .table-wrapper {
          overflow-x: auto;
          border: 1px solid #e5eee8;
          border-radius: 16px;
          background: white;
        }

        table {
          width: 100%;
          min-width: 680px;
          border-collapse: collapse;
          text-align: left;
          font-size: 13px;
        }

        th {
          padding: 15px;
          background: #f7faf8;
          color: #718078;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.7px;
        }

        td {
          padding: 15px;
          border-top: 1px solid #edf2ee;
          color: #52675d;
        }

        td strong {
          display: block;
          color: #244c3e;
        }

        .day-badge {
          display: inline-block;
          padding: 6px 9px;
          border-radius: 8px;
          background: #eaf5ef;
          color: #28765d;
          font-size: 11px;
          font-weight: 700;
        }

        .time-cell {
          white-space: nowrap;
          font-weight: 600;
        }

        .section-name {
          display: block;
          margin-top: 4px;
          color: #89978f;
          font-size: 11px;
        }

        .room {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .empty-state {
          padding: 38px 20px;
          border: 1px dashed #d8e6dd;
          border-radius: 16px;
          background: white;
          text-align: center;
          color: #28765d;
        }

        .empty-state h3 {
          margin: 12px 0 7px;
          color: #244c3e;
          font-size: 16px;
        }

        .empty-state p {
          max-width: 420px;
          margin: 0 auto;
          color: #87958e;
          font-size: 13px;
          line-height: 1.6;
        }

        .tools-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
        }

        .tool-card {
          min-width: 0;
          min-height: 190px;
          padding: 20px;
          border: 1px solid #e5eee8;
          border-radius: 17px;
          background: white;
          display: flex;
          flex-direction: column;
          text-decoration: none;
          color: inherit;
          cursor: pointer;
          transition:
            transform 0.2s ease,
            box-shadow 0.2s ease,
            border-color 0.2s ease;
        }

        .tool-card:hover {
          transform: translateY(-4px);
          border-color: #b8d5c5;
          box-shadow: 0 10px 25px rgba(24,65,48,0.09);
        }

        .tool-card:focus-visible {
          outline: 3px solid #28765d;
          outline-offset: 3px;
        }

        .tool-icon {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 14px;
          margin-bottom: 15px;
        }

        .tool-text h3 {
          margin: 0 0 8px;
          color: #244c3e;
          font-size: 15px;
        }

        .tool-text p {
          margin: 0;
          color: #849189;
          font-size: 12px;
          line-height: 1.65;
        }

        .tool-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: auto;
          padding-top: 16px;
          color: #9a8250;
          font-size: 10px;
          font-weight: 700;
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

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 850px) {
          .profile-details {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .tools-grid {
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
            padding: 25px 19px;
            border-radius: 17px;
          }

          .welcome-section h2 {
            font-size: 24px;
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

          .stats-grid {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .stat-card {
            padding: 15px;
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

          .section-heading h2 {
            font-size: 20px;
          }

          .tools-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }

          .tool-card {
            min-height: 175px;
          }
        }
      `}</style>
    </main>
  );
}
