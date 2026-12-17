
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const modules = [
  { name: "Dashboard", href: "/" },
  { name: "Students", href: "/students" },
  { name: "Teachers", href: "/teachers" },
  { name: "Attendance", href: "/attendance" },
  { name: "Fees", href: "/fees" },
  { name: "Fee Reports", href: "/fees/reports" },
  { name: "Examinations", href: "/exams" },
  { name: "Exam Results", href: "/results" },
  { name: "Homework", href: "/homework" },
  { name: "Announcements", href: "/announcements" },
  { name: "Messages", href: "/messages" },
  { name: "User Management", href: "/users" },
  { name: "Classes", href: "/classes" },
  { name: "Settings", href: "/settings" },
];

type Props = {
  title: string;
  description: string;
  children: ReactNode;
};

export default function ManagementLayout({
  title,
  description,
  children,
}: Props) {
  const pathname = usePathname();

  return (
    <main className="content">
      <nav
        className="management-nav"
        aria-label="Management navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "9px",
          padding: "14px",
          marginBottom: "24px",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: "16px",
          boxShadow: "0 4px 16px rgba(15, 23, 42, 0.05)",
        }}
      >
        {modules.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href + "/"));

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "management-link active"
                  : "management-link"
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "10px 15px",
                borderRadius: "10px",
                background: active ? "#123c35" : "#f3f6f5",
                color: active ? "#ffffff" : "#344640",
                border: active
                  ? "1px solid #123c35"
                  : "1px solid #e5ebe8",
                fontSize: "13px",
                fontWeight: active ? 700 : 600,
                textDecoration: "none",
                whiteSpace: "nowrap",
                transition: "all 0.2s ease",
              }}
            >
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="welcome-row">
        <div>
          <p className="eyebrow">ZAMORA MANAGEMENT</p>
          <h1>{title}</h1>
          <p className="subheading">{description}</p>
        </div>
      </div>

      {children}
    </main>
  );
}
