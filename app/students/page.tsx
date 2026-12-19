
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
  class_id: string | null;
  institution_id: string | null;
  gender: string | null;
  date_of_birth: string | null;
  admission_date: string | null;
  phone: string | null;
  email: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  address: string | null;
  status: string;
};

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
  institution_id: string | null;
};

const emptyForm = {
  full_name: "",
  admission_no: "",
  class_id: "",
  gender: "",
  date_of_birth: "",
  admission_date: "",
  phone: "",
  email: "",
  guardian_name: "",
  guardian_phone: "",
  address: "",
  status: "active",
};

const classOrder = [
  "Nursery",
  "Prep",
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
];

export default function StudentsPage() {
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  async function loadData() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);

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
      .select("role, institution_id")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return;
    }

    const [studentResult, classResult] = await Promise.all([
      supabase
        .from("students")
        .select("*")
        .order("created_at", { ascending: false }),

      supabase
        .from("classes")
        .select("id, name, section, institution_id")
        .order("name"),
    ]);

    if (studentResult.error) {
      setNotice(studentResult.error.message);
    } else {
      setStudents((studentResult.data || []) as Student[]);
    }

    if (classResult.error) {
      setNotice(classResult.error.message);
    } else {
      const sortedClasses = (
        (classResult.data || []) as SchoolClass[]
      )
        .filter((item) =>
          !profile.institution_id ||
          item.institution_id === profile.institution_id
        )
        .sort((a, b) => {
          const indexA = classOrder.indexOf(a.name);
          const indexB = classOrder.indexOf(b.name);

          return (
            (indexA === -1 ? 999 : indexA) -
            (indexB === -1 ? 999 : indexB)
          );
        });

      setClasses(sortedClasses);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateField(
    field: keyof typeof emptyForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function editStudent(student: Student) {
    setEditingId(student.id);

    setForm({
      full_name: student.full_name || "",
      admission_no: student.admission_no || "",
      class_id: student.class_id || "",
      gender: student.gender || "",
      date_of_birth: student.date_of_birth || "",
      admission_date: student.admission_date || "",
      phone: student.phone || "",
      email: student.email || "",
      guardian_name: student.guardian_name || "",
      guardian_phone: student.guardian_phone || "",
      address: student.address || "",
      status: student.status || "active",
    });

    setUsername("");
    setPassword("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setForm(emptyForm);
    setUsername("");
    setPassword("");
    setEditingId(null);
  }

  async function saveStudent(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!supabase || saving) return;

    if (!form.class_id) {
      setNotice("Please select a class for this student.");
      return;
    }

    const selectedClass = classes.find(
      (item) => item.id === form.class_id
    );

    if (!selectedClass || !selectedClass.institution_id) {
      setNotice(
        "The selected class does not have a valid institution."
      );
      return;
    }

    if (!editingId) {
      const cleanUsername = username.trim().toLowerCase();

      if (!/^[a-z0-9._-]{3,30}$/.test(cleanUsername)) {
        setNotice(
          "Username must be 3–30 characters and contain only letters, numbers, dots, underscores or hyphens."
        );
        return;
      }

      if (password.length < 8) {
        setNotice("Password must contain at least 8 characters.");
        return;
      }
    }

    setSaving(true);
    setNotice("");

    const studentData = {
      full_name: form.full_name.trim(),
      admission_no: form.admission_no.trim(),
      class_id: form.class_id,
      institution_id: selectedClass.institution_id,
      gender: form.gender || null,
      date_of_birth: form.date_of_birth || null,
      admission_date: form.admission_date || null,
      phone: form.phone || null,
      email: form.email || null,
      guardian_name: form.guardian_name || null,
      guardian_phone: form.guardian_phone || null,
      address: form.address || null,
      status: form.status,
    };

    // Update an existing student without changing login credentials.
    if (editingId) {
      const { error } = await supabase
        .from("students")
        .update(studentData)
        .eq("id", editingId);

      if (error) {
        setNotice(error.message);
        setSaving(false);
        return;
      }

      setNotice("Student updated successfully.");
      resetForm();
      await loadData();
      setSaving(false);
      return;
    }

    // Create the student admission record.
    const { data: newStudent, error: studentError } = await supabase
      .from("students")
      .insert(studentData)
      .select("id")
      .single();

    if (studentError || !newStudent) {
      setNotice(
        studentError?.message || "Unable to create student record."
      );
      setSaving(false);
      return;
    }

    // Create the student's login account.
    try {
      const response = await fetch("/api/login-accounts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          record_id: newStudent.id,
          username: username.trim().toLowerCase(),
          password,
          account_type: "student",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const { error: rollbackError } = await supabase
          .from("students")
          .delete()
          .eq("id", newStudent.id);

        if (rollbackError) {
          setNotice(
            `Login creation failed: ${result.error || "Unknown error"}. The student record could not be removed automatically. Please check Student Records.`
          );
        } else {
          setNotice(
            result.error ||
            "Login account creation failed. Student admission was cancelled."
          );
        }

        setSaving(false);
        return;
      }

      setNotice(
        `Student admitted successfully! Login username: ${result.username}`
      );

      resetForm();
      await loadData();
    } catch {
      setNotice(
        "Unable to contact the login service. Please check the student record before trying again."
      );
    }

    setSaving(false);
  }

  async function deleteStudent(id: string) {
    if (!supabase) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this student?"
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("students")
      .delete()
      .eq("id", id);

    if (error) {
      setNotice(error.message);
      return;
    }

    setNotice("Student deleted successfully.");
    await loadData();
  }

  const filteredStudents = students.filter((student) => {
    const text = [
      student.full_name,
      student.admission_no,
      student.guardian_name,
      student.phone,
    ]
      .join(" ")
      .toLowerCase();

    return text.includes(search.toLowerCase());
  });

  function className(classId: string | null) {
    const found = classes.find((item) => item.id === classId);

    return found
      ? `${found.name}${found.section ? " - " + found.section : ""}`
      : "Not assigned";
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "11px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    fontSize: "14px",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    marginBottom: "6px",
    fontWeight: 600,
    fontSize: "13px",
  };

  return (
    <main style={{ padding: "24px", maxWidth: "1200px", margin: "auto" }}>
      <div style={{ marginBottom: "24px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 700 }}>
          Students Management
        </h1>
        <p style={{ color: "#64748b" }}>
          Manage student admissions and records.
        </p>
      </div>

      {notice && (
        <div
          style={{
            padding: "12px",
            marginBottom: "18px",
            background: "#eff6ff",
            borderRadius: "8px",
            color: "#1e40af",
          }}
        >
          {notice}
          <button
            onClick={() => setNotice("")}
            style={{ float: "right", border: 0, background: "none" }}
          >
            ✕
          </button>
        </div>
      )}

      <section
        style={{
          background: "white",
          padding: "20px",
          borderRadius: "12px",
          border: "1px solid #e5e7eb",
          marginBottom: "24px",
        }}
      >
        <h2 style={{ fontSize: "20px", fontWeight: 700, marginBottom: "18px" }}>
          {editingId ? "Edit Student" : "Add New Student"}
        </h2>

        <form onSubmit={saveStudent}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "16px",
            }}
          >
            <label>
              <span style={labelStyle}>Student Full Name *</span>
              <input
                style={inputStyle}
                required
                value={form.full_name}
                onChange={(e) => updateField("full_name", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Admission Number *</span>
              <input
                style={inputStyle}
                required
                value={form.admission_no}
                onChange={(e) => updateField("admission_no", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Class *</span>
              <select
                style={inputStyle}
                required
                value={form.class_id}
                onChange={(e) => updateField("class_id", e.target.value)}
              >
                <option value="">Select Class</option>
                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}{item.section ? ` - ${item.section}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span style={labelStyle}>Gender</span>
              <select
                style={inputStyle}
                value={form.gender}
                onChange={(e) => updateField("gender", e.target.value)}
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              <span style={labelStyle}>Date of Birth</span>
              <input
                style={inputStyle}
                type="date"
                value={form.date_of_birth}
                onChange={(e) => updateField("date_of_birth", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Admission Date</span>
              <input
                style={inputStyle}
                type="date"
                value={form.admission_date}
                onChange={(e) => updateField("admission_date", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Student Phone</span>
              <input
                style={inputStyle}
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Student Email</span>
              <input
                style={inputStyle}
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Guardian Name</span>
              <input
                style={inputStyle}
                value={form.guardian_name}
                onChange={(e) => updateField("guardian_name", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Guardian Phone</span>
              <input
                style={inputStyle}
                value={form.guardian_phone}
                onChange={(e) => updateField("guardian_phone", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Status</span>
              <select
                style={inputStyle}
                value={form.status}
                onChange={(e) => updateField("status", e.target.value)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>

            <label style={{ gridColumn: "1 / -1" }}>
              <span style={labelStyle}>Address</span>
              <textarea
                style={{ ...inputStyle, minHeight: "70px" }}
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
              />
            </label>
          </div>

          {!editingId && (
            <div
              style={{
                marginTop: "22px",
                padding: "18px",
                background: "#f0fdfa",
                border: "1px solid #99f6e4",
                borderRadius: "10px",
              }}
            >
              <h3
                style={{
                  fontSize: "16px",
                  fontWeight: 700,
                  marginBottom: "6px",
                  color: "#115e59",
                }}
              >
                Student Login Credentials
              </h3>

              <p
                style={{
                  fontSize: "13px",
                  color: "#475569",
                  marginBottom: "16px",
                }}
              >
                Create the username and password the student will use to log in to ZAMORA.
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "16px",
                }}
              >
                <label>
                  <span style={labelStyle}>Student Username *</span>
                  <input
                    style={inputStyle}
                    required
                    minLength={3}
                    maxLength={30}
                    pattern="[a-zA-Z0-9._-]+"
                    autoComplete="off"
                    placeholder="e.g. shayan123"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                  <span style={{ fontSize: "11px", color: "#64748b" }}>
                    3–30 letters, numbers, dots, underscores or hyphens.
                  </span>
                </label>

                <label>
                  <span style={labelStyle}>Student Password *</span>
                  <input
                    style={inputStyle}
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <span style={{ fontSize: "11px", color: "#64748b" }}>
                    Minimum 8 characters.
                  </span>
                </label>
              </div>
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: "10px",
              marginTop: "20px",
              flexWrap: "wrap",
            }}
          >
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: "11px 20px",
                background: saving ? "#64748b" : "#1d4ed8",
                color: "white",
                border: 0,
                borderRadius: "7px",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              {saving
                ? "Please wait..."
                : editingId
                  ? "Update Student"
                  : "Save Student & Create Login"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                style={{
                  padding: "11px 20px",
                  border: "1px solid #d1d5db",
                  borderRadius: "7px",
                  background: "white",
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section
        style={{
          background: "white",
          padding: "20px",
          borderRadius: "12px",
          border: "1px solid #e5e7eb",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "18px",
          }}
        >
          <h2 style={{ fontSize: "20px", fontWeight: 700 }}>
            Student Records ({filteredStudents.length})
          </h2>

          <input
            style={{ ...inputStyle, maxWidth: "280px" }}
            placeholder="Search students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p>Loading students...</p>
        ) : filteredStudents.length === 0 ? (
          <p style={{ color: "#64748b" }}>No student records found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: "750px",
                textAlign: "left",
              }}
            >
              <thead>
                <tr style={{ background: "#f1f5f9" }}>
                  {[
                    "Name",
                    "Admission No.",
                    "Class",
                    "Guardian",
                    "Phone",
                    "Status",
                    "Actions",
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{ padding: "12px", fontSize: "13px" }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((student) => (
                  <tr
                    key={student.id}
                    style={{ borderTop: "1px solid #e5e7eb" }}
                  >
                    <td style={{ padding: "12px" }}>
                      {student.full_name || "—"}
                    </td>
                    <td style={{ padding: "12px" }}>
                      {student.admission_no}
                    </td>
                    <td style={{ padding: "12px" }}>
                      {className(student.class_id)}
                    </td>
                    <td style={{ padding: "12px" }}>
                      {student.guardian_name || "—"}
                    </td>
                    <td style={{ padding: "12px" }}>
                      {student.guardian_phone || "—"}
                    </td>
                    <td style={{ padding: "12px" }}>
                      {student.status}
                    </td>
                    <td style={{ padding: "12px", whiteSpace: "nowrap" }}>
                      <button
                        onClick={() => editStudent(student)}
                        style={{ marginRight: "8px" }}
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deleteStudent(student.id)}
                        style={{ color: "#dc2626" }}
                      >
                        Delete
                      </button>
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
