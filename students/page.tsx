
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
  class_id: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  date_of_birth: string | null;
  status: string;
  phone: string | null;
  email: string | null;
  gender: string | null;
  address: string | null;
  admission_date: string | null;
};

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
  academic_year: string;
};

const emptyForm = {
  full_name: "",
  admission_no: "",
  class_id: "",
  guardian_name: "",
  guardian_phone: "",
  date_of_birth: "",
  status: "active",
  phone: "",
  email: "",
  gender: "",
  address: "",
  admission_date: "",
};

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function loadData() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);

    const [studentResult, classResult] = await Promise.all([
      supabase.from("students").select("*").order("created_at", { ascending: false }),
      supabase.from("classes").select("id, name, section, academic_year").order("name"),
    ]);

    if (studentResult.error) {
      setNotice(studentResult.error.message);
    } else {
      setStudents((studentResult.data ?? []) as Student[]);
    }

    if (classResult.error) {
      setNotice(classResult.error.message);
    } else {
      setClasses((classResult.data ?? []) as SchoolClass[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function startEdit(student: Student) {
    setForm({
      full_name: student.full_name ?? "",
      admission_no: student.admission_no,
      class_id: student.class_id ?? "",
      guardian_name: student.guardian_name ?? "",
      guardian_phone: student.guardian_phone ?? "",
      date_of_birth: student.date_of_birth ?? "",
      status: student.status,
      phone: student.phone ?? "",
      email: student.email ?? "",
      gender: student.gender ?? "",
      address: student.address ?? "",
      admission_date: student.admission_date ?? "",
    });
    setEditingId(student.id);
    setShowForm(true);
    setNotice("");
  }

  async function saveStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || saving) return;

    setSaving(true);
    setNotice("");

    const payload = {
      ...form,
      class_id: form.class_id || null,
      date_of_birth: form.date_of_birth || null,
      admission_date: form.admission_date || null,
      email: form.email || null,
      phone: form.phone || null,
      gender: form.gender || null,
      address: form.address || null,
      guardian_name: form.guardian_name || null,
      guardian_phone: form.guardian_phone || null,
    };

    const result = editingId
      ? await supabase.from("students").update(payload).eq("id", editingId)
      : await supabase.from("students").insert(payload);

    if (result.error) {
      setNotice(result.error.message);
    } else {
      setNotice(editingId ? "Student updated successfully." : "Student added successfully.");
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      await loadData();
    }

    setSaving(false);
  }

  async function deleteStudent(id: string) {
    if (!supabase || !window.confirm("Are you sure you want to delete this student?")) return;

    const { error } = await supabase.from("students").delete().eq("id", id);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Student deleted successfully.");
      await loadData();
    }
  }

  const filteredStudents = students.filter((student) =>
    `${student.full_name ?? ""} ${student.admission_no} ${student.guardian_name ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <main style={{ padding: 24, maxWidth: 1200, margin: "auto", color: "#182230" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1>Students Management</h1>
          <p>Manage student records for Noor App.</p>
        </div>
        <button onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(true); }}
          style={buttonStyle}>
          + Add Student
        </button>
      </div>

      {notice && <p role="status" style={{ background: "#eef6ff", padding: 12, borderRadius: 8 }}>{notice}</p>}

      {showForm && (
        <form onSubmit={saveStudent} style={panelStyle}>
          <h2>{editingId ? "Edit Student" : "Register New Student"}</h2>

          <div style={gridStyle}>
            <Field label="Full name" value={form.full_name} onChange={(v) => updateField("full_name", v)} required />
            <Field label="Admission number" value={form.admission_no} onChange={(v) => updateField("admission_no", v)} required />
            <label>Class
              <select value={form.class_id} onChange={(e) => updateField("class_id", e.target.value)} style={inputStyle}>
                <option value="">Select class</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{item.name}{item.section ? ` - ${item.section}` : ""} ({item.academic_year})</option>)}
              </select>
            </label>
            <label>Gender
              <select value={form.gender} onChange={(e) => updateField("gender", e.target.value)} style={inputStyle}>
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </label>
            <Field label="Date of birth" type="date" value={form.date_of_birth} onChange={(v) => updateField("date_of_birth", v)} />
            <Field label="Admission date" type="date" value={form.admission_date} onChange={(v) => updateField("admission_date", v)} />
            <Field label="Student phone" value={form.phone} onChange={(v) => updateField("phone", v)} />
            <Field label="Student email" type="email" value={form.email} onChange={(v) => updateField("email", v)} />
            <Field label="Guardian name" value={form.guardian_name} onChange={(v) => updateField("guardian_name", v)} />
            <Field label="Guardian phone" value={form.guardian_phone} onChange={(v) => updateField("guardian_phone", v)} />
            <label>Status
              <select value={form.status} onChange={(e) => updateField("status", e.target.value)} style={inputStyle}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="graduated">Graduated</option>
              </select>
            </label>
            <label style={{ gridColumn: "1 / -1" }}>Address
              <textarea value={form.address} onChange={(e) => updateField("address", e.target.value)} style={{ ...inputStyle, minHeight: 75 }} />
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button type="submit" disabled={saving} style={buttonStyle}>{saving ? "Saving..." : editingId ? "Update Student" : "Save Student"}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); setForm(emptyForm); }} style={cancelStyle}>Cancel</button>
          </div>
        </form>
      )}

      <section style={panelStyle}>
        <h2>Student Records ({filteredStudents.length})</h2>
        <input placeholder="Search by name, admission number or guardian..."
          value={search} onChange={(e) => setSearch(e.target.value)}
          style={{ ...inputStyle, marginBottom: 16 }} />

        {loading ? <p>Loading students...</p> : filteredStudents.length === 0 ? <p>No students found.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 650 }}>
              <thead>
                <tr>{["Name", "Admission No.", "Guardian", "Phone", "Status", "Actions"].map((heading) => <th key={heading} style={cellStyle}>{heading}</th>)}</tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td style={cellStyle}>{student.full_name || "—"}</td>
                    <td style={cellStyle}>{student.admission_no}</td>
                    <td style={cellStyle}>{student.guardian_name || "—"}</td>
                    <td style={cellStyle}>{student.guardian_phone || "—"}</td>
                    <td style={cellStyle}>{student.status}</td>
                    <td style={cellStyle}>
                      <button onClick={() => startEdit(student)} style={smallButton}>Edit</button>{" "}
                      <button onClick={() => deleteStudent(student.id)} style={deleteButton}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function Field({ label, value, onChange, type = "text", required = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>{label}
      <input type={type} value={value} required={required}
        onChange={(e) => onChange(e.target.value)} style={inputStyle} />
    </label>
  );
}

const inputStyle: React.CSSProperties = { width: "100%", padding: 11, marginTop: 6, border: "1px solid #cbd5e1", borderRadius: 7, boxSizing: "border-box" };
const buttonStyle: React.CSSProperties = { background: "#173b68", color: "white", padding: "11px 17px", border: 0, borderRadius: 7, cursor: "pointer" };
const cancelStyle: React.CSSProperties = { background: "#e8edf3", padding: "11px 17px", border: 0, borderRadius: 7, cursor: "pointer" };
const smallButton: React.CSSProperties = { padding: "6px 10px", cursor: "pointer" };
const deleteButton: React.CSSProperties = { padding: "6px 10px", color: "#b42318", cursor: "pointer" };
const panelStyle: React.CSSProperties = { background: "white", padding: 20, border: "1px solid #e2e8f0", borderRadius: 12, marginTop: 24 };
const gridStyle: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 };
const cellStyle: React.CSSProperties = { textAlign: "left", padding: 10, borderBottom: "1px solid #e2e8f0" };
