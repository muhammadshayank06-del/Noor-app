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
  Home as HomeIcon,
  FileCheck2,
  Building2,
  ShieldCheck,
  CheckCircle2,
  PauseCircle,
  KeyRound,
} from "lucide-react";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href?: string;
  ownerOnly?: boolean;
  institutionOnly?: boolean;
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
  {
    label: "Institutions & Codes",
    icon: Building2,
    href: "/owner",
    ownerOnly: true,
  },
  {
    label: "User Management",
    icon: UserCog,
    href: "/users",
    ownerOnly: true,
  },
  {
    label: "Students",
    icon: GraduationCap,
    href: "/students",
    institutionOnly: true,
  },
  {
    label: "Student Applications",
    icon: FileCheck2,
    href: "/admin/applications",
    institutionOnly: true,
  },
  {
    label: "Teachers",
    icon: Users,
    href: "/teachers",
    institutionOnly: true,
  },
  {
    label: "Login Accounts",
    icon: UserCog,
    href: "/login-accounts",
    institutionOnly: true,
  },
  {
    label: "Classes & Subjects",
    icon: BookOpen,
    href: "/classes",
    institutionOnly: true,
  },
  {
    label: "Attendance",
    icon: CalendarCheck,
    href: "/attendance",
    institutionOnly: true,
  },
  {
    label: "Fees",
    icon: Wallet,
    href: "/fees",
    institutionOnly: true,
  },
  {
    label: "Fee Reports",
    icon: FileText,
    href: "/fees/reports",
    institutionOnly: true,
  },
  {
    label: "Examinations",
    icon: ClipboardList,
    href: "/examinations",
    institutionOnly: true,
  },
  {
    label: "Exam Results",
    icon: ClipboardList,
    href: "/results",
    institutionOnly: true,
  },
  {
    label: "Announcements",
    icon: Bell,
    href: "/announcements",
    institutionOnly: true,
  },
  {
    label: "Homework",
    icon: FileText,
    href: "/homework",
    institutionOnly: true,
  },
  {
    label: "Timetable",
    icon: CalendarCheck,
    href: "/timetable",
    institutionOnly: true,
  },
  {
    label: "Messages",
    icon: MessageSquare,
    href: "/messages",
    institutionOnly: true,
  },
];

