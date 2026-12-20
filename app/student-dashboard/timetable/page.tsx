"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  GraduationCap,
  ArrowLeft,
  Clock,
  CalendarDays,
  BookOpen,
  MapPin,
  Loader2,
  RefreshCw,
  Sparkles,
  Search,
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

const ZAMORA_STUDENT_TIMETABLE_CSS = `
  /* Suppress any global admin sidebar or "Back to Sidebar" bar on Student Portal */
  body:has(.zst-shell) aside,
  body:has(.zst-shell) [data-sidebar],
  body:has(.zst-shell) .sidebar-back-bar,
  body:has(.zst-shell) [aria-label*="sidebar" i],
  body:has(.zst-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zst-shell {
    min-height: 100vh;
    width: 100%;
    overflow-x: hidden;
    background:
      radial-gradient(circle at 12% 0%, #fcf7ec 0%, transparent 45%),
      radial-gradient(circle at 92% 14%, #f4eff8 0%, transparent 42%),
      #faf8f3;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding: 16px 14px 56px;
  }

  .zst-shell *,
  .zst-shell *::before,
  .zst-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zst-shell {
      padding: 26px 24px 64px;
    }
  }

  .zst-container {
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zst-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 16px;
    margin-bottom: 18px;
    border: 1px solid #e7decb;
    border-radius: 15px;
    background: rgba(255, 254, 250, 0.92);
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 16px rgba(105, 86, 48, 0.04);
  }

  .zst-back-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border: 1px solid #dfd2b8;
    border-radius: 999px;
    background: linear-gradient(145deg, #fffdf8, #f7efe0);
    color: #6c5127;
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none !important;
    transition: all 0.18s ease;
  }

  .zst-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zst-nav-brand {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    text-transform: uppercase;
  }

  /* HERO HEADER */
  .zst-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 24px 20px;
    margin-bottom: 18px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 28px rgba(132, 108, 63, 0.07), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zst-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zst-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 11px;
    border: 1px solid #dec99d;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.9);
    color: #8f6d37;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zst-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zst-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zst-hero-crest {
    display: none;
  }

  @media (min-width: 768px) {
    .zst-hero-crest {
      width: 68px;
      height: 68px;
      flex-shrink: 0;
      border-radius: 18px;
      border: 1px solid #dec99d;
      background: rgba(255, 255, 255, 0.85);
      color: #9b7435;
      display: grid;
      place-items: center;
      box-shadow: 0 8px 20px rgba(132, 108, 63, 0.08);
    }
  }

  /* CLASS INFO CARD */
  .zst-class-card {
    display: flex;
    align-items: center;
    gap: 15px;
    padding: 18px 20px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 17px;
    background: #ffffff;
    box-shadow: 0 5px 18px rgba(96, 78, 44, 0.04);
  }

  .zst-class-icon {
    width: 46px;
    height: 46px;
    flex-shrink: 0;
    border-radius: 13px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zst-class-card span {
    display: block;
    color: #9e7d45;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.2px;
  }

  .zst-class-card h3 {
    margin: 4px 0 3px;
    color: #363447;
    font-size: 17.5px;
    font-weight: 800;
  }

  .zst-class-card p {
    margin: 0;
    color: #848799;
    font-size: 12.5px;
  }

  /* 3-CARD KPI SUMMARY */
  .zst-stats-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 11px;
    margin-bottom: 24px;
  }

  @media (min-width: 640px) {
    .zst-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 15px;
    }
  }

  .zst-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 17px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 17px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  .zst-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zst-stat-card.azure::before {
    background: linear-gradient(90deg, #8ab7e8, #2b6cb0);
  }

  .zst-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .zst-stat-card.lavender::before {
    background: linear-gradient(90deg, #b5a7de, #7b68b8);
  }

  .zst-stat-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    display: grid;
    place-items: center;
  }

  .zst-stat-icon.azure {
    background: #e8f1fc;
    color: #2b6cb0;
  }

  .zst-stat-icon.sage {
    background: #e7f5ee;
    color: #2b7a5b;
  }

  .zst-stat-icon.lavender {
    background: #f0ecfb;
    color: #6b56a8;
  }

  .zst-stat-card span {
    display: block;
    margin-bottom: 4px;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
  }

  .zst-stat-card strong {
    color: #363447;
    font-size: 20px;
    font-weight: 800;
  }

  /* SCHEDULE SECTION */
  .zst-section {
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zst-section {
      padding: 26px;
    }
  }

  .zst-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 18px;
  }

  .zst-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zst-badge-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zst-section-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zst-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  /* FILTERS */
  .zst-filters {
    display: grid;
    grid-template-columns: 1fr;
    gap: 11px;
    margin-bottom: 20px;
  }

  @media (min-width: 640px) {
    .zst-filters {
      grid-template-columns: 195px minmax(0, 1fr);
      gap: 12px;
    }
  }

  .zst-select {
    width: 100%;
    min-height: 43px;
    padding: 0 13px;
    border: 1px solid #dfd2b8;
    border-radius: 11px;
    background: #fffdf9;
    color: #363447;
    font-size: 13px;
    font-weight: 700;
    outline: none;
    cursor: pointer;
  }

  .zst-search-wrap {
    position: relative;
    width: 100%;
  }

  .zst-search-icon {
    position: absolute;
    left: 13px;
    top: 50%;
    transform: translateY(-50%);
    color: #9a8255;
    pointer-events: none;
  }

  .zst-search-input {
    width: 100%;
    min-height: 43px;
    padding: 0 13px 0 38px;
    border: 1px solid #dfd2b8;
    border-radius: 11px;
    background: #fffdf9;
    color: #363447;
    font-size: 13px;
    outline: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }

  .zst-select:focus,
  .zst-search-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.15);
  }

  /* DESKTOP TABLE */
  .zst-desktop-table {
    display: none;
  }

  @media (min-width: 740px) {
    .zst-desktop-table {
      display: block;
      overflow: hidden;
      border: 1px solid #ebe2d0;
      border-radius: 15px;
      background: #ffffff;
    }
  }

  .zst-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 13.5px;
  }

  .zst-table th {
    padding: 14px 16px;
    border-bottom: 1px solid #ebe2d0;
    background: #faf5ea;
    color: #7d6d52;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }

  .zst-table td {
    padding: 15px 16px;
    border-bottom: 1px solid #f3ede1;
    color: #525064;
    vertical-align: middle;
  }

  .zst-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .zst-table tbody tr:hover {
    background: #fcf9f2;
  }

  .zst-day-pill {
    display: inline-block;
    padding: 4px 10px;
    border: 1px solid #e6d7b8;
    border-radius: 999px;
    background: #fcf4e3;
    color: #8f6d37;
    font-size: 11.5px;
    font-weight: 800;
  }

  .zst-time-text {
    color: #363447;
    font-weight: 700;
    font-size: 12.5px;
  }

  .zst-subject-text {
    color: #363447;
    font-weight: 800;
  }

  /* MOBILE LESSON CARDS */
  .zst-mobile-list {
    display: grid;
    grid-template-columns: 1fr;
    gap: 11px;
  }

  @media (min-width: 740px) {
    .zst-mobile-list {
      display: none;
    }
  }

  .zst-lesson-card {
    padding: 16px;
    border: 1px solid #ebe2d0;
    border-radius: 15px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
  }

  .zst-lesson-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .zst-lesson-time {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #6b687c;
    font-size: 11.5px;
    font-weight: 700;
  }

  .zst-lesson-card h3 {
    margin: 12px 0 11px;
    color: #363447;
    font-size: 16px;
    font-weight: 800;
  }

  .zst-lesson-meta {
    display: grid;
    gap: 7px;
  }

  .zst-lesson-meta span {
    display: flex;
    align-items: center;
    gap: 7px;
    color: #757285;
    font-size: 12px;
    overflow-wrap: anywhere;
  }

  /* EMPTY & MESSAGE STATES */
  .zst-empty {
    padding: 44px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zst-empty h3 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 16.5px;
  }

  .zst-empty p {
    margin: 0;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  .zst-state-screen {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 20px;
    background: #faf8f3;
    color: #4b485c;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .zst-error-card {
    width: 100%;
    max-width: 420px;
    padding: 30px 24px;
    border: 1px solid #e8dfd0;
    border-radius: 20px;
    background: #ffffff;
    text-align: center;
    box-shadow: 0 10px 28px rgba(96, 78, 44, 0.06);
  }

  .zst-error-card h2 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 19px;
  }

  .zst-error-card p {
    margin: 0 0 16px;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zst-btn-gold {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid #b9985d;
    border-radius: 11px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
  }

  .zst-btn-pearl {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 44px;
    margin-top: 10px;
    padding: 0 16px;
    border: 1px solid #dfd2b8;
    border-radius: 11px;
    background: #faf6ed;
    color: #6c5127;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zst-footer {
    margin-top: 32px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    text-align: center;
  }

  .zst-footer p {
    margin: 0 0 5px;
    color: #6b687c;
    font-size: 12px;
    font-weight: 700;
  }

  .zst-footer span {
    color: #848799;
    font-size: 11px;
  }

  .zst-spin {
    animation: zstSpin 1s linear infinite;
  }

  @keyframes zstSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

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

  useEffect(() => {
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (
            bar &&
            !bar.closest(".zst-shell") &&
            (bar.textContent?.trim().length ?? 0) < 60
          ) {
            (bar as HTMLElement).style.display = "none";
          } else {
            (el as HTMLElement).style.display = "none";
          }
        }
      });
    };

    removeBackToSidebar();
    const observer = new MutationObserver(removeBackToSidebar);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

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

      const { data: timetableData, error: timetableError } = await supabase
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
        selectedDay === "All Days" || item.day_of_week === selectedDay;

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
      <main className="zst-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_TIMETABLE_CSS }}
        />
        <Loader2 size={34} color="#b99250" className="zst-spin" />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Loading your timetable...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="zst-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_TIMETABLE_CSS }}
        />
        <div className="zst-error-card">
          <CalendarDays
            size={38}
            color="#a83850"
            style={{ margin: "0 auto" }}
          />
          <h2>Unable to load timetable</h2>
          <p>{error}</p>

          <button
            type="button"
            onClick={loadTimetable}
            className="zst-btn-gold"
          >
            <RefreshCw size={15} />
            <span>Try Again</span>
          </button>

          <button
            type="button"
            className="zst-btn-pearl"
            onClick={() => router.push("/student-dashboard")}
          >
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="zst-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_TIMETABLE_CSS }}
      />

      <div className="zst-container">
        {/* TOP NAVIGATION */}
        <nav className="zst-nav">
          <Link href="/student-dashboard" className="zst-back-link">
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </Link>

          <div className="zst-nav-brand">
            <GraduationCap size={17} />
            <span>ZAMORA</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zst-hero">
          <div>
            <span className="zst-pill">
              <Sparkles size={12} />
              STUDENT PORTAL
            </span>
            <h1 className="zst-hero-title">My Timetable</h1>
            <p className="zst-hero-subtitle">
              Your weekly class schedule, subjects, teachers, and lesson
              timings.
            </p>
          </div>

          <div className="zst-hero-crest">
            <CalendarDays size={32} />
          </div>
        </section>

        {/* CLASS CARD */}
        <section className="zst-class-card">
          <div className="zst-class-icon">
            <GraduationCap size={23} />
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

        {/* 3-CARD KPI SUMMARY */}
        <section className="zst-stats-grid">
          <div className="zst-stat-card azure">
            <div className="zst-stat-icon azure">
              <BookOpen size={20} />
            </div>
            <div>
              <span>Total Lessons</span>
              <strong>{totalLessons}</strong>
            </div>
          </div>

          <div className="zst-stat-card sage">
            <div className="zst-stat-icon sage">
              <CalendarDays size={20} />
            </div>
            <div>
              <span>Active Days</span>
              <strong>{availableDays.length}</strong>
            </div>
          </div>

          <div className="zst-stat-card lavender">
            <div className="zst-stat-icon lavender">
              <Clock size={20} />
            </div>
            <div>
              <span>Schedule</span>
              <strong>Weekly</strong>
            </div>
          </div>
        </section>

        {/* WEEKLY SCHEDULE PANEL */}
        <section className="zst-section">
          <div className="zst-section-head">
            <div className="zst-title-group">
              <div className="zst-badge-icon">
                <CalendarDays size={20} />
              </div>
              <div>
                <h2>Weekly Class Schedule</h2>
                <p>Your assigned subjects and lesson timings</p>
              </div>
            </div>
          </div>

          <div className="zst-filters">
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="zst-select"
              aria-label="Filter by day"
            >
              <option value="All Days">All Days</option>
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>

            <div className="zst-search-wrap">
              <Search size={16} className="zst-search-icon" />
              <input
                type="search"
                placeholder="Search subject, teacher, or room..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="zst-search-input"
              />
            </div>
          </div>

          {filteredTimetable.length === 0 ? (
            <div className="zst-empty">
              <CalendarDays size={38} style={{ margin: "0 auto" }} />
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
              {/* DESKTOP TABLE */}
              <div className="zst-desktop-table">
                <table className="zst-table">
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
                          <span className="zst-day-pill">
                            {item.day_of_week}
                          </span>
                        </td>
                        <td>
                          <span className="zst-time-text">
                            {formatTime(item.start_time)} –{" "}
                            {formatTime(item.end_time)}
                          </span>
                        </td>
                        <td>
                          <span className="zst-subject-text">
                            {item.subject}
                          </span>
                        </td>
                        <td>{teacherName(item.teacher_id)}</td>
                        <td>{item.room || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE LESSON CARDS */}
              <div className="zst-mobile-list">
                {filteredTimetable.map((item) => (
                  <article className="zst-lesson-card" key={item.id}>
                    <div className="zst-lesson-top">
                      <span className="zst-day-pill">{item.day_of_week}</span>
                      <span className="zst-lesson-time">
                        <Clock size={13} />
                        <span>
                          {formatTime(item.start_time)} –{" "}
                          {formatTime(item.end_time)}
                        </span>
                      </span>
                    </div>

                    <h3>{item.subject}</h3>

                    <div className="zst-lesson-meta">
                      <span>
                        <GraduationCap size={14} style={{ flexShrink: 0 }} />
                        <span>{teacherName(item.teacher_id)}</span>
                      </span>

                      <span>
                        <MapPin size={14} style={{ flexShrink: 0 }} />
                        <span>{item.room || "Room not assigned"}</span>
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>

        <footer className="zst-footer">
          <p>© 2026 ZAMORA · School &amp; College Management</p>
          <span>Contact your ZAMORA administrator for assistance.</span>
        </footer>
      </div>
    </main>
  );
}
