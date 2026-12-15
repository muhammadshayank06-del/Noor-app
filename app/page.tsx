
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, CalendarCheck,
  Wallet, ClipboardList, Bell, Settings, Search, Menu, ChevronDown,
  ArrowUpRight, MoreHorizontal, Plus, Download, TrendingUp, X,
  School, FileText, MessageSquare
} from "lucide-react";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href?: string;
};

const nav: NavItem[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Students", icon: GraduationCap, href: "/students" },
  { label: "Teachers", icon: Users, href: "/teachers" },
  { label: "Classes & Subjects", icon: BookOpen, href: "/classes" },
  { label: "Attendance", icon: CalendarCheck, href: "/attendance" },
  { label: "Fees", icon: Wallet, href: "/fees" },
  { label: "Examinations", icon: ClipboardList, href: "/examinations" },
  { label: "Exam Results", icon: ClipboardList, href: "/results" },
  { label: "Announcements", icon: Bell, href: "/announcements" },
  { label: "Homework", icon: FileText },
  { label: "Messages", icon: MessageSquare }
];

const activities = [
  { title: "New student admission", detail: "A new student record was added", time: "09:42 AM", tag: "Admission", color: "mint" },
  { title: "Attendance submitted", detail: "Class 10 – Section A", time: "09:15 AM", tag: "Attendance", color: "blue" },
  { title: "Fee payment received", detail: "Monthly tuition fee recorded", time: "Yesterday", tag: "Fees", color: "gold" }
];

export default function Home() {
  const router = useRouter();

  const [active, setActive] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [totalStudents, setTotalStudents] = useState<number | null>(null);
  const [totalTeachers, setTotalTeachers] = useState<number | null>(null);

  useEffect(() => {
    async function loadDashboardCounts() {
      if (!supabase) return;

      const [studentsResult, teachersResult] = await Promise.all([
        supabase
          .from("students")
          .select("*", { count: "exact", head: true }),
        supabase
          .from("teachers")
          .select("*", { count: "exact", head: true })
      ]);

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
    }

    loadDashboardCounts();
  }, []);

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

  return (
    <main className="shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <School size={23}/>
          </div>
          <div>
            <strong>NOOR<span>APP</span></strong>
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
          {nav.map((item) => {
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
                <span>{item.label}</span>
                {item.label === "Messages" && <i>3</i>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className="nav-item"
            onClick={() =>
              setNotice(
                "Settings will be configured with the college administrator."
              )
            }
          >
            <Settings size={18}/>
            <span>Settings</span>
          </button>

          <div className="help-card">
            <div className="help-icon">
              <Bell size={17}/>
            </div>
            <b>Need help?</b>
            <p>
              Contact your Noor App administrator for support.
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
                  value="94.6%"
                  change="+1.4%"
                  note="vs. yesterday"
                  icon={<CalendarCheck/>}
                  tone="purple"
                />

                <Stat
                  title="Fees collected"
                  value="Rs. 8.4L"
                  change="+12.5%"
                  note="this month"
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
                      <i className="dot absent"/> Absent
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
                        {[
                          ["Mon", 92, 6],
                          ["Tue", 95, 4],
                          ["Wed", 89, 9],
                          ["Thu", 97, 3],
                          ["Fri", 94, 5],
                          ["Sat", 0, 0],
                          ["Sun", 0, 0]
                        ].map(([day, p, a]) => (
                          <div
                            className="bar-group"
                            key={String(day)}
                          >
                            <div className="bar-stack">
                              <i style={{ height: `${p}%` }}/>
                              <i style={{ height: `${a}%` }}/>
                            </div>
                            <small>{day}</small>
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
                    onClick={() =>
                      setNotice(
                        "You are viewing the latest sample activity."
                      )
                    }
                  >
                    View all <ArrowUpRight size={15}/>
                  </button>
                </div>

                <div className="activity-list">
                  {activities.map((a, i) => (
                    <div className="activity-row" key={a.title}>
                      <div className={`activity-icon ${a.color}`}>
                        {i === 0 ? (
                          <GraduationCap size={18}/>
                        ) : i === 1 ? (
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
                  ))}
                </div>
              </section>

              <footer>
                © 2026 Noor App · School & College Management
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
