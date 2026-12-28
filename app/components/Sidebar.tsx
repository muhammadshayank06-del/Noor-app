"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { supabase } from "../../lib/supabase";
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
  Menu,
  ChevronDown,
  MoreHorizontal,
  X,
  FileText,
  MessageSquare,
  UserCog,
  FileCheck2,
  Receipt,
  ShieldAlert,
  LogOut,
} from "lucide-react";

type ModuleKey =
  | "admissions"
  | "fees"
  | "attendance"
  | "exams"
  | "payroll"
  | "messaging";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href: string;
  moduleKey?: ModuleKey;
};

const nav: NavItem[] = [
  { label: "Overview", icon: LayoutDashboard, href: "/" },
  { label: "Students", icon: GraduationCap, href: "/students", moduleKey: "admissions" },
  {
    label: "Student Applications",
    icon: FileCheck2,
    href: "/admin/applications",
    moduleKey: "admissions",
  },
  { label: "Teachers", icon: Users, href: "/teachers", moduleKey: "payroll" },
  { label: "Login Accounts", icon: UserCog, href: "/login-accounts" },
  { label: "Classes & Subjects", icon: BookOpen, href: "/classes" },
  { label: "Attendance", icon: CalendarCheck, href: "/attendance", moduleKey: "attendance" },
  { label: "Fees", icon: Wallet, href: "/fees", moduleKey: "fees" },
  { label: "Fee Reports", icon: FileText, href: "/fees/reports", moduleKey: "fees" },
  { label: "Expenses", icon: Receipt, href: "/expenses", moduleKey: "fees" },
  { label: "Examinations", icon: ClipboardList, href: "/examinations", moduleKey: "exams" },
  { label: "Exam Results", icon: ClipboardList, href: "/results", moduleKey: "exams" },
  { label: "Announcements", icon: Bell, href: "/announcements" },
  { label: "Homework", icon: FileText, href: "/homework" },
  { label: "Timetable", icon: CalendarCheck, href: "/timetable" },
  { label: "Messages", icon: MessageSquare, href: "/messages", moduleKey: "messaging" },
];

