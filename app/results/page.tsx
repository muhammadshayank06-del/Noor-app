
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type Examination = {
  id: string;
  name: string;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type ExamResult = {
  id: string;
  examination_id: string;
  student_id: string;
  subject: string;
  total_marks: number;
  obtained_marks: number;
};

export default function ResultsPage() {
  const router = useRouter();

  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);

  const [examinationId, setExaminationId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [subject, setSubject] = useState("");
  const [totalMarks, setTotalMarks] = useState("");
  const [obtainedMarks, setObtainedMarks] = useState("");

  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return false;
    }

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    return true;
  }

  async function loadData() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    const [examResponse, studentResponse, resultResponse] =
      await Promise.all([
        supabase.from("examinations").select("id, name").order("created_at", {
          ascending: false,
        }),
        supabase
          .from("students")
          .select("id, full_name, admission_no")
          .order("full_name"),
        supabase
          .from("exam_results")
          .select(
            "id, examination_id, student_id, subject, total_marks, obtained_marks"
          )
          .order("created_at", { ascending: false }),
      ]);

    if (examResponse.error || studentResponse.error || resultResponse.error) {
      setNotice(
        examResponse.error?.message ||
          studentResponse.error?.message ||
          resultResponse.error?.message ||
          "Could not load data."
      );
    } else {
      setExaminations(examResponse.data || []);
      setStudents(studentResponse.data || []);
      setResults(resultResponse.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      const isAdmin = await verifyAdmin();

      if (!active) return;

      if (isAdmin) {
        setAuthorized(true);
        await loadData();
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const total = Number(totalMarks);
    const obtained = Number(obtainedMarks);

    if (!supabase) {
      setNotice("Supabase is not configured.");
      return;
    }

    if (!examinationId || !studentId || !subject.trim()) {
      setNotice("Please complete all required fields.");
      return;
    }

    if (
      !Number.isFinite(total) ||
      !Number.isFinite(obtained) ||
      total <= 0 ||
      obtained < 0 ||
      obtained > total
    ) {
      setNotice("Enter valid marks. Obtained marks cannot exceed total marks.");
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    setSaving(true);
    setNotice("");

    const { error } = await supabase.from("exam_results").insert({
      examination_id: examinationId,
      student_id: studentId,
      subject: subject.trim(),
      total_marks: total,
      obtained_marks: obtained,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Exam result saved successfully.");
      setSubject("");
      setTotalMarks("");
      setObtainedMarks("");
      await loadData();
    }

    setSaving(false);
  }

  function studentName(id: string) {
    const student = students.find((item) => item.id === id);
    return student?.full_name || student?.admission_no || "Unknown student";
  }

  function examName(id: string) {
    return (
      examinations.find((item) => item.id === id)?.name ||
      "Unknown examination"
    );
  }

  if (!authorized) {
    return (
      <div style={{ padding: 30 }}>
        Verifying administrator access...
      </div>
    );
  }

  return (
    <ManagementLayout
      title="Exam Results"
      description="Add and view student examination results."
    >
      <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>Add Student Result</h2>

        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gap: 14 }}>
            <label>
              Examination
              <select
                required
                value={examinationId}
                onChange={(e) => setExaminationId(e.target.value)}
                style={fieldStyle}
              >
                <option value="">Select Examination</option>
                {examinations.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Student
              <select
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                style={fieldStyle}
              >
                <option value="">Select Student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.full_name || "Unnamed Student"} (
                    {student.admission_no})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Subject
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Mathematics"
                style={fieldStyle}
              />
            </label>

            <label>
              Total Marks
              <input
                required
                type="number"
                min="1"
                step="any"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                placeholder="e.g. 100"
                style={fieldStyle}
              />
            </label>

            <label>
              Obtained Marks
              <input
                required
                type="number"
                min="0"
                step="any"
                value={obtainedMarks}
                onChange={(e) => setObtainedMarks(e.target.value)}
                placeholder="e.g. 85"
                style={fieldStyle}
              />
            </label>

            <button type="submit" disabled={saving} className="primary-btn">
              {saving ? "Saving..." : "Save Result"}
            </button>
          </div>
        </form>

        {notice && (
          <p role="status" style={{ marginTop: 14 }}>
            {notice}
          </p>
        )}
      </section>

      <section className="panel" style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0 }}>Student Results</h2>

        {loading ? (
          <p>Loading results...</p>
        ) : results.length === 0 ? (
          <p>No examination results added yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={cellStyle}>Student</th>
                  <th style={cellStyle}>Examination</th>
                  <th style={cellStyle}>Subject</th>
                  <th style={cellStyle}>Total</th>
                  <th style={cellStyle}>Obtained</th>
                  <th style={cellStyle}>Percentage</th>
                </tr>
              </thead>
              <tbody>
                {results.map((result) => (
                  <tr key={result.id}>
                    <td style={cellStyle}>
                      {studentName(result.student_id)}
                    </td>
                    <td style={cellStyle}>
                      {examName(result.examination_id)}
                    </td>
                    <td style={cellStyle}>{result.subject}</td>
                    <td style={cellStyle}>{result.total_marks}</td>
                    <td style={cellStyle}>{result.obtained_marks}</td>
                    <td style={cellStyle}>
                      {(
                        (Number(result.obtained_marks) /
                          Number(result.total_marks)) *
                        100
                      ).toFixed(1)}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ManagementLayout>
  );
}

const fieldStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: 12,
  marginTop: 6,
  border: "1px solid #d5ddd8",
  borderRadius: 8,
  background: "white",
  color: "#172b27",
};

const cellStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #e5eae7",
  textAlign: "left",
  whiteSpace: "nowrap",
};
