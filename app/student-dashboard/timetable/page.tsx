"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  ArrowLeft,
  Clock,
  CalendarDays,
  BookOpen,
  MapPin,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type StudentData = {
  full_name: string;
  class_id: string | null;
};

type TimetableRow = {
  id: string;
  class_id: string;
  teacher_id: string | null;
  subject: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

type TeacherData = {
  id: string;
  full_name: string;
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

export default function StudentTimetablePage() {
  const router = useRouter();

  const [student, setStudent] = useState<StudentData | null>(null);
  const [className, setClassName] = useState("Not assigned");
  const [section, setSection] = useState("");
  const [timetable, setTimetable] = useState<TimetableRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherData[]>([]);
  const [selectedDay, setSelectedDay] = useState("All Days");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadTimetable() {
    try {
      setLoading(true);
      setError("");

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

      if (profileError) throw profileError;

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
        .select("full_name, class_id")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (studentError) throw studentError;

      if (!studentData) {
        throw new Error("Your student profile could not be found.");
      }

      setStudent(studentData as StudentData);

      if (!studentData.class_id) {
        setClassName("Not assigned");
        setTimetable([]);
        return;
      }

      const { data: classData, error: classError } = await supabase
        .from("classes")
        .select("name, section")
        .eq("id", studentData.class_id)
        .maybeSingle();

      if (classError) throw classError;

      if (classData) {
        setClassName(classData.name || "Not assigned");
        setSection(classData.section || "");
      }

      const { data: timetableData, error: timetableError } =
        await supabase
          .from("timetable")
          .select(
            "id, class_id, teacher_id, subject, day_of_week, start_time, end_time, room"
          )
          .eq("class_id", studentData.class_id);

      if (timetableError) throw timetableError;

      const rows = (timetableData || []) as TimetableRow[];

      rows.sort((a, b) => {
        const dayA = DAYS.indexOf(a.day_of_week);
        const dayB = DAYS.indexOf(b.day_of_week);

        if (dayA !== dayB) return dayA - dayB;

        return a.start_time.localeCompare(b.start_time);
      });

      setTimetable(rows);

      const teacherIds = Array.from(
        new Set(
          rows
            .map((row) => row.teacher_id)
            .filter((id): id is string => Boolean(id))
        )
      );

      if (teacherIds.length > 0) {
        const { data: teacherData, error: teacherError } = await supabase
          .from("teachers")
          .select("id, full_name")
          .in("id", teacherIds);

        if (teacherError) {
          console.error("Teacher loading error:", teacherError);
        } else {
          setTeachers((teacherData || []) as TeacherData[]);
        }
      }
    } catch (err) {
      console.error("Student timetable error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your timetable."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTimetable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const teacherName = (teacherId: string | null) => {
    if (!teacherId) return "Not assigned";

    return (
      teachers.find((teacher) => teacher.id === teacherId)?.full_name ||
      "Not available"
    );
  };

  const formatTime = (time: string) => {
    if (!time) return "—";

    const parts = time.split(":");
    const hours = Number(parts[0]);
    const minutes = parts[1] || "00";

    if (Number.isNaN(hours)) return time;

    const period = hours >= 12 ? "PM" : "AM";
    const displayHour = hours % 12 || 12;

    return `${displayHour}:${minutes} ${period}`;
  };

  const filteredTimetable = useMemo(() => {
    return timetable.filter((item) => {
      const matchesDay =
        selectedDay === "All Days" ||
        item.day_of_week === selectedDay;

      const teacher = teacherName(item.teacher_id);

      const matchesSearch =
        item.subject.toLowerCase().includes(search.toLowerCase()) ||
        teacher.toLowerCase().includes(search.toLowerCase()) ||
        (item.room || "").toLowerCase().includes(search.toLowerCase());

      return matchesDay && matchesSearch;
    });
  }, [timetable, selectedDay, search, teachers]);

  const totalLessons = timetable.length;

  const availableDays = DAYS.filter((day) =>
    timetable.some((item) => item.day_of_week === day)
  );

  if (loading) {
    return (
      <main className="loading-screen">
        <Loader2 size={38} className="spinner" />
        <p>Loading your timetable...</p>

        <style jsx>{`
          .loading-screen {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            gap: 14px;
            background: #f4f8f6;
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
          <CalendarDays size={42} color="#174c3d" />
          <h2>Unable to load timetable</h2>
          <p>{error}</p>

          <button onClick={loadTimetable}>
            <RefreshCw size={16} />
            Try Again
          </button>

          <button
            className="back-button"
            onClick={() => router.push("/student-dashboard")}
          >
            Back to Dashboard
          </button>
        </div>

        <style jsx>{`
          .error-screen {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: #f4f8f6;
            font-family: Arial, sans-serif;
          }

          .error-card {
            width: 100%;
            max-width: 420px;
            padding: 35px 25px;
            background: white;
            border-radius: 20px;
            text-align: center;
            box-shadow: 0 10px 35px rgba(20, 60, 45, 0.08);
          }

          h2 {
            color: #173f33;
            margin: 18px 0 10px;
          }

          p {
            color: #718078;
            font-size: 14px;
            line-height: 1.6;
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
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 8px;
          }

          .back-button {
            background: #eaf0ed;
            color: #31574c;
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="topbar">
        <button
          className="back-button"
          onClick={() => router.push("/student-dashboard")}
        >
          <ArrowLeft size={18} />
          <span>Dashboard</span>
        </button>

        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={25} />
          </div>
          <div>
            <h1>ZAMORA</h1>
            <span>LEARN • GROW • SUCCEED</span>
          </div>
        </div>
      </header>

      <section className="hero">
        <div>
          <span className="hero-label">STUDENT PORTAL</span>
          <h2>My Timetable</h2>
          <p>
            Your weekly class schedule, subjects and lesson timings.
          </p>
        </div>

        <div className="hero-icon">
          <CalendarDays size={65} strokeWidth={1.4} />
        </div>
      </section>

      <section className="class-card">
        <div className="class-icon">
          <GraduationCap size={25} />
        </div>

        <div>
          <span>YOUR CLASS</span>
          <h3>{className}</h3>
          <p>
            {section ? `Section ${section}` : "Section not assigned"}
            {student?.full_name ? ` · ${student.full_name}` : ""}
          </p>
        </div>
      </section>

      <section className="stats">
        <div className="stat-card">
          <div className="stat-icon lessons">
            <BookOpen size={22} />
          </div>
          <div>
            <span>Total Lessons</span>
            <strong>{totalLessons}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon days">
            <CalendarDays size={22} />
          </div>
          <div>
            <span>Active Days</span>
            <strong>{availableDays.length}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon timings">
            <Clock size={22} />
          </div>
          <div>
            <span>Schedule</span>
            <strong>Weekly</strong>
          </div>
        </div>
      </section>

      <section className="schedule-section">
        <div className="section-heading">
          <div>
            <h2>Weekly Class Schedule</h2>
            <p>Your assigned subjects and lesson timings</p>
          </div>
        </div>

        <div className="filters">
          <select
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
          >
            <option value="All Days">All Days</option>
            {DAYS.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>

          <input
            type="search"
            placeholder="Search subject, teacher or room..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {filteredTimetable.length === 0 ? (
          <div className="empty-state">
            <CalendarDays size={43} />
            <h3>
              {timetable.length === 0
                ? "No timetable available"
                : "No matching lessons"}
            </h3>
            <p>
              {timetable.length === 0
                ? "Your class timetable has not been added yet."
                : "Try changing your search or selected day."}
            </p>
          </div>
        ) : (
          <>
            <div className="desktop-table">
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Time</th>
                      <th>Subject</th>
                      <th>Teacher</th>
                      <th>Room</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredTimetable.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.day_of_week}</strong>
                        </td>
                        <td>
                          <span className="time">
                            {formatTime(item.start_time)}
                          </span>
                          <span className="time-separator"> – </span>
                          <span className="time">
                            {formatTime(item.end_time)}
                          </span>
                        </td>
                        <td>
                          <strong className="subject">
                            {item.subject}
                          </strong>
                        </td>
                        <td>{teacherName(item.teacher_id)}</td>
                        <td>{item.room || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mobile-list">
              {filteredTimetable.map((item) => (
                <article className="lesson-card" key={item.id}>
                  <div className="lesson-top">
                    <span className="day-badge">
                      {item.day_of_week}
                    </span>
                    <span className="lesson-time">
                      <Clock size={14} />
                      {formatTime(item.start_time)} –{" "}
                      {formatTime(item.end_time)}
                    </span>
                  </div>

                  <h3>{item.subject}</h3>

                  <div className="lesson-details">
                    <span>
                      <GraduationCap size={15} />
                      {teacherName(item.teacher_id)}
                    </span>

                    <span>
                      <MapPin size={15} />
                      {item.room || "Room not assigned"}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      <footer>
        <p>© 2026 ZAMORA · School & College Management</p>
        <span>Contact your ZAMORA administrator for assistance.</span>
      </footer>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .page {
          min-height: 100vh;
          padding: 24px;
          background: #f4f8f6;
          color: #193d32;
          font-family: Arial, Helvetica, sans-serif;
        }

        .topbar {
          max-width: 1200px;
          margin: 0 auto 25px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 11px;
        }

        .brand-icon {
          width: 45px;
          height: 45px;
          border-radius: 13px;
          display: flex;
          justify-content: center;
          align-items: center;
          background: #174c3d;
          color: white;
        }

        .brand h1 {
          margin: 0;
          font-size: 21px;
          letter-spacing: 2px;
          color: #174c3d;
        }

        .brand span {
          display: block;
          margin-top: 4px;
          color: #9a8250;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 1.3px;
        }

        .back-button {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border: 1px solid #dce7e1;
          border-radius: 10px;
          background: white;
          color: #31574c;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .hero {
          max-width: 1200px;
          min-height: 185px;
          margin: 0 auto 22px;
          padding: 30px 35px;
          border-radius: 21px;
          background: linear-gradient(115deg, #174c3d, #28765d);
          color: white;
          display: flex;
          align-items: center;
          justify-content: space-between;
          overflow: hidden;
        }

        .hero-label {
          padding: 7px 11px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.14);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.3px;
        }

        .hero h2 {
          margin: 17px 0 8px;
          font-size: clamp(26px, 4vw, 34px);
        }

        .hero p {
          margin: 0;
          color: #e0eee8;
          font-size: 13px;
          line-height: 1.6;
        }

        .hero-icon {
          width: 105px;
          height: 105px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          background: rgba(255, 255, 255, 0.12);
          color: rgba(255, 255, 255, 0.9);
        }

        .class-card {
          max-width: 1200px;
          margin: 0 auto 20px;
          padding: 19px 22px;
          display: flex;
          align-items: center;
          gap: 15px;
          background: white;
          border: 1px solid #e5eee8;
          border-radius: 16px;
        }

        .class-icon {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
          background: #eaf5ef;
          color: #28765d;
        }

        .class-card span {
          color: #87958e;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .class-card h3 {
          margin: 5px 0;
          color: #244c3e;
          font-size: 17px;
        }

        .class-card p {
          margin: 0;
          color: #89968f;
          font-size: 12px;
        }

        .stats {
          max-width: 1200px;
          margin: 0 auto 25px;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
        }

        .stat-card {
          padding: 18px;
          border: 1px solid #e5eee8;
          border-radius: 15px;
          background: white;
          display: flex;
          align-items: center;
          gap: 13px;
        }

        .stat-icon {
          width: 43px;
          height: 43px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
        }

        .lessons {
          background: #eaf2ff;
          color: #2563a6;
        }

        .days {
          background: #e9f8ef;
          color: #16794b;
        }

        .timings {
          background: #f3edff;
          color: #8056b5;
        }

        .stat-card span {
          display: block;
          margin-bottom: 5px;
          color: #89968f;
          font-size: 11px;
        }

        .stat-card strong {
          color: #244c3e;
          font-size: 18px;
        }

        .schedule-section {
          max-width: 1200px;
          margin: 0 auto;
          padding: 24px;
          border: 1px solid #e5eee8;
          border-radius: 18px;
          background: white;
        }

        .section-heading {
          margin-bottom: 20px;
        }

        .section-heading h2 {
          margin: 0;
          color: #193d32;
          font-size: 21px;
        }

        .section-heading p {
          margin: 7px 0 0;
          color: #87958e;
          font-size: 12px;
        }

        .filters {
          display: grid;
          grid-template-columns: 190px minmax(0, 1fr);
          gap: 12px;
          margin-bottom: 20px;
        }

        .filters select,
        .filters input {
          width: 100%;
          min-width: 0;
          padding: 12px 13px;
          border: 1px solid #dfe9e3;
          border-radius: 10px;
          background: #fbfdfb;
          color: #31574c;
          font-size: 13px;
          outline: none;
        }

        .filters select:focus,
        .filters input:focus {
          border-color: #28765d;
        }

        .table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        table {
          width: 100%;
          min-width: 700px;
          border-collapse: collapse;
          text-align: left;
        }

        th {
          padding: 14px;
          background: #f1f7f3;
          color: #547267;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        td {
          padding: 16px 14px;
          border-bottom: 1px solid #edf2ee;
          color: #64766d;
          font-size: 12px;
        }

        tbody tr:last-child td {
          border-bottom: 0;
        }

        td strong {
          color: #31574c;
        }

        .subject {
          color: #174c3d;
        }

        .time {
          color: #31574c;
          font-weight: 700;
        }

        .time-separator {
          color: #9ba79f;
        }

        .mobile-list {
          display: none;
        }

        .empty-state {
          padding: 55px 20px;
          text-align: center;
          color: #9aa79f;
        }

        .empty-state h3 {
          margin: 15px 0 7px;
          color: #31574c;
          font-size: 17px;
        }

        .empty-state p {
          margin: 0;
          font-size: 13px;
          line-height: 1.6;
        }

        footer {
          max-width: 1200px;
          margin: 30px auto 0;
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

        @media (max-width: 650px) {
          .page {
            padding: 15px;
          }

          .topbar {
            margin-bottom: 18px;
          }

          .hero {
            min-height: 155px;
            padding: 23px 20px;
            border-radius: 17px;
          }

          .hero h2 {
            font-size: 27px;
          }

          .hero p {
            max-width: 230px;
            font-size: 12px;
          }

          .hero-icon {
            width: 65px;
            height: 65px;
          }

          .hero-icon :global(svg) {
            width: 40px;
            height: 40px;
          }

          .stats {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .stat-card {
            padding: 14px;
          }

          .schedule-section {
            padding: 17px;
          }

          .filters {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .desktop-table {
            display: none;
          }

          .mobile-list {
            display: grid;
            gap: 12px;
          }

          .lesson-card {
            padding: 16px;
            border: 1px solid #e6eee9;
            border-radius: 13px;
            background: #fbfdfb;
          }

          .lesson-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 9px;
          }

          .day-badge {
            padding: 6px 10px;
            border-radius: 20px;
            background: #e9f8ef;
            color: #16794b;
            font-size: 10px;
            font-weight: 800;
          }

          .lesson-time {
            display: flex;
            align-items: center;
            gap: 5px;
            color: #547267;
            font-size: 10px;
            font-weight: 700;
          }

          .lesson-card h3 {
            margin: 15px 0 12px;
            color: #244c3e;
            font-size: 16px;
          }

          .lesson-details {
            display: grid;
            gap: 9px;
          }

          .lesson-details span {
            display: flex;
            align-items: center;
            gap: 7px;
            color: #78877f;
            font-size: 11px;
            overflow-wrap: anywhere;
          }
        }

        @media (max-width: 380px) {
          .brand h1 {
            font-size: 18px;
          }

          .back-button {
            padding: 9px;
            font-size: 11px;
          }

          .hero-icon {
            width: 52px;
            height: 52px;
          }

          .hero-icon :global(svg) {
            width: 32px;
            height: 32px;
          }
        }
      `}</style>
    </main>
  );
}
