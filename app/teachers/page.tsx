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

const labelClass =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600";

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
  salary !== null && salary !== undefined ? salary.toLocaleString() : "-";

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
          "Username must be 3-30 characters and contain only letters, numbers, dots, underscores, or hyphens."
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
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wider text-emerald-100">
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
                {loading ? "-" : teachers.length}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Active Staff
              </p>
              <p className="mt-1.5 text-3xl font-bold tabular-nums text-emerald-700">
                {loading ? "-" : activeCount}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Inactive Staff
              </p>
              <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-600">
                {loading ? "-" : inactiveCount}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </div>
          </div>
        </section>

        {/* FILTER & SEARCH TOOLBAR */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, employee no, email, phone, or role..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <div className="flex items-center gap-2 sm:w-48">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={inputClass}
                aria-label="Filter teachers by status"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Showing{" "}
              <strong className="font-semibold text-slate-800">
                {loading ? "-" : filteredTeachers.length}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-slate-800">
                {loading ? "-" : teachers.length}
              </strong>{" "}
              teachers
            </span>

            {(search || statusFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
                className="font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </section>

        {/* MOBILE & TABLET CARDS (< lg) */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:hidden">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 rounded bg-slate-200" />
                    <div className="h-3 w-20 rounded bg-slate-100" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="h-10 rounded bg-slate-100" />
                  <div className="h-10 rounded bg-slate-100" />
                </div>
              </div>
            ))
          ) : filteredTeachers.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-14 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-6 w-6"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-4-4" />
                </svg>
              </div>
              <p className="font-semibold text-slate-800">No teachers found</p>
              <p className="mt-1 text-sm text-slate-500">
                Try adjusting your search query or add a new teacher.
              </p>
            </div>
          ) : (
            filteredTeachers.map((teacher) => (
              <article
                key={teacher.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-emerald-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-100 to-teal-100 text-sm font-bold text-emerald-900">
                        {getInitials(teacher.full_name)}
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-slate-900">
                          {teacher.full_name}
                        </h3>
                        <p className="truncate text-xs font-medium text-slate-500">
                          {teacher.designation || "Teacher"}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {statusBadge(teacher.status)}
                    </div>
                  </div>

                  <dl className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50/80 p-3.5 text-xs">
                    <div>
                      <dt className="text-slate-400">Employee No.</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {teacher.employee_no || "-"}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-slate-400">Phone</dt>
                      <dd className="mt-0.5 font-medium text-slate-800">
                        {teacher.phone || "-"}
                      </dd>
                    </div>

                    <div className="col-span-2">
                      <dt className="text-slate-400">Email</dt>
                      <dd className="mt-0.5 truncate font-medium text-slate-800">
                        {teacher.email || "-"}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-slate-400">Qualification</dt>
                      <dd className="mt-0.5 truncate font-medium text-slate-800">
                        {teacher.qualification || "-"}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-slate-400">Salary</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {formatSalary(teacher.salary)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(teacher)}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    Edit Profile
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDelete(teacher)}
                    className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-100 bg-red-50/40 px-3 py-2 text-xs font-semibold text-red-600 transition hover:border-red-200 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </section>

        {/* DESKTOP TABLE (lg+) */}
        <section className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:block">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/90 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-4">Teacher</th>
                  <th className="px-4 py-4">Emp. No.</th>
                  <th className="px-4 py-4">Designation</th>
                  <th className="px-4 py-4">Contact</th>
                  <th className="px-4 py-4">Salary</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-slate-200" />
                          <div className="h-4 w-32 rounded bg-slate-200" />
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-4 w-16 rounded bg-slate-100" />
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-4 w-24 rounded bg-slate-100" />
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-4 w-36 rounded bg-slate-100" />
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-4 w-16 rounded bg-slate-100" />
                      </td>
                      <td className="px-4 py-4">
                        <div className="h-6 w-16 rounded-full bg-slate-100" />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="ml-auto h-8 w-24 rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : filteredTeachers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-14 text-center text-slate-500"
                    >
                      No teachers match your search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((teacher) => (
                    <tr
                      key={teacher.id}
                      className="transition hover:bg-emerald-50/30"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-xs font-bold text-emerald-900">
                            {getInitials(teacher.full_name)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {teacher.full_name}
                            </p>
                            {teacher.qualification && (
                              <p className="text-xs text-slate-500">
                                {teacher.qualification}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 font-mono text-xs font-semibold text-slate-700">
                        {teacher.employee_no || "-"}
                      </td>

                      <td className="px-4 py-4 text-slate-700">
                        {teacher.designation || "-"}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium text-slate-700">
                          {teacher.phone || "-"}
                        </p>
                        {teacher.email && (
                          <p className="text-xs text-slate-500">
                            {teacher.email}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 font-medium tabular-nums text-slate-700">
                        {formatSalary(teacher.salary)}
                      </td>

                      <td className="px-4 py-4">
                        {statusBadge(teacher.status)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(teacher)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDelete(teacher)}
                            className="rounded-xl border border-red-100 bg-red-50/40 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:border-red-200 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ADD / EDIT MODAL */}
        {modalOpen && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-0 backdrop-blur-xs sm:p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
          >
            <div className="mx-auto flex min-h-full w-full items-end justify-center sm:items-center">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="teacher-modal-title"
                className="flex max-h-[95dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-3xl"
              >
                {/* MODAL HEADER */}
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                      ZAMORA Staff Portal
                    </span>
                    <h2
                      id="teacher-modal-title"
                      className="mt-0.5 text-lg font-bold text-slate-900 sm:text-xl"
                    >
                      {editingTeacher
                        ? "Edit Teacher Profile"
                        : "Add New Teacher"}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    aria-label="Close modal"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                  >
                    X
                  </button>
                </div>

                {/* MODAL BODY */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
                  {!editingTeacher && (
                    <div className="mb-5 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-950 sm:text-sm">
                      Assign a <strong>login username</strong> and{" "}
                      <strong>password</strong> so this teacher can sign in to
                      ZAMORA immediately. Email is optional.
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="mb-4 break-words rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {error}
                    </div>
                  )}

                  <form
                    id="teacher-form"
                    onSubmit={handleSubmit}
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                  >
                    <div>
                      <label className={labelClass}>Employee No *</label>
                      <input
                        required
                        type="text"
                        value={form.employee_no}
                        onChange={(e) =>
                          updateField("employee_no", e.target.value)
                        }
                        className={inputClass}
                        placeholder="e.g. EMP-001"
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Full Name *</label>
                      <input
                        required
                        type="text"
                        value={form.full_name}
                        onChange={(e) =>
                          updateField("full_name", e.target.value)
                        }
                        className={inputClass}
                        placeholder="Enter full name"
                      />
                    </div>

                    {!editingTeacher && (
                      <div>
                        <label className={labelClass}>Login Username *</label>
                        <input
                          required
                          type="text"
                          minLength={3}
                          maxLength={30}
                          value={form.username}
                          onChange={(e) =>
                            updateField(
                              "username",
                              e.target.value.toLowerCase().replace(/\s/g, "")
                            )
                          }
                          placeholder="e.g. teacher001"
                          autoComplete="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          className={inputClass}
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          3-30 chars (letters, numbers, dots, underscores,
                          hyphens).
                        </p>
                      </div>
                    )}

                    {!editingTeacher && (
                      <div>
                        <label className={labelClass}>Login Password *</label>
                        <div className="relative">
                          <input
                            required
                            type={showPassword ? "text" : "password"}
                            minLength={8}
                            value={form.password}
                            onChange={(e) =>
                              updateField("password", e.target.value)
                            }
                            autoComplete="new-password"
                            placeholder="Minimum 8 characters"
                            className={`${inputClass} pr-16`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                          >
                            {showPassword ? "Hide" : "Show"}
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          At least 8 characters.
                        </p>
                      </div>
                    )}

                    <div>
                      <label className={labelClass}>Email (Optional)</label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => updateField("email", e.target.value)}
                        autoComplete="email"
                        placeholder="teacher@school.edu"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Phone</label>
                      <input
                        type="text"
                        value={form.phone}
                        onChange={(e) => updateField("phone", e.target.value)}
                        placeholder="e.g. 03001234567"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Gender</label>
                      <select
                        value={form.gender}
                        onChange={(e) => updateField("gender", e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Select gender</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label className={labelClass}>Designation</label>
                      <input
                        type="text"
                        value={form.designation}
                        onChange={(e) =>
                          updateField("designation", e.target.value)
                        }
                        placeholder="e.g. Senior Teacher"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Qualification</label>
                      <input
                        type="text"
                        value={form.qualification}
                        onChange={(e) =>
                          updateField("qualification", e.target.value)
                        }
                        placeholder="e.g. M.Sc, B.Ed"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Joining Date</label>
                      <input
                        type="date"
                        value={form.joining_date}
                        onChange={(e) =>
                          updateField("joining_date", e.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Salary</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={form.salary}
                        onChange={(e) => updateField("salary", e.target.value)}
                        placeholder="Enter monthly salary"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Status</label>
                      <select
                        value={form.status}
                        onChange={(e) => updateField("status", e.target.value)}
                        className={inputClass}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className={labelClass}>Address</label>
                      <textarea
                        rows={2}
                        value={form.address}
                        onChange={(e) => updateField("address", e.target.value)}
                        placeholder="Enter residential address"
                        className={`${inputClass} resize-y`}
                      />
                    </div>
                  </form>
                </div>

                {/* MODAL FOOTER */}
                <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-slate-100 bg-slate-50/80 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="min-h-11 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    form="teacher-form"
                    disabled={saving}
                    className="min-h-11 rounded-xl bg-emerald-800 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving
                      ? "Saving..."
                      : editingTeacher
                        ? "Save Changes"
                        : "Create Teacher & Login"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
