"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Teacher = {
  id: string;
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

const blank = {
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
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    checkAccess();
  }, []);

  async function checkAccess() {
    if (!supabase) {
      setError("Supabase connection is unavailable.");
      setLoading(false);
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || !["admin", "platform_owner"].includes(profile.role)) {
      router.replace("/dashboard");
      return;
    }

    await loadTeachers();
  }

  async function loadTeachers() {
    if (!supabase) return;

    setLoading(true);

    const { data, error: loadError } = await supabase
      .from("teachers")
      .select("*")
      .order("created_at", { ascending: false });

    if (loadError) setError(loadError.message);
    else setTeachers((data || []) as Teacher[]);

    setLoading(false);
  }

  function change(field: keyof typeof blank, value: string) {
    setForm((old) => ({ ...old, [field]: value }));
  }

  function newTeacher() {
    setForm(blank);
    setEditingId(null);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function editTeacher(t: Teacher) {
    setForm({
      employee_no: t.employee_no || "",
      full_name: t.full_name || "",
      designation: t.designation || "",
      gender: t.gender || "",
      phone: t.phone || "",
      email: t.email || "",
      address: t.address || "",
      qualification: t.qualification || "",
      joining_date: t.joining_date || "",
      salary: t.salary == null ? "" : String(t.salary),
      status: t.status || "active",
      password: "",
    });

    setEditingId(t.id);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  async function saveTeacher(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || saving) return;

    setSaving(true);
    setMessage("");
    setError("");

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
      setError("Employee number, name and email are required.");
      setSaving(false);
      return;
    }

    if (!editingId && form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      setSaving(false);
      return;
    }

    if (
      teacherData.salary !== null &&
      (!Number.isFinite(teacherData.salary) || teacherData.salary < 0)
    ) {
      setError("Please enter a valid salary.");
      setSaving(false);
      return;
    }

    try {
      if (editingId) {
        const { error: updateError } = await supabase
          .from("teachers")
          .update(teacherData)
          .eq("id", editingId);

        if (updateError) throw updateError;
        setMessage("Teacher information updated successfully.");
      } else {
        const response = await fetch("/api/teachers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            teacherData,
            password: form.password,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Could not create teacher account.");
        }

        setMessage("Teacher and login account created successfully.");
      }

      setShowForm(false);
      setEditingId(null);
      setForm(blank);
      await loadTeachers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTeacher(t: Teacher) {
    if (!supabase) return;

    if (!window.confirm(`Delete teacher ${t.full_name}?`)) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("teachers")
      .delete()
      .eq("id", t.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setMessage("Teacher record deleted.");
    await loadTeachers();
  }

  const filtered = teachers.filter((t) => {
    const q = search.toLowerCase();
    return (
      t.full_name?.toLowerCase().includes(q) ||
      t.employee_no?.toLowerCase().includes(q) ||
      t.email?.toLowerCase().includes(q) ||
      t.designation?.toLowerCase().includes(q)
    );
  });

  const input: React.CSSProperties = {
    width: "100%",
    padding: "10px",
    border: "1px solid #d5e2dc",
    borderRadius: "8px",
    boxSizing: "border-box",
    background: "white",
    color: "#173c35",
  };

  const label: React.CSSProperties = {
    display: "block",
    fontSize: "13px",
    fontWeight: 600,
    marginBottom: "5px",
    color: "#365b53",
  };

  const button: React.CSSProperties = {
    padding: "10px 15px",
    border: 0,
    borderRadius: "8px",
    background: "#174b40",
    color: "white",
    cursor: "pointer",
    fontWeight: 600,
  };

  const fields: {
    key: keyof typeof blank;
    title: string;
    type?: string;
  }[] = [
    { key: "employee_no", title: "Employee Number *" },
    { key: "full_name", title: "Full Name *" },
    { key: "email", title: "Email Address *", type: "email" },
    { key: "designation", title: "Designation" },
    { key: "phone", title: "Phone" },
    { key: "qualification", title: "Qualification" },
    { key: "joining_date", title: "Joining Date", type: "date" },
    { key: "salary", title
