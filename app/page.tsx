
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { supabase } from "../lib/supabase";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck,
  Wallet, ClipboardList, Bell, Settings, Search, Menu, ChevronDown,
  ArrowUpRight, MoreHorizontal, Plus, Download, TrendingUp, X,
  FileText, MessageSquare, UserCog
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

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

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

  const [totalStudents, setTotalStudents] = useState<number | null>(null);
  const [totalTeachers, setTotalTeachers] = useState<number | null>(null);

  const [attendanceToday, setAttendanceToday] = useState("Loading...");
  const [weeklyAttendance, setWeeklyAttendance] = useState<AttendanceDay[]>([]);
  const [feesCollected, setFeesCollected] = useState<string>("Loading...");
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  useEffect(() => {
    let active = true;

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

      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

      if (
        profileError ||
        !profile ||
        !["admin", "platform_owner"].includes(profile.role)
      ) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (!active) return;

      setUserRole(profile.role);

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

      if (!active) return;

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
      active = false;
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

  const select = (label: string) => {
    setActive(label);
    setMobileOpen(false);

    const destination = nav.find(
      (item) => item.label === label
    )?.href;

    if (destination) {
      router.push(destination);
      return;
    }

    if (label !== "Overview") {
      setNotice(`${label} module is not connected yet.`);
    } else {
      setNotice("");
    }
  };

  const visibleNav = nav.filter(
    (item) => !item.ownerOnly || userRole === "platform_owner"
  );

  return (
    <main className="shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Image
              src="/file_0000000055748211b174e1d2b9053a9d.png"
              alt="ZAMORA original logo"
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
            <X/>
          </button>
        </div>

        <div className="school-switch">
          <div className="school-avatar">QA</div>
          <div>
            <b>Quaid-e-Azam Model</b>
            <small>College · Tazagra</small>
          </div>
          <ChevronDown size={16}/>
        </div>

        <p className="nav-caption">WORKSPACE</p>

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
                <Icon size={18}/>
                <span className="nav-title">{item.label}</span>
                {item.label === "Messages" && <i>3</i>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className="nav-item"
            onClick={() => router.push("/settings")}
          >
            <Settings size={18}/>
            <span className="nav-title">Settings</span>
          </button>

          <div className="help-card">
            <div className="help-icon">
              <Bell size={17}/>
            </div>
            <b>Need help?</b>
            <p>
              Contact your ZAMORA administrator for support.
            </p>
            <a href="mailto:muhammadshayank06@gmail.com">
              Get support ↗
            </a>
          </div>

          <div className="profile">
            <div className="profile-avatar">MS</div>
            <div>
              <b>College Admin</b>
              <small>Administrator</small>
            </div>
            <MoreHorizontal size={19}/>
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
              <Menu/>
            </button>

            <div className="crumb">
              Workspace <span>/</span> <b>{active}</b>
            </div>
          </div>

          <div className="top-actions">
            <div className="searchbox">
              <Search size={17}/>
              <input placeholder="Search anything..." />
            </div>

            <button
              className="icon-button notification"
              aria-label="Notifications"
            >
              <Bell size={19}/>
              <i/>
            </button>

            <button
              className="outline-btn"
              onClick={handleLogout}
            >
              Logout
            </button>

            <div className="top-user">
              <div className="profile-avatar">MS</div>
              <div>
                <b>Admin</b>
                <small>College</small>
              </div>
              <ChevronDown size={15}/>
            </div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">
                TUESDAY, DECEMBER 15, 2026
              </p>

              <h1>
                {active === "Overview"
                  ? "Good morning, Admin"
                  : active}
              </h1>

              <p className="subheading">
                {active === "Overview"
                  ? "Here’s what’s happening at your college today."
                  : `Manage ${active.toLowerCase()} for your institution.`}
              </p>
            </div>

            <div className="welcome-buttons">
              <button
                className="outline-btn"
                onClick={() =>
                  setNotice(
                    "Report export will be enabled after database setup."
                  )
                }
              >
                <Download size={16}/> Export report
              </button>

              <button
                className="primary-btn"
                onClick={() =>
                  setNotice(
                    "Add new record form will be connected to the live database next."
                  )
                }
              >
                <Plus size={17}/> Add new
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
                <X size={16}/>
              </button>
            </div>
          )}

          {active === "Overview" ? (
            <>
              <div className="stats-grid">
                <Stat
                  title="Total students"
                  value={
                    totalStudents === null
                      ? "Loading..."
                      : totalStudents.toLocaleString()
                  }
                  change=""
                  note="Registered students"
                  icon={<GraduationCap/>}
                  tone="green"
                />

                <Stat
                  title="Teaching staff"
                  value={
                    totalTeachers === null
                      ? "Loading..."
                      : totalTeachers.toLocaleString()
                  }
                  change=""
                  note="Registered teachers"
                  icon={<Users/>}
                  tone="blue"
                />

                <Stat
                  title="Attendance today"
                  value={attendanceToday}
                  change=""
                  note="Today's recorded attendance"
                  icon={<CalendarCheck/>}
                  tone="purple"
                />

                <Stat
                  title="Fees collected"
                  value={feesCollected}
                  change=""
                  note="Paid fees this month"
                  icon={<Wallet/>}
                  tone="orange"
                />
              </div>

              <div className="dashboard-grid">
                <section className="panel attendance-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Attendance overview</h2>
                      <p>Student attendance · This week</p>
                    </div>

                    <button className="select-btn">
                      This week <ChevronDown size={14}/>
                    </button>
                  </div>

                  <div className="chart-legend">
                    <span>
                      <i className="dot present"/> Present
                    </span>
                    <span>
                      <i className="dot absent"/> Other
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
                        <i/><i/><i/><i/><i/>
                      </div>

                      <div className="bars">
                        {weeklyAttendance.map((item) => (
                          <div
                            className="bar-group"
                            key={item.day}
                          >
                            <div className="bar-stack">
                              <i style={{ height: `${item.present}%` }}/>
                              <i style={{ height: `${item.other}%` }}/>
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
                      <p>Common tasks, all in one place</p>
                    </div>
                  </div>

                  <div className="quick-grid">
                    <Quick
                      icon={<UserPlusIcon/>}
                      label="Add student"
                      onClick={() => router.push("/students")}
                    />

                    <Quick
                      icon={<CalendarCheck/>}
                      label="Mark attendance"
                      onClick={() => select("Attendance")}
                    />

                    <Quick
                      icon={<Wallet/>}
                      label="Record fee"
                      onClick={() => select("Fees")}
                    />

                    <Quick
                      icon={<ClipboardList/>}
                      label="Add exam marks"
                      onClick={() => select("Exam Results")}
                    />
                  </div>
                </section>
              </div>

              <section className="panel activity-panel">
                <div className="panel-head">
                  <div>
                    <h2>Recent activity</h2>
                    <p>Latest updates from your college</p>
                  </div>

                  <button
                    className="text-btn"
                    onClick={() => router.refresh()}
                  >
                    Refresh <ArrowUpRight size={15}/>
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
                    recentActivities.map((a, i) => (
                      <div className="activity-row" key={`${a.tag}-${a.createdAt}-${i}`}>
                        <div className={`activity-icon ${a.color}`}>
                          {a.tag === "Admission" ? (
                            <GraduationCap size={18}/>
                          ) : a.tag === "Teacher" ? (
                            <Users size={18}/>
                          ) : a.tag === "Attendance" ? (
                            <CalendarCheck size={18}/>
                          ) : (
                            <Wallet size={18}/>
                          )}
                        </div>

                        <div className="activity-copy">
                          <b>{a.title}</b>
                          <small>{a.detail}</small>
                        </div>

                        <span className={`tag ${a.color}`}>
                          {a.tag}
                        </span>

                        <time>{a.time}</time>
                        <MoreHorizontal size={18} className="muted"/>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <footer>
                © 2026 ZAMORA · School & College Management
                <span>Built for better learning experiences.</span>
              </footer>
            </>
          ) : (
            <section className="panel module-panel">
              <div className="empty-state">
                <div className="empty-icon">
                  <BookOpen size={28}/>
                </div>

                <h2>{active} management</h2>

                <p>
                  This module is not connected yet. Use the available
                  management pages from the sidebar to work with your
                  college records.
                </p>

                <button
                  className="primary-btn"
                  onClick={() =>
                    setNotice(
                      `${active} module is not connected yet.`
                    )
                  }
                >
                  <Plus size={16}/> Create first record
                </button>
              </div>
            </section>
          )}
        </div>
      </section>
    </main>
  );
}

function Stat({
  title,
  value,
  change,
  note,
  icon,
  tone
}: {
  title: string;
  value: string;
  change: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <div className={`stat-icon ${tone}`}>{icon}</div>
      </div>

      <div className="stat-value">{value}</div>

      <div className="stat-foot">
        <b>
          {change && <><TrendingUp size={13}/>{change}</>}
        </b>
        <span>{note}</span>
      </div>
    </div>
  );
}

function Quick({
  icon,
  label,
  onClick
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-action" onClick={onClick}>
      <span>{icon}</span>
      <b>{label}</b>
      <ArrowUpRight size={15}/>
    </button>
  );
}

function UserPlusIcon() {
  return <Users size={19}/>;
}
