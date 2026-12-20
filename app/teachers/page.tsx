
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
  "h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700";

const panelClass =
  "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm";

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
    setForm((previous) => ({
      ...previous,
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
        className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium ${
          isActive
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-slate-200 bg-slate-50 text-slate-600"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isActive ? "bg-emerald-600" : "bg-slate-400"
          }`}
        />
        {status || "Unknown"}
      </span>
    );
  };

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* PAGE HEADER */}
      <section className={`${panelClass} p-4 sm:p-5`}>
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              ZAMORA Management
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Teachers
            </h1>

            <p className="mt-1 max-w-xl text-sm leading-5 text-slate-500">
              Manage teacher profiles, login accounts and employment details.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-emerald-800 bg-emerald-800 px-5 text-sm font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 sm:w-auto"
          >
            <span className="text-lg leading-none">+</span>
            Add New Teacher
          </button>
        </div>
      </section>

      {/* ALERTS */}
      {error && !modalOpen && (
        <div
          role="alert"
          className="break-words rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="break-words rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </div>
      )}

      {/* SUMMARY */}
      <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: "Total Teachers",
            value: loading ? "—" : teachers.length,
            icon: "T",
          },
          {
            label: "Active Teachers",
            value: loading ? "—" : activeCount,
            icon: "✓",
          },
          {
            label: "Inactive Teachers",
            value: loading ? "—" : inactiveCount,
            icon: "–",
          },
        ].map((item) => (
          <div
            key={item.label}
            className={`${panelClass} flex min-h-[92px] items-center gap-3 p-4`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 text-base font-bold text-emerald-800">
              {item.icon}
            </div>

            <div className="min-w-0">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className="mt-1 text-2xl font-bold leading-7 tabular-nums text-slate-900">
                {item.value}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* DIRECTORY AND FILTERS */}
      <section className={`${panelClass} p-4 sm:p-5`}>
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Teacher Directory
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Search and filter your teaching staff.
          </p>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
          <div className="min-w-0">
            <label htmlFor="teacher-search" className="sr-only">
              Search teachers
            </label>
            <input
              id="teacher-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, employee no, email or phone"
              className={inputClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="teacher-status" className="sr-only">
              Filter by status
            </label>
            <select
              id="teacher-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={inputClass}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            Showing{" "}
            <strong className="font-semibold text-slate-800">
              {loading ? "—" : filteredTeachers.length}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-slate-800">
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
              className="font-semibold text-emerald-800 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* MOBILE AND TABLET TEACHER LIST */}
      <section className="grid min-w-0 grid-cols-1 gap-3 xl:hidden">
        {loading ? (
          <div className={`${panelClass} px-4 py-10 text-center text-sm text-slate-500`}>
            Loading teachers...
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className={`${panelClass} px-4 py-10 text-center`}>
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
              className={`${panelClass} p-4`}
            >
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 text-sm font-bold text-emerald-800">
                    {(teacher.full_name || "T")
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-semibold text-slate-900">
                      {teacher.full_name}
                    </h3>
                    <p className="mt-1 break-words text-xs text-slate-500">
                      {teacher.designation || "Teacher"}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {statusBadge(teacher.status)}
                </div>
              </div>

              <div className="my-4 grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 border-y border-slate-200 py-4">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Employee No.</p>
                  <p className="mt-1 break-words text-sm font-medium text-slate-800">
                    {teacher.employee_no || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Phone</p>
                  <p className="mt-1 break-words text-sm font-medium text-slate-800">
                    {teacher.phone || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Email</p>
                  <p className="mt-1 break-all text-sm font-medium text-slate-800">
                    {teacher.email || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Salary</p>
                  <p className="mt-1 break-words text-sm font-medium text-slate-800">
                    {formatSalary(teacher.salary)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(teacher)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50"
                >
                  Edit Teacher
                </button>

                <button
                  type="button"
                  onClick={() => void handleDelete(teacher)}
                  className="h-10 rounded-lg border border-red-200 bg-white px-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* DESKTOP TABLE */}
      <section className={`hidden min-w-0 overflow-hidden xl:block ${panelClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              All Teachers
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Teacher employment and contact information
            </p>
          </div>

          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            {filteredTeachers.length} Records
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[900px] divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee No.</th>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Salary</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Loading teachers...
                  </td>
                </tr>
              ) : filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No teachers found.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((teacher) => (
                  <tr
                    key={teacher.id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {teacher.employee_no || "—"}
                    </td>

                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {teacher.full_name}
                    </td>

                    <td className="px-4 py-3 text-slate-600">
                      {teacher.designation || "—"}
                    </td>

                    <td className="px-4 py-3 text-slate-600">
                      {teacher.phone || "—"}
                    </td>

                    <td className="max-w-[220px] break-all px-4 py-3 text-slate-600">
                      {teacher.email || "—"}
                    </td>

                    <td className="px-4 py-3 font-medium text-slate-700">
                      {formatSalary(teacher.salary)}
                    </td>

                    <td className="px-4 py-3">
                      {statusBadge(teacher.status)}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(teacher)}
                          className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDelete(teacher)}
                          className="h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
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
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-[2px] sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="teacher-modal-title"
            className="my-auto flex max-h-[94dvh] w-full min-w-0 max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* MODAL HEADER */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  ZAMORA Staff Management
                </p>

                <h2
                  id="teacher-modal-title"
                  className="mt-1 text-lg font-bold text-slate-900"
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-xl text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            {/* MODAL FORM */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
              {!editingTeacher && (
                <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-sm leading-5 text-emerald-900">
                    Create a teacher login by assigning a username and password.
                    The teacher will use these credentials to sign in to ZAMORA.
                    An email address is optional.
                  </p>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 break-words rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <form
                id="teacher-form"
                onSubmit={handleSubmit}
                className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2"
              >
                <label className="block min-w-0">
                  <span className={labelClass}>Employee No. *</span>
                  <input
                    required
                    type="text"
                    value={form.employee_no}
                    onChange={(event) =>
                      updateField("employee_no", event.target.value)
                    }
                    className={inputClass}
                    placeholder="e.g. EMP-001"
                  />
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Full Name *</span>
                  <input
                    required
                    type="text"
                    value={form.full_name}
                    onChange={(event) =>
                      updateField("full_name", event.target.value)
                    }
                    className={inputClass}
                    placeholder="Enter full name"
                  />
                </label>

                {!editingTeacher && (
                  <label className="block min-w-0">
                    <span className={labelClass}>Login Username *</span>
                    <input
                      required
                      type="text"
                      minLength={3}
                      maxLength={30}
                      value={form.username}
                      onChange={(event) =>
                        updateField(
                          "username",
                          event.target.value.toLowerCase().replace(/\s/g, "")
                        )
                      }
                      placeholder="e.g. teacher001"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className={inputClass}
                    />
                    <span className="mt-1 block text-xs leading-5 text-slate-500">
                      3–30 characters. Letters, numbers, dots, underscores and hyphens.
                    </span>
                  </label>
                )}

                {!editingTeacher && (
                  <label className="block min-w-0">
                    <span className={labelClass}>Login Password *</span>
                    <input
                      required
                      type="password"
                      minLength={8}
                      value={form.password}
                      onChange={(event) =>
                        updateField("password", event.target.value)
                      }
                      autoComplete="new-password"
                      placeholder="Create a password"
                      className={inputClass}
                    />
                    <span className="mt-1 block text-xs leading-5 text-slate-500">
                      At least 8 characters. Share it securely with the teacher.
                    </span>
                  </label>
                )}

                <label className="block min-w-0">
                  <span className={labelClass}>Email (Optional)</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      updateField("email", event.target.value)
                    }
                    autoComplete="email"
                    placeholder="Teacher email address"
                    className={inputClass}
                  />
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Phone</span>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(event) =>
                      updateField("phone", event.target.value)
                    }
                    placeholder="Phone number"
                    className={inputClass}
                  />
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Gender</span>
                  <select
                    value={form.gender}
                    onChange={(event) =>
                      updateField("gender", event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Designation</span>
                  <input
                    type="text"
                    value={form.designation}
                    onChange={(event) =>
                      updateField("designation", event.target.value)
                    }
                    placeholder="e.g. Senior Teacher"
                    className={inputClass}
                  />
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Qualification</span>
                  <input
                    type="text"
                    value={form.qualification}
                    onChange={(event) =>
                      updateField("qualification", event.target.value)
                    }
                    placeholder="e.g. M.Sc, B.Ed"
                    className={inputClass}
                  />
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Joining Date</span>
                  <input
                    type="date"
                    value={form.joining_date}
                    onChange={(event) =>
                      updateField("joining_date", event.target.value)
                    }
                    className={inputClass}
                  />
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Salary</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.salary}
                    onChange={(event) =>
                      updateField("salary", event.target.value)
                    }
                    placeholder="Enter salary"
                    className={inputClass}
                  />
                </label>

                <label className="block min-w-0">
                  <span className={labelClass}>Status</span>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateField("status", event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>

                <label className="block min-w-0 sm:col-span-2">
                  <span className={labelClass}>Address</span>
                  <textarea
                    rows={3}
                    value={form.address}
                    onChange={(event) =>
                      updateField("address", event.target.value)
                    }
                    placeholder="Enter teacher's address"
                    className="w-full min-w-0 resize-y rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
              </form>
            </div>

            {/* MODAL FOOTER */}
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-4 sm:flex-row sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                form="teacher-form"
                disabled={saving}
                className="h-11 rounded-lg border border-emerald-800 bg-emerald-800 px-5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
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
      )}
    </main>
  );
}
