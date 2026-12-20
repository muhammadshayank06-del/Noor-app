"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { supabase } from "../../lib/supabase";

type Teacher = {
  id: string;
  profile_id?: string | null;
  employee_no: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  gender: string | null;
  designation: string | null;
  qualification: string | null;
  address: string | null;
  joining_date: string | null;
  salary: number | null;
  status: string | null;
  institution_id?: string | null;
};

type TeacherForm = {
  employee_no: string;
  full_name: string;
  username: string;
  email: string;
  password: string;
  phone: string;
  gender: string;
  designation: string;
  qualification: string;
  address: string;
  joining_date: string;
  salary: string;
  status: string;
};

const EMPTY_FORM: TeacherForm = {
  employee_no: "",
  full_name: "",
  username: "",
  email: "",
  password: "",
  phone: "",
  gender: "",
  designation: "",
  qualification: "",
  address: "",
  joining_date: "",
  salary: "",
  status: "active",
};

const SUPABASE_UNAVAILABLE_ERROR =
  "Supabase client is not configured. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.";

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10";

const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600";

const nullableText = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const nullableNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatSalary = (salary: number | null) =>
  salary !== null && salary !== undefined ? salary.toLocaleString() : "—";

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState<TeacherForm>(EMPTY_FORM);

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    setError(null);

    const client = supabase;

    if (!client) {
      setError(SUPABASE_UNAVAILABLE_ERROR);
      setTeachers([]);
      setLoading(false);
      return;
    }

    const { data, error: fetchError } = await client
      .from("teachers")
      .select("*")
      .order("full_name", { ascending: true });

    if (fetchError) {
      setError(fetchError.message);
      setTeachers([]);
    } else {
      setTeachers((data as Teacher[]) ?? []);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchTeachers();
  }, [fetchTeachers]);

  // Lock background scroll and allow Escape key to close modal
  useEffect(() => {
    if (!modalOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        setModalOpen(false);
        setEditingTeacher(null);
        setForm(EMPTY_FORM);
        setError(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalOpen, saving]);

  const filteredTeachers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return teachers.filter((teacher) => {
      const matchesStatus =
        statusFilter === "all" ||
        (teacher.status ?? "").toLowerCase() === statusFilter;

      if (!matchesStatus) return false;
      if (!query) return true;

      return (
        (teacher.full_name ?? "").toLowerCase().includes(query) ||
        (teacher.employee_no ?? "").toLowerCase().includes(query) ||
        (teacher.email ?? "").toLowerCase().includes(query) ||
        (teacher.designation ?? "").toLowerCase().includes(query) ||
        (teacher.phone ?? "").toLowerCase().includes(query)
      );
    });
  }, [teachers, search, statusFilter]);

  const activeCount = useMemo(
    () =>
      teachers.filter(
        (teacher) => (teacher.status ?? "").toLowerCase() === "active"
      ).length,
    [teachers]
  );

  const inactiveCount = useMemo(
    () =>
      teachers.filter(
        (teacher) => (teacher.status ?? "").toLowerCase() === "inactive"
      ).length,
    [teachers]
  );

  const openCreateModal = () => {
    setEditingTeacher(null);
    setForm(EMPTY_FORM);
    setShowPassword(false);
    setError(null);
    setSuccess(null);
    setModalOpen(true);
  };

  const openEditModal = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setShowPassword(false);

    setForm({
      employee_no: teacher.employee_no ?? "",
      full_name: teacher.full_name ?? "",
      username: "",
      email: teacher.email ?? "",
      password: "",
      phone: teacher.phone ?? "",
      gender: teacher.gender ?? "",
      designation: teacher.designation ?? "",
      qualification: teacher.qualification ?? "",
      address: teacher.address ?? "",
      joining_date: teacher.joining_date ?? "",
      salary:
        teacher.salary !== null && teacher.salary !== undefined
          ? String(teacher.salary)
          : "",
      status: teacher.status ?? "active",
    });

    setError(null);
    setSuccess(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingTeacher(null);
    setForm(EMPTY_FORM);
    setShowPassword(false);
    setError(null);
  };

  const updateField = <K extends keyof TeacherForm>(
    key: K,
    value: TeacherForm[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSaving(true);
    setError(null);
    setSuccess(null);

    const client = supabase;

    if (!client) {
      setError(SUPABASE_UNAVAILABLE_ERROR);
      setSaving(false);
      return;
    }

    const username = form.username.trim().toLowerCase();

    if (!editingTeacher) {
      if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
        setError(
          "Username must be 3–30 characters and contain only letters, numbers, dots, underscores, or hyphens."
        );
        setSaving(false);
        return;
      }

      if (form.password.length < 8) {
        setError("The password must contain at least 8 characters.");
        setSaving(false);
        return;
      }
    }

    const payload = {
      employee_no: form.employee_no.trim(),
      full_name: form.full_name.trim(),
      email: nullableText(form.email)?.toLowerCase() ?? null,
      phone: nullableText(form.phone),
      gender: nullableText(form.gender),
      designation: nullableText(form.designation),
      qualification: nullableText(form.qualification),
      address: nullableText(form.address),
      joining_date: nullableText(form.joining_date),
      salary: nullableNumber(form.salary),
      status: nullableText(form.status) ?? "active",
    };

    if (!payload.employee_no || !payload.full_name) {
      setError("Employee number and full name are required.");
      setSaving(false);
      return;
    }

    if (editingTeacher) {
      const { error: updateError } = await client
        .from("teachers")
        .update(payload)
        .eq("id", editingTeacher.id);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }

      setSuccess(`Updated ${payload.full_name}'s profile successfully.`);
    } else {
      try {
        const response = await fetch("/api/teachers", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...payload,
            username,
            password: form.password,
          }),
        });

        const result = (await response.json()) as {
          error?: string;
          message?: string;
          username?: string;
        };

        if (!response.ok) {
          throw new Error(
            result.error ||
              result.message ||
              "Failed to create teacher account."
          );
        }

        setSuccess(
          `Teacher and login account created successfully. Username: ${
            result.username ?? username
          }`
        );
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "An unexpected error occurred while creating the teacher."
        );

        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setModalOpen(false);
    setEditingTeacher(null);
    setForm(EMPTY_FORM);

    await fetchTeachers();
  };

  const handleDelete = async (teacher: Teacher) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${teacher.full_name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError(null);
    setSuccess(null);

    const client = supabase;

    if (!client) {
      setError(SUPABASE_UNAVAILABLE_ERROR);
      return;
    }

    const { error: deleteError } = await client
      .from("teachers")
      .delete()
      .eq("id", teacher.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setSuccess(`Deleted ${teacher.full_name} from records.`);
    await fetchTeachers();
  };

  const statusBadge = (status: string | null) => {
    const normalized = (status ?? "").toLowerCase();
    const isActive = normalized === "active";

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${
          isActive
            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
            : "bg-slate-100 text-slate-600 ring-slate-500/20"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isActive ? "bg-emerald-500" : "bg-slate-400"
          }`}
        />
        {status || "Unknown"}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900">
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* HERO HEADER */}
        <section className="relative overflow-hidden rounded-3xl border border-emerald-900/10 bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 p-6 text-white shadow-lg shadow-emerald-950/10 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-400/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-teal-300/10 blur-2xl" />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wider text-emerald-100 backdrop-blur-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                ZAMORA MANAGEMENT
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Teachers Directory
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-emerald-100/90">
                Manage teacher profiles, login credentials, employment records,
                and active staff status in one place.
              </p>
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-emerald-900 shadow-md transition hover:bg-emerald-50 active:scale-[0.99] sm:w-auto"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add New Teacher
            </button>
          </div>
        </section>

        {/* ALERTS */}
        {error && !modalOpen && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800 shadow-xs"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 font-bold text-red-600">!</span>
              <p className="break-words">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 text-xs font-semibold text-red-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900 shadow-xs"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 font-bold text-emerald-600">✓</span>
              <p className="break-words">{success}</p>
            </div>
            <button
              type="button"
              onClick={() => setSuccess(null)}
              className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* KPI SUMMARY CARDS */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Total Teachers
              </p>
              <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900">
                {loading ? "
