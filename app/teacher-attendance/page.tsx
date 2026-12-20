"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Sparkles,
  Users,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type AttendanceStatus = "present" | "absent" | "late" | "leave";

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getInitials = (name: string | null) => {
  const clean = (name || "").trim();
  if (!clean) return "S";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const ZAMORA_TEACHER_ATTENDANCE_CSS = `
  .zta-shell {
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

  .zta-shell *,
  .zta-shell *::before,
  .zta-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zta-shell {
      padding: 26px 24px 64px;
    }
  }

  .zta-container {
    width: 100%;
    max-width: 1140px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zta-nav {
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

  .zta-back-link {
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

  .zta-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zta-nav-brand {
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    text-transform: uppercase;
  }

  /* HERO HEADER */
  .zta-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 22px 20px;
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
    .zta-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 28px 34px;
    }
  }

  .zta-pill {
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

  .zta-title {
    margin: 10px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 30px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zta-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.55;
  }

  /* NOTICE ALERT */
  .zta-notice {
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 13px;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.5;
  }

  .zta-notice.success {
    border: 1px solid #c5e6d5;
    background: #eefaf4;
    color: #236b4c;
  }

  .zta-notice.info {
    border: 1px solid #e3d2ae;
    background: #fbf4e4;
    color: #7d5b28;
  }

  /* FILTER CARD */
  .zta-card {
    padding: 20px 18px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 20px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zta-card {
      padding: 24px;
    }
  }

  .zta-filter-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 640px) {
    .zta-filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
    }
  }

  .zta-label {
    display: block;
    margin-bottom: 7px;
    color: #555266;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zta-input {
    width: 100%;
    min-width: 0;
    padding: 11px 14px;
    border: 1px solid #e2d7c3;
    border-radius: 12px;
    background: #fffefb;
    color: #30344b;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 600;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zta-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  /* 4-COLUMN COMPACT SUMMARY STRIP */
  .zta-stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 20px;
  }

  @media (min-width: 640px) {
    .zta-stats-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
  }

  .zta-stat {
    padding: 14px 16px;
    border-radius: 15px;
    border: 1px solid transparent;
  }

  .zta-stat.present {
    background: #eef9f3;
    border-color: #ccead9;
    color: #216e4d;
  }

  .zta-stat.absent {
    background: #fff2f4;
    border-color: #f4cfd6;
    color: #a83850;
  }

  .zta-stat.late {
    background: #fdf6e6;
    border-color: #eedbb0;
    color: #946822;
  }

  .zta-stat.leave {
    background: #eff5fd;
    border-color: #cdddf5;
    color: #275b9c;
  }

  .zta-stat-label {
    margin: 0 0 4px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zta-stat-num {
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
  }

  /* REGISTER HEADER */
  .zta-register-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
    padding-bottom: 14px;
    border-bottom: 1px solid #f0e8d8;
  }

  .zta-register-title {
    margin: 0 0 3px;
    color: #3a374c;
    font-size: 18px;
    font-weight: 800;
  }

  .zta-register-sub {
    margin: 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zta-btn-outline {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border: 1px solid #dfd1b5;
    border-radius: 10px;
    background: #fcf7ec;
    color: #7d5b28;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s ease;
  }

  .zta-btn-outline:hover {
    border-color: #c5a05d;
    background: #f7ebd2;
  }

  /* MOBILE STUDENT CARDS (ZERO HORIZONTAL SCROLL) */
  .zta-mobile-list {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }

  @media (min-width: 768px) {
    .zta-mobile-list {
      display: none;
    }
  }

  .zta-student-card {
    padding: 15px;
    border: 1px solid #ebe2d0;
    border-radius: 15px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
  }

  .zta-student-top {
    display: flex;
    align-items: center;
    gap: 11px;
    margin-bottom: 12px;
  }

  .zta-avatar {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    border-radius: 11px;
    border: 1px solid #dfc693;
    background: linear-gradient(145deg, #f8e9cb, #e6cc93);
    color: #6b4f26;
    font-size: 13px;
    font-weight: 800;
    display: grid;
    place-items: center;
  }

  .zta-student-name {
    margin: 0;
    color: #363447;
    font-size: 14.5px;
    font-weight: 800;
  }

  .zta-student-adm {
    margin: 2px 0 0;
    color: #848799;
    font-size: 11.5px;
  }

  .zta-pill-group {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }

  .zta-status-btn {
    padding: 8px 4px;
    border-radius: 9px;
    border: 1px solid #e3d9c6;
    background: #ffffff;
    color: #686578;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: capitalize;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .zta-status-btn.active.present {
    background: #dcfce7;
    border-color: #86efac;
    color: #166534;
  }

  .zta-status-btn.active.absent {
    background: #fee2e2;
    border-color: #fca5a5;
    color: #991b1b;
  }

  .zta-status-btn.active.late {
    background: #fef3c7;
    border-color: #fcd34d;
    color: #92400e;
  }

  .zta-status-btn.active.leave {
    background: #dbeafe;
    border-color: #93c5fd;
    color: #1e40af;
  }

  /* DESKTOP TABLE */
  .zta-table-wrap {
    display: none;
  }

  @media (min-width: 768px) {
    .zta-table-wrap {
      display: block;
      overflow: hidden;
      border: 1px solid #ebe2d0;
      border-radius: 15px;
      background: #ffffff;
    }
  }

  .zta-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 13.5px;
  }

  .zta-table th {
    padding: 14px 16px;
    border-bottom: 1px solid #ebe2d0;
    background: #faf5ea;
    color: #7d6d52;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.7px;
    text-transform: uppercase;
  }

  .zta-table td {
    padding: 14px 16px;
    border-bottom: 1px solid #f3ede1;
    color: #4b485c;
    vertical-align: middle;
  }

  .zta-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .zta-table tbody tr:hover {
    background: #fcf9f2;
  }

  .zta-desktop-pills {
    display: inline-flex;
    gap: 6px;
  }

  .zta-desktop-pills .zta-status-btn {
    padding: 7px 13px;
    font-size: 12px;
  }

  /* SAVE BUTTON */
  .zta-save-bar {
    display: flex;
    justify-content: flex-end;
    margin-top: 22px;
  }

  .zta-btn-save {
    width: 100%;
    min-height: 46px;
    padding: 0 26px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  @media (min-width: 640px) {
    .zta-btn-save {
      width: auto;
      min-width: 220px;
    }
  }

  .zta-btn-save:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 22px rgba(167, 134, 75, 0.35);
  }

  .zta-btn-save:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .zta-empty {
    padding: 36px 20px;
    border: 1px dashed #decfa9;
    border-radius: 14px;
    background: #fcfaf4;
    text-align: center;
    color: #7d798a;
    font-size: 13.5px;
  }
`;

const STATUS_OPTIONS: AttendanceStatus[] = [
  "present",
  "absent",
  "late",
  "leave",
];

export default function TeacherAttendancePage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("ZAMORA");
  const [teacherId, setTeacherId] = useState("");
  const [teacherName, setTeacherName] = useState("");

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(today());

  const [students, setStudents] = useState<Student[]>([]);
  const [statuses, setStatuses] = useState<
    Record<string, AttendanceStatus>
  >({});
  const [records, setRecords] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  // Verify teacher and load assigned classes scoped to their institution.
  useEffect(() => {
    let active = true;

    async function initialize() {
      const client = supabase;

      if (!client) {
        setNotice("Supabase is not configured.");
        return;
      }

      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        await client.auth.signOut();
        if (active) router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile || profile.role !== "teacher") {
        if (active) router.replace("/login");
        return;
      }

      let teacherQuery = client
        .from("teachers")
        .select("id, full_name, institution_id")
        .eq("profile_id", user.id);

      if (profile.institution_id) {
        teacherQuery = teacherQuery.eq("institution_id", profile.institution_id);
      }

      const { data: teacher, error: teacherError } =
        await teacherQuery.maybeSingle();

      if (teacherError || !teacher) {
        if (active) {
          setNotice(
            "Your teacher profile could not be found. Please contact your administrator."
          );
        }
        return;
      }

      const activeInstitutionId =
        teacher.institution_id || profile.institution_id || "";

      if (!activeInstitutionId) {
        if (active) {
          setNotice(
            "Your teacher profile is not linked to an institution. Please contact your administrator."
          );
        }
        return;
      }

      if (!active) return;

      setInstitutionId(activeInstitutionId);
      setTeacherId(teacher.id);
      setTeacherName(teacher.full_name || "Teacher");

      const { data: inst } = await client
        .from("institutions")
        .select("name")
        .eq("id", activeInstitutionId)
        .maybeSingle();

      if (inst?.name && active) {
        setInstitutionName(inst.name);
      }

      const { data: timetable, error: timetableError } = await client
        .from("timetable")
        .select("class_id")
        .eq("institution_id", activeInstitutionId)
        .eq("teacher_id", teacher.id);

      if (!active) return;

      if (timetableError) {
        setNotice(timetableError.message);
        return;
      }

      const classIds = Array.from(
        new Set((timetable || []).map((item) => item.class_id))
      );

      if (classIds.length === 0) {
        setClasses([]);
        setAuthorized(true);
        setNotice(
          "No classes are assigned to your timetable yet. Please contact your administrator."
        );
        return;
      }

      const { data: classData, error: classError } = await client
        .from("classes")
        .select("id, name, section")
        .eq("institution_id", activeInstitutionId)
        .in("id", classIds)
        .order("name");

      if (!active) return;

      if (classError) {
        setNotice(classError.message);
        return;
      }

      setClasses((classData || []) as SchoolClass[]);
      setAuthorized(true);
      setNotice("");
    }

    initialize();

    return () => {
      active = false;
    };
  }, [router]);

  // Load students and existing attendance scoped to institutionId.
  useEffect(() => {
    let active = true;

    async function loadAttendance() {
      const client = supabase;

      if (!client || !authorized || !institutionId || !classId || !date) {
        setStudents([]);
        setStatuses({});
        setRecords({});
        return;
      }

      setLoading(true);
      setNotice("");

      const { data: studentData, error: studentError } = await client
        .from("students")
        .select("id, full_name, admission_no")
        .eq("institution_id", institutionId)
        .eq("class_id", classId)
        .order("full_name");

      if (!active) return;

      if (studentError) {
        setNotice(studentError.message);
        setLoading(false);
        return;
      }

      const studentList = (studentData || []) as Student[];
      setStudents(studentList);

      const initialStatuses: Record<string, AttendanceStatus> = {};
      const initialRecords: Record<string, string> = {};

      studentList.forEach((student) => {
        initialStatuses[student.id] = "present";
      });

      if (studentList.length > 0) {
        const { data: attendanceData, error: attendanceError } =
          await client
            .from("attendance")
            .select("id, student_id, status")
            .eq("institution_id", institutionId)
            .eq("attendance_date", date)
            .in(
              "student_id",
              studentList.map((student) => student.id)
            );

        if (!active) return;

        if (attendanceError) {
          setNotice(attendanceError.message);
          setLoading(false);
          return;
        }

        (attendanceData || []).forEach((record) => {
          initialStatuses[record.student_id] =
            record.status as AttendanceStatus;
          initialRecords[record.student_id] = record.id;
        });
      }

      if (!active) return;

      setStatuses(initialStatuses);
      setRecords(initialRecords);
      setLoading(false);
    }

    loadAttendance();

    return () => {
      active = false;
    };
  }, [authorized, institutionId, classId, date]);

  function changeStatus(studentId: string, status: AttendanceStatus) {
    setStatuses((previous) => ({
      ...previous,
      [studentId]: status,
    }));
  }

  function markAllPresent() {
    const next: Record<string, AttendanceStatus> = {};
    students.forEach((student) => {
      next[student.id] = "present";
    });
    setStatuses(next);
  }

  // Save attendance with a fresh teacher & institution authorization check.
  async function saveAttendance() {
    const client = supabase;

    if (!client || !institutionId || !teacherId || !classId) {
      setNotice("Please select a class first.");
      return;
    }

    if (students.length === 0) {
      setNotice("There are no students in this class.");
      return;
    }

    setSaving(true);
    setNotice("");

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        setSaving(false);
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile || profile.role !== "teacher") {
        setNotice("You are not authorized to save attendance.");
        setSaving(false);
        return;
      }

      const { data: currentTeacher, error: currentTeacherError } =
        await client
          .from("teachers")
          .select("id, institution_id")
          .eq("profile_id", user.id)
          .eq("institution_id", institutionId)
          .maybeSingle();

      if (
        currentTeacherError ||
        !currentTeacher ||
        currentTeacher.id !== teacherId
      ) {
        setNotice("Your teacher authorization could not be verified.");
        setSaving(false);
        return;
      }

      const { data: assignment, error: assignmentError } = await client
        .from("timetable")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("teacher_id", currentTeacher.id)
        .eq("class_id", classId)
        .limit(1);

      if (assignmentError || !assignment || assignment.length === 0) {
        setNotice("This class is not assigned to your timetable.");
        setSaving(false);
        return;
      }

      const results = await Promise.all(
        students.map((student) => {
          const attendanceData = {
            institution_id: institutionId,
            student_id: student.id,
            attendance_date: date,
            status: statuses[student.id] || "present",
          };

          const recordId = records[student.id];

          return recordId
            ? client
                .from("attendance")
                .update(attendanceData)
                .eq("id", recordId)
                .eq("institution_id", institutionId)
            : client.from("attendance").insert(attendanceData);
        })
      );

      const failed = results.find((result) => result.error);

      if (failed?.error) {
        setNotice(failed.error.message);
        setSaving(false);
        return;
      }

      const { data, error } = await client
        .from("attendance")
        .select("id, student_id")
        .eq("institution_id", institutionId)
        .eq("attendance_date", date)
        .in(
          "student_id",
          students.map((student) => student.id)
        );

      if (error) {
        setNotice(
          "Attendance saved, but records could not be refreshed: " +
            error.message
        );
      } else {
        const updatedRecords: Record<string, string> = {};

        (data || []).forEach((record) => {
          updatedRecords[record.student_id] = record.id;
        });

        setRecords(updatedRecords);
        setNotice("Attendance saved successfully!");
      }
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while saving attendance."
      );
    } finally {
      setSaving(false);
    }
  }

  const presentCount = students.filter(
    (student) => statuses[student.id] === "present"
  ).length;

  const absentCount = students.filter(
    (student) => statuses[student.id] === "absent"
  ).length;

  const lateCount = students.filter(
    (student) => statuses[student.id] === "late"
  ).length;

  const leaveCount = students.filter(
    (student) => statuses[student.id] === "leave"
  ).length;

  if (!authorized) {
    return (
      <main className="zta-shell">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_ATTENDANCE_CSS }}
        />
        <div className="zta-container">
          <div className="zta-card">
            <h2 style={{ margin: "0 0 8px", color: "#3a374c" }}>
              Teacher Attendance
            </h2>
            <p style={{ margin: 0, color: "#757285" }}>
              {notice || "Verifying teacher access..."}
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="zta-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_ATTENDANCE_CSS }}
      />

      <div className="zta-container">
        {/* TOP NAVIGATION */}
        <nav className="zta-nav">
          <Link href="/teacher-dashboard" className="zta-back-link">
            <ArrowLeft size={15} />
            <span>Back to Teacher Portal</span>
          </Link>
          <span className="zta-nav-brand">{institutionName}</span>
        </nav>

        {/* HERO HEADER */}
        <section className="zta-hero">
          <div>
            <span className="zta-pill">
              <Sparkles size={12} />
              {institutionName} TEACHER PORTAL
            </span>
            <h1 className="zta-title">Student Attendance</h1>
            <p className="zta-subtitle">
              Welcome, {teacherName}. Record and review daily attendance for
              your assigned classes.
            </p>
          </div>
        </section>

        {/* NOTICE */}
        {notice && (
          <div
            role="status"
            className={`zta-notice ${
              notice.includes("successfully") ? "success" : "info"
            }`}
          >
            {notice}
          </div>
        )}

        {classes.length === 0 ? (
          <section className="zta-card">
            <h2 style={{ marginTop: 0, color: "#3a374c" }}>
              No assigned classes
            </h2>
            <p style={{ color: "#757285", marginBottom: 0 }}>
              Your administrator must assign a class to your timetable before
              you can mark attendance.
            </p>
          </section>
        ) : (
          <>
            {/* CLASS & DATE FILTER */}
            <section className="zta-card">
              <div className="zta-filter-grid">
                <div>
                  <label className="zta-label">Select Assigned Class</label>
                  <select
                    className="zta-input"
                    value={classId}
                    onChange={(event) => setClassId(event.target.value)}
                  >
                    <option value="">Choose a class</option>
                    {classes.map((schoolClass) => (
                      <option key={schoolClass.id} value={schoolClass.id}>
                        {schoolClass.name}
                        {schoolClass.section
                          ? ` - ${schoolClass.section}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="zta-label">Attendance Date</label>
                  <input
                    type="date"
                    className="zta-input"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </div>
              </div>
            </section>

            {/* 4-COLUMN ATTENDANCE SUMMARY */}
            <section className="zta-stats-grid">
              <div className="zta-stat present">
                <p className="zta-stat-label">Present</p>
                <div className="zta-stat-num">{presentCount}</div>
              </div>

              <div className="zta-stat absent">
                <p className="zta-stat-label">Absent</p>
                <div className="zta-stat-num">{absentCount}</div>
              </div>

              <div className="zta-stat late">
                <p className="zta-stat-label">Late</p>
                <div className="zta-stat-num">{lateCount}</div>
              </div>

              <div className="zta-stat leave">
                <p className="zta-stat-label">Leave</p>
                <div className="zta-stat-num">{leaveCount}</div>
              </div>
            </section>

            {/* ATTENDANCE REGISTER */}
            <section className="zta-card">
              <div className="zta-register-head">
                <div
                  style={{ display: "flex", alignItems: "center", gap: 11 }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 11,
                      border: "1px solid #e6d7b8",
                      background: "#fcf6e8",
                      color: "#9b7435",
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <CalendarCheck size={19} />
                  </div>
                  <div>
                    <h2 className="zta-register-title">Attendance Register</h2>
                    <p className="zta-register-sub">
                      <Users
                        size={12}
                        style={{
                          display: "inline",
                          marginRight: 4,
                          verticalAlign: "middle",
                        }}
                      />
                      {students.length} students enrolled
                    </p>
                  </div>
                </div>

                {students.length > 0 && (
                  <button
                    type="button"
                    className="zta-btn-outline"
                    onClick={markAllPresent}
                  >
                    <CheckCircle2 size={14} />
                    <span>Mark All Present</span>
                  </button>
                )}
              </div>

              {!classId ? (
                <div className="zta-empty">
                  Please select an assigned class above to load students.
                </div>
              ) : loading ? (
                <div className="zta-empty">
                  Loading students and attendance records...
                </div>
              ) : students.length === 0 ? (
                <div className="zta-empty">
                  No students found in this class.
                </div>
              ) : (
                <>
                  {/* MOBILE STUDENT CARDS */}
                  <div className="zta-mobile-list">
                    {students.map((student) => {
                      const currentStatus =
                        statuses[student.id] || "present";

                      return (
                        <article
                          key={student.id}
                          className="zta-student-card"
                        >
                          <div className="zta-student-top">
                            <div className="zta-avatar">
                              {getInitials(student.full_name)}
                            </div>
                            <div>
                              <h3 className="zta-student-name">
                                {student.full_name || "Unnamed Student"}
                              </h3>
                              <p className="zta-student-adm">
                                Adm. No: {student.admission_no || "—"}
                              </p>
                            </div>
                          </div>

                          <div className="zta-pill-group">
                            {STATUS_OPTIONS.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  changeStatus(student.id, opt)
                                }
                                className={`zta-status-btn ${
                                  currentStatus === opt
                                    ? `active ${opt}`
                                    : ""
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* DESKTOP REGISTER TABLE */}
                  <div className="zta-table-wrap">
                    <table className="zta-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Admission No.</th>
                          <th>Attendance Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((student) => {
                          const currentStatus =
                            statuses[student.id] || "present";

                          return (
                            <tr key={student.id}>
                              <td>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 11,
                                  }}
                                >
                                  <div className="zta-avatar">
                                    {getInitials(student.full_name)}
                                  </div>
                                  <strong style={{ color: "#363447" }}>
                                    {student.full_name || "Unnamed"}
                                  </strong>
                                </div>
                              </td>
                              <td>{student.admission_no}</td>
                              <td>
                                <div className="zta-desktop-pills">
                                  {STATUS_OPTIONS.map((opt) => (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() =>
                                        changeStatus(student.id, opt)
                                      }
                                      className={`zta-status-btn ${
                                        currentStatus === opt
                                          ? `active ${opt}`
                                          : ""
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="zta-save-bar">
                    <button
                      type="button"
                      onClick={saveAttendance}
                      disabled={saving || loading}
                      className="zta-btn-save"
                    >
                      {saving
                        ? "Saving Attendance..."
                        : "Save Attendance"}
                    </button>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
