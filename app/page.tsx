"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { supabase } from "../lib/supabase";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  Wallet,
  ClipboardList,
  Bell,
  Settings,
  Search,
  Menu,
  ChevronDown,
  ArrowUpRight,
  MoreHorizontal,
  Plus,
  Download,
  X,
  FileText,
  MessageSquare,
  UserCog,
  CalendarDays,
  Grid2X2,
  Home as HomeIcon
} from "lucide-react";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href?: string;
  ownerOnly?: boolean;
};

type AttendanceDay = {
  day: string;
  present: number;
  other: number;
};

type RecentActivity = {
  title: string;
  detail: string;
  time: string;
  tag: string;
  color: string;
  createdAt: string;
};

const nav: NavItem[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Students", icon: GraduationCap, href: "/students" },
  { label: "Teachers", icon: Users, href: "/teachers" },
  { label: "Login Accounts", icon: UserCog, href: "/login-accounts" },
  { label: "Classes & Subjects", icon: BookOpen, href: "/classes" },
  { label: "Attendance", icon: CalendarCheck, href: "/attendance" },
  { label: "Fees", icon: Wallet, href: "/fees" },
  { label: "Fee Reports", icon: FileText, href: "/fees/reports" },
  { label: "Examinations", icon: ClipboardList, href: "/exams" },
  { label: "Exam Results", icon: ClipboardList, href: "/results" },
  { label: "Announcements", icon: Bell, href: "/announcements" },
  { label: "Homework", icon: FileText, href: "/homework" },
  { label: "Timetable", icon: CalendarCheck, href: "/timetable" },
  { label: "Messages", icon: MessageSquare, href: "/messages" },
  {
    label: "User Management",
    icon: UserCog,
    href: "/users",
    ownerOnly: true
  }
];

function getDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getWeekDays(date: Date) {
  const monday = new Date(date);
  monday.setHours(0, 0, 0, 0);

  const day = monday.getDay();
  monday.setDate(monday.getDate() - (day === 0 ? 6 : day - 1));

  return Array.from({ length: 7 }, (_, index) => {
    const current = new Date(monday);
    current.setDate(monday.getDate() + index);
    return current;
  });
}

function formatActivityTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently";

  return date.toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

