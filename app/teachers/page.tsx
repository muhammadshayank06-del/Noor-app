"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type CSSProperties,
} from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Teacher = {
  id: string;
  employee_no: string;
  full_name: string | null;
  designation: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  qualification: string | null;
  joining_date: string | null;
  salary: number | null;
  status: string | null;
};

const emptyForm = {
  employee_no: "",
  full_name: "",
  designation: "",
  gender: "",
  phone: "",
  email: "",
  address: "",
  qualification: "",
  joining_date: "",
  salary: "",
  status: "active",
};

export default function TeachersPage() {
  const router = useRouter();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loginPassword, setLoginPassword] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  async function verifyAdmin() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return false;
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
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

  async function loadTeachers() {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from("teachers")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setNotice(error.message);
    } else {
      setTeachers((data || []) as Teacher[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      const authorized = await verifyAdmin();

      if (!active) return;

      if (authorized) {
        await loadTeachers();
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [router]);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function resetForm() {
    setForm(emptyForm);
    setLoginPassword("");
    setEditingId(null);
  }

  function editTeacher(teacher: Teacher) {
    setEditingId(teacher.id);
    setLoginPassword("");

    setForm({
      employee_no: teacher.employee_no || "",
      full_name: teacher.full_name || "",
      designation: teacher.designation || "",
      gender: teacher.gender || "",
      phone: teacher.phone || "",
      email: teacher.email || "",
      address: teacher.address || "",
      qualification: teacher.qualification || "",
      joining_date: teacher.joining_date || "",
      salary: teacher.salary == null ? "" : String(teacher.salary),
      status: teacher.status || "active",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveTeacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setNotice("Supabase is not configured.");
      return;
    }

    if (saving) return;

    const authorized = await verifyAdmin();
    if (!authorized) return;

    const teacherData = {
      employee_no: form.employee_no.trim(),
      full_name: form.full_name.trim() || null,
      designation: form.designation || null,
      gender: form.gender || null,
      phone: form.phone || null,
      email: form.email.trim() || null,
      address: form.address || null,
      qualification: form.qualification || null,
      joining_date: form.joining_date || null,
      salary: form.salary === "" ? null : Number(form.salary),
      status: form.status,
    };

    if (
      teacherData.salary !== null &&
      (!Number.isFinite(teacherData.salary) || teacherData.salary < 0)
    ) {
      setNotice("Please enter a valid salary.");
      return;
    }

    if (!editingId) {
      if (!teacherData.full_name) {
        setNotice("Please enter the teacher's full name.");
        return;
      }

      if (!teacherData.email) {
        setNotice("Email is required to create a teacher login.");
        return;
      }

      if (!loginPassword) {
        setNotice("Please enter a login password for the teacher.");
        return;
      }

      if (loginPassword.length < 8) {
        setNotice("The login password must contain at least 8 characters.");
        return;
      }
    }

    setSaving(true);
    setNotice("");

    try {
      if (editingId) {
        const { error } = await supabase
          .from("teachers")
          .update(teacherData)
          .eq("id", editingId);

        if (error) {
          setNotice(error.message);
          return;
        }

        setNotice("Teacher updated successfully.");
      } else {
        const response = await fetch("/api/teachers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...teacherData,
            password: loginPassword,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          setNotice(result.error || "Could not create the teacher account.");
          return;
        }

        setNotice(
          "Teacher and login account created successfully. The teacher can now log in using their email and password."
        );
      }

      resetForm();
      await loadTeachers();
    } catch (error) {
      console.error("Teacher save error:", error);
      setNotice("An unexpected error occurred. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTeacher(id: string) {
    if (!supabase) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this teacher?"
    );

    if (!confirmed) return;

    const authorized = await verifyAdmin();
    if (!authorized) return;

    const { error } = await supabase
      .from("teachers")
      .delete()
      .eq("id", id);

    if (error) {
      setNotice(error.message);
      return;
    }

    setNotice("Teacher deleted successfully.");
    await loadTeachers();
  }

  const filteredTeachers = teachers.filter((teacher) => {
    const text = [
      teacher.full_name,
      teacher.employee_no,
      teacher.designation,
      teacher.phone,
      teacher.qualification,
    ]
      .join(" ")
      .toLowerCase();

    return text.includes(search.toLowerCase());
  });

  const inputStyle: CSSProperties = {
    width: "100%",
    padding: "11px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    fontSize: "14px",
    boxSizing: "border-box",
  };

  const labelStyle: CSSProperties = {
    display: "block",
    marginBottom: "6px",
    fontWeight: 600,
    fontSize: "13px",
  };

  return (
    <main style={{ padding: "24px", maxWidth: "1200px", margin: "auto" }}>
      <div style={{ marginBottom: "24px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 700 }}>
          Teachers Management
        </h1>
        <p style={{ color: "#64748b" }}>
          Manage teacher information and records.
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
          {editingId ? "Edit Teacher" : "Add New Teacher"}
        </h2>

        {!editingId && (
          <div
            style={{
              background: "#eff6ff",
              color: "#1e40af",
              padding: "12px",
              borderRadius: "8px",
              marginBottom: "18px",
              fontSize: "13px",
            }}
          >
            A login account will automatically be created for this teacher.
            Their email and password will be used to sign in to ZAMORA.
          </div>
        )}

        <form onSubmit={saveTeacher}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "16px",
            }}
          >
            <label>
              <span style={labelStyle}>Teacher Full Name *</span>
              <input
                style={inputStyle}
                required
                value={form.full_name}
                onChange={(e) => updateField("full_name", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Employee Number *</span>
              <input
                style={inputStyle}
                required
                value={form.employee_no}
                onChange={(e) => updateField("employee_no", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Designation</span>
              <input
                style={inputStyle}
                placeholder="e.g. Senior Teacher"
                value={form.designation}
                onChange={(e) => updateField("designation", e.target.value)}
              />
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
              <span style={labelStyle}>Phone</span>
              <input
                style={inputStyle}
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>
                Email {editingId ? "" : "*"}
              </span>
              <input
                style={inputStyle}
                type="email"
                required={!editingId}
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
              />
            </label>

            {!editingId && (
              <label>
                <span style={labelStyle}>Login Password *</span>
                <input
                  style={inputStyle}
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </label>
            )}

            <label>
              <span style={labelStyle}>Qualification</span>
              <input
                style={inputStyle}
                placeholder="e.g. MA, MSc, B.Ed"
                value={form.qualification}
                onChange={(e) => updateField("qualification", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Joining Date</span>
              <input
                style={inputStyle}
                type="date"
                value={form.joining_date}
                onChange={(e) => updateField("joining_date", e.target.value)}
              />
            </label>

            <label>
              <span style={labelStyle}>Monthly Salary</span>
              <input
                style={inputStyle}
                type="number"
                min="0"
                step="0.01"
                value={form.salary}
                onChange={(e) => updateField("salary", e.target.value)}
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

          <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: "11px 20px",
                background: saving ? "#94a3b8" : "#1d4ed8",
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
                  ? "Update Teacher"
                  : "Create Teacher Account"}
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
            Teacher Records ({filteredTeachers.length})
          </h2>

          <input
            style={{ ...inputStyle, maxWidth: "280px" }}
            placeholder="Search teachers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p>Loading teachers...</p>
        ) : filteredTeachers.length === 0 ? (
          <p style={{ color: "#64748b" }}>No teacher records found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