const ZAMORA_DASHBOARD_CSS = `
  .zamora-shell {
    min-height: 100vh;
    width: 100%;
    overflow-x: hidden;
    display: flex;
    background: #f8f5ee;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-shell *,
  .zamora-shell *::before,
  .zamora-shell *::after {
    box-sizing: border-box;
  }

  /* Sidebar */
  .zamora-shell .sidebar {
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
  }

  .zamora-shell .sidebar.open {
    transform: translateX(0);
  }

  @media (min-width: 1024px) {
    .zamora-shell .sidebar {
      position: sticky;
      top: 0;
      height: 100vh;
      transform: none;
      box-shadow: none;
    }
  }

  .zamora-shell .scrim {
    position: fixed;
    inset: 0;
    z-index: 50;
    border: 0;
    background: rgba(34, 30, 46, 0.42);
    backdrop-filter: blur(2px);
    cursor: pointer;
  }

  @media (min-width: 1024px) {
    .zamora-shell .scrim {
      display: none;
    }
  }

  .zamora-shell .brand {
    display: flex;
    align-items: center;
    gap: 11px;
    padding-bottom: 14px;
  }

  .zamora-shell .brand-mark {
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

  .zamora-shell .brand-logo-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .zamora-shell .brand-copy {
    flex: 1;
    min-width: 0;
  }

  .zamora-shell .brand-title {
    display: block;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
    letter-spacing: 0.8px;
  }

  .zamora-shell .brand-copy small {
    display: block;
    margin-top: 2px;
    color: #9e7b3f;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1px;
  }

  .zamora-shell .close-menu {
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
    .zamora-shell .close-menu {
      display: none;
    }
  }

  .zamora-shell .school-switch {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    margin-bottom: 16px;
    border: 1px solid #e6dccb;
    border-radius: 14px;
    background: #ffffff;
    color: #454258;
  }

  .zamora-shell .school-avatar {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 10px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 800;
  }

  .zamora-shell .school-copy {
    flex: 1;
    min-width: 0;
  }

  .zamora-shell .school-copy b {
    display: block;
    font-size: 12.5px;
    font-weight: 800;
    color: #3d3a4f;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-shell .school-copy small {
    display: block;
    font-size: 11px;
    color: #85899b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-shell .nav-caption {
    margin: 0 0 8px 8px;
    color: #9b97a6;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.2px;
  }

  .zamora-shell nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .zamora-shell .nav-item {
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

  .zamora-shell .nav-item:hover {
    background: #f5eee0;
    color: #3d3a4f;
  }

  .zamora-shell .nav-item.selected {
    border-color: #dfc99f;
    background: linear-gradient(135deg, #f8ecd1, #efe0be);
    color: #6b4f26;
    font-weight: 800;
  }

  .zamora-shell .nav-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-shell .nav-item i {
    font-style: normal;
    padding: 2px 7px;
    border-radius: 999px;
    background: #be4b68;
    color: #ffffff;
    font-size: 10.5px;
    font-weight: 800;
  }

  .zamora-shell .nav-item i.gold-pill {
    background: #b99250;
    color: #fffdf7;
  }

  .zamora-shell .sidebar-bottom {
    margin-top: auto;
    padding-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .zamora-shell .help-card {
    padding: 14px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: linear-gradient(135deg, #fffdf7, #f6ebd4);
  }

  .zamora-shell .help-icon {
    width: 30px;
    height: 30px;
    margin-bottom: 8px;
    display: grid;
    place-items: center;
    border-radius: 9px;
    background: #f1dfbb;
    color: #8f6d34;
  }

  .zamora-shell .help-card b {
    display: block;
    color: #454258;
    font-size: 13px;
    font-weight: 800;
  }

  .zamora-shell .help-card p {
    margin: 4px 0 8px;
    color: #7d798a;
    font-size: 11.5px;
    line-height: 1.45;
  }

  .zamora-shell .help-card a {
    color: #8f6d34;
    font-size: 12px;
    font-weight: 800;
    text-decoration: none;
  }

  .zamora-shell .profile {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border: 1px solid #e6dccb;
    border-radius: 14px;
    background: #ffffff;
  }

  .zamora-shell .profile-avatar {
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

  .zamora-shell .profile-copy {
    flex: 1;
    min-width: 0;
  }

  .zamora-shell .profile-copy b {
    display: block;
    color: #3d3a4f;
    font-size: 12.5px;
    font-weight: 800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-shell .profile-copy small {
    display: block;
    color: #85899b;
    font-size: 11px;
  }

  /* Main Area & Topbar */
  .zamora-shell .main-area {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding-bottom: 84px;
  }

  @media (min-width: 1024px) {
    .zamora-shell .main-area {
      padding-bottom: 32px;
    }
  }

  .zamora-shell .topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px 16px;
    border-bottom: 1px solid #ebe2d2;
    background: rgba(255, 253, 248, 0.92);
    backdrop-filter: blur(8px);
  }

  @media (min-width: 640px) {
    .zamora-shell .topbar {
      padding: 14px 26px;
    }
  }

  .zamora-shell .top-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .zamora-shell .menu-button {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border: 1px solid #dfc99f;
    border-radius: 11px;
    background: #fffdf7;
    color: #5c576b;
    cursor: pointer;
  }

  @media (min-width: 1024px) {
    .zamora-shell .menu-button {
      display: none;
    }
  }

  .zamora-shell .crumb {
    color: #85899b;
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .zamora-shell .crumb span {
    margin: 0 5px;
    color: #c5b9a3;
  }

  .zamora-shell .crumb b {
    color: #454258;
    font-weight: 800;
  }

  .zamora-shell .top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .zamora-shell .searchbox {
    display: none;
    align-items: center;
    gap: 8px;
    width: 220px;
    height: 38px;
    padding: 0 12px;
    border: 1px solid #e3d8c5;
    border-radius: 11px;
    background: #ffffff;
    color: #85899b;
  }

  @media (min-width: 720px) {
    .zamora-shell .searchbox {
      display: flex;
    }
  }

  .zamora-shell .searchbox input {
    width: 100%;
    border: 0;
    outline: none;
    background: transparent;
    color: #30344b;
    font-size: 13px;
  }

  .zamora-shell .icon-button {
    position: relative;
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    border: 1px solid #e6dccb;
    border-radius: 11px;
    background: #ffffff;
    color: #5c576b;
    cursor: pointer;
  }

  .zamora-shell .icon-button.notification i {
    position: absolute;
    top: 8px;
    right: 9px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #be4b68;
  }

  .zamora-shell .top-user {
    display: none;
    align-items: center;
    gap: 9px;
    padding: 4px 10px 4px 4px;
    border: 1px solid #e6dccb;
    border-radius: 999px;
    background: #ffffff;
  }

  @media (min-width: 860px) {
    .zamora-shell .top-user {
      display: flex;
    }
  }

  .zamora-shell .top-user b {
    display: block;
    font-size: 12px;
    font-weight: 800;
    color: #3d3a4f;
    line-height: 1.1;
  }

  .zamora-shell .top-user small {
    display: block;
    font-size: 10.5px;
    color: #85899b;
  }

  /* Content Container */
  .zamora-shell .content {
    width: 100%;
    max-width: 1240px;
    margin: 0 auto;
    padding: 18px 16px 28px;
  }

  @media (min-width: 640px) {
    .zamora-shell .content {
      padding: 24px 26px 36px;
    }
  }

  /* Welcome Hero Card */
  .zamora-shell .hero-banner {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 22px;
    border: 1px solid #dfc99f;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 90% 15%, #f0deb8 0%, transparent 46%),
      radial-gradient(ellipse at 12% 95%, #ebe8f4 0%, transparent 48%),
      linear-gradient(125deg, #fffdf8 0%, #f6efe1 58%, #f4ede8 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 640px) {
    .zamora-shell .hero-banner {
      padding: 30px 34px;
    }
  }

  .zamora-shell .hero-decoration {
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
  }

  .zamora-shell .hero-decoration-one {
    top: -50px;
    right: -30px;
    width: 210px;
    height: 210px;
    border: 1px solid rgba(197, 160, 93, 0.24);
  }

  .zamora-shell .hero-decoration-two {
    bottom: -70px;
    right: 60px;
    width: 170px;
    height: 170px;
    border: 1px solid rgba(197, 160, 93, 0.18);
  }

  .zamora-shell .hero-content {
    position: relative;
    z-index: 1;
    min-width: 0;
  }

  .zamora-shell .hero-script {
    margin: 0;
    color: #9e7b3f;
    font-family: Georgia, "Times New Roman", serif;
    font-style: italic;
    font-size: 21px;
    font-weight: 700;
  }

  .zamora-shell .hero-name {
    margin: 4px 0 10px;
    color: #3d3a4f;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  @media (min-width: 640px) {
    .zamora-shell .hero-name {
      font-size: 27px;
    }
  }

  .zamora-shell .hero-role {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 12px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.88);
    color: #6b4f26;
    font-size: 12px;
    font-weight: 700;
  }

  .zamora-shell .hero-tagline {
    margin: 12px 0 3px;
    color: #7d798a;
    font-size: 13px;
  }

  .zamora-shell .hero-date {
    margin: 0;
    color: #9b97a6;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zamora-shell .hero-emblem {
    position: relative;
    z-index: 1;
    flex-shrink: 0;
    width: 82px;
    height: 82px;
    display: grid;
    place-items: center;
    border: 1px solid #dfc99f;
    border-radius: 50%;
    background: rgba(255, 253, 247, 0.72);
  }

  @media (min-width: 640px) {
    .zamora-shell .hero-emblem {
      width: 102px;
      height: 102px;
    }
  }

  .zamora-shell .hero-emblem-inner {
    width: 64px;
    height: 64px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border: 1px solid #c9a768;
    border-radius: 50%;
    background: #fffdf7;
    color: #9e7b3f;
  }

  @media (min-width: 640px) {
    .zamora-shell .hero-emblem-inner {
      width: 80px;
      height: 80px;
    }
  }

  .zamora-shell .hero-emblem-inner span {
    margin-top: -2px;
    font-family: Georgia, serif;
    font-size: 13px;
    font-weight: 800;
  }

  /* Overview Header & Action Buttons */
  .zamora-shell .welcome-row {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-bottom: 20px;
  }

  @media (min-width: 760px) {
    .zamora-shell .welcome-row {
      flex-direction: row;
      align-items: flex-end;
      justify-content: space-between;
    }
  }

  .zamora-shell .eyebrow {
    margin: 0 0 6px;
    color: #92713f;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zamora-shell .welcome-row h1 {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  @media (min-width: 640px) {
    .zamora-shell .welcome-row h1 {
      font-size: 28px;
    }
  }

  .zamora-shell .subheading {
    margin: 5px 0 0;
    color: #7d798a;
    font-size: 13.5px;
  }

  .zamora-shell .welcome-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .zamora-shell .outline-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 40px;
    padding: 0 15px;
    border: 1px solid #dfc99f;
    border-radius: 12px;
    background: #fffdf8;
    color: #454258;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.16s ease, border-color 0.16s ease;
  }

  .zamora-shell .outline-btn:hover {
    background: #faf3e4;
    border-color: #c5a05d;
  }

  .zamora-shell .logout-btn {
    min-height: 36px;
    padding: 0 12px;
    font-size: 12.5px;
  }

  .zamora-shell .primary-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 40px;
    padding: 0 17px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 5px 14px rgba(167, 134, 75, 0.24);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }

  .zamora-shell .primary-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 7px 18px rgba(167, 134, 75, 0.34);
  }

  .zamora-shell .notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 13px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 600;
  }

  .zamora-shell .notice button {
    border: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  /* KPI Stats Grid */
  .zamora-shell .stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 960px) {
    .zamora-shell .stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zamora-shell .stat-card {
    position: relative;
    overflow: hidden;
    padding: 16px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  @media (min-width: 640px) {
    .zamora-shell .stat-card {
      padding: 18px 20px;
    }
  }

  .zamora-shell .stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zamora-shell .stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zamora-shell .stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zamora-shell .stat-card.blue::before {
    background: linear-gradient(90deg, #8aaee6, #4b74b8);
  }

  .zamora-shell .stat-card.rose::before {
    background: linear-gradient(90deg, #e59ab0, #be4b68);
  }

  .zamora-shell .stat-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    color: #5c576b;
    font-size: 12.5px;
    font-weight: 700;
  }

  .zamora-shell .stat-icon {
    width: 36px;
    height: 36px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 11px;
  }

  .zamora-shell .stat-icon svg {
    width: 18px;
    height: 18px;
  }

  .zamora-shell .stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  .zamora-shell .stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zamora-shell .stat-icon.blue {
    background: #e4ecfa;
    color: #4b74b8;
  }

  .zamora-shell .stat-icon.rose {
    background: #f8e4ea;
    color: #be4b68;
  }

  .zamora-shell .stat-value {
    margin: 12px 0 6px;
    color: #3d3a4f;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.15;
  }

  @media (min-width: 640px) {
    .zamora-shell .stat-value {
      font-size: 25px;
    }
  }

  .zamora-shell .stat-foot {
    color: #85899b;
    font-size: 11.5px;
    font-weight: 600;
  }

  /* Panels & Charts */
  .zamora-shell .dashboard-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
    margin-bottom: 18px;
  }

  @media (min-width: 960px) {
    .zamora-shell .dashboard-grid {
      grid-template-columns: 1.35fr 1fr;
      gap: 20px;
    }
  }

  .zamora-shell .panel {
    padding: 20px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 8px 24px rgba(89, 72, 39, 0.06);
  }

  .zamora-shell .panel-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }

  .zamora-shell .panel-head h2 {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zamora-shell .panel-head p {
    margin: 4px 0 0;
    color: #85899b;
    font-size: 12.5px;
  }

  .zamora-shell .panel-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 11px;
    border: 1px solid #dfc99f;
    border-radius: 999px;
    background: #fffdf7;
    color: #7c5e2c;
    font-size: 11.5px;
    font-weight: 700;
  }

  .zamora-shell .chart-legend {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 14px;
    font-size: 12px;
    font-weight: 700;
    color: #5c576b;
  }

  .zamora-shell .chart-legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .zamora-shell .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    display: inline-block;
  }

  .zamora-shell .dot.present {
    background: #32866a;
  }

  .zamora-shell .dot.absent {
    background: #d9bd83;
  }

  .zamora-shell .chart {
    display: flex;
    gap: 10px;
    height: 190px;
  }

  .zamora-shell .y-labels {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding-bottom: 22px;
    color: #9b97a6;
    font-size: 10.5px;
    font-weight: 600;
  }

  .zamora-shell .chart-main {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
  }

  .zamora-shell .grid-lines {
    position: absolute;
    inset: 0 0 22px 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    pointer-events: none;
  }

  .zamora-shell .grid-lines i {
    display: block;
    border-top: 1px dashed #e6dccb;
  }

  .zamora-shell .bars {
    position: relative;
    z-index: 1;
    flex: 1;
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 8px;
    align-items: end;
  }

  .zamora-shell .bar-group {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
  }

  .zamora-shell .bar-stack {
    width: 100%;
    max-width: 24px;
    height: calc(100% - 22px);
    display: flex;
    flex-direction: column-reverse;
    overflow: hidden;
    border-radius: 8px;
    background: #f2ece0;
  }

  .zamora-shell .bar-stack i:first-child {
    display: block;
    width: 100%;
    background: linear-gradient(180deg, #54a889, #32866a);
  }

  .zamora-shell .bar-stack i:last-child {
    display: block;
    width: 100%;
    background: #e5c98b;
  }

  .zamora-shell .bar-group small {
    color: #7d798a;
    font-size: 11px;
    font-weight: 700;
  }

  /* Quick Actions Grid */
  .zamora-shell .quick-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .zamora-shell .quick-action {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    min-height: 92px;
    padding: 14px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #ffffff;
    color: #3d3a4f;
    text-align: left;
    cursor: pointer;
    transition: transform 0.16s ease, border-color 0.16s ease;
  }

  .zamora-shell .quick-action:hover {
    transform: translateY(-2px);
    border-color: #c5a05d;
  }

  .zamora-shell .quick-action span {
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border-radius: 11px;
  }

  .zamora-shell .quick-action.mint span {
    background: #dff0e7;
    color: #32866a;
  }

  .zamora-shell .quick-action.blue span {
    background: #e4ecfa;
    color: #4b74b8;
  }

  .zamora-shell .quick-action.gold span {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zamora-shell .quick-action.rose span {
    background: #f8e4ea;
    color: #be4b68;
  }

  .zamora-shell .quick-action b {
    margin-top: 12px;
    font-size: 13px;
    font-weight: 800;
  }

  .zamora-shell .quick-action > svg {
    position: absolute;
    top: 14px;
    right: 14px;
    color: #9b97a6;
  }

  /* Privacy Notice Card for Platform Owner */
  .zamora-shell .privacy-guard-box {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 14px;
    padding: 18px;
    border: 1px solid #dfc99f;
    border-radius: 16px;
    background: linear-gradient(135deg, #fffdf8, #f7eedb);
  }

  .zamora-shell .privacy-guard-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    width: fit-content;
    padding: 4px 10px;
    border-radius: 999px;
    background: #dff0e7;
    color: #276e56;
    font-size: 11px;
    font-weight: 800;
  }

  .zamora-shell .privacy-guard-box h3 {
    margin: 0;
    color: #3d3a4f;
    font-size: 15px;
    font-weight: 800;
  }

  .zamora-shell .privacy-guard-box p {
    margin: 0;
    color: #6b6778;
    font-size: 12.5px;
    line-height: 1.55;
  }

  /* Recent Activity */
  .zamora-shell .activity-panel {
    margin-bottom: 18px;
  }

  .zamora-shell .text-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 0;
    background: transparent;
    color: #92713f;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
  }

  .zamora-shell .activity-list {
    display: flex;
    flex-direction: column;
  }

  .zamora-shell .activity-empty {
    padding: 20px 0;
    text-align: center;
    color: #85899b;
    font-size: 13px;
  }

  .zamora-shell .activity-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 0;
    border-bottom: 1px solid #efe7d8;
  }

  .zamora-shell .activity-row:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  .zamora-shell .activity-icon {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 11px;
  }

  .zamora-shell .activity-icon.mint {
    background: #dff0e7;
    color: #32866a;
  }

  .zamora-shell .activity-icon.blue {
    background: #e4ecfa;
    color: #4b74b8;
  }

  .zamora-shell .activity-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zamora-shell .activity-copy {
    flex: 1;
    min-width: 0;
  }

  .zamora-shell .activity-copy b {
    display: block;
    color: #3d3a4f;
    font-size: 13.5px;
    font-weight: 800;
  }

  .zamora-shell .activity-copy small {
    display: block;
    margin-top: 2px;
    color: #85899b;
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .zamora-shell .tag {
    display: none;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
  }

  @media (min-width: 640px) {
    .zamora-shell .tag {
      display: inline-flex;
    }
  }

  .zamora-shell .tag.mint {
    background: #dff0e7;
    color: #276e56;
  }

  .zamora-shell .tag.blue {
    background: #e4ecfa;
    color: #3b5f9c;
  }

  .zamora-shell .tag.gold {
    background: #f8ecd1;
    color: #7c5e2c;
  }

  .zamora-shell .activity-row time {
    flex-shrink: 0;
    max-width: 82px;
    color: #85899b;
    font-size: 10.5px;
    font-weight: 600;
    line-height: 1.3;
    text-align: right;
    white-space: normal;
  }

  @media (min-width: 640px) {
    .zamora-shell .activity-row time {
      max-width: none;
      font-size: 11.5px;
      white-space: nowrap;
    }
  }

  .zamora-shell .muted {
    display: none;
    color: #b0abb8;
  }

  @media (min-width: 760px) {
    .zamora-shell .muted {
      display: block;
    }
  }

  /* Footer Brand Card */
  .zamora-shell .dashboard-footer-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 26px 20px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    text-align: center;
  }

  .zamora-shell .footer-mark {
    width: 48px;
    height: 48px;
    margin-bottom: 12px;
    display: grid;
    place-items: center;
    border: 1px solid #dfc99f;
    border-radius: 50%;
    background: #faf3e4;
    color: #9e7b3f;
  }

  .zamora-shell .dashboard-footer-card b {
    color: #8f6d34;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 2.2px;
  }

  .zamora-shell .dashboard-footer-card p {
    margin: 6px 0 0;
    color: #85899b;
    font-size: 12px;
  }

  /* Empty State */
  .zamora-shell .empty-state {
    padding: 40px 20px;
    text-align: center;
  }

  .zamora-shell .empty-icon {
    width: 56px;
    height: 56px;
    margin: 0 auto 14px;
    display: grid;
    place-items: center;
    border: 1px solid #dfc99f;
    border-radius: 16px;
    background: #f8ecd1;
    color: #9e7b3f;
  }

  .zamora-shell .empty-state h2 {
    margin: 0 0 8px;
    color: #454258;
    font-size: 20px;
    font-weight: 800;
  }

  .zamora-shell .empty-state p {
    margin: 0 auto 20px;
    max-width: 380px;
    color: #7d798a;
    font-size: 13.5px;
  }

  /* Fixed Mobile Bottom Nav */
  .zamora-shell .mobile-bottom-nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 40;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
    border-top: 1px solid #e6dccb;
    background: rgba(255, 253, 248, 0.96);
    backdrop-filter: blur(8px);
  }

  @media (min-width: 1024px) {
    .zamora-shell .mobile-bottom-nav {
      display: none;
    }
  }

  .zamora-shell .bottom-nav-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 7px 4px;
    border: 0;
    border-radius: 12px;
    background: transparent;
    color: #7d798a;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
  }

  .zamora-shell .bottom-nav-item.active {
    background: #f8ecd1;
    color: #7c5e2c;
    font-weight: 800;
  }

  .zamora-shell .bottom-message-icon {
    position: relative;
    display: inline-flex;
  }

  .zamora-shell .bottom-message-icon i {
    position: absolute;
    top: -5px;
    right: -8px;
    font-style: normal;
    padding: 1px 5px;
    border-radius: 999px;
    background: #be4b68;
    color: #ffffff;
    font-size: 9.5px;
    font-weight: 800;
  }
`;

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
    timeStyle: "short",
  });
}

