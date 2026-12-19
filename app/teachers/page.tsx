"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Teacher = {
  id: string;
  profile_id?: string | null;
  employee_no: string;
  full_name: string;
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

type TeacherForm = {
  employee_no: string;
  full_name: string;
  designation: string;
  gender: string;
  phone: string;
  email: string;
  address: string;
  qualification: string;
  joining_date: string;
  salary: string;
  status: string;
  password: string;
};

const emptyForm: TeacherForm = {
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
  password: "",
};

export default function TeachersPage() {
  const router = useRouter();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState<TeacherForm>(emptyForm);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    verifyAdmin();
  }, []);

  async function verifyAdmin() {
    if (!supabase) {
      setErrorMessage("Supabase connection is not configured.");
      setLoading(false);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (error || !profile || !["admin", "platform_owner"].includes(profile.role)) {
      router.replace("/dashboard");
      return;
    }

    await loadTeachers();
  }

  async function loadTeachers() {
    if (!supabase) return;

    setLoading(true);

    const { data, error } = await supabase
      .from("teachers")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
    } else {
      setTeachers((data || []) as Teacher[]);
    }

    setLoading(false);
  }

  function updateField(
    field: keyof TeacherForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function startNewTeacher() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setErrorMessage("");
    setShowForm(true);
  }

  function editTeacher(teacher: Teacher) {
    setEditingId(teacher.id);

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
      salary:
        teacher.salary !== null && teacher.salary !== undefined
          ? String(teacher.salary)
          : "",
      status: teacher.status || "active",
      password: "",
    });

    setMessage("");
    setErrorMessage("");
    setShowForm(true);
  }

  async function saveTeacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || saving) return;

    setSaving(true);
    setMessage("");
    setErrorMessage("");

    const teacherData = {
      employee_no: form.employee_no.trim(),
      full_name: form.full_name.trim(),
      designation: form.designation.trim() || null,
      gender: form.gender || null,
      phone: form.phone.trim() || null,
      email: form.email.trim().toLowerCase(),
      address: form.address.trim() || null,
      qualification: form.qualification.trim() || null,
      joining_date: form.joining_date || null,
      salary: form.salary ? Number(form.salary) : null,
      status: form.status,
    };

    if (!teacherData.employee_no || !teacherData.full_name || !teacherData.email) {
      setErrorMessage("Please enter the employee number, name and email.");
      setSaving(false);
      return;
    }

    if (!editingId && form.password.length < 8) {
      setErrorMessage("The teacher's login password must be at least 8 characters.");
      setSaving(false);
      return;
    }

    if (teacherData.salary !== null && (!Number.isFinite(teacherData.salary) || teacherData.salary < 0)) {
      setErrorMessage("Please enter a valid salary.");
      setSaving(false);
      return;
    }

    try {
      if (editingId) {
        const { error } = await supabase
          .from("teachers")
          .update(teacherData)
          .eq("id", editingId);

        if (error) throw error;

        setMessage("Teacher information updated successfully.");
      } else {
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

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to create teacher account.");
        }

        setMessage("Teacher and login account created successfully.");
      }

      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      await loadTeachers();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteTeacher(teacher: Teacher) {
    if (!supabase) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${teacher.full_name}?`
    );

    if (!confirmed) return;

    setErrorMessage("");
    setMessage("");

    const { error } = await supabase
      .from("teachers")
      .delete()
      .eq("id", teacher.id);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setMessage("Teacher record deleted.");
    await loadTeachers();
  }

  const filteredTeachers = teachers.filter((teacher) => {
    const value = search.toLowerCase();

    return (
      teacher.full_name?.toLowerCase().includes(value) ||
      teacher.employee_no?.toLowerCase().includes(value) ||
      teacher.email?.toLowerCase().includes(value) ||
      teacher.designation?.toLowerCase().includes(value)
    );
  });

  const inputStyle = {
    width: "100%",
    padding: "11px 12px",
    border: "1px solid #d8e2df",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#173c35",
    fontSize: "14px",
    boxSizing: "border-box" as const,
  };

  const labelStyle = {
    display: "block",
    marginBottom: "6px",
    color: "#365b53",
    fontSize: "13px",
    fontWeight: 600,
  };

  const buttonStyle = {
    padding: "10px 16px",
    border: "none",
    borderRadius: "9px",
    background: "#174b40",
    color: "#ffffff",
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "24px",
        background: "#f3f8f6",
        color: "#173c35",
      }}
    >
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
            marginBottom: "24px",
          }}
        >
          <div>
            <h1 style={{ fontSize: "27px", fontWeight: 800, margin: 0 }}>
              Teachers
            </h1>
            <p style={{ color
