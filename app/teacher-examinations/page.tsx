"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  ClipboardList,
  Loader2,
  Save,
  Search,
  AlertCircle,
  CheckCircle2,
  Sparkles,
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
  class_id: string;
};

type Examination = {
  id: string;
  name: string;
  class_id: string | null;
  exam_date: string | null;
  academic_year: string;
};

type ExamResult = {
  id: string;
  examination_id: string;
  student_id: string;
  subject: string;
  total_marks: number;
  obtained_marks: number;
};

const getInitials = (name: string | null) => {
  const clean = (name || "").trim();
  if (!clean) return "S";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const ZAMORA_TEACHER_EXAMS_CSS = `
  .zte-shell {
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

  .zte-shell *,
  .zte-shell *::before,
  .zte-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zte-shell {
      padding: 26px 24px 64px;
    }
  }

  .zte-container {
    width: 100%;
    max-width: 1150px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zte-nav {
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

  .zte-back-link {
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

  .zte-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zte-nav-brand {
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
  .zte-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 20px;
    margin-bottom: 20px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 28px rgba(132, 108, 63, 0.07), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zte-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zte-pill {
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

  .zte-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zte-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  .zte-hero-emblem {
    display: none;
  }

  @media (min-width: 768px) {
    .zte-hero-emblem {
      width: 84px;
      height: 84px;
      flex-shrink: 0;
      border-radius: 24px;
      border: 1px solid #e2cfa8;
      background: linear-gradient(145deg, #fffdf9, #f5e6c8);
      color: #a67f3e;
      display: grid;
      place-items: center;
      box-shadow: 0 8px 20px rgba(166, 127, 62, 0.14);
    }
  }

  /* ALERTS */
  .zte-alert {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border-radius: 13px;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.5;
  }

  .zte-alert.error {
    border: 1px solid #f4cfd6;
    background: #fff2f4;
    color: #a83850;
  }

  .zte-alert.success {
    border: 1px solid #c5e6d5;
    background: #eefaf4;
    color: #236b4c;
  }

  /* CARD & FORM */
  .zte-card {
    padding: 20px 18px;
    margin-bottom: 24px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zte-card {
      padding: 26px;
      margin-bottom: 28px;
    }
  }

  .zte-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 20px;
  }

  .zte-section-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zte-section-icon {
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

  .zte-section-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zte-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zte-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 15px;
  }

  @media (min-width: 680px) {
    .zte-form-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 17px;
    }
  }

  .zte-field {
    display: flex;
    flex-direction: column;
    gap: 7px;
    color: #555266;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zte-input {
    width: 100%;
    min-width: 0;
    padding: 11px 14px;
    border: 1px solid #e2d7c3;
    border-radius: 12px;
    background: #fffefb;
    color: #30344b;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 500;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zte-input:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zte-input:disabled {
    background: #f5f2ea;
    color: #8c8999;
    cursor: not-allowed;
  }

  .zte-submit-btn {
    margin-top: 20px;
    min-height: 44px;
    padding: 0 22px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(167, 134, 75, 0.24);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .zte-submit-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 22px rgba(167, 134, 75, 0.34);
  }

  .zte-submit-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }

  /* SEARCH BAR */
  .zte-search-wrap {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    margin-bottom: 16px;
    border: 1px solid #e2d7c3;
    border-radius: 12px;
    background: #ffffff;
    color: #8f6d37;
  }

  .zte-search-wrap input {
    width: 100%;
    min-width: 0;
    padding: 11px 0;
    border: 0;
    background: transparent;
    color: #30344b;
    font-family: inherit;
    font-size: 13.5px;
    outline: none;
  }

  /* RESULTS LIST */
  .zte-results-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .zte-result-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 16px 18px;
    border: 1px solid #e7decb;
    border-radius: 16px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 5px 16px rgba(96, 78, 44, 0.04);
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }

  .zte-result-card:hover {
    border-color: #cfb074;
    box-shadow: 0 8px 22px rgba(150, 120, 66, 0.09);
  }

  .zte-result-left {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
  }

  .zte-avatar {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #dfc693;
    background: linear-gradient(145deg, #f8e9cb, #e6cc93);
    color: #6b4f26;
    font-size: 13px;
    font-weight: 800;
    display: grid;
    place-items: center;
  }

  .zte-result-info {
    min-width: 0;
  }

  .zte-result-info h3 {
    margin: 0;
    color: #363447;
    font-size: 15px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zte-result-adm {
    margin: 3px 0 8px;
    color: #848799;
    font-size: 11.5px;
  }

  .zte-result-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .zte-tag {
    display: inline-flex;
    align-items: center;
    padding: 4px 9px;
    border-radius: 7px;
    border: 1px solid #e6dac1;
    background: #faf4e6;
    color: #7d5d2b;
    font-size: 11px;
    font-weight: 700;
  }

  .zte-marks-box {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    padding: 8px 12px;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf7ec;
  }

  .zte-marks-score {
    color: #3a374c;
    font-size: 16px;
    font-weight: 800;
    white-space: nowrap;
  }

  .zte-marks-pct {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
  }

  .zte-marks-pct.pass {
    background: #e6f5ee;
    color: #267353;
  }

  .zte-marks-pct.low {
    background: #fff1f3;
    color: #a83850;
  }

  /* EMPTY & LOADING */
  .zte-empty {
    padding: 38px 20px;
    border: 1px dashed #decfa9;
    border-radius: 16px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zte-empty h2 {
    margin: 12px 0 6px;
    color: #3a374c;
    font-size: 17px;
  }

  .zte-empty p {
    max-width: 440px;
    margin: 0 auto;
    color: #848799;
    font-size: 13px;
    line-height: 1.6;
  }

  .zte-loading {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: #faf8f3;
    color: #4b485c;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .zte-spin {
    animation: zteSpin 1s linear infinite;
  }

  @keyframes zteSpin {
    to {
      transform: rotate(360deg);
    }
  }

  .zte-footer {
    margin-top: 34px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    color: #848799;
    text-align: center;
    font-size: 11.5px;
    font-weight: 600;
  }
`;

export default function TeacherExaminationsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [teacherId, setTeacherId] = useState("");
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);

  const [classId, setClassId] = useState("");
  const [examinationId, setExaminationId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [subject, setSubject] = useState("");
  const [totalMarks, setTotalMarks] = useState("100");
  const [obtainedMarks, setObtainedMarks] = useState("");

  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPage = useCallback(async () => {
    const client = supabase;

    if (!client) {
      setError("Database connection is not configured.");
      setLoading(false);
      return;
    }

    try {
      setError("");

      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.role === "admin" || profile?.role === "platform_owner") {
        router.replace("/");
        return;
      }

      if (profile?.role === "student") {
        router.replace("/student-dashboard");
        return;
      }

      if (profile?.role !== "teacher") {
        router.replace("/login");
        return;
      }

      const { data: teacher, error: teacherError } = await client
        .from("teachers")
        .select("id")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher) {
        throw new Error("Your teacher profile could not be found.");
      }

      setTeacherId(teacher.id);

      const { data: timetable, error: timetableError } = await client
        .from("timetable")
        .select("class_id")
        .eq("teacher_id", teacher.id);

      if (timetableError) throw timetableError;

      const classIds = Array.from(
        new Set(
          (timetable ?? []).map((item) => item.class_id).filter(Boolean)
        )
      );

      if (classIds.length === 0) {
        setClasses([]);
        setStudents([]);
        setExaminations([]);
        setResults([]);
        return;
      }

      const [
        { data: classData, error: classError },
        { data: studentData, error: studentError },
        { data: examData, error: examError },
      ] = await Promise.all([
        client
          .from("classes")
          .select("id, name, section")
          .in("id", classIds)
          .order("name"),

        client
          .from("students")
          .select("id, full_name, admission_no, class_id")
          .in("class_id", classIds)
          .order("full_name"),

        client
          .from("examinations")
          .select("id, name, class_id, exam_date, academic_year")
          .order("exam_date", { ascending: false }),
      ]);

      if (classError) throw classError;
      if (studentError) throw studentError;
      if (examError) throw examError;

      const assignedClasses = (classData ?? []) as SchoolClass[];
      const assignedStudents = (studentData ?? []) as Student[];

      const allowedClassIds = new Set(classIds);

      const allowedExaminations = ((examData ?? []) as Examination[]).filter(
        (exam) => exam.class_id === null || allowedClassIds.has(exam.class_id)
      );

      setClasses(assignedClasses);
      setStudents(assignedStudents);
      setExaminations(allowedExaminations);

      if (allowedExaminations.length > 0) {
        const examIds = allowedExaminations.map((exam) => exam.id);
        const studentIds = assignedStudents.map((student) => student.id);

        if (studentIds.length > 0) {
          const { data: resultData, error: resultError } = await client
            .from("exam_results")
            .select(
              "id, examination_id, student_id, subject, total_marks, obtained_marks"
            )
            .in("examination_id", examIds)
            .in("student_id", studentIds);

          if (resultError) throw resultError;

          setResults((resultData ?? []) as ExamResult[]);
        } else {
          setResults([]);
        }
      } else {
        setResults([]);
      }
    } catch (err) {
      console.error("Teacher examinations error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load examination data."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const selectedExam = examinations.find((exam) => exam.id === examinationId);

  const eligibleStudents = students.filter(
    (student) =>
      student.class_id === classId &&
      (!selectedExam ||
        selectedExam.class_id === null ||
        selectedExam.class_id === student.class_id)
  );

  function getClassName(id: string | null) {
    const item = classes.find((schoolClass) => schoolClass.id === id);

    if (!item) return "All assigned classes";

    return `${item.name}${item.section ? ` - ${item.section}` : ""}`;
  }

  function handleExamChange(value: string) {
    setExaminationId(value);

    const exam = examinations.find((item) => item.id === value);

    if (exam?.class_id) {
      setClassId(exam.class_id);
    }

    setStudentId("");
    setObtainedMarks("");
    setSuccess("");
  }

  function handleClassChange(value: string) {
    setClassId(value);
    setStudentId("");
    setObtainedMarks("");
    setSuccess("");
  }

  function handleStudentChange(value: string) {
    setStudentId(value);
    setObtainedMarks("");
    setSuccess("");

    const existing = results.find(
      (result) =>
        result.examination_id === examinationId &&
        result.student_id === value &&
        result.subject.trim().toLowerCase() === subject.trim().toLowerCase()
    );

    if (existing) {
      setTotalMarks(String(existing.total_marks));
      setObtainedMarks(String(existing.obtained_marks));
    }
  }

  async function saveMarks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client) {
      setError("Database connection is not configured.");
      return;
    }

    setError("");
    setSuccess("");

    const total = Number(totalMarks);
    const obtained = Number(obtainedMarks);

    if (!examinationId || !classId || !studentId || !subject.trim()) {
      setError("Please select the examination, class, student and subject.");
      return;
    }

    if (
      !Number.isFinite(total) ||
      !Number.isFinite(obtained) ||
      total <= 0 ||
      obtained < 0 ||
      obtained > total
    ) {
      setError("Enter valid marks. Obtained marks cannot exceed total marks.");
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile?.role !== "teacher") {
        throw new Error("Only teacher accounts can enter examination marks.");
      }

      const { data: teacher, error: teacherError } = await client
        .from("teachers")
        .select("id")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (teacherError) throw teacherError;

      if (!teacher || teacher.id !== teacherId) {
        throw new Error("Teacher account verification failed.");
      }

      const { data: assignment, error: assignmentError } = await client
        .from("timetable")
        .select("id")
        .eq("teacher_id", teacher.id)
        .eq("class_id", classId)
        .limit(1)
        .maybeSingle();

      if (assignmentError) throw assignmentError;

      if (!assignment) {
        throw new Error("You are not assigned to this class.");
      }

      const student = students.find((item) => item.id === studentId);

      if (!student || student.class_id !== classId) {
        throw new Error("The selected student does not belong to this class.");
      }

      const exam = examinations.find((item) => item.id === examinationId);

      if (!exam || (exam.class_id !== null && exam.class_id !== classId)) {
        throw new Error("This examination is not available for this class.");
      }

      const existing = results.find(
        (result) =>
          result.examination_id === examinationId &&
          result.student_id === studentId &&
          result.subject.trim().toLowerCase() === subject.trim().toLowerCase()
      );

      const values = {
        examination_id: examinationId,
        student_id: studentId,
        subject: subject.trim(),
        total_marks: total,
        obtained_marks: obtained,
      };

      if (existing) {
        const { error: updateError } = await client
          .from("exam_results")
          .update(values)
          .eq("id", existing.id);

        if (updateError) throw updateError;

        setResults((current) =>
          current.map((result) =>
            result.id === existing.id ? { ...result, ...values } : result
          )
        );

        setSuccess("Examination marks updated successfully.");
      } else {
        const { data: inserted, error: insertError } = await client
          .from("exam_results")
          .insert(values)
          .select(
            "id, examination_id, student_id, subject, total_marks, obtained_marks"
          )
          .single();

        if (insertError) throw insertError;

        setResults((current) => [inserted as ExamResult, ...current]);

        setSuccess("Examination marks saved successfully.");
      }

      setObtainedMarks("");
    } catch (err) {
      console.error("Save examination marks error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save examination marks."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="zte-loading">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_EXAMS_CSS }}
        />
        <Loader2 size={36} className="zte-spin" color="#b99250" />
        <p style={{ fontSize: 14, fontWeight: 600 }}>Loading examinations...</p>
      </main>
    );
  }

  const filteredResults = results.filter((result) => {
    const student = students.find((item) => item.id === result.student_id);
    const query = search.toLowerCase();

    return (
      (student?.full_name ?? "").toLowerCase().includes(query) ||
      (student?.admission_no ?? "").toLowerCase().includes(query) ||
      result.subject.toLowerCase().includes(query)
    );
  });

  return (
    <main className="zte-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_TEACHER_EXAMS_CSS }}
      />

      <div className="zte-container">
        {/* TOP NAVIGATION */}
        <nav className="zte-nav">
          <Link href="/teacher-dashboard" className="zte-back-link">
            <ArrowLeft size={15} />
            <span>Back to Teacher Portal</span>
          </Link>

          <div className="zte-nav-brand">
            <GraduationCap size={18} />
            <span>ZAMORA</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zte-hero">
          <div>
            <span className="zte-pill">
              <Sparkles size={12} />
              TEACHER SERVICES
            </span>
            <h1 className="zte-hero-title">Examination Marks</h1>
            <p className="zte-hero-subtitle">
              Enter, update, and review examination results for your assigned
              classes.
            </p>
          </div>

          <div className="zte-hero-emblem" aria-hidden="true">
            <ClipboardList size={42} strokeWidth={1.6} />
          </div>
        </section>

        {/* STATUS ALERTS */}
        {error && (
          <div className="zte-alert error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="zte-alert success" role="status">
            <CheckCircle2 size={18} />
            <span>{success}</span>
          </div>
        )}

        {classes.length === 0 ? (
          <section className="zte-empty">
            <AlertCircle size={35} style={{ margin: "0 auto" }} />
            <h2>No assigned classes</h2>
            <p>
              Your administrator must assign a class through the timetable
              before you can enter examination marks.
            </p>
          </section>
        ) : examinations.length === 0 ? (
          <section className="zte-empty">
            <ClipboardList size={35} style={{ margin: "0 auto" }} />
            <h2>No examinations available</h2>
            <p>
              Ask your administrator to create an examination for your assigned
              class.
            </p>
          </section>
        ) : (
          <>
            {/* MARKS ENTRY FORM */}
            <section className="zte-card">
              <div className="zte-section-head">
                <div className="zte-section-title-group">
                  <div className="zte-section-icon">
                    <BookOpen size={20} />
                  </div>
                  <div>
                    <h2>Enter Student Marks</h2>
                    <p>
                      Select an examination and student, then enter the marks
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={saveMarks}>
                <div className="zte-form-grid">
                  <label className="zte-field">
                    <span>Examination *</span>
                    <select
                      className="zte-input"
                      value={examinationId}
                      onChange={(event) => handleExamChange(event.target.value)}
                      required
                    >
                      <option value="">Select examination</option>
                      {examinations.map((exam) => (
                        <option key={exam.id} value={exam.id}>
                          {exam.name} · {exam.academic_year}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="zte-field">
                    <span>Class *</span>
                    <select
                      className="zte-input"
                      value={classId}
                      onChange={(event) =>
                        handleClassChange(event.target.value)
                      }
                      required
                      disabled={!!selectedExam?.class_id}
                    >
                      <option value="">Select assigned class</option>
                      {classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.section ? ` - ${item.section}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="zte-field">
                    <span>Student *</span>
                    <select
                      className="zte-input"
                      value={studentId}
                      onChange={(event) =>
                        handleStudentChange(event.target.value)
                      }
                      required
                      disabled={!classId}
                    >
                      <option value="">Select student</option>
                      {eligibleStudents.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.full_name || "Unnamed student"} ·{" "}
                          {student.admission_no}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="zte-field">
                    <span>Subject *</span>
                    <input
                      className="zte-input"
                      value={subject}
                      onChange={(event) => {
                        setSubject(event.target.value);
                        setObtainedMarks("");
                      }}
                      placeholder="e.g. English"
                      required
                      maxLength={100}
                    />
                  </label>

                  <label className="zte-field">
                    <span>Total Marks *</span>
                    <input
                      type="number"
                      className="zte-input"
                      min="1"
                      step="any"
                      value={totalMarks}
                      onChange={(event) => setTotalMarks(event.target.value)}
                      required
                    />
                  </label>

                  <label className="zte-field">
                    <span>Obtained Marks *</span>
                    <input
                      type="number"
                      className="zte-input"
                      min="0"
                      step="any"
                      max={totalMarks || undefined}
                      value={obtainedMarks}
                      onChange={(event) =>
                        setObtainedMarks(event.target.value)
                      }
                      placeholder="Enter obtained marks"
                      required
                    />
                  </label>
                </div>

                <button
                  className="zte-submit-btn"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 size={17} className="zte-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save size={17} />
                      <span>Save Examination Marks</span>
                    </>
                  )}
                </button>
              </form>
            </section>

            {/* RECORDED RESULTS */}
            <section style={{ marginBottom: 32 }}>
              <div className="zte-section-head">
                <div className="zte-section-title-group">
                  <div className="zte-section-icon">
                    <GraduationCap size={20} />
                  </div>
                  <div>
                    <h2>Recorded Results</h2>
                    <p>
                      {results.length} result
                      {results.length === 1 ? "" : "s"} for your assigned
                      students
                    </p>
                  </div>
                </div>
              </div>

              <div className="zte-search-wrap">
                <Search size={17} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search students by name, admission number, or subject..."
                />
              </div>

              <div className="zte-results-list">
                {filteredResults.map((result) => {
                  const student = students.find(
                    (item) => item.id === result.student_id
                  );

                  const exam = examinations.find(
                    (item) => item.id === result.examination_id
                  );

                  const percentage =
                    result.total_marks > 0
                      ? (result.obtained_marks / result.total_marks) * 100
                      : 0;

                  const isPassing = percentage >= 40;

                  return (
                    <article className="zte-result-card" key={result.id}>
                      <div className="zte-result-left">
                        <div className="zte-avatar">
                          {getInitials(student?.full_name ?? null)}
                        </div>

                        <div className="zte-result-info">
                          <h3>{student?.full_name || "Unnamed student"}</h3>
                          <p className="zte-result-adm">
                            {student?.admission_no || "No admission number"}
                          </p>
                          <div className="zte-result-tags">
                            <span className="zte-tag">
                              {exam?.name || "Examination"}
                            </span>
                            <span className="zte-tag">{result.subject}</span>
                            <span className="zte-tag">
                              {getClassName(student?.class_id ?? null)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="zte-marks-box">
                        <strong className="zte-marks-score">
                          {result.obtained_marks}/{result.total_marks}
                        </strong>
                        <span
                          className={`zte-marks-pct ${
                            isPassing ? "pass" : "low"
                          }`}
                        >
                          {percentage.toFixed(1)}%
                        </span>
                      </div>
                    </article>
                  );
                })}

                {filteredResults.length === 0 && (
                  <div className="zte-empty">
                    <ClipboardList size={32} style={{ margin: "0 auto" }} />
                    <p style={{ marginTop: 10 }}>
                      {results.length === 0
                        ? "No examination results have been recorded yet."
                        : "No matching examination results found."}
                    </p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        <footer className="zte-footer">
          © 2026 ZAMORA · School &amp; College Management
        </footer>
      </div>
    </main>
  );
}
