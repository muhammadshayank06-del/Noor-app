
"use client";

import { useEffect, useState, type FormEvent } from "react";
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

  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

    const [classResult, examResult] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, section")
        .order("name"),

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

  function resetForm() {
    setName("");
    setClassId("");
    setExamDate("");
    setAcademicYear("2026-2027");
    setEditingId(null);
  }

  function handleEdit(exam: Examination) {
    setEditingId(exam.id);
    setName(exam.name);
    setClassId(exam.class_id || "");
    setExamDate(exam.exam_date || "");
    setAcademicYear(exam.academic_year || "2026-2027");
    setNotice("Editing examination: " + exam.name);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !name.trim()) {
      setNotice("Please enter the examination name.");
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    setSaving(true);
    setNotice("");

    const examinationData = {
      name: name.trim(),
      class_id: classId || null,
      exam_date: examDate || null,
      academic_year: academicYear.trim() || "2026-2027",
    };

    const result = editingId
      ? await supabase
          .from("examinations")
          .update(examinationData)
          .eq("id", editingId)
      : await supabase
          .from("examinations")
          .insert(examinationData);

    if (result.error) {
      setNotice(result.error.message);
    } else {
      setNotice(
        editingId
          ? "Examination updated successfully."
          : "Examination added successfully."
      );

      resetForm();
      await loadData();
    }

    setSaving(false);
  }

  async function handleDelete(exam: Examination) {
    if (!supabase) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${exam.name}"?`
    );

    if (!confirmed) return;

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    setDeletingId(exam.id);
    setNotice("");

    // Check whether examination results are linked to this examination.
    const { count, error: resultCheckError } = await supabase
      .from("exam_results")
      .select("examination_id", { count: "exact", head: true })
      .eq("examination_id", exam.id);

    if (resultCheckError) {
      setNotice(
        "Could not check linked exam results. The examination was not deleted. " +
          resultCheckError.message
      );
      setDeletingId(null);
      return;
    }

    if ((count || 0) > 0) {
      setNotice(
        "This examination cannot be deleted because exam results are linked to it. " +
          "Remove or reassign those results first."
      );
      setDeletingId(null);
      return;
    }

    const { error } = await supabase
      .from("examinations")
      .delete()
      .eq("id", exam.id);

    if (error) {
      setNotice("Could not delete examination: " + error.message);
    } else {
      setNotice("Examination deleted successfully.");

      if (editingId === exam.id) {
        resetForm();
      }

      await loadData();
    }

    setDeletingId(null);
  }

  const filteredExaminations = examinations.filter((exam) => {
    const selectedClass = classes.find(
      (item) => item.id === exam.class_id
    );

    const className = selectedClass
      ? `${selectedClass.name} ${selectedClass.section || ""}`
      : "All Classes";

    const searchableText = [
      exam.name,
      className,
      exam.academic_year,
      exam.exam_date || "",
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(searchTerm.trim().toLowerCase());
  });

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
      description="Create, update, search and manage examinations for your college."
    >
      <section
        className="panel"
        style={{ padding: 20, marginBottom: 20 }}
      >
        <h2 style={{ marginTop: 0 }}>
          {editingId ? "Update Examination" : "Add New Examination"}
        </h2>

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
                    {schoolClass.section
                      ? ` - ${schoolClass.section}`
                      : ""}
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
                placeholder="2026-2027"
                style={fieldStyle}
              />
            </label>

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <button
                type="submit"
                disabled={saving}
                className="primary-btn"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Examination"
                    : "Add Examination"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setNotice("Editing cancelled.");
                  }}
                  disabled={saving}
                  style={secondaryButtonStyle}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </div>
        </form>

        {notice && (
          <p
            role="status"
            style={{
              marginTop: 14,
              color: "#245c49",
              lineHeight: 1.6,
              overflowWrap: "anywhere",
            }}
          >
            {notice}
          </p>
        )}
      </section>

      <section className="panel" style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0 }}>Examination List</h2>

        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search examination, class or academic year..."
          aria-label="Search examinations"
          style={{ ...fieldStyle, marginBottom: 18 }}
        />

        {loading ? (
          <p>Loading examinations...</p>
        ) : examinations.length === 0 ? (
          <p>No examinations added yet.</p>
        ) : filteredExaminations.length === 0 ? (
          <p>No examinations match your search.</p>
        ) : (
          <div style={{ overflowX: "auto", width: "100%" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 700,
              }}
            >
              <thead>
                <tr>
                  <th style={cellStyle}>Examination</th>
                  <th style={cellStyle}>Class</th>
                  <th style={cellStyle}>Date</th>
                  <th style={cellStyle}>Academic Year</th>
                  <th style={cellStyle}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredExaminations.map((exam) => {
                  const selectedClass = classes.find(
                    (item) => item.id === exam.class_id
                  );

                  return (
                    <tr key={exam.id}>
                      <td style={cellStyle}>{exam.name}</td>

                      <td style={cellStyle}>
                        {selectedClass
                          ? `${selectedClass.name}${
                              selectedClass.section
                                ? ` - ${selectedClass.section}`
                                : ""
                            }`
                          : "All Classes"}
                      </td>

                      <td style={cellStyle}>
                        {exam.exam_date || "Not set"}
                      </td>

                      <td style={cellStyle}>
                        {exam.academic_year}
                      </td>

                      <td style={cellStyle}>
                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            alignItems: "center",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => handleEdit(exam)}
                            style={editButtonStyle}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(exam)}
                            disabled={deletingId === exam.id}
                            style={deleteButtonStyle}
                          >
                            {deletingId === exam.id
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        </div>
                      </td>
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
  boxSizing: "border-box",
  padding: 12,
  marginTop: 6,
  border: "1px solid #d5ddd8",
  borderRadius: 8,
  background: "white",
  color: "#172b27",
  minHeight: 44,
};

const cellStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #e5eae7",
  textAlign: "left",
  whiteSpace: "nowrap",
};

const secondaryButtonStyle: React.CSSProperties = {
  padding: "10px 16px",
  border: "1px solid #d5ddd8",
  borderRadius: 8,
  background: "#f4f7f5",
  color: "#245c49",
  cursor: "pointer",
  minHeight: 44,
};

const editButtonStyle: React.CSSProperties = {
  padding: "8px 13px",
  border: "1px solid #d5ddd8",
  borderRadius: 7,
  background: "#edf5f1",
  color: "#245c49",
  cursor: "pointer",
  minHeight: 38,
};

const deleteButtonStyle: React.CSSProperties = {
  padding: "8px 13px",
  border: "1px solid #f0d0d0",
  borderRadius: 7,
  background: "#fff1f1",
  color: "#a12d2d",
  cursor: "pointer",
  minHeight: 38,
};