const SIDEBAR_CSS = `
  .zamora-global-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 60;
    width: 274px;
    max-width: 84vw;
    display: flex;
    flex-direction: column;
    padding: 20px 16px;
    border-right: 1px solid #e6dccb;
    background: linear-gradient(180deg, #fffdf9 0%, #f8f2e7 100%);
    box-shadow: 12px 0 36px rgba(69, 55, 29, 0.14);
    transform: translateX(-105%);
    transition: transform 0.24s ease;
    overflow-y: auto;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-global-sidebar.open {
    transform: translateX(0);
  }

  @media (min-width: 1024px) {
    .zamora-global-sidebar {
      position: sticky;
      top: 0;
      height: 100vh;
      flex-shrink: 0;
      transform: none;
      box-shadow: none;
    }
  }

  .zamora-global-scrim {
    position: fixed;
    inset: 0;
    z-index: 50;
    border: 0;
    background: rgba(34, 30, 46, 0.42);
    backdrop-filter: blur(2px);
    cursor: pointer;
  }

  @media (min-width: 1024px) {
    .zamora-global-scrim {
      display: none;
    }
  }

  .zamora-mobile-fab {
    position: fixed;
    bottom: 86px;
    left: 16px;
    z-index: 45;
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: #fffdf7;
    color: #5c576b;
    box-shadow: 0 6px 18px rgba(69, 55, 29, 0.18);
    cursor: pointer;
  }

  @media (min-width: 1024px) {
    .zamora-mobile-fab {
      display: none;
    }
  }

  .zamora-global-sidebar .brand {
    display: flex;
    align-items: center;
    gap: 11px;
    padding-bottom: 14px;
  }

  .zamora-global-sidebar .brand-mark {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    overflow: hidden;
    border: 1px solid #dfc99f;
    border-radius: 13px;
    background: #fffdf7;
    display: grid;
    place-items: center;
  }

  .zamora-global-sidebar .brand-logo-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .zamora-global-sidebar .brand-copy {
    flex: 1;
    min-width: 0;
  }

  .zamora-global-sidebar .brand-title {
    display: block;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
    letter-spacing: 0.8px;
  }

  .zamora-global-sidebar .brand-copy small {
    display: block;
    margin-top: 2px;
    color: #9e7b3f;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1px;
  }

  .zamora-global-sidebar .close-menu {
    width: 34px;
    height: 34px;
    display: grid;
    place-items: center;
    border: 1px solid #e6dccb;
    border-radius: 10px;
    background: #ffffff;
    color: #5c576b;
    cursor: pointer;
  }

  @media (min-width: 1024px) {
    .zamora-global-sidebar .close-menu {
      display: none;
    }
  }

  .zamora-global-sidebar .school-switch {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    margin-bottom: 12px;
    border: 1px solid #e6dccb;
    border-radius: 14px;
    background: #ffffff;
    color: #454258;
  }

  .zamora-global-sidebar .school-avatar {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    overflow: hidden;
    display: grid;
    place-items: center;
    border-radius: 10px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 800;
  }

  .zamora-global-sidebar .school-copy {
    flex: 1;
    min-width: 0;
  }

  .zamora-global-sidebar .school-copy b {
    display: block;
    font-size: 12.5px;
    font-weight: 800;
    color: #3d3a4f;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-global-sidebar .school-copy small {
    display: block;
    font-size: 11px;
    color: #85899b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-grace-pill {
    margin-bottom: 12px;
    padding: 8px 10px;
    border: 1px solid #f0d394;
    border-radius: 10px;
    background: #fff7e6;
    color: #8c5a08;
    font-size: 11.5px;
    font-weight: 700;
    line-height: 1.4;
  }

  .zamora-global-sidebar .nav-caption {
    margin: 0 0 8px 8px;
    color: #9b97a6;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.2px;
  }

  .zamora-global-sidebar nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .zamora-global-sidebar .nav-item {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    padding: 10px 12px;
    border: 1px solid transparent;
    border-radius: 12px;
    background: transparent;
    color: #5c576b;
    font-size: 13.5px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
    transition: all 0.16s ease;
  }

  .zamora-global-sidebar .nav-item:hover {
    background: #f5eee0;
    color: #3d3a4f;
  }

  .zamora-global-sidebar .nav-item.selected {
    border-color: #dfc99f;
    background: linear-gradient(135deg, #f8ecd1, #efe0be);
    color: #6b4f26;
    font-weight: 800;
  }

  .zamora-global-sidebar .nav-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-global-sidebar .nav-item i {
    font-style: normal;
    padding: 2px 7px;
    border-radius: 999px;
    background: #be4b68;
    color: #ffffff;
    font-size: 10.5px;
    font-weight: 800;
  }

  .zamora-global-sidebar .nav-item i.gold-pill {
    background: #b99250;
    color: #fffdf7;
  }

  .zamora-global-sidebar .sidebar-bottom {
    margin-top: auto;
    padding-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .zamora-global-sidebar .help-card {
    padding: 14px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: linear-gradient(135deg, #fffdf7, #f6ebd4);
  }

  .zamora-global-sidebar .help-icon {
    width: 30px;
    height: 30px;
    margin-bottom: 8px;
    display: grid;
    place-items: center;
    border-radius: 9px;
    background: #f1dfbb;
    color: #8f6d34;
  }

  .zamora-global-sidebar .help-card b {
    display: block;
    color: #454258;
    font-size: 13px;
    font-weight: 800;
  }

  .zamora-global-sidebar .help-card p {
    margin: 4px 0 8px;
    color: #7d798a;
    font-size: 11.5px;
    line-height: 1.45;
  }

  .zamora-global-sidebar .help-card a {
    color: #8f6d34;
    font-size: 12px;
    font-weight: 800;
    text-decoration: none;
  }

  .zamora-global-sidebar .profile {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border: 1px solid #e6dccb;
    border-radius: 14px;
    background: #ffffff;
  }

  .zamora-global-sidebar .profile-avatar {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 999px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13px;
    font-weight: 800;
  }

  .zamora-global-sidebar .profile-copy {
    flex: 1;
    min-width: 0;
  }

  .zamora-global-sidebar .profile-copy b {
    display: block;
    color: #3d3a4f;
    font-size: 12.5px;
    font-weight: 800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-global-sidebar .profile-copy small {
    display: block;
    color: #85899b;
    font-size: 11px;
  }

  /* SUSPENDED / EXPIRED CAMPUS OVERLAY */
  .zamora-suspended-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: linear-gradient(180deg, rgba(43, 33, 21, 0.92), rgba(43, 33, 21, 0.97));
    backdrop-filter: blur(6px);
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-suspended-card {
    width: 100%;
    max-width: 460px;
    padding: 32px 26px;
    border: 1px solid #e6dccb;
    border-radius: 20px;
    background: #fffdf9;
    text-align: center;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
  }

  @media print {
    .zamora-global-sidebar,
    .zamora-global-scrim,
    .zamora-mobile-fab,
    .zamora-suspended-overlay {
      display: none !important;
    }
  }
`;

