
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
      <div className="management-nav">
        {modules.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={
              pathname === item.href
                ? "management-link active"
                : "management-link"
            }
          >
            {item.name}
          </Link>
        ))}
      </div>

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
