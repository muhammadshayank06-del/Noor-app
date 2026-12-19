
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
          (timetable ?? [])
            .map((item) => item.class_id)
            .filter(Boolean)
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
        (exam) =>
          exam.class_id === null || allowedClassIds.has(exam.class_id)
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

  const selectedExam = examinations.find(
    (exam) => exam.id === examinationId
  );

  const eligibleStudents = students.filter(
    (student) =>
      student.class_id === classId &&
      (!selectedExam ||
        selectedExam.class_id === null ||
        selectedExam.class_id === student.class_id)
  );

  const filteredStudents = eligibleStudents.filter((student) => {
    const name = (student.full_name ?? "").toLowerCase();
    const admission = student.admission_no.toLowerCase();
    const query = search.toLowerCase();

    return name.includes(query) || admission.includes(query);
  });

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
        result.subject.trim().toLowerCase() ===
          subject.trim().toLowerCase()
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

      const exam = examinations.find(
        (item) => item.id === examinationId
      );

      if (
        !exam ||
        (exam.class_id !== null && exam.class_id !== classId)
      ) {
        throw new Error("This examination is not available for this class.");
      }

      const existing = results.find(
        (result) =>
          result.examination_id === examinationId &&
          result.student_id === studentId &&
          result.subject.trim().toLowerCase() ===
            subject.trim().toLowerCase()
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
            result.id === existing.id
              ? { ...result, ...values }
              : result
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

        setResults((current) => [
          inserted as ExamResult,
          ...current,
        ]);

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
      <main className="loading">
        <Loader2 size={38} className="spinner" />
        <p>Loading examinations...</p>

        <style jsx>{`
          .loading {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 12px;
            background: #f4f8f6;
            color: #31574c;
            font-family: Arial, sans-serif;
          }

          .spinner {
            animation: spin 1s linear infinite;
          }

          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="topbar">
        <Link href="/teacher-dashboard" className="back-button">
          <ArrowLeft size={18} />
          Dashboard
        </Link>

        <div className="brand">
          <GraduationCap size={25} />
          <strong>ZAMORA</strong>
        </div>
      </header>

      <section className="hero">
        <div>
          <span className="eyebrow">TEACHER SERVICES</span>
          <h1>Examination Marks</h1>
          <p>
            Enter and manage examination results for your assigned classes.
          </p>
        </div>

        <div className="hero-icon">
          <ClipboardList size={45} />
        </div>
      </section>

      {error && (
        <div className="message error">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="message success">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {classes.length === 0 ? (
        <section className="empty">
          <AlertCircle size={35} />
          <h2>No assigned classes</h2>
          <p>
            Your administrator must assign a class through the timetable
            before you can enter examination marks.
          </p>
        </section>
      ) : examinations.length === 0 ? (
        <section className="empty">
          <ClipboardList size={35} />
          <h2>No examinations available</h2>
          <p>
            Ask your administrator to create an examination for your
            assigned class.
          </p>
        </section>
      ) : (
        <>
          <section className="form-card">
            <div className="section-title">
              <div className="section-icon">
                <BookOpen size={21} />
              </div>
              <div>
                <h2>Enter Student Marks</h2>
                <p>
                  Select an examination and student, then enter the marks.
                </p>
              </div>
            </div>

            <form onSubmit={saveMarks}>
              <div className="form-grid">
                <label>
                  Examination *
                  <select
                    value={examinationId}
                    onChange={(event) =>
                      handleExamChange(event.target.value)
                    }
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

                <label>
                  Class *
                  <select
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

                <label>
                  Student *
                  <select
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

                <label>
                  Subject *
                  <input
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

                <label>
                  Total Marks *
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={totalMarks}
                    onChange={(event) => setTotalMarks(event.target.value)}
                    required
                  />
                </label>

                <label>
                  Obtained Marks *
                  <input
                    type="number"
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
                className="submit-button"
                type="submit"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 size={17} className="spinner" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={18} />
                    Save Examination Marks
                  </>
                )}
              </button>
            </form>
          </section>

          <section className="list-section">
            <div className="section-title list-heading">
              <div>
                <h2>Recorded Results</h2>
                <p>
                  {results.length} result
                  {results.length === 1 ? "" : "s"} for your assigned students
                </p>
              </div>

              <div className="list-icon">
                <GraduationCap size={23} />
              </div>
            </div>

            <div className="search-box">
              <Search size={18} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search students by name or admission number..."
              />
            </div>

            <div className="results-list">
              {results
                .filter((result) => {
                  const student = students.find(
                    (item) => item.id === result.student_id
                  );

                  const query = search.toLowerCase();

                  return (
                    (student?.full_name ?? "").toLowerCase().includes(query) ||
                    (student?.admission_no ?? "").toLowerCase().includes(query)
                  );
                })
                .map((result) => {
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

                  return (
                    <article className="result-card" key={result.id}>
                      <div className="result-info">
                        <h3>{student?.full_name || "Unnamed student"}</h3>
                        <p>
                          {student?.admission_no || "No admission number"}
                        </p>
                        <div className="result-meta">
                          <span>{exam?.name || "Examination"}</span>
                          <span>{result.subject}</span>
                          <span>{getClassName(student?.class_id ?? null)}</span>
                        </div>
                      </div>

                      <div className="marks">
                        <strong>
                          {result.obtained_marks}/{result.total_marks}
                        </strong>
                        <span>{percentage.toFixed(1)}%</span>
                      </div>
                    </article>
                  );
                })}

              {results.length === 0 && (
                <div className="empty-list">
                  <ClipboardList size={32} />
                  <p>No examination results have been recorded yet.</p>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <footer>
        © 2026 ZAMORA · School & College Management
      </footer>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .page {
          min-height: 100vh;
          padding: 24px;
          background: #f4f8f6;
          color: #193d32;
          font-family: Arial, Helvetica, sans-serif;
        }

        .topbar {
          max-width: 1150px;
          margin: 0 auto 25px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .back-button {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border: 1px solid #dce7e1;
          border-radius: 10px;
          background: white;
          color: #31574c;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #174c3d;
          letter-spacing: 1.5px;
        }

        .hero {
          max-width: 1150px;
          min-height: 170px;
          margin: 0 auto 23px;
          padding: 30px 35px;
          border-radius: 20px;
          background: linear-gradient(115deg, #174c3d, #28765d);
          color: white;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
        }

        .eyebrow {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
          color: #d3e9dd;
        }

        .hero h1 {
          margin: 12px 0 8px;
          font-size: clamp(23px, 4vw, 32px);
        }

        .hero p {
          margin: 0;
          color: #e0eee8;
          font-size: 13px;
          line-height: 1.6;
        }

        .hero-icon {
          width: 85px;
          height: 85px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          background: rgba(255,255,255,0.12);
        }

        .form-card,
        .list-section,
        .message,
        .empty {
          max-width: 1150px;
          margin-left: auto;
          margin-right: auto;
        }

        .form-card {
          margin-bottom: 28px;
          padding: 25px;
          border: 1px solid #e5eee8;
          border-radius: 18px;
          background: white;
          box-shadow: 0 5px 20px rgba(24,65,48,0.035);
        }

        .section-title {
          display: flex;
          align-items: center;
          gap: 13px;
          margin-bottom: 22px;
        }

        .section-icon,
        .list-icon {
          width: 44px;
          height: 44px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
          background: #e9f8ef;
          color: #16794b;
        }

        .section-title h2 {
          margin: 0;
          font-size: 19px;
        }

        .section-title p {
          margin: 6px 0 0;
          color: #87958e;
          font-size: 12px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: #456356;
          font-size: 12px;
          font-weight: 700;
        }

        input,
        select {
          width: 100%;
          min-width: 0;
          padding: 12px 13px;
          border: 1px solid #dfe9e3;
          border-radius: 10px;
          outline: none;
          background: #fbfdfb;
          color: #244c3e;
          font-family: inherit;
          font-size: 13px;
        }

        input:focus,
        select:focus {
          border-color: #28765d;
          box-shadow: 0 0 0 3px rgba(40,118,93,0.09);
        }

        input:disabled,
        select:disabled {
          background: #f0f3f1;
          color: #87958e;
        }

        .submit-button {
          margin-top: 20px;
          padding: 12px 19px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          border: 0;
          border-radius: 10px;
          background: #174c3d;
          color: white;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .submit-button:disabled {
          opacity: 0.65;
          cursor: wait;
        }

        .list-section {
          margin-bottom: 35px;
        }

        .list-heading {
          justify-content: space-between;
        }

        .list-heading h2 {
          margin: 0;
          font-size: 21px;
        }

        .list-heading p {
          margin: 6px 0 0;
          color: #87958e;
          font-size: 12px;
        }

        .search-box {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 2px 12px;
          margin-bottom: 15px;
          border: 1px solid #dfe9e3;
          border-radius: 10px;
          background: white;
          color: #87958e;
        }

        .search-box input {
          border: 0;
          background: transparent;
          box-shadow: none;
        }

        .results-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .result-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 17px 19px;
          border: 1px solid #e5eee8;
          border-radius: 13px;
          background: white;
        }

        .result-info {
          min-width: 0;
        }

        .result-info h3 {
          margin: 0;
          color: #244c3e;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .result-info p {
          margin: 5px 0 9px;
          color: #87958e;
          font-size: 11px;
        }

        .result-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .result-meta span {
          padding: 5px 8px;
          border-radius: 7px;
          background: #f0f6f2;
          color: #557264;
          font-size: 10px;
        }

        .marks {
          min-width: 85px;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 5px;
        }

        .marks strong {
          color: #174c3d;
          font-size: 18px;
        }

        .marks span {
          color: #28765d;
          font-size: 12px;
          font-weight: 700;
        }

        .empty,
        .empty-list {
          padding: 38px 20px;
          border: 1px dashed #d8e6dd;
          border-radius: 16px;
          background: white;
          text-align: center;
          color: #28765d;
        }

        .empty h2 {
          margin: 12px 0 8px;
          color: #244c3e;
        }

        .empty p,
        .empty-list p {
          max-width: 440px;
          margin: 0 auto;
          color: #87958e;
          font-size: 13px;
          line-height: 1.7;
        }

        .message {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px 16px;
          margin-bottom: 16px;
          border-radius: 10px;
          font-size: 13px;
          line-height: 1.5;
        }

        .error {
          background: #fff0f0;
          color: #b83e3e;
        }

        .success {
          background: #eaf8ef;
          color: #16794b;
        }

        .spinner {
          animation: spin 1s linear infinite;
        }

        footer {
          max-width: 1150px;
          margin: 35px auto 0;
          padding: 20px 0;
          border-top: 1px solid #e2ebe5;
          color: #829088;
          text-align: center;
          font-size: 11px;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 700px) {
          .page {
            padding: 15px;
          }

          .hero {
            padding: 24px 19px;
          }

          .hero-icon {
            width: 58px;
            height: 58px;
          }

          .form-card {
            padding: 18px;
          }

          .form-grid {
            grid-template-columns: 1fr;
            gap: 14px;
          }

          .result-card {
            align-items: flex-start;
            padding: 15px;
          }
        }

        @media (max-width: 380px) {
          .brand {
            font-size: 13px;
          }

          .back-button {
            padding: 9px 10px;
            font-size: 11px;
          }

          .hero h1 {
            font-size: 21px;
          }

          .marks {
            min-width: 70px;
          }

          .marks strong {
            font-size: 15px;
          }
        }
      `}</style>
    </main>
  );
}