const ALL_MODULE_KEYS: ModuleKey[] = [
  "admissions",
  "fees",
  "attendance",
  "exams",
  "payroll",
  "messaging",
];

function getDaysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const end = new Date(dateStr);
  if (Number.isNaN(end.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userName, setUserName] = useState("ZAMORA Admin");
  const [userRole, setUserRole] = useState<string>("admin");
  const [institutionName, setInstitutionName] = useState("ZAMORA Workspace");
  const [institutionSubtitle, setInstitutionSubtitle] = useState("Institution Portal");
  const [institutionLogoUrl, setInstitutionLogoUrl] = useState<string | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingApplications, setPendingApplications] = useState(0);

  // Agreement enforcement state
  const [enabledModules, setEnabledModules] = useState<string[]>(ALL_MODULE_KEYS);
  const [campusStatus, setCampusStatus] = useState<string>("active");
  const [suspensionReason, setSuspensionReason] = useState<string | null>(null);
  const [contractEndDate, setContractEndDate] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMeta() {
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !active) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile || !active) return;
      setUserName(profile.full_name || "Institution Admin");
      setUserRole(profile.role || "admin");

      if (profile.institution_id) {
        const [{ data: inst }, { count: unread }, { count: pending }] =
          await Promise.all([
            supabase
              .from("institutions")
              .select(
                "name, code, logo_url, status, enabled_modules, suspension_reason, contract_end_date"
              )
              .eq("id", profile.institution_id)
              .maybeSingle(),
            supabase
              .from("messages")
              .select("*", { count: "exact", head: true })
              .eq("receiver_id", user.id)
              .eq("is_read", false),
            supabase
              .from("student_applications")
              .select("*", { count: "exact", head: true })
              .eq("institution_id", profile.institution_id)
              .eq("status", "Pending"),
          ]);

        if (!active) return;
        if (inst) {
          setInstitutionName(inst.name || "ZAMORA Institution");
          setInstitutionSubtitle(inst.code || "School Management");
          setInstitutionLogoUrl(inst.logo_url || null);
          setCampusStatus(inst.status || "active");
          setSuspensionReason(inst.suspension_reason || null);
          setContractEndDate(inst.contract_end_date || null);
          if (Array.isArray(inst.enabled_modules)) {
            setEnabledModules(inst.enabled_modules.map((m: unknown) => String(m)));
          }
        }
        setUnreadMessages(unread ?? 0);
        setPendingApplications(pending ?? 0);
      }
    }

    void loadMeta();
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace("/login");
  }

  const firstName = userName.trim().split(/\s+/)[0] || "Admin";
  const isBlocked =
    userRole !== "platform_owner" &&
    (campusStatus === "suspended" || campusStatus === "expired");
  const isGrace = userRole !== "platform_owner" && campusStatus === "grace";
  const daysLeft = getDaysUntil(contractEndDate);
  const expiringSoon =
    userRole !== "platform_owner" &&
    daysLeft !== null &&
    daysLeft >= 0 &&
    daysLeft <= 30;

  const visibleNav = nav.filter((item) => {
    if (userRole === "platform_owner") return true;
    if (!item.moduleKey) return true;
    return enabledModules.includes(item.moduleKey);
  });

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SIDEBAR_CSS }} />

      {isBlocked && (
        <div className="zamora-suspended-overlay" role="alertdialog" aria-modal="true">
          <div className="zamora-suspended-card">
            <div
              style={{
                width: 56,
                height: 56,
                margin: "0 auto 14px",
                borderRadius: 16,
                background: "#fff1f2",
                border: "1px solid #f4c7cb",
                color: "#b42318",
                display: "grid",
                placeItems: "center",
              }}
            >
              <ShieldAlert size={28} />
            </div>
            <h2 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 800, color: "#2b2115" }}>
              {campusStatus === "expired"
                ? "Agreement Expired"
                : "Account Suspended"}
            </h2>
            <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "#6d5c46", lineHeight: 1.55 }}>
              {suspensionReason ||
                "Access to this campus portal is temporarily paused due to pending dues or agreement renewal."}
            </p>
            <p style={{ margin: "0 0 20px", fontSize: 12.5, color: "#8f6d34", fontWeight: 700 }}>
              Support: Mon–Sat, 9:00 AM – 5:00 PM
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <a
                href="mailto:muhammadshayank06@gmail.com"
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Contact Support
              </a>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "10px 16px",
                  borderRadius: 10,
                  border: "1px solid #dccfb8",
                  background: "#faf6ed",
                  color: "#4a3b28",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        className="zamora-mobile-fab"
        onClick={() => setMobileOpen(true)}
        aria-label="Open sidebar menu"
      >
        <Menu size={20} />
      </button>

      <aside className={`zamora-global-sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Image
              src="/IMG_20261221_082200.jpg"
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
            <X size={20} />
          </button>
        </div>

        <div className="school-switch">
          <div className="school-avatar">
            {institutionLogoUrl ? (
              <img
                src={institutionLogoUrl}
                alt={`${institutionName} Logo`}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              institutionName.slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="school-copy">
            <b>{institutionName}</b>
            <small>{institutionSubtitle}</small>
          </div>
          <ChevronDown size={16} />
        </div>

        {isGrace && (
          <div className="zamora-grace-pill">
            Payment due reminder: Please clear dues to avoid service interruption.
          </div>
        )}

        <p className="nav-caption">MAIN WORKSPACE</p>

        <nav>
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isSelected =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href + "/"));

            return (
              <button
                key={item.label}
                className={`nav-item ${isSelected ? "selected" : ""}`}
                onClick={() => {
                  setMobileOpen(false);
                  router.push(item.href);
                }}
              >
                <Icon size={18} />
                <span className="nav-title">{item.label}</span>
                {item.label === "Student Applications" &&
                  pendingApplications > 0 && (
                    <i className="gold-pill">{pendingApplications}</i>
                  )}
                {item.label === "Messages" && unreadMessages > 0 && (
                  <i>{unreadMessages}</i>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${pathname === "/settings" ? "selected" : ""}`}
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
            <p>
              Support: Mon–Sat, 9:00 AM – 5:00 PM
              {expiringSoon ? ` • Agreement renews in ${daysLeft}d` : ""}
            </p>
            <a href="mailto:muhammadshayank06@gmail.com">Get support ↗</a>
          </div>

          <div className="profile">
            <div className="profile-avatar">
              {firstName.slice(0, 1).toUpperCase()}
            </div>
            <div className="profile-copy">
              <b>{userName}</b>
              <small>
                {userRole === "platform_owner" ? "Platform Owner" : "Administrator"}
              </small>
            </div>
            <MoreHorizontal size={19} />
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button
          className="zamora-global-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}
    </>
  );
}
