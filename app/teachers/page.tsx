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
  const [password, setPassword] = useState("");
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

    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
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

      if (active && authorized) {
        await loadTeachers();
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [router]);

  function updateField(field: keyof typeof emptyForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setPassword("");
    setEditingId(null);
  }

  function editTeacher(teacher: Teacher) {
    setEditingId(teacher.id);
    setPassword("");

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

    if (!supabase || saving) return;

    const authorized = await verifyAdmin();
    if (!authorized) return;

    const teacherData = {
      employee_no: form.employee_no.trim(),
      full_name: form.full_name.trim() || null,
      designation: form.designation.trim() || null,
      gender: form.gender || null,
      phone: form.phone.trim() || null,
      email: form.email.trim().toLowerCase() || null,
      address: form.address.trim() || null,
      qualification: form.qualification.trim() || null,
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
      if (!teacherData.full_name || !teacherData.email || !password) {
        setNotice("Name, email and login password are required.");
        return;
      }

      if (password.length < 8) {
        setNotice("Password must contain at least 8 characters.");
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
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...teacherData,
            password,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          setNotice(result.error || "Could not create teacher account.");
          return;
        }

        setNotice(
          "Teacher and login account created successfully."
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

    if (!window.confirm("Are you sure you want to delete this teacher?")) {
      return;
    }

    const authorized = await verifyAdmin();
    if (!authorized) return;

    const { error } = await supabase
      .from("teachers")
      .delete()
     
