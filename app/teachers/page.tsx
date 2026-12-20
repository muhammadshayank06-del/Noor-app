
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
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";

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
  salary !== null && salary !== undefined
    ? salary.toLocaleString()
    : "—";

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] =
    useState<Teacher | null>(null);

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

  // Keep the background page from scrolling while the form is open.
  useEffect(() => {
    if (!modalOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [modalOpen]);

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

  const activeCount = teachers.filter(
    (teacher) => (teacher.status ?? "").toLowerCase() === "active"
  ).length;

  const inactiveCount = teachers.filter(
    (teacher) => (teacher.status ?? "").toLowerCase() === "inactive"
  ).length;

  const openCreateModal = () => {
    setEditingTeacher(null);
    setForm(EMPTY_FORM);
    setError(null);
    setSuccess(null);
    setModalOpen(true);
  };

  const openEditModal = (teacher: Teacher) => {
    setEditingTeacher(teacher);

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

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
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

      setSuccess("Teacher updated successfully.");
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
      `Delete teacher "${teacher.full_name}"?`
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

    setSuccess("Teacher record deleted.");
    await fetchTeachers();
  };

  const statusBadge = (status: string | null) => {
    const isActive = (status ?? "").toLowerCase() === "active";

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
          isActive
            ? "bg-emerald-50 text-emerald-700"
            : "bg-slate-100 text-slate-600"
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
    <main className="w-full min-w-0 space-y-5 px-3 py-4 sm:px-5 sm:py-6 lg:px-6 xl:px-8">
      {/* PAGE HEADER */}
      <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-emerald-100 bg-gradient-to-r from-white via-white to-emerald-50/70 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-lg bg-emerald-100 p-2 text-emerald-800">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
              ZAMORA Management
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Teachers
          </h1>

          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
            Manage teacher profiles, login accounts, employment details,
            and staff status.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 focus:outline-none focus:ring-4 focus:ring-emerald-100 sm:w-auto"
        >
          <span className="text-lg leading-none">+</span>
          Add New Teacher
        </button>
      </section>

      {/* ALERTS */}
      {error && !modalOpen && (
        <div
          role="alert"
          className="break-words rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="break-words rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm text-slate-500">Total Teachers</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">
              {loading ? "—" : teachers.length}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm text-slate-500">Active Teachers</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">
              {loading ? "—" : activeCount}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm text-slate-500">Inactive Teachers</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-900">
              {loading ? "—" : inactiveCount}
            </p>
          </div>
        </div>
      </section>

      {/* SEARCH AND FILTER */}
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3">
          <h2 className="font-semibold text-slate-900">Teacher Directory</h2>
          <p className="mt-1 text-xs text-slate-500">
            Search and filter your institution&apos;s teaching staff.
          </p>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
          <div className="relative min-w-0">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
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
              placeholder="Search name, employee no, email, phone..."
              className={`${inputClass} pl-10`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={inputClass}
            aria-label="Filter teachers by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing{" "}
            <strong className="text-slate-700">
              {loading ? "—" : filteredTeachers.length}
            </strong>{" "}
            of{" "}
            <strong className="text-slate-700">
              {loading ? "—" : teachers.length}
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
              className="font-semibold text-emerald-800 hover:text-emerald-950"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* TEACHER CARDS: MOBILE, TABLET AND NARROWER WINDOWS */}
      <section className="grid min-w-0 grid-cols-1 gap-3 2xl:hidden">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading teachers...
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                className="h-6 w-6"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
            </div>
            <p className="font-semibold text-slate-800">
              No teachers found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or status filter.
            </p>
          </div>
        ) : (
          filteredTeachers.map((teacher) => (
            <article
              key={teacher.id}
              className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-md sm:p-5"
            >
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold text-emerald-800">
                    {(teacher.full_name || "T")
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <h3 className="break-words font-bold text-slate-900">
                      {teacher.full_name}
                    </h3>
                    <p className="mt-0.5 break-words text-xs text-slate-500">
                      {teacher.designation || "Teacher"}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {statusBadge(teacher.status)}
                </div>
              </div>

              <div className="my-4 grid min-w-0 grid-cols-2 gap-x-3 gap-y-4 border-y border-slate-100 py-4">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Employee No.</p>
                  <p className="mt-1 break-words text-sm font-semibold text-slate-700">
                    {teacher.employee_no || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Phone</p>
                  <p className="mt-1 break-words text-sm font-medium text-slate-700">
                    {teacher.phone || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Email</p>
                  <p className="mt-1 break-all text-sm font-medium text-slate-700">
                    {teacher.email || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-400">Salary</p>
                  <p className="mt-1 break-words text-sm font-semibold text-slate-700">
                    {formatSalary(teacher.salary)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => openEditModal(teacher)}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 sm:min-w-24"
                >
                  Edit Teacher
                </button>

                <button
                  type="button"
                  onClick={() => void handleDelete(teacher)}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-100 px-4 py-2 text-sm font-semibold text-red-600 transition hover:border-red-200 hover:bg-red-50 sm:min-w-24"
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* DETAILED TABLE: EXTRA-WIDE WINDOWS */}
      <section className="hidden min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm 2xl:block">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">
              All Teachers
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Teacher employment and contact information
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            {filteredTeachers.length} Records
          </span>
        </div>

        <table className="w-full table-fixed divide-y divide-slate-100 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="w-[10%] px-4 py-4">Emp. No.</th>
              <th className="w-[17%] px-4 py-4">Teacher</th>
              <th className="w-[14%] px-4 py-4">Designation</th>
              <th className="w-[13%] px-4 py-4">Phone</th>
              <th className="w-[18%] px-4 py-4">Email</th>
              <th className="w-[10%] px-4 py-4">Salary</th>
              <th className="w-[9%] px-4 py-4">Status</th>
              <th className="w-[9%] px-4 py-4 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-12 text-center text-slate-500"
                >
                  Loading teachers...
                </td>
              </tr>
            ) : filteredTeachers.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-12 text-center text-slate-500"
                >
                  No teachers found.
                </td>
              </tr>
            ) : (
              filteredTeachers.map((teacher) => (
                <tr
                  key={teacher.id}
                  className="transition hover:bg-emerald-50/30"
                >
                  <td className="break-words px-4 py-4 font-semibold text-slate-700">
                    {teacher.employee_no || "—"}
                  </td>

                  <td className="px-4 py-4">
                    <p className="break-words font-semibold text-slate-800">
                      {teacher.full_name}
                    </p>
                  </td>

                  <td className="break-words px-4 py-4 text-slate-600">
                    {teacher.designation || "—"}
                  </td>

                  <td className="break-words px-4 py-4 text-slate-600">
                    {teacher.phone || "—"}
                  </td>

                  <td className="break-all px-4 py-4 text-slate-600">
                    {teacher.email || "—"}
                  </td>

                  <td className="break-words px-4 py-4 font-medium text-slate-700">
                    {formatSalary(teacher.salary)}
                  </td>

                  <td className="px-4 py-4">
                    {statusBadge(teacher.status)}
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(teacher)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(teacher)}
                        className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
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
      </section>

      {/* ADD / EDIT TEACHER MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/55 p-0 backdrop-blur-[2px] sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="mx-auto flex min-h-full w-full items-end justify-center sm:items-center">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="teacher-modal-title"
              className="my-0 flex max-h-[96dvh] w-full min-w-0 flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:my-4 sm:max-h-[92dvh] sm:max-w-3xl sm:rounded-3xl"
            >
              {/* MODAL HEADER */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-white to-emerald-50/60 px-4 py-4 sm:px-6">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    ZAMORA Staff Management
                  </p>
                  <h2
                    id="teacher-modal-title"
                    className="mt-1 text-lg font-bold text-slate-900 sm:text-xl"
                  >
                    {editingTeacher ? "Edit Teacher" : "Add New Teacher"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {editingTeacher
                      ? "Update the teacher's information."
                      : "Enter teacher details and create their login."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  aria-label="Close form"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xl text-slate-500 shadow-sm transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
                >
                  ×
                </button>
              </div>

              {/* MODAL CONTENT */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
                {!editingTeacher && (
                  <div className="mb-5 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-emerald-700">ⓘ</span>
                      <p className="text-sm leading-6 text-emerald-900">
                        Create a teacher login account by assigning a
                        username and password. The teacher will use these
                        credentials to sign in to ZAMORA. An email address
                        is optional.
                      </p>
                    </div>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="mb-4 break-words rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                <form
                  id="teacher-form"
                  onSubmit={handleSubmit}
                  className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2"
                >
                  {/* EMPLOYEE NUMBER */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Employee No *</span>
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
                  </label>

                  {/* FULL NAME */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Full Name *</span>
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
                  </label>

                  {/* USERNAME */}
                  {!editingTeacher && (
                    <label className="block min-w-0 text-sm">
                      <span className={labelClass}>Login Username *</span>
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
                      <span className="mt-1.5 block text-xs leading-5 text-slate-500">
                        3–30 characters. Letters, numbers, dots, underscores,
                        and hyphens.
                      </span>
                    </label>
                  )}

                  {/* PASSWORD */}
                  {!editingTeacher && (
                    <label className="block min-w-0 text-sm">
                      <span className={labelClass}>Login Password *</span>
                      <input
                        required
                        type="password"
                        minLength={8}
                        value={form.password}
                        onChange={(e) =>
                          updateField("password", e.target.value)
                        }
                        autoComplete="new-password"
                        placeholder="Create a password"
                        className={inputClass}
                      />
                      <span className="mt-1.5 block text-xs leading-5 text-slate-500">
                        At least 8 characters. Share it securely with the
                        teacher.
                      </span>
                    </label>
                  )}

                  {/* EMAIL */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Email (Optional)</span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) =>
                        updateField("email", e.target.value)
                      }
                      autoComplete="email"
                      placeholder="Teacher email address"
                      className={inputClass}
                    />
                  </label>

                  {/* PHONE */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Phone</span>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) =>
                        updateField("phone", e.target.value)
                      }
                      placeholder="Phone number"
                      className={inputClass}
                    />
                  </label>

                  {/* GENDER */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Gender</span>
                    <select
                      value={form.gender}
                      onChange={(e) =>
                        updateField("gender", e.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </label>

                  {/* DESIGNATION */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Designation</span>
                    <input
                      type="text"
                      value={form.designation}
                      onChange={(e) =>
                        updateField("designation", e.target.value)
                      }
                      placeholder="e.g. Senior Teacher"
                      className={inputClass}
                    />
                  </label>

                  {/* QUALIFICATION */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Qualification</span>
                    <input
                      type="text"
                      value={form.qualification}
                      onChange={(e) =>
                        updateField("qualification", e.target.value)
                      }
                      placeholder="e.g. M.Sc, B.Ed"
                      className={inputClass}
                    />
                  </label>

                  {/* JOINING DATE */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Joining Date</span>
                    <input
                      type="date"
                      value={form.joining_date}
                      onChange={(e) =>
                        updateField("joining_date", e.target.value)
                      }
                      className={inputClass}
                    />
                  </label>

                  {/* SALARY */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Salary</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.salary}
                      onChange={(e) =>
                        updateField("salary", e.target.value)
                      }
                      placeholder="Enter salary"
                      className={inputClass}
                    />
                  </label>

                  {/* STATUS */}
                  <label className="block min-w-0 text-sm">
                    <span className={labelClass}>Status</span>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        updateField("status", e.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </label>

                  {/* ADDRESS */}
                  <label className="block min-w-0 text-sm sm:col-span-2">
                    <span className={labelClass}>Address</span>
                    <textarea
                      rows={3}
                      value={form.address}
                      onChange={(e) =>
                        updateField("address", e.target.value)
                      }
                      placeholder="Enter teacher's address"
                      className={`${inputClass} resize-y`}
                    />
                  </label>
                </form>
              </div>

              {/* MODAL FOOTER */}
              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-white px-4 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="min-h-11 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  form="teacher-form"
                  disabled={saving}
                  className="min-h-11 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editingTeacher
                      ? "Update Teacher"
                      : "Create Teacher & Login"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