export default function Home() {
  const router = useRouter();

  const [active, setActive] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userName, setUserName] = useState("ZAMORA Admin");

  const [totalStudents, setTotalStudents] = useState<number | null>(null);
  const [totalTeachers, setTotalTeachers] = useState<number | null>(null);
  const [attendanceToday, setAttendanceToday] = useState("Loading...");
  const [weeklyAttendance, setWeeklyAttendance] = useState<AttendanceDay[]>([]);
  const [feesCollected, setFeesCollected] = useState("Loading...");
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  useEffect(() => {
    if (!mobileOpen) return;

    const scrollY = window.scrollY;
    const body = document.body;
    const html = document.documentElement;

    const previousBodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow
    };

    const previousHtmlOverflow = html.style.overflow;

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";

    return () => {
      body.style.position = previousBodyStyles.position;
      body.style.top = previousBodyStyles.top;
      body.style.left = previousBodyStyles.left;
      body.style.right = previousBodyStyles.right;
      body.style.width = previousBodyStyles.width;
      body.style.overflow = previousBodyStyles.overflow;
      html.style.overflow = previousHtmlOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [mobileOpen]);

  useEffect(() => {
    let activeRequest = true;

    async function loadDashboardData() {
      if (!supabase) {
        router.replace("/login");
        return;
      }

      const {
        data: { user },
        error: authError
      } = await supabase.auth.getUser();

      if (authError || !user) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, full_name")
        .eq("id", user.id)
        .maybeSingle();

      // Invalid or missing profile
      if (profileError || !profile) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      // Student accounts go to the student dashboard
      if (profile.role === "student") {
        router.replace("/student-dashboard");
        return;
      }

      // Teacher accounts go to the teacher dashboard
      if (profile.role === "teacher") {
        router.replace("/teacher-dashboard");
        return;
      }

      // Only admin and platform_owner can access this dashboard
      if (!["admin", "platform_owner"].includes(profile.role)) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (!activeRequest) return;

      setUserRole(profile.role);
      setUserName(profile.full_name || "ZAMORA Admin");

      const today = new Date();
      const todayKey = getDateKey(today);
      const weekDays = getWeekDays(today);

      const startDate = getDateKey(weekDays[0]);
      const endDate = getDateKey(weekDays[6]);

      const monthStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
      );

      const nextMonthStart = new Date(
        today.getFullYear(),
        today.getMonth() + 1,
        1
      );

      const [
        studentsResult,
        teachersResult,
        attendanceResult,
        feesResult,
        recentStudents,
        recentTeachers,
        recentAttendance,
        recentFees
      ] = await Promise.all([
        supabase
          .from("students")
          .select("*", { count: "exact", head: true }),

        supabase
          .from("teachers")
          .select("*", { count: "exact", head: true }),

        supabase
          .from("attendance")
          .select("attendance_date, status")
          .gte("attendance_date", startDate)
          .lte("attendance_date", endDate),

        supabase
          .from("fee_records")
          .select("amount")
          .eq("status", "paid")
          .gte("paid_at", monthStart.toISOString())
          .lt("paid_at", nextMonthStart.toISOString()),

        supabase
          .from("students")
          .select("full_name, created_at")
          .order("created_at", { ascending: false })
          .limit(5),

        supabase
          .from("teachers")
          .select("full_name, created_at")
          .order("created_at", { ascending: false })
          .limit(5),

        supabase
          .from("attendance")
          .select("attendance_date, status, created_at")
          .order("created_at", { ascending: false })
          .limit(5),

        supabase
          .from("fee_records")
          .select("amount, status, created_at")
          .order("created_at", { ascending: false })
          .limit(5)
      ]);

      if (!activeRequest) return;

      if (studentsResult.error) {
        console.error("Student count error:", studentsResult.error.message);
      } else {
        setTotalStudents(studentsResult.count ?? 0);
      }

      if (teachersResult.error) {
        console.error("Teacher count error:", teachersResult.error.message);
      } else {
        setTotalTeachers(teachersResult.count ?? 0);
      }

      if (feesResult.error) {
        console.error("Fees error:", feesResult.error.message);
        setFeesCollected("Unavailable");
      } else {
        const totalFees = (feesResult.data ?? []).reduce(
          (total, record) => total + Number(record.amount || 0),
          0
        );

        setFeesCollected(`Rs. ${totalFees.toLocaleString("en-PK")}`);
      }

      if (attendanceResult.error) {
        console.error("Attendance error:", attendanceResult.error.message);
        setAttendanceToday("Unavailable");
      } else {
        const records = attendanceResult.data ?? [];
        const validStatuses = ["present", "absent", "late", "leave"];

        const todayRecords = records.filter(
          (record) =>
            record.attendance_date === todayKey &&
            validStatuses.includes(record.status?.toLowerCase())
        );

        const todayPresent = todayRecords.filter(
          (record) => record.status?.toLowerCase() === "present"
        ).length;

        setAttendanceToday(
          todayRecords.length === 0
            ? "No data"
            : `${Math.round((todayPresent / todayRecords.length) * 100)}%`
        );

        const days = weekDays.map((date) => {
          const dateKey = getDateKey(date);

          const dayRecords = records.filter(
            (record) =>
              record.attendance_date === dateKey &&
              validStatuses.includes(record.status?.toLowerCase())
          );

          const presentCount = dayRecords.filter(
            (record) => record.status?.toLowerCase() === "present"
          ).length;

          const percentage =
            dayRecords.length > 0
              ? Math.round((presentCount / dayRecords.length) * 100)
              : 0;

          return {
            day: date.toLocaleDateString("en-US", { weekday: "short" }),
            present: percentage,
            other: dayRecords.length > 0 ? 100 - percentage : 0
          };
        });

        setWeeklyAttendance(days);
      }

      const combinedActivities: RecentActivity[] = [];

      if (recentStudents.error) {
        console.error("Recent students error:", recentStudents.error.message);
      } else {
        (recentStudents.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "New student admission",
            detail: record.full_name || "Student record added",
            time: formatActivityTime(record.created_at),
            tag: "Admission",
            color: "mint",
            createdAt: record.created_at
          });
        });
      }

      if (recentTeachers.error) {
        console.error("Recent teachers error:", recentTeachers.error.message);
      } else {
        (recentTeachers.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "Teacher record added",
            detail: record.full_name || "Teacher record added",
            time: formatActivityTime(record.created_at),
            tag: "Teacher",
            color: "blue",
            createdAt: record.created_at
          });
        });
      }

      if (recentAttendance.error) {
        console.error("Recent attendance error:", recentAttendance.error.message);
      } else {
        (recentAttendance.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "Attendance submitted",
            detail: `${record.attendance_date} · ${record.status}`,
            time: formatActivityTime(record.created_at),
            tag: "Attendance",
            color: "blue",
            createdAt: record.created_at
          });
        });
      }

      if (recentFees.error) {
        console.error("Recent fees error:", recentFees.error.message);
      } else {
        (recentFees.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "Fee record added",
            detail: `Rs. ${Number(record.amount || 0).toLocaleString("en-PK")} · ${record.status}`,
            time: formatActivityTime(record.created_at),
            tag: "Fees",
            color: "gold",
            createdAt: record.created_at
          });
        });
      }

      combinedActivities.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

      setRecentActivities(combinedActivities.slice(0, 5));
      setActivityLoading(false);
    }

    loadDashboardData();

    return () => {
      activeRequest = false;
    };
  }, [router]);

  async function handleLogout() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return;
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      setNotice(error.message);
      return;
    }

    window.location.href = "/login";
  }

  function select(label: string) {
    setActive(label);
    setMobileOpen(false);

    const destination = nav.find(
      (item) => item.label === label
    )?.href;

    if (destination) {
      router.push(destination);
    } else if (label !== "Overview") {
      setNotice(`${label} module is not connected yet.`);
    } else {
      setNotice("");
    }
  }

  const visibleNav = nav.filter(
    (item) => !item.ownerOnly || userRole === "platform_owner"
  );

  const todayLabel = new Date().toLocaleDateString("en-PK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  const firstName = userName.trim().split(/\s+/)[0] || "Admin";

  const roleLabel =
    userRole === "platform_owner" ? "Platform Owner" : "Administrator";

  return (
    <main className="shell zamora-shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Image
              src="/file_0000000055748211b174e1d2b9053a9d.png"
              alt="ZAMORA logo"
              width={48}
              height={48}
              priority
              className="brand-logo-image"
            />
          </div>

          <div className="brand-copy">
            <strong className="brand-title">ZAMORA</strong>
            <small>LEARN • GROW • SUCCEED</small>
          </div>

          <button
            className="close-menu"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={22} />
          </button>
        </div>

        <div className="school-switch">
          <div className="school-avatar">Z</div>
          <div className="school-copy">
            <b>ZAMORA Workspace</b>
            <small>School Management</small>
          </div>
          <ChevronDown size={16} />
        </div>

        <p className="nav-caption">MAIN WORKSPACE</p>

        <nav>
          {visibleNav.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className={`nav-item ${
                  active === item.label ? "selected" : ""
                }`}
                onClick={() => select(item.label)}
              >
                <Icon size={18} />
                <span className="nav-title">{item.label}</span>
                {item.label === "Messages" && <i>3</i>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${active === "Settings" ? "selected" : ""}`}
            onClick={() => {
              setMobileOpen(false);
              router.push("/settings");
            }}
          >
            <Settings size={18} />
            <span className="nav-title">Settings</span>
          </button>

          <div className="help-card">
            <div className="help-icon">
              <Bell size={17} />
            </div>
            <b>Need help?</b>
            <p>Contact your ZAMORA administrator for support.</p>
            <a href="mailto:muhammadshayank06@gmail.com">
              Get support ↗
            </a>
          </div>

          <div className="profile">
            <div className="profile-avatar">
              {firstName.slice(0, 1).toUpperCase()}
            </div>
            <div className="profile-copy">
              <b>{userName}</b>
              <small>{roleLabel}</small>
            </div>
            <MoreHorizontal size={19} />
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button
          className="scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <section className="main-area">
        <header className="topbar">
          <div className="top-left">
            <button
              className="menu-button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={23} />
            </button>

            <div className="crumb">
              Workspace <span>/</span> <b>{active}</b>
            </div>
          </div>

          <div className="top-actions">
            <label className="searchbox">
              <Search size={17} />
              <input placeholder="Search anything..." />
            </label>

            <button
              className="icon-button notification"
              aria-label="Notifications"
            >
              <Bell size={19} />
              <i />
            </button>

            <button className="outline-btn logout-btn" onClick={handleLogout}>
              Logout
            </button>

            <div className="top-user">
              <div className="profile-avatar">
                {firstName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <b>{firstName}</b>
                <small>{roleLabel}</small>
              </div>
              <ChevronDown size={15} />
            </div>
          </div>
        </header>

        <div className="content">
          {active === "Overview" ? (
            <>
              <section className="hero-banner">
                <div className="hero-decoration hero-decoration-one" />
                <div className="hero-decoration hero-decoration-two" />

                <div className="hero-content">
                  <p className="hero-script">Welcome Back!</p>
                  <p className="hero-name">{userName}</p>
                  <span className="hero-role">
                    <UserCog size={14} /> {roleLabel}
                  </span>
                  <p className="hero-tagline">
                    Together for a brighter future...
                  </p>
                  <p className="hero-date">{todayLabel}</p>
                </div>

                <div className="hero-emblem">
                  <div className="hero-emblem-inner">
                    <GraduationCap size={47} />
                    <span>Z</span>
                  </div>
                </div>
              </section>

              <div className="welcome-row">
                <div>
                  <p className="eyebrow">YOUR SCHOOL AT A GLANCE</p>
                  <h1>Dashboard Overview</h1>
                  <p className="subheading">
                    Here's what's happening in your workspace today.
                  </p>
                </div>

                <div className="welcome-buttons">
                  <button
                    className="outline-btn"
                    onClick={() =>
                      setNotice(
                        "Report export will be enabled in a future update."
                      )
                    }
                  >
                    <Download size={16} /> Export report
                  </button>

                  <button
                    className="primary-btn"
                    onClick={() => router.push("/students")}
                  >
                    <Plus size={17} /> Add student
                  </button>
                </div>
              </div>

              {notice && (
                <div className="notice">
                  <span>{notice}</span>
                  <button
                    onClick={() => setNotice("")}
                    aria-label="Dismiss"
                  >
                    <X size={16} />
                  </button>
                </div>
              )}

              <div className="stats-grid">
                <Stat
                  title="Total students"
                  value={
                    totalStudents === null
                      ? "Loading..."
                      : totalStudents.toLocaleString()
                  }
                  note="Registered students"
                  icon={<Users />}
                  tone="green"
                />

                <Stat
                  title="Teaching staff"
                  value={
                    totalTeachers === null
                      ? "Loading..."
                      : totalTeachers.toLocaleString()
                  }
                  note="Registered teachers"
                  icon={<GraduationCap />}
                  tone="gold"
                />

                <Stat
                  title="Attendance today"
                  value={attendanceToday}
                  note="Today's recorded attendance"
                  icon={<CalendarCheck />}
                  tone="blue"
                />

                <Stat
                  title="Fees collected"
                  value={feesCollected}
                  note="Paid fees this month"
                  icon={<Wallet />}
                  tone="rose"
                />
              </div>

              <div className="dashboard-grid">
                <section className="panel attendance-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Attendance overview</h2>
                      <p>Student attendance · This week</p>
                    </div>

                    <span className="panel-pill">
                      <CalendarDays size={13} /> This week
                    </span>
                  </div>

                  <div className="chart-legend">
                    <span>
                      <i className="dot present" /> Present
                    </span>
                    <span>
                      <i className="dot absent" /> Other
                    </span>
                  </div>

                  <div className="chart">
                    <div className="y-labels">
                      <span>100%</span>
                      <span>75%</span>
                      <span>50%</span>
                      <span>25%</span>
                      <span>0%</span>
                    </div>

                    <div className="chart-main">
                      <div className="grid-lines">
                        <i /><i /><i /><i /><i />
                      </div>

                      <div className="bars">
                        {weeklyAttendance.map((item) => (
                          <div className="bar-group" key={item.day}>
                            <div className="bar-stack">
                              <i style={{ height: `${item.present}%` }} />
                              <i style={{ height: `${item.other}%` }} />
                            </div>
                            <small>{item.day}</small>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                <section className="panel quick-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Quick actions</h2>
                      <p>Your frequently used modules</p>
                    </div>
                  </div>

                  <div className="quick-grid">
                    <Quick
                      icon={<Users />}
                      label="Add student"
                      onClick={() => router.push("/students")}
                      tone="mint"
                    />

                    <Quick
                      icon={<CalendarCheck />}
                      label="Attendance"
                      onClick={() => router.push("/attendance")}
                      tone="blue"
                    />

                    <Quick
                      icon={<Wallet />}
                      label="Record fee"
                      onClick={() => router.push("/fees")}
                      tone="gold"
                    />

                    <Quick
                      icon={<ClipboardList />}
                      label="Exam results"
                      onClick={() => router.push("/results")}
                      tone="rose"
                    />
                  </div>
                </section>
              </div>

              <section className="panel activity-panel">
                <div className="panel-head">
                  <div>
                    <h2>Recent activity</h2>
                    <p>Latest updates from your institution</p>
                  </div>

                  <button
                    className="text-btn"
                    onClick={() => router.refresh()}
                  >
                    Refresh <ArrowUpRight size={15} />
                  </button>
                </div>

                <div className="activity-list">
                  {activityLoading ? (
                    <p className="activity-empty">
                      Loading recent activities...
                    </p>
                  ) : recentActivities.length === 0 ? (
                    <p className="activity-empty">
                      No recent activities found.
                    </p>
                  ) : (
                    recentActivities.map((activity, index) => (
                      <div
                        className="activity-row"
                        key={`${activity.tag}-${activity.createdAt}-${index}`}
                      >
                        <div className={`activity-icon ${activity.color}`}>
                          {activity.tag === "Admission" ? (
                            <GraduationCap size={18} />
                          ) : activity.tag === "Teacher" ? (
                            <Users size={18} />
                          ) : activity.tag === "Attendance" ? (
                            <CalendarCheck size={18} />
                          ) : (
                            <Wallet size={18} />
                          )}
                        </div>

                        <div className="activity-copy">
                          <b>{activity.title}</b>
                          <small>{activity.detail}</small>
                        </div>

                        <span className={`tag ${activity.color}`}>
                          {activity.tag}
                        </span>

                        <time>{activity.time}</time>
                        <MoreHorizontal size={18} className="muted" />
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="dashboard-footer-card">
                <div className="footer-mark">
                  <GraduationCap size={25} />
                </div>
                <b>LEARN • GROW • SUCCEED</b>
                <p>© 2026 ZAMORA · School & College Management</p>
              </section>
            </>
          ) : (
            <section className="panel module-panel">
              <div className="empty-state">
                <div className="empty-icon">
                  <BookOpen size={28} />
                </div>

                <h2>{active} management</h2>

                <p>
                  Open this module using the navigation menu to manage your
                  institution's records.
                </p>

                <button
                  className="primary-btn"
                  onClick={() => setActive("Overview")}
                >
                  <LayoutDashboard size={16} /> Back to overview
                </button>
              </div>
            </section>
          )}
        </div>

        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
          <button
            className="bottom-nav-item active"
            onClick={() => {
              setActive("Overview");
              setMobileOpen(false);
              router.push("/");
            }}
          >
            <HomeIcon size={21} />
            <span>Home</span>
          </button>

          <button
            className="bottom-nav-item"
            onClick={() => setMobileOpen(true)}
          >
            <Grid2X2 size={21} />
            <span>Modules</span>
          </button>

          <button
            className="bottom-nav-item"
            onClick={() => router.push("/messages")}
          >
            <span className="bottom-message-icon">
              <MessageSquare size={21} />
              <i>3</i>
            </span>
            <span>Messages</span>
          </button>

          <button
            className="bottom-nav-item"
            onClick={() => router.push("/settings")}
          >
            <Settings size={21} />
            <span>Settings</span>
          </button>
        </nav>
      </section>
    </main>
  );
}

function Stat({
  title,
  value,
  note,
  icon,
  tone
}: {
  title: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-top">
        <span>{title}</span>
        <div className={`stat-icon ${tone}`}>{icon}</div>
      </div>

      <div className="stat-value">{value}</div>

      <div className="stat-foot">
        <span>{note}</span>
      </div>
    </div>
  );
}

function Quick({
  icon,
  label,
  onClick,
  tone
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  tone: string;
}) {
  return (
    <button className={`quick-action ${tone}`} onClick={onClick}>
      <span>{icon}</span>
      <b>{label}</b>
      <ArrowUpRight size={15} />
    </button>
  );
}
