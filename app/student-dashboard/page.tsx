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
  CheckCircle2,
  XCircle,
  AlertCircle,
  CalendarDays,
  FileText,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type StudentData = {
  id: string;
  full_name: string;
  admission_no: string;
  class_id: string | null;
};

type HomeworkItem = {
  id: string;
  title: string;
  subject: string | null;
  due_date: string | null;
};

type ExamItem = {
  id: string;
  name: string;
  exam_date: string;
};

type ResultItem = {
  id: string;
  subject: string;
  total_marks: number;
  obtained_marks: number;
  created_at: string;
};

type AnnouncementItem = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

type TimetableItem = {
  id: string;
  subject: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

type FeeItem = {
  id: string;
  amount: number;
  status: string;
  due_date: string | null;
  fee_month: string | null;
  receipt_no: string | null;
};

type DashboardStats = {
  present: number;
  absent: number;
  late: number;
  leave: number;
  assignedHomework: number;
  pendingHomework: number;
  attendanceTotal: number;
};

type ModuleItem = {
  title: string;
  description: string;
  icon: typeof CalendarCheck;
  href: string;
  color: string;
  background: string;
};

const MODULES: ModuleItem[] = [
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

function formatDate(value: string | null | undefined) {
  if (!value) return "Not scheduled";

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value: string | null | undefined) {
  if (!value) return "—";

  const parts = value.split(":");
  const hour = Number(parts[0]);
  const minute = parts[1] || "00";

  if (Number.isNaN(hour)) return value;

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${minute} ${period}`;
}

function todayName() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
  });
}

export default function StudentDashboard() {
  const router = useRouter();

  const [student, setStudent] = useState<StudentData | null>(null);
  const [className, setClassName] = useState("Not assigned");
  const [section, setSection] = useState("");

  const [stats, setStats] = useState<DashboardStats>({
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    assignedHomework: 0,
    pendingHomework: 0,
    attendanceTotal: 0,
  });

  const [upcomingExams, setUpcomingExams] = useState<ExamItem[]>([]);
  const [latestResults, setLatestResults] = useState<ResultItem[]>([]);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [todayTimetable, setTodayTimetable] = useState<TimetableItem[]>([]);
  const [fees, setFees] = useState<FeeItem[]>([]);
  const [feesAvailable, setFeesAvailable] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  async function loadDashboard(isRefresh = false) {
    if (!supabase) {
      setError("Database connection is not configured.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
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
        .select("id, full_name, admission_no, class_id")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (studentError) throw studentError;

      if (!studentData) {
        throw new Error(
          "Your student profile could not be found. Check that this login account is linked to the correct student record."
        );
      }

      const currentStudent = studentData as StudentData;
      setStudent(currentStudent);

      let currentClassName = "Not assigned";
      let currentSection = "";

      if (currentStudent.class_id) {
        const { data: classData, error: classError } = await supabase
          .from("classes")
          .select("name, section")
          .eq("id", currentStudent.class_id)
          .maybeSingle();

        if (classError) {
          console.error("Class loading error:", classError);
        }

        if (classData) {
          currentClassName = classData.name || "Not assigned";
          currentSection = classData.section || "";
        }
      }

      setClassName(currentClassName);
      setSection(currentSection);

      const today = new Date().toISOString().slice(0, 10);
      const currentDay = todayName().toLowerCase();

      const attendanceQuery = supabase
        .from("attendance")
        .select("status, attendance_date")
        .eq("student_id", currentStudent.id)
        .order("attendance_date", { ascending: false });

      const homeworkQuery = currentStudent.class_id
        ? supabase
            .from("homework")
            .select("id, title, subject, due_date")
            .eq("class_id", currentStudent.class_id)
            .order("due_date", { ascending: true })
        : Promise.resolve({ data: [], error: null });

      const submissionsQuery = supabase
        .from("homework_submissions")
        .select("homework_id, status")
        .eq("student_id", currentStudent.id);

      const examsQuery = currentStudent.class_id
        ? supabase
            .from("examinations")
            .select("id, name, exam_date")
            .or(`class_id.eq.${currentStudent.class_id},class_id.is.null`)
            .gte("exam_date", today)
            .order("exam_date", { ascending: true })
        : supabase
            .from("examinations")
            .select("id, name, exam_date")
            .is("class_id", null)
            .gte("exam_date", today)
            .order("exam_date", { ascending: true });

      const resultsQuery = supabase
        .from("exam_results")
        .select("id, subject, total_marks, obtained_marks, created_at")
        .eq("student_id", currentStudent.id)
        .order("created_at", { ascending: false })
        .limit(5);

      const announcementsQuery = supabase
        .from("announcements")
        .select("id, title, body, created_at")
        .eq("published", true)
        .in("audience", ["all", "students"])
        .order("created_at", { ascending: false })
        .limit(5);

      const timetableQuery = currentStudent.class_id
        ? supabase
            .from("timetable")
            .select("id, subject, start_time, end_time, room, day_of_week")
            .eq("class_id", currentStudent.class_id)
            .order("start_time", { ascending: true })
        : Promise.resolve({ data: [], error: null });

      const feesQuery = supabase
        .from("fee_records")
        .select("id, amount, status, due_date, fee_month, receipt_no")
        .eq("student_id", currentStudent.id)
        .order("due_date", { ascending: false })
        .limit(20);

      const [
        attendanceResult,
        homeworkResult,
        submissionsResult,
        examsResult,
        resultsResult,
        announcementsResult,
        timetableResult,
        feesResult,
      ] = await Promise.all([
        attendanceQuery,
        homeworkQuery,
        submissionsQuery,
        examsQuery,
        resultsQuery,
        announcementsQuery,
        timetableQuery,
        feesQuery,
      ]);

      if (attendanceResult.error) {
        console.error("Attendance loading error:", attendanceResult.error);
      }

      if (homeworkResult.error) {
        console.error("Homework loading error:", homeworkResult.error);
      }

      if (submissionsResult.error) {
        console.error("Submission loading error:", submissionsResult.error);
      }

      if (examsResult.error) {
        console.error("Examination loading error:", examsResult.error);
      }

      if (resultsResult.error) {
        console.error("Results loading error:", resultsResult.error);
      }

      if (announcementsResult.error) {
        console.error("Announcements loading error:", announcementsResult.error);
      }

      if (timetableResult.error) {
        console.error("Timetable loading error:", timetableResult.error);
      }

      const attendanceRows = attendanceResult.data || [];

      const attendanceStats = {
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        attendanceTotal: attendanceRows.length,
      };

      attendanceRows.forEach((record) => {
        const status = String(record.status || "").toLowerCase();

        if (status === "present") attendanceStats.present++;
        else if (status === "absent") attendanceStats.absent++;
        else if (status === "late") attendanceStats.late++;
        else if (status === "leave") attendanceStats.leave++;
      });

      const homeworkRows = (homeworkResult.data || []) as HomeworkItem[];
      const submissionRows = submissionsResult.data || [];

      const submittedHomeworkIds = new Set(
        submissionRows
          .filter((item) =>
            ["submitted", "late", "reviewed"].includes(
              String(item.status).toLowerCase()
            )
          )
          .map((item) => item.homework_id)
      );

      const pendingHomework = homeworkRows.filter(
        (item) => !submittedHomeworkIds.has(item.id)
      );

      setStats({
        ...attendanceStats,
        assignedHomework: homeworkRows.length,
        pendingHomework: pendingHomework.length,
      });

      setHomework(pendingHomework.slice(0, 5));
      setUpcomingExams((examsResult.data || []) as ExamItem[]);
      setLatestResults((resultsResult.data || []) as ResultItem[]);
      setAnnouncements(
        (announcementsResult.data || []) as AnnouncementItem[]
      );

      const timetableRows = timetableResult.data || [];

      const todayLessons = timetableRows
        .filter((item) => {
          const day = String(item.day_of_week || "")
            .toLowerCase()
            .trim();

          return day === currentDay || day === currentDay.slice(0, 3);
        })
        .sort((a, b) =>
          String(a.start_time).localeCompare(String(b.start_time))
        );

      setTodayTimetable(todayLessons as TimetableItem[]);

      if (feesResult.error) {
        console.warn(
          "Student fee records are not available:",
          feesResult.error.message
        );
        setFees([]);
        setFeesAvailable(false);
      } else {
        setFees((feesResult.data || []) as FeeItem[]);
        setFeesAvailable(true);
      }
    } catch (err: unknown) {
      console.error("Student dashboard error:", err);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadDashboard();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    if (!supabase) return;

    setLoggingOut(true);

    await supabase.auth.signOut();

    router.replace("/login");
  }

  const outstandingFees = fees
    .filter((fee) => fee.status !== "paid")
    .reduce((total, fee) => total + Number(fee.amount || 0), 0);

  const unpaidFees = fees.filter((fee) => fee.status !== "paid").length;

  const attendancePercentage =
    stats.attendanceTotal > 0
      ? Math.round(
          ((stats.present + stats.late) / stats.attendanceTotal) * 100
        )
      : 0;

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
            background: #f4f8f6;
            color: #31574c;
            font-family: Arial, sans-serif;
          }

          .spinner {
            animation: spin 1s linear infinite;
          }

          p {
            font-size: 14px;
            font-weight: 600;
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
          <GraduationCap size={42} color="#174c3d" />
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>

          <button onClick={() => loadDashboard()}>
            <RefreshCw size={16} />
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
            background: #f4f8f6;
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
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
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

        <div className="top-actions">
          <button
            className="refresh-button"
            onClick={() => loadDashboard(true)}
            disabled={refreshing}
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
          >
            <RefreshCw
              size={17}
              className={refreshing ? "button-spinner" : ""}
            />
          </button>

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
        </div>
      </header>

      <section className="welcome-section">
        <div className="welcome-content">
          <span className="welcome-label">STUDENT PORTAL</span>
          <h2>Welcome, {student?.full_name || "Student"}!</h2>
          <p>
            Your learning journey starts here. Stay informed,
            stay organized and keep progressing.
          </p>
          <div className="welcome-date">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </div>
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

      <section className="stats-grid">
        <div className="stat-card attendance-stat">
          <div className="stat-icon">
            <CalendarCheck size={22} />
          </div>
          <span>Attendance</span>
          <strong>{attendancePercentage}%</strong>
          <small>
            {stats.present + stats.late} of {stats.attendanceTotal} records
          </small>
        </div>

        <div className="stat-card homework-stat">
          <div className="stat-icon">
            <BookOpen size={22} />
          </div>
          <span>Pending Homework</span>
          <strong>{stats.pendingHomework}</strong>
          <small>Out of {stats.assignedHomework} assigned</small>
        </div>

        <div className="stat-card exam-stat">
          <div className="stat-icon">
            <ClipboardList size={22} />
          </div>
          <span>Upcoming Exams</span>
          <strong>{upcomingExams.length}</strong>
          <small>Scheduled examinations</small>
        </div>

        <div className="stat-card fees-stat">
          <div className="stat-icon">
            <Wallet size={22} />
          </div>
          <span>Outstanding Fees</span>
          <strong>
            {feesAvailable
              ? outstandingFees.toLocaleString()
              : "—"}
          </strong>
          <small>
            {feesAvailable
              ? `${unpaidFees} unpaid or partial bills`
              : "Fee summary unavailable"}
          </small>
        </div>
      </section>

      <section className="attendance-card">
        <div className="section-title">
          <div>
            <h2>Attendance Overview</h2>
            <p>Your recorded attendance</p>
          </div>
          <CalendarCheck size={22} />
        </div>

        <div className="attendance-breakdown">
          <div className="attendance-item">
            <CheckCircle2 size={19} />
            <div>
              <strong>{stats.present}</strong>
              <span>Present</span>
            </div>
          </div>

          <div className="attendance-item absent">
            <XCircle size={19} />
            <div>
              <strong>{stats.absent}</strong>
              <span>Absent</span>
            </div>
          </div>

          <div className="attendance-item late">
            <Clock size={19} />
            <div>
              <strong>{stats.late}</strong>
              <span>Late</span>
            </div>
          </div>

          <div className="attendance-item leave">
            <AlertCircle size={19} />
            <div>
              <strong>{stats.leave}</strong>
              <span>Leave</span>
            </div>
          </div>
        </div>

        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${attendancePercentage}%` }}
          />
        </div>

        <div className="progress-label">
          <span>Attendance rate</span>
          <strong>{attendancePercentage}%</strong>
        </div>
      </section>

      <section className="content-grid">
        <div className="content-card">
          <div className="section-title">
            <div>
              <h2>Pending Homework</h2>
              <p>Assignments awaiting submission</p>
            </div>
            <BookOpen size={21} />
          </div>

          {homework.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 size={27} />
              <p>You have no pending homework.</p>
            </div>
          ) : (
            <div className="item-list">
              {homework.map((item) => (
                <div className="list-item" key={item.id}>
                  <div className="list-icon homework-icon">
                    <FileText size={18} />
                  </div>
                  <div className="list-content">
                    <strong>{item.title}</strong>
                    <span>
                      {item.subject || "General"} · Due{" "}
                      {formatDate(item.due_date)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            className="text-link"
            onClick={() => router.push("/student-dashboard/homework")}
          >
            View all homework <ArrowRight size={15} />
          </button>
        </div>

        <div className="content-card">
          <div className="section-title">
            <div>
              <h2>Upcoming Examinations</h2>
              <p>Prepare for your next exams</p>
            </div>
            <ClipboardList size={21} />
          </div>

          {upcomingExams.length === 0 ? (
            <div className="empty-state">
              <CalendarDays size={27} />
              <p>No upcoming examinations.</p>
            </div>
          ) : (
            <div className="item-list">
              {upcomingExams.slice(0, 5).map((exam) => (
                <div className="list-item" key={exam.id}>
                  <div className="list-icon exam-icon">
                    <CalendarDays size={18} />
                  </div>
                  <div className="list-content">
                    <strong>{exam.name}</strong>
                    <span>{formatDate(exam.exam_date)}</span>
                  </div>
                  <span className="upcoming-label">Upcoming</span>
                </div>
              ))}
            </div>
          )}

          <button
            className="text-link"
            onClick={() => router.push("/student-dashboard/results")}
          >
            View exam results <ArrowRight size={15} />
          </button>
        </div>

        <div className="content-card">
          <div className="section-title">
            <div>
              <h2>Latest Results</h2>
              <p>Your recent examination performance</p>
            </div>
            <GraduationCap size={22} />
          </div>

          {latestResults.length === 0 ? (
            <div className="empty-state">
              <ClipboardList size={27} />
              <p>No examination results available yet.</p>
            </div>
          ) : (
            <div className="item-list">
              {latestResults.map((result) => {
                const percentage =
                  Number(result.total_marks) > 0
                    ? Math.round(
                        (Number(result.obtained_marks) /
                          Number(result.total_marks)) *
                          100
                      )
                    : 0;

                return (
                  <div className="list-item" key={result.id}>
                    <div className="list-icon result-icon">
                      <ClipboardList size={18} />
                    </div>
                    <div className="list-content">
                      <strong>{result.subject}</strong>
                      <span>
                        {result.obtained_marks} / {result.total_marks} marks
                      </span>
                    </div>
                    <strong className="result-percentage">
                      {percentage}%
                    </strong>
                  </div>
                );
              })}
            </div>
          )}

          <button
            className="text-link"
            onClick={() => router.push("/student-dashboard/results")}
          >
            View all results <ArrowRight size={15} />
          </button>
        </div>

        <div className="content-card">
          <div className="section-title">
            <div>
              <h2>Today's Timetable</h2>
              <p>{todayName()} · Your class schedule</p>
            </div>
            <Clock size={22} />
          </div>

          {todayTimetable.length === 0 ? (
            <div className="empty-state">
              <Clock size={27} />
              <p>No timetable entries for today.</p>
            </div>
          ) : (
            <div className="item-list">
              {todayTimetable.map((lesson) => (
                <div className="list-item" key={lesson.id}>
                  <div className="list-icon timetable-icon">
                    <BookOpen size={18} />
                  </div>
                  <div className="list-content">
                    <strong>{lesson.subject}</strong>
                    <span>
                      {formatTime(lesson.start_time)} –{" "}
                      {formatTime(lesson.end_time)}
                      {lesson.room ? ` · Room ${lesson.room}` : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            className="text-link"
            onClick={() => router.push("/student-dashboard/timetable")}
          >
            View full timetable <ArrowRight size={15} />
          </button>
        </div>

        <div className="content-card">
          <div className="section-title">
            <div>
              <h2>Latest Announcements</h2>
              <p>Important school updates</p>
            </div>
            <Bell size={21} />
          </div>

          {announcements.length === 0 ? (
            <div className="empty-state">
              <Bell size={27} />
              <p>No new announcements.</p>
            </div>
          ) : (
            <div className="item-list">
              {announcements.map((announcement) => (
                <div className="list-item" key={announcement.id}>
                  <div className="list-icon announcement-icon">
                    <Bell size={18} />
                  </div>
                  <div className="list-content">
                    <strong>{announcement.title}</strong>
                    <span>
                      {formatDate(announcement.created_at)}
                    </span>
                    <p className="announcement-preview">
                      {announcement.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            className="text-link"
            onClick={() => router.push("/student-dashboard/announcements")}
          >
            View announcements <ArrowRight size={15} />
          </button>
        </div>

        <div className="content-card">
          <div className="section-title">
            <div>
              <h2>Fee Summary</h2>
              <p>Your fee payment information</p>
            </div>
            <Wallet size={21} />
          </div>

          {!feesAvailable ? (
            <div className="empty-state">
              <Wallet size={27} />
              <p>Fee information is not currently available.</p>
            </div>
          ) : fees.length === 0 ? (
            <div className="empty-state">
              <CheckCircle2 size={27} />
              <p>No fee bills found.</p>
            </div>
          ) : (
            <>
              <div className="fee-summary">
                <span>Outstanding amount</span>
                <strong>
                  Rs. {outstandingFees.toLocaleString()}
                </strong>
                <small>
                  {unpaidFees} unpaid or partial fee bills
                </small>
              </div>

              <div className="item-list">
                {fees.slice(0, 3).map((fee) => (
                  <div className="list-item" key={fee.id}>
                    <div className="list-icon fee-icon">
                      <Wallet size={18} />
                    </div>
                    <div className="list-content">
                      <strong>
                        {fee.fee_month || fee.receipt_no || "Fee bill"}
                      </strong>
                      <span>
                        Rs. {Number(fee.amount).toLocaleString()} ·{" "}
                        {formatDate(fee.due_date)}
                      </span>
                    </div>
                    <span
                      className={`fee-status ${
                        fee.status === "paid" ? "paid" : "unpaid"
                      }`}
                    >
                      {fee.status}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          <button
            className="text-link"
            onClick={() => router.push("/student-dashboard/fees")}
          >
            View fee details <ArrowRight size={15} />
          </button>
        </div>
      </section>

      <section className="modules-section">
        <div className="section-heading">
          <div>
            <h2>My Dashboard</h2>
            <p>Access all your student services</p>
          </div>
        </div>

        <div className="modules-grid">
          {MODULES.map((module) => {
            const Icon = module.icon;

            return (
              <button
                key={module.title}
                className="module-card"
                onClick={() => router.push(module.href)}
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
                  <span>Open Module</span>
                  <ArrowRight size={17} />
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

        .top-actions {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .logout,
        .refresh-button {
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

        .refresh-button {
          padding: 11px;
        }

        button:disabled {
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

        .welcome-date {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: 16px;
          color: #d9eae1;
          font-size: 12px;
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

        .profile-card,
        .attendance-card,
        .content-card {
          border: 1px solid #e6eee9;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 20px rgba(24, 65, 48, 0.035);
        }

        .profile-card {
          max-width: 1200px;
          margin: 0 auto 22px;
          padding: 25px;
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

        .stats-grid {
          max-width: 1200px;
          margin: 0 auto 22px;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 15px;
        }

        .stat-card {
          min-width: 0;
          padding: 19px;
          border: 1px solid #e5eee8;
          border-radius: 16px;
          background: white;
        }

        .stat-icon {
          width: 41px;
          height: 41px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 13px;
        }

        .stat-card > span,
        .stat-card small {
          display: block;
          color: #849189;
          font-size: 12px;
        }

        .stat-card > strong {
          display: block;
          margin: 7px 0;
          color: #244c3e;
          font-size: 25px;
          overflow-wrap: anywhere;
        }

        .stat-card small {
          font-size: 10px;
        }

        .attendance-stat .stat-icon {
          color: #16794b;
          background: #e9f8ef;
        }

        .homework-stat .stat-icon {
          color: #c17a20;
          background: #fff5e6;
        }

        .exam-stat .stat-icon {
          color: #8056b5;
          background: #f3edff;
        }

        .fees-stat .stat-icon {
          color: #2563a6;
          background: #eaf2ff;
        }

        .attendance-card {
          max-width: 1200px;
          margin: 0 auto 22px;
          padding: 23px;
        }

        .section-title {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          color: #28765d;
        }

        .section-title h2 {
          margin: 0;
          color: #244c3e;
          font-size: 17px;
        }

        .section-title p {
          margin: 6px 0 0;
          color: #8b9891;
          font-size: 11px;
        }

        .attendance-breakdown {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 13px;
          margin: 23px 0;
        }

        .attendance-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px;
          border-radius: 12px;
          background: #edf8f1;
          color: #18804d;
        }

        .attendance-item strong {
          display: block;
          font-size: 19px;
        }

        .attendance-item span {
          display: block;
          margin-top: 3px;
          font-size: 10px;
          color: #71847a;
        }

        .attendance-item.absent {
          background: #fff0ef;
          color: #d45b55;
        }

        .attendance-item.late {
          background: #fff6e9;
          color: #c17a20;
        }

        .attendance-item.leave {
          background: #f1efff;
          color: #8056b5;
        }

        .progress-track {
          height: 9px;
          border-radius: 20px;
          overflow: hidden;
          background: #edf1ee;
        }

        .progress-fill {
          height: 100%;
          border-radius: 20px;
          background: linear-gradient(90deg, #28765d, #55ad7d);
          transition: width 0.3s ease;
        }

        .progress-label {
          display: flex;
          justify-content: space-between;
          margin-top: 10px;
          color: #829088;
          font-size: 11px;
        }

        .progress-label strong {
          color: #28765d;
        }

        .content-grid {
          max-width: 1200px;
          margin: 0 auto 32px;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .content-card {
          min-width: 0;
          padding: 22px;
          display: flex;
          flex-direction: column;
        }

        .item-list {
          margin-top: 17px;
          display: flex;
          flex-direction: column;
        }

        .list-item {
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 13px 0;
          border-bottom: 1px solid #eef2ef;
        }

        .list-item:last-child {
          border-bottom: 0;
        }

        .list-icon {
          width: 38px;
          height: 38px;
          border-radius: 11px;
          display: flex;
          justify-content: center;
          align-items: center;
          flex-shrink: 0;
        }

        .homework-icon {
          background: #fff5e6;
          color: #c17a20;
        }

        .exam-icon {
          background: #f3edff;
          color: #8056b5;
        }

        .result-icon {
          background: #eaf2ff;
          color: #2563a6;
        }

        .timetable-icon {
          background: #e8f8f8;
          color: #168b91;
        }

        .announcement-icon {
          background: #fff0f3;
          color: #bd5570;
        }

        .fee-icon {
          background: #eaf2ff;
          color: #2563a6;
        }

        .list-content {
          min-width: 0;
          flex: 1;
        }

        .list-content strong {
          display: block;
          color: #315347;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .list-content span {
          display: block;
          margin-top: 5px;
          color: #8a9790;
          font-size: 10px;
          overflow-wrap: anywhere;
        }

        .announcement-preview {
          margin: 7px 0 0;
          color: #829088;
          font-size: 11px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .upcoming-label {
          padding: 5px 8px;
          border-radius: 20px;
          background: #edf8f1;
          color: #28765d;
          font-size: 9px;
          font-weight: 700;
        }

        .result-percentage {
          color: #28765d;
          font-size: 13px;
        }

        .fee-summary {
          margin-top: 18px;
          padding: 17px;
          border-radius: 13px;
          background: #f0f6ff;
        }

        .fee-summary span,
        .fee-summary small {
          display: block;
          color: #74869b;
          font-size: 11px;
        }

        .fee-summary strong {
          display: block;
          margin: 7px 0;
          color: #245d94;
          font-size: 24px;
          overflow-wrap: anywhere;
        }

        .fee-status {
          flex-shrink: 0;
          padding: 5px 8px;
          border-radius: 20px;
          font-size: 9px;
          font-weight: 700;
          text-transform: capitalize;
        }

        .fee-status.paid {
          color: #16794b;
          background: #e9f8ef;
        }

        .fee-status.unpaid {
          color: #b87920;
          background: #fff5e6;
        }

        .empty-state {
          min-height: 115px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 9px;
          color: #a2b1a9;
          text-align: center;
        }

        .empty-state p {
          margin: 0;
          color: #8a9890;
          font-size: 12px;
        }

        .text-link {
          display: flex;
          align-items: center;
          gap: 7px;
          margin-top: auto;
          padding: 17px 0 0;
          border: 0;
          background: transparent;
          color: #28765d;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
          text-align: left;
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
          min-height: 195px;
          padding: 21px;
          border: 1px solid #e5eee8;
          border-radius: 17px;
          background: white;
          text-align: left;
          display: flex;
          flex-direction: column;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .module-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 9px 24px rgba(25, 70, 50, 0.09);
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
          .profile-details,
          .stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .modules-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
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

          .profile-card,
          .attendance-card,
          .content-card {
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

          .stats-grid {
            gap: 10px;
          }

          .stat-card {
            padding: 14px;
          }

          .stat-card > strong {
            font-size: 21px;
          }

          .attendance-breakdown {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }

          .attendance-item {
            padding: 11px;
          }

          .content-grid {
            grid-template-columns: 1fr;
            gap: 13px;
          }

          .modules-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }

          .module-card {
            min-height: 175px;
          }

          .section-heading h2 {
            font-size: 20px;
          }
        }
      `}</style>
    </main>
  );
}