export default function Home() {
  const router = useRouter();

  const [active, setActive] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userName, setUserName] = useState("ZAMORA Admin");
  const [institutionName, setInstitutionName] = useState("ZAMORA Workspace");
  const [institutionSubtitle, setInstitutionSubtitle] = useState(
    "Multi-Institution SaaS"
  );

  // Platform Owner metrics (strictly institutions & admin accounts only)
  const [totalInstitutions, setTotalInstitutions] = useState<number>(0);
  const [activeInstitutions, setActiveInstitutions] = useState<number>(0);
  const [suspendedInstitutions, setSuspendedInstitutions] = useState<number>(0);
  const [adminAccountsCount, setAdminAccountsCount] = useState<number>(0);

  // Institution Admin metrics (scoped to single institution_id)
  const [totalStudents, setTotalStudents] = useState<number | null>(null);
  const [totalTeachers, setTotalTeachers] = useState<number | null>(null);
  const [attendanceToday, setAttendanceToday] = useState("Loading...");
  const [weeklyAttendance, setWeeklyAttendance] = useState<AttendanceDay[]>([]);
  const [feesCollected, setFeesCollected] = useState("Loading...");
  const [unreadMessages, setUnreadMessages] = useState<number>(0);
  const [pendingApplications, setPendingApplications] = useState<number>(0);
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>(
    []
  );
  const [activityLoading, setActivityLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.sessionStorage.getItem("zamora_open_sidebar") === "1") {
        window.sessionStorage.removeItem("zamora_open_sidebar");
        setMobileOpen(true);
      }
    }
  }, []);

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
      overflow: body.style.overflow,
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
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, full_name, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (profile.role === "student") {
        router.replace("/student-dashboard");
        return;
      }

      if (profile.role === "teacher") {
        router.replace("/teacher-dashboard");
        return;
      }

      if (!["admin", "platform_owner"].includes(profile.role)) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (!activeRequest) return;

      const isOwner = profile.role === "platform_owner";
      setUserRole(profile.role);
      setUserName(
        profile.full_name ||
          (isOwner ? "ZAMORA Platform Owner" : "Institution Admin")
      );

      // =========================================================================
      // BRANCH 1: PLATFORM OWNER DASHBOARD (Strictly Institutions & Onboarding)
      // Never queries internal institution operational tables.
      // =========================================================================
      if (isOwner) {
        setInstitutionName("ZAMORA Platform");
        setInstitutionSubtitle("Owner Onboarding Console");

        const [institutionsRes, adminProfilesRes] = await Promise.all([
          supabase
            .from("institutions")
            .select("id, name, code, status, created_at")
            .order("created_at", { ascending: false }),
          supabase
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .eq("role", "admin"),
        ]);

        if (!activeRequest) return;

        const instList = institutionsRes.data ?? [];
        const activeCount = instList.filter(
          (i) => (i.status || "active").toLowerCase() === "active"
        ).length;
        const suspendedCount = instList.filter(
          (i) => (i.status || "").toLowerCase() === "suspended"
        ).length;

        setTotalInstitutions(instList.length);
        setActiveInstitutions(activeCount);
        setSuspendedInstitutions(suspendedCount);
        setAdminAccountsCount(adminProfilesRes.count ?? 0);

        const instActivities: RecentActivity[] = instList
          .slice(0, 6)
          .map((inst) => ({
            title: `Institution registered: ${inst.name}`,
            detail: `Code: ${inst.code || "N/A"} · Status: ${
              inst.status || "active"
            }`,
            time: formatActivityTime(inst.created_at),
            tag:
              (inst.status || "active").toLowerCase() === "active"
                ? "Active"
                : "Suspended",
            color:
              (inst.status || "active").toLowerCase() === "active"
                ? "mint"
                : "gold",
            createdAt: inst.created_at || new Date().toISOString(),
          }));

        setRecentActivities(instActivities);
        setActivityLoading(false);
        return;
      }

      // =========================================================================
      // BRANCH 2: INSTITUTION ADMIN DASHBOARD (Scoped to single institution_id)
      // =========================================================================
      const scopedInstitutionId = profile.institution_id;

      if (!scopedInstitutionId) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: instRow } = await supabase
        .from("institutions")
        .select("name, code, status")
        .eq("id", scopedInstitutionId)
        .maybeSingle();

      if (instRow?.status === "suspended") {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (instRow) {
        setInstitutionName(instRow.name || "ZAMORA Institution");
        setInstitutionSubtitle(instRow.code || "School Management");
      }

      const today = new Date();
      const todayKey = getDateKey(today);
      const weekDays = getWeekDays(today);

      const startDate = getDateKey(weekDays[0]);
      const endDate = getDateKey(weekDays[6]);

      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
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
        unreadResult,
        pendingAppsResult,
        recentStudents,
        recentTeachers,
        recentAttendance,
        recentFees,
        recentApplications,
      ] = await Promise.all([
        supabase
          .from("students")
          .select("*", { count: "exact", head: true })
          .eq("institution_id", scopedInstitutionId),
        supabase
          .from("teachers")
          .select("*", { count: "exact", head: true })
          .eq("institution_id", scopedInstitutionId),
        supabase
          .from("attendance")
          .select("attendance_date, status, institution_id")
          .eq("institution_id", scopedInstitutionId)
          .gte("attendance_date", startDate)
          .lte("attendance_date", endDate),
        supabase
          .from("fee_records")
          .select("amount, institution_id")
          .eq("institution_id", scopedInstitutionId)
          .eq("status", "paid")
          .gte("paid_at", monthStart.toISOString())
          .lt("paid_at", nextMonthStart.toISOString()),
        supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .eq("receiver_id", user.id)
          .eq("is_read", false),
        supabase
          .from("student_applications")
          .select("*", { count: "exact", head: true })
          .eq("institution_id", scopedInstitutionId)
          .eq("status", "Pending"),
        supabase
          .from("students")
          .select("full_name, created_at")
          .eq("institution_id", scopedInstitutionId)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("teachers")
          .select("full_name, created_at")
          .eq("institution_id", scopedInstitutionId)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("attendance")
          .select("attendance_date, status, created_at")
          .eq("institution_id", scopedInstitutionId)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("fee_records")
          .select("amount, status, created_at")
          .eq("institution_id", scopedInstitutionId)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("student_applications")
          .select("student_name, application_type, created_at")
          .eq("institution_id", scopedInstitutionId)
          .order("created_at", { ascending: false })
          .limit(4),
      ]);

      if (!activeRequest) return;

      if (!studentsResult.error) {
        setTotalStudents(studentsResult.count ?? 0);
      }

      if (!teachersResult.error) {
        setTotalTeachers(teachersResult.count ?? 0);
      }

      if (!unreadResult.error) {
        setUnreadMessages(unreadResult.count ?? 0);
      }

      if (!pendingAppsResult.error) {
        setPendingApplications(pendingAppsResult.count ?? 0);
      }

      if (feesResult.error) {
        setFeesCollected("Unavailable");
      } else {
        const totalFees = (feesResult.data ?? []).reduce(
          (total, record) => total + Number(record.amount || 0),
          0
        );

        setFeesCollected(`Rs. ${totalFees.toLocaleString("en-PK")}`);
      }

      if (attendanceResult.error) {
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
            other: dayRecords.length > 0 ? 100 - percentage : 0,
          };
        });

        setWeeklyAttendance(days);
      }

      const combinedActivities: RecentActivity[] = [];

      if (!recentStudents.error) {
        (recentStudents.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "New student admission",
            detail: record.full_name || "Student record added",
            time: formatActivityTime(record.created_at),
            tag: "Admission",
            color: "mint",
            createdAt: record.created_at,
          });
        });
      }

      if (!recentApplications.error) {
        (recentApplications.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "Student application received",
            detail: `${record.student_name || "Student"} · ${
              record.application_type || "Request"
            }`,
            time: formatActivityTime(record.created_at),
            tag: "Application",
            color: "gold",
            createdAt: record.created_at,
          });
        });
      }

      if (!recentTeachers.error) {
        (recentTeachers.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "Teacher record added",
            detail: record.full_name || "Teacher record added",
            time: formatActivityTime(record.created_at),
            tag: "Teacher",
            color: "blue",
            createdAt: record.created_at,
          });
        });
      }

      if (!recentAttendance.error) {
        (recentAttendance.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "Attendance submitted",
            detail: `${record.attendance_date} · ${record.status}`,
            time: formatActivityTime(record.created_at),
            tag: "Attendance",
            color: "blue",
            createdAt: record.created_at,
          });
        });
      }

      if (!recentFees.error) {
        (recentFees.data ?? []).forEach((record) => {
          if (!record.created_at) return;

          combinedActivities.push({
            title: "Fee record added",
            detail: `Rs. ${Number(record.amount || 0).toLocaleString(
              "en-PK"
            )} · ${record.status}`,
            time: formatActivityTime(record.created_at),
            tag: "Fees",
            color: "gold",
            createdAt: record.created_at,
          });
        });
      }

      combinedActivities.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      setRecentActivities(combinedActivities.slice(0, 6));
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

  function handleExportReport() {
    const isOwner = userRole === "platform_owner";
    const rows = isOwner
      ? [
          ["Metric", "Value"],
          ["Platform", "ZAMORA SaaS"],
          ["Platform Owner", userName],
          ["Total Institutions", String(totalInstitutions)],
          ["Active Institutions", String(activeInstitutions)],
          ["Suspended Institutions", String(suspendedInstitutions)],
          ["Institution Admin Accounts", String(adminAccountsCount)],
          [],
          ["Recent Institution", "Details", "Status", "Timestamp"],
          ...recentActivities.map((a) => [a.title, a.detail, a.tag, a.time]),
        ]
      : [
          ["Metric", "Value"],
          ["Institution", institutionName],
          ["Administrator", userName],
          ["Total Students", String(totalStudents ?? 0)],
          ["Pending Student Applications", String(pendingApplications)],
          ["Teaching Staff", String(totalTeachers ?? 0)],
          ["Attendance Today", attendanceToday],
          ["Fees Collected (This Month)", feesCollected],
          [],
          ["Recent Activity", "Details", "Category", "Timestamp"],
          ...recentActivities.map((a) => [a.title, a.detail, a.tag, a.time]),
        ];

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `zamora-${isOwner ? "platform" : "dashboard"}-report-${getDateKey(
      new Date()
    )}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Summary report exported.");
  }

  function select(label: string) {
    setActive(label);
    setMobileOpen(false);

    const destination = nav.find((item) => item.label === label)?.href;

    if (destination) {
      router.push(destination);
    } else if (label !== "Overview") {
      setNotice(`${label} module is not connected yet.`);
    } else {
      setNotice("");
    }
  }

  const isOwner = userRole === "platform_owner";

  const visibleNav = nav.filter((item) => {
    if (isOwner) {
      return !item.institutionOnly;
    }
    return !item.ownerOnly;
  });

  const filteredActivities = searchTerm.trim()
    ? recentActivities.filter(
        (item) =>
          item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.detail.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.tag.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : recentActivities;

  const todayLabel = new Date().toLocaleDateString("en-PK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const firstName = userName.trim().split(/\s+/)[0] || "Admin";

  const roleLabel = isOwner
    ? `Platform Owner • ${totalInstitutions} Institutions`
    : `${institutionName} • Administrator`;

  return (
    <main className="shell zamora-shell">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_DASHBOARD_CSS }} />

      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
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

        <div
          className="school-switch"
          style={{ cursor: isOwner ? "pointer" : "default" }}
          onClick={() => {
            if (isOwner) {
              setMobileOpen(false);
              router.push("/owner");
            }
          }}
        >
          <div className="school-avatar">
            {institutionName.slice(0, 1).toUpperCase()}
          </div>
          <div className="school-copy">
            <b>{institutionName}</b>
            <small>{institutionSubtitle}</small>
          </div>
          <ChevronDown size={16} />
        </div>

        <p className="nav-caption">
          {isOwner ? "PLATFORM ONBOARDING" : "MAIN WORKSPACE"}
        </p>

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
                {item.label === "Institutions & Codes" && (
                  <i className="gold-pill">{totalInstitutions}</i>
                )}
                {!isOwner &&
                  item.label === "Student Applications" &&
                  pendingApplications > 0 && (
                    <i className="gold-pill">{pendingApplications}</i>
                  )}
                {!isOwner &&
                  item.label === "Messages" &&
                  unreadMessages > 0 && <i>{unreadMessages}</i>}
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
            <a href="mailto:muhammadshayank06@gmail.com">Get support ↗</a>
          </div>

          <div className="profile">
            <div className="profile-avatar">
              {firstName.slice(0, 1).toUpperCase()}
            </div>
            <div className="profile-copy">
              <b>{userName}</b>
              <small>{isOwner ? "Platform Owner" : "Administrator"}</small>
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
              <Menu size={21} />
            </button>

            <div className="crumb">
              {institutionName} <span>/</span> <b>{active}</b>
            </div>
          </div>

          <div className="top-actions">
            <label className="searchbox">
              <Search size={16} />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  isOwner
                    ? "Filter institutions..."
                    : "Filter recent activity..."
                }
              />
            </label>

            {isOwner ? (
              <button
                className="icon-button"
                onClick={() => router.push("/owner")}
                title="Add or Manage Institutions"
                aria-label="Add or Manage Institutions"
              >
                <Building2 size={18} />
              </button>
            ) : (
              <>
                <button
                  className={`icon-button ${
                    pendingApplications > 0 ? "notification" : ""
                  }`}
                  onClick={() => router.push("/admin/applications")}
                  title="Student Applications Inbox"
                  aria-label="Student Applications Inbox"
                >
                  <FileCheck2 size={18} />
                  {pendingApplications > 0 && <i />}
                </button>

                <button
                  className="icon-button notification"
                  onClick={() => router.push("/announcements")}
                  aria-label="Notifications"
                >
                  <Bell size={18} />
                  <i />
                </button>
              </>
            )}

            <button className="outline-btn logout-btn" onClick={handleLogout}>
              Logout
            </button>

            <div className="top-user">
              <div className="profile-avatar">
                {firstName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <b>{firstName}</b>
                <small>{isOwner ? "Owner" : "Admin"}</small>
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
                    <GraduationCap size={36} />
                    <span>Z</span>
                  </div>
                </div>
              </section>

              <div className="welcome-row">
                <div>
                  <p className="eyebrow">
                    {isOwner
                      ? "PLATFORM ONBOARDING & REGISTRY"
                      : `${institutionName.toUpperCase()} AT A GLANCE`}
                  </p>
                  <h1>
                    {isOwner ? "Platform Dashboard" : "Dashboard Overview"}
                  </h1>
                  <p className="subheading">
                    {isOwner
                      ? "Create new schools/colleges, issue Admin Codes, and manage tenant status."
                      : `Here's what's happening in ${institutionName} today.`}
                  </p>
                </div>

                <div className="welcome-buttons">
                  <button
                    className="outline-btn"
                    onClick={handleExportReport}
                  >
                    <Download size={16} /> Export report
                  </button>

                  {isOwner ? (
                    <button
                      className="primary-btn"
                      onClick={() => router.push("/owner")}
                    >
                      <Plus size={17} /> Add Institution
                    </button>
                  ) : (
                    <button
                      className="primary-btn"
                      onClick={() => router.push("/students")}
                    >
                      <Plus size={17} /> Add student
                    </button>
                  )}
                </div>
              </div>

              {notice && (
                <div className="notice">
                  <span>{notice}</span>
                  <button onClick={() => setNotice("")} aria-label="Dismiss">
                    <X size={16} />
                  </button>
                </div>
              )}

              {isOwner ? (
                <>
                  {/* PLATFORM OWNER KPIS: STRICTLY INSTITUTIONS & ADMIN CODES ONLY */}
                  <div className="stats-grid">
                    <Stat
                      title="Total institutions"
                      value={totalInstitutions.toLocaleString()}
                      note="Registered schools & colleges"
                      icon={<Building2 />}
                      tone="gold"
                    />

                    <Stat
                      title="Active institutions"
                      value={activeInstitutions.toLocaleString()}
                      note="Currently active workspaces"
                      icon={<CheckCircle2 />}
                      tone="green"
                    />

                    <Stat
                      title="Suspended"
                      value={suspendedInstitutions.toLocaleString()}
                      note="Temporarily paused tenants"
                      icon={<PauseCircle />}
                      tone="rose"
                    />

                    <Stat
                      title="Admin accounts"
                      value={adminAccountsCount.toLocaleString()}
                      note="Issued institution admins"
                      icon={<KeyRound />}
                      tone="blue"
                    />
                  </div>

                  <div className="dashboard-grid">
                    <section className="panel">
                      <div className="panel-head">
                        <div>
                          <h2>Tenant Privacy & Isolation</h2>
                          <p>Strict SaaS data boundary active</p>
                        </div>

                        <span className="panel-pill">
                          <ShieldCheck size={13} /> RLS Locked
                        </span>
                      </div>

                      <div className="privacy-guard-box">
                        <span className="privacy-guard-badge">
                          <ShieldCheck size={13} /> Tenant Data Protected
                        </span>
                        <h3>Institution-Only Onboarding Mode</h3>
                        <p>
                          As Platform Owner, you can register new institutions,
                          generate Admin Access Codes, and activate or suspend
                          institution access. Internal records (students, fees,
                          attendance, grades, and staff) remain strictly private
                          to each institution.
                        </p>
                        <div>
                          <button
                            className="primary-btn"
                            onClick={() => router.push("/owner")}
                          >
                            <Building2 size={16} /> Open Institutions &amp; Codes
                          </button>
                        </div>
                      </div>
                    </section>

                    <section className="panel quick-panel">
                      <div className="panel-head">
                        <div>
                          <h2>Owner quick actions</h2>
                          <p>Institution onboarding tools</p>
                        </div>
                      </div>

                      <div className="quick-grid">
                        <Quick
                          icon={<Plus />}
                          label="Add institution"
                          onClick={() => router.push("/owner")}
                          tone="gold"
                        />

                        <Quick
                          icon={<Building2 />}
                          label={`All institutions (${totalInstitutions})`}
                          onClick={() => router.push("/owner")}
                          tone="mint"
                        />

                        <Quick
                          icon={<UserCog />}
                          label="Admin accounts"
                          onClick={() => router.push("/users")}
                          tone="blue"
                        />

                        <Quick
                          icon={<Settings />}
                          label="Platform settings"
                          onClick={() => router.push("/settings")}
                          tone="rose"
                        />
                      </div>
                    </section>
                  </div>
                </>
              ) : (
                <>
                  {/* INSTITUTION ADMIN KPIS & CHARTS */}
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
                            <i />
                            <i />
                            <i />
                            <i />
                            <i />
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
                          icon={<FileCheck2 />}
                          label={
                            pendingApplications > 0
                              ? `Applications (${pendingApplications})`
                              : "Applications"
                          }
                          onClick={() => router.push("/admin/applications")}
                          tone="gold"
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
                          tone="rose"
                        />
                      </div>
                    </section>
                  </div>
                </>
              )}

              <section className="panel activity-panel">
                <div className="panel-head">
                  <div>
                    <h2>
                      {isOwner
                        ? "Recent institution registrations"
                        : "Recent activity"}
                    </h2>
                    <p>
                      {isOwner
                        ? "Latest institutions onboarded to ZAMORA"
                        : `Latest updates from ${institutionName}`}
                    </p>
                  </div>

                  <button
                    className="text-btn"
                    onClick={() =>
                      isOwner ? router.push("/owner") : router.refresh()
                    }
                  >
                    {isOwner ? "Manage all" : "Refresh"}{" "}
                    <ArrowUpRight size={15} />
                  </button>
                </div>

                <div className="activity-list">
                  {activityLoading ? (
                    <p className="activity-empty">
                      Loading recent records...
                    </p>
                  ) : filteredActivities.length === 0 ? (
                    <p className="activity-empty">
                      {isOwner
                        ? "No institutions registered yet. Click Add Institution to get started."
                        : "No recent activities found."}
                    </p>
                  ) : (
                    filteredActivities.map((activity, index) => (
                      <div
                        className="activity-row"
                        key={`${activity.tag}-${activity.createdAt}-${index}`}
                      >
                        <div className={`activity-icon ${activity.color}`}>
                          {isOwner ? (
                            <Building2 size={18} />
                          ) : activity.tag === "Admission" ? (
                            <GraduationCap size={18} />
                          ) : activity.tag === "Application" ? (
                            <FileCheck2 size={18} />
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
                <p>© 2026 ZAMORA · School &amp; College Management</p>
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
                  records.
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
            onClick={() =>
              router.push(isOwner ? "/owner" : "/admin/applications")
            }
          >
            <span className="bottom-message-icon">
              {isOwner ? (
                <Building2 size={21} />
              ) : (
                <FileCheck2 size={21} />
              )}
              {!isOwner && pendingApplications > 0 && (
                <i>{pendingApplications}</i>
              )}
            </span>
            <span>{isOwner ? "Institutions" : "Applications"}</span>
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
  tone,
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
  tone,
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
