
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Examination = {
  id: string;
  name: string;
  class_id: string | null;
  exam_date: string | null;
  academic_year: string;
};

export default function ExaminationsPage() {
  const router = useRouter();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [name, setName] = useState("");
  const [classId, setClassId] = useState("");
  const [examDate, setExamDate] = useState("");
  const [academicYear, setAcademicYear] = useState("2026-2027");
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

    const [classResult, examResult] = await Promise.all([
      supabase.from("classes").select("id, name, section").order("name"),
      supabase
        .from("examinations")
        .select("id, name, class_id, exam_date, academic_year")
        .order("created_at", { ascending: false }),
    ]);

    if (classResult.error || examResult.error) {
      setNotice(
        classResult.error?.message ||
        examResult.error?.message ||
        "Could not load data."
      );
    } else {
      setClasses(classResult.data || []);
      setExaminations(examResult.data || []);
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

    if (!supabase || !name.trim()) {
      setNotice("Please enter the examination name.");
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    setSaving(true);
    setNotice("");

    const { error } = await supabase.from("examinations").insert({
      name: name.trim(),
      class_id: classId || null,
      exam_date: examDate || null,
      academic_year: academicYear.trim() || "2026-2027",
    });

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Examination added successfully.");
      setName("");
      setClassId("");
      setExamDate("");
      await loadData();
    }

    setSaving(false);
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
      title="Examination Management"
      description="Create and view examinations for your college."
    >
      <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>Add New Examination</h2>

        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gap: 14 }}>
            <label>
              Examination Name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. First Term Examination"
                style={fieldStyle}
              />
            </label>

            <label>
              Class
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                style={fieldStyle}
              >
                <option value="">All Classes / Not selected</option>
                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>
                    {schoolClass.name}
                    {schoolClass.section ? ` - ${schoolClass.section}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Examination Date
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                style={fieldStyle}
              />
            </label>

            <label>
              Academic Year
              <input
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                required
                style={fieldStyle}
              />
            </label>

            <button type="submit" disabled={saving} className="primary-btn">
              {saving ? "Saving..." : "Add Examination"}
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
        <h2 style={{ marginTop: 0 }}>Examination List</h2>

        {loading ? (
          <p>Loading examinations...</p>
        ) : examinations.length === 0 ? (
          <p>No examinations added yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={cellStyle}>Examination</th>
                  <th style={cellStyle}>Class</th>
                  <th style={cellStyle}>Date</th>
                  <th style={cellStyle}>Academic Year</th>
                </tr>
              </thead>
              <tbody>
                {examinations.map((exam) => {
                  const selectedClass = classes.find(
                    (item) => item.id === exam.class_id
                  );

                  return (
                    <tr key={exam.id}>
                      <td style={cellStyle}>{exam.name}</td>
                      <td style={cellStyle}>
                        {selectedClass?.name || "All Classes"}
                      </td>
                      <td style={cellStyle}>{exam.exam_date || "Not set"}</td>
                      <td style={cellStyle}>{exam.academic_year}</td>
                    </tr>
                  );
                })}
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
