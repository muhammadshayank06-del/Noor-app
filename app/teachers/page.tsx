"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Teacher = {
  id: string;
  profile_id?: string | null;
  employee_no: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  gender?: string | null;
  qualification?: string | null;
  joining_date?: string | null;
  salary?: number | null;
  status?: string | null;
  address?: string | null;
};

type TeacherForm = {
  employee_no: string;
  full_name: string;
  email: string;
  password: string;
  phone: string;
  designation: string;
  gender: string;
  qualification: string;
  joining_date: string;
  salary: string;
  status: string;
  address: string;
};

const emptyForm: TeacherForm = {
  employee_no: "",
  full_name: "",
  email: "",
  password: "",
  phone: "",
  designation: "",
  gender: "",
  qualification: "",
  joining_date: "",
  salary: "",
  status: "active",
  address: "",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "11px 12px",
  border: "1px solid #d8e2df",
  borderRadius: 9,
  background: "#fff",
  color: "#173b35",
  fontSize: 14,
};

const labelStyle = {
  display: "block",
  marginBottom: 6,
  color: "#38564f",
  fontSize: 13,
  fontWeight: 700 as const,
};

export default function TeachersPage() {
  const router = useRouter();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState<TeacherForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    async function initialize() {
      if (!supabase) {
        setMessageType("error");
        setMessage("Supabase is not configured. Check the public environment variables.");
        setLoading(false);
        return;
      }

      const { data: authData, error: authError } = await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single();

      if (
        profileError ||
        !profile ||
        !["admin", "platform_owner"].includes(profile.role)
      ) {
        router.replace("/dashboard");
        return;
      }

      if (!active) return;

      setAuthorized(true);
      await loadTeachers(active);
    }

    async function loadTeachers(isActive = true) {
      if (!supabase) return;

      const { data, error } = await supabase
        .from("teachers")
        .select("*")
        .order("created_at", { ascending: false });

      if (!isActive) return;

      if (error) {
        setMessageType("error");
        setMessage(`Could not load teachers: ${error.message}`);
      } else {
        setTeachers((data || []) as Teacher[]);
      }

      setLoading(false);
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  const filteredTeachers = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return teachers;

    return teachers.filter((teacher) =>
      [
        teacher.full_name,
        teacher.employee_no,
        teacher.email,
        teacher.phone,
        teacher.designation,
      ].some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [teachers, search]);

  function updateField(field: keyof TeacherForm, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function startEdit(teacher: Teacher) {
    setEditingId(teacher.id);

    setForm({
      ...emptyForm,
      employee_no: teacher.employee_no || "",
      full_name: teacher.full_name || "",
      email: teacher.email || "",
      phone: teacher.phone || "",
      designation: teacher.designation || "",
      gender: teacher.gender || "",
      qualification: teacher.qualification || "",
      joining_date: teacher.joining_date || "",
      salary: teacher.salary == null ? "" : String(teacher.salary),
      status: teacher.status || "active",
      address: teacher.address || "",
    });

    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || saving) return;

    setSaving(true);
    setMessage("");

    const teacherData = {
      employee_no: form.employee_no.trim(),
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
      designation: form.designation.trim() || null,
      gender: form.gender || null,
      qualification: form.qualification.trim() || null,
      joining_date: form.joining_date || null,
      salary: form.salary.trim() ? Number(form.salary) : null,
      status: form.status,
      address: form.address.trim() || null,
    };

    if (
      !teacherData.employee_no ||
      !teacherData.full_name ||
      !teacherData.email
    ) {
      setMessageType("error");
      setMessage("Employee number, full name and email are required.");
      setSaving(false);
      return;
    }

    if (editingId) {
      const { error } = await supabase
        .from("teachers")
        .update(teacherData)
        .eq("id", editingId);

      if (error) {
        setMessageType("error");
        setMessage(`Could not update teacher: ${error.message}`);
      } else {
        setMessageType("success");
        setMessage("Teacher details updated successfully.");

        resetForm();

        await refreshTeachers();
      }
    } else {
      if (form.password.length < 8) {
        setMessageType("error");
        setMessage(
          "Set a password with at least 8 characters for the teacher login."
        );

        setSaving(false);
        return;
      }

      try {
        const response = await fetch("/api/teachers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            teacherData,
            password: form.password,
          }),
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            result.error ||
              result.message ||
              "Teacher account could not be created."
          );
        }

        setMessageType("success");
        setMessage(
          "Teacher account and teacher profile created successfully."
        );

        resetForm();

        await refreshTeachers();
      } catch (error) {
        setMessageType("error");

        setMessage(
          error instanceof Error
            ? error.message
            : "Something went wrong."
        );
      }
    }

    setSaving(false);
  }

  async function refreshTeachers() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from("teachers")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessageType("error");
      setMessage(
        `Saved, but the list could not refresh: ${error.message}`
      );

      return;
    }

    setTeachers((data || []) as Teacher[]);
  }

  async function deleteTeacher(teacher: Teacher) {
    if (!supabase) return;

    const confirmed = window.confirm(
      `Delete ${teacher.full_name} (${teacher.employee_no}) from the teachers list?`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("teachers")
      .delete()
      .eq("id", teacher.id);

    if (error) {
      setMessageType("error");
      setMessage(`Could not delete teacher: ${error.message}`);
      return;
    }

    setMessageType("success");
    setMessage("Teacher record deleted.");

    setTeachers((current) =>
      current.filter((item) => item.id !== teacher.id)
    );

    if (editingId === teacher.id) {
      resetForm();
    }
  }

  if (loading) {
    return (
      <main style={{ padding: 28, color: "#31564d" }}>
        Loading teachers…
      </main>
    );
  }

  if (!authorized) return null;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f3f8f6",
        padding: "24px 16px 40px",
      }}
    >
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        <header style={{ marginBottom: 22 }}>
          <div
            style={{
              color: "#6b8a81",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 2,
            }}
          >
            ZAMORA • PEOPLE MANAGEMENT
          </div>

          <h1
            style={{
              color: "#123c35",
              fontSize: 30,
              margin: "7px 0 5px",
            }}
          >
            Teachers
          </h1>

          <p
            style={{
              color: "#668078",
              margin: 0,
              fontSize: 14,
            }}
          >
            Manage teacher details and create their ZAMORA login accounts.
          </p>
        </header>

        {message && (
          <div
            role="status"
            style={{
              padding: "12px 15px",
              borderRadius: 10,
              marginBottom: 18,
              color:
                messageType === "success" ? "#176044" : "#a12b2b",
              background:
                messageType === "success" ? "#e4f5ec" : "#fff0ef",
              border: `1px solid ${
                messageType === "success" ? "#b9e4ce" : "#f0c7c4"
              }`,
            }}
          >
            {message}
          </div>
        )}

        <section
          style={{
            background: "#fff",
            border: "1px solid #e0ebe7",
            borderRadius: 16,
            padding: 20,
            marginBottom: 22,
            boxShadow: "0 5px 22px rgba(18,60,53,.04)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
              marginBottom: 18,
            }}
          >
            <div>
              <h2
                style={{
                  color: "#173f37",
                  fontSize: 19,
                  margin: 0,
                }}
              >
                {editingId ? "Edit teacher details" : "Add a teacher"}
              </h2>

              <p
                style={{
                  color: "#789088",
                  fontSize: 13,
                  margin: "5px 0 0",
                }}
              >
                {editingId
                  ? "Update the selected teacher's information."
                  : "A login account will be created automatically."}
              </p>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                style={secondaryButton}
              >
                Cancel editing
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="teacher-form-grid">
              <Field label="Employee number *">
                <input
                  style={inputStyle}
                  value={form.employee_no}
                  onChange={(e) =>
                    updateField("employee_no", e.target.value)
                  }
                  required
                />
              </Field>

              <Field label="Full name *">
                <input
                  style={inputStyle}
                  value={form.full_name}
                  onChange={(e) =>
                    updateField("full_name", e.target.value)
                  }
                  required
                />
              </Field>

              <Field label="Email address *">
                <input
                  type="email"
                  style={inputStyle}
                  value={form.email}
                  onChange={(e) =>
                    updateField("email", e.target.value)
                  }
                  required
                />
              </Field>

              {!editingId && (
                <Field label="Initial login password *">
                  <input
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    style={inputStyle}
                    value={form.password}
                    onChange={(e) =>
                      updateField("password", e.target.value)
                    }
                    required
                  />
                </Field>
              )}

              <Field label="Phone">
                <input
                  style={inputStyle}
                  value={form.phone}
                  onChange={(e) =>
                    updateField("phone", e.target.value)
                  }
                />
              </Field>

              <Field label="Designation">
                <input
                  style={inputStyle}
                  placeholder="e.g. Senior Teacher"
                  value={form.designation}
                  onChange={(e) =>
                    updateField("designation", e.target.value)
                  }
                />
              </Field>

              <Field label="Gender">
                <select
                  style={inputStyle}
                  value={form.gender}
                  onChange={(e) =>
                    updateField("gender", e.target.value)
                  }
                >
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </Field>

              <Field label="Qualification">
                <input
                  style={inputStyle}
                  value={form.qualification}
                  onChange={(e) =>
                    updateField("qualification", e.target.value)
                  }
                />
              </Field>

              <Field label="Joining date">
                <input
                  type="date"
                  style={inputStyle}
                  value={form.joining_date}
                  onChange={(e) =>
                    updateField("joining_date", e.target.value)
                  }
                />
              </Field>

              <Field label="Monthly salary">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  style={inputStyle}
                  value={form.salary}
                  onChange={(e) =>
                    updateField("salary", e.target.value)
                  }
                />
              </Field>

              <Field label="Employment status">
                <select
                  style={inputStyle}
                  value={form.status}
                  onChange={(e) =>
                    updateField("status", e.target.value)
                  }
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="on_leave">On leave</option>
                </select>
              </Field>

              <Field label="Address">
                <input
                  style={inputStyle}
                  value={form.address}
                  onChange={(e) =>
                    updateField("address", e.target.value)
                  }
                />
              </Field>
            </div>

            {!editingId && (
              <p
                style={{
                  color: "#7a9089",
                  fontSize: 12,
                  margin: "14px 0 0",
                }}
              >
                The password is used to create the teacher's login. Do not
                share it with anyone except the teacher.
              </p>
            )}

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 18,
              }}
            >
              <button
                type="submit"
                disabled={saving}
                style={{
                  ...primaryButton,
                  opacity: saving ? 0.7 : 1,
                }}
              >
                {saving
                  ? "Please wait…"
                  : editingId
                  ? "Save changes"
                  : "Create teacher account"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                style={secondaryButton}
              >
                Clear form
              </button>
            </div>
          </form>
        </section>

        <section
          style={{
            background: "#fff",
            border: "1px solid #e0ebe7",
            borderRadius: 16,
            padding: 20,
            boxShadow: "0 5px 22px rgba(18,60,53,.04)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 16,
            }}
          >
            <div>
              <h2
                style={{
                  color: "#173f37",
                  fontSize: 19,
                  margin: 0,
                }}
              >
                Teacher directory
              </h2>

              <p
                style={{
                  color: "#789088",
                  fontSize: 13,
                  margin: "5px 0 0",
                }}
              >
                {teachers.length} teacher record(s)
              </p>
            </div>

            <input
              aria-label="Search teachers"
              placeholder="Search name, employee no, email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                ...inputStyle,
                maxWidth: 320,
              }}
            />
          </div>

          {filteredTeachers.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "34px 12px",
                color: "#789088",
              }}
            >
              {teachers.length === 0
                ? "No teachers have been added yet."
                : "No teachers match your search."}
            </div>
          ) : (
            <div
              style={{
                overflowX: "auto",
                width: "100%",
              }}
            >
              <table
                style={{
                  width: "100%",
                  minWidth: 760,
                  borderCollapse: "collapse",
                  fontSize: 13,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#f1f7f4",
                      color: "#41645a",
                      textAlign: "left",
                    }}
                  >
                    {[
                      "Employee No.",
                      "Teacher",
                      "Designation",
                      "Phone",
                      "Status",
                      "Actions",
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: "12px 10px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {filteredTeachers.map((teacher) => (
                    <tr
                      key={teacher.id}
                      style={{
                        borderTop: "1px solid #edf2ef",
                        color: "#34554c",
                      }}
                    >
                      <td style={cellStyle}>
                        {teacher.employee_no}
                      </td>

                      <td style={cellStyle}>
                        <div
                          style={{
                            fontWeight: 700,
                            color: "#173f37",
                          }}
                        >
                          {teacher.full_name}
                        </div>

                        <div
                          style={{
                            color: "#82958f",
                            fontSize: 12,
                          }}
                        >
                          {teacher.email || "No email"}
                        </div>
                      </td>

                      <td style={cellStyle}>
                        {teacher.designation || "—"}
                      </td>

                      <td style={cellStyle}>
                        {teacher.phone || "—"}
                      </td>

                      <td style={cellStyle}>
                        <span
                          style={{
                            padding: "4px 9px",
                            borderRadius: 20,
                            background:
                              teacher.status === "inactive"
                                ? "#fff0ed"
                                : "#e7f5ec",
                            color:
                              teacher.status === "inactive"
                                ? "#a04a3e"
                                : "#28704e",
                            fontWeight: 700,
                            fontSize: 11,
                          }}
                        >
                          {teacher.status || "active"}
                        </span>
                      </td>

                      <td style={cellStyle}>
                        <div
                          style={{
                            display: "flex",
                            gap: 7,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => startEdit(teacher)}
                            style={smallButton}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => void deleteTeacher(teacher)}
                            style={{
                              ...smallButton,
                              color: "#a33b36",
                              borderColor: "#f0d0cd",
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <style jsx>{`
        .teacher-form-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 15px;
        }

        @media (max-width: 800px) {
          .teacher-form-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 520px) {
          .teacher-form-grid {
            grid-template-columns: 1fr;
          }

          main {
            padding-left: 10px !important;
            padding-right: 10px !important;
          }

          section {
            padding: 15px !important;
          }
        }
      `}</style>
    </main>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label
      style={{
        display: "block",
        minWidth: 0,
      }}
    >
      <span style={labelStyle}>{label}</span>
      {children}
    </label>
  );
}

const primaryButton = {
  border: 0,
  borderRadius: 9,
  padding: "11px 17px",
  background: "#123c35",
  color: "#fff",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: 13,
};

const secondaryButton = {
  border: "1px solid #d5e3dd",
  borderRadius: 9,
  padding: "10px 14px",
  background: "#f8fbf9",
  color: "#31584e",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: 13,
};

const smallButton = {
  border: "1px solid #d5e3dd",
  borderRadius: 7,
  padding: "6px 9px",
  background: "#fff",
  color: "#31584e",
  fontWeight: 700,
  cursor: "pointer",
  fontSize: 12,
};

const cellStyle = {
  padding: "12px 10px",
  verticalAlign: "middle" as const,
};
