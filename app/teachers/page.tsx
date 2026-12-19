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

  const filteredTeachers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return teachers.filter((teacher) => {
      const matchesStatus =
        statusFilter === "all" ||
        (teacher.status ?? "").toLowerCase() === statusFilter;

      if (!matchesStatus) return false;

      if (!query) return true;

      return (
        teacher.full_name.toLowerCase().includes(query) ||
        teacher.employee_no.toLowerCase().includes(query) ||
        (teacher.email ?? "").toLowerCase().includes(query) ||
        (teacher.designation ?? "").toLowerCase().includes(query)
      );
    });
  }, [teachers, search, statusFilter]);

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
        setError(
          "The password must contain at least 8 characters."
        );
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

    // UPDATE EXISTING TEACHER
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
      // CREATE TEACHER AND USERNAME LOGIN ACCOUNT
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
          `Teacher and login account created successfully. Username: ${result.username ?? username}`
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

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">

      {/* PAGE HEADER */}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">
            Teachers
          </h1>

          <p className="text-sm text-gray-500">
            Manage teacher records, login accounts, designations, and status.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Teacher
        </button>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {success && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      {/* SEARCH AND FILTER */}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, employee no, email, or designation"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none sm:max-w-md"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* TEACHERS TABLE */}

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">
            <tr>
              <th className="px-4 py-3">Emp No</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Designation</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Salary</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-gray-500"
                >
                  Loading teachers...
                </td>
              </tr>
            ) : filteredTeachers.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-gray-500"
                >
                  No teachers found.
                </td>
              </tr>
            ) : (
              filteredTeachers.map((teacher) => (
                <tr
                  key={teacher.id}
                  className="hover:bg-gray-50"
                >
                  <td className="px-4 py-3 font-medium">
                    {teacher.employee_no}
                  </td>

                  <td className="px-4 py-3">
                    {teacher.full_name}
                  </td>

                  <td className="px-4 py-3">
                    {teacher.designation ?? "—"}
                  </td>

                  <td className="px-4 py-3">
                    {teacher.phone ?? "—"}
                  </td>

                  <td className="px-4 py-3">
                    {teacher.email ?? "—"}
                  </td>

                  <td className="px-4 py-3">
                    {teacher.salary !== null &&
                    teacher.salary !== undefined
                      ? teacher.salary.toLocaleString()
                      : "—"}
                  </td>

                  <td className="px-4 py-3 capitalize">
                    {teacher.status ?? "—"}
                  </td>

                  <td className="px-4 py-3 space-x-2 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => openEditModal(teacher)}
                      className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium hover:bg-gray-100"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(teacher)}
                      className="rounded border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ADD / EDIT TEACHER MODAL */}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-4 w-full max-w-2xl rounded-lg bg-white p-5 shadow-xl sm:p-6">

            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {editingTeacher
                  ? "Edit Teacher"
                  : "Add Teacher"}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                className="text-sm text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>

            {!editingTeacher && (
              <p className="mb-4 rounded-md bg-blue-50 px-3 py-3 text-sm text-blue-800">
                Create a teacher login account by assigning a
                username and password. The teacher will use
                these credentials to sign in to ZAMORA.
                An email address is optional.
              </p>
            )}

            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >

              {/* EMPLOYEE NUMBER */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Employee No *
                </span>

                <input
                  required
                  type="text"
                  value={form.employee_no}
                  onChange={(e) =>
                    updateField("employee_no", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* FULL NAME */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Full Name *
                </span>

                <input
                  required
                  type="text"
                  value={form.full_name}
                  onChange={(e) =>
                    updateField("full_name", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* USERNAME */}

              {!editingTeacher && (
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">
                    Login Username *
                  </span>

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
                    className="w-full rounded-md border border-gray-300 px-3 py-2"
                  />

                  <span className="mt-1 block text-xs text-gray-500">
                    3–30 characters. Letters, numbers, dots,
                    underscores and hyphens.
                  </span>
                </label>
              )}

              {/* OPTIONAL EMAIL */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Email (Optional)
                </span>

                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    updateField("email", e.target.value)
                  }
                  autoComplete="email"
                  placeholder="Teacher email address"
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* PASSWORD */}

              {!editingTeacher && (
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">
                    Login Password *
                  </span>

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
                    className="w-full rounded-md border border-gray-300 px-3 py-2"
                  />

                  <span className="mt-1 block text-xs text-gray-500">
                    At least 8 characters. Share it securely
                    with the teacher.
                  </span>
                </label>
              )}

              {/* PHONE */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Phone
                </span>

                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) =>
                    updateField("phone", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* GENDER */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Gender
                </span>

                <select
                  value={form.gender}
                  onChange={(e) =>
                    updateField("gender", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                >
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </label>

              {/* DESIGNATION */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Designation
                </span>

                <input
                  type="text"
                  value={form.designation}
                  onChange={(e) =>
                    updateField("designation", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* QUALIFICATION */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Qualification
                </span>

                <input
                  type="text"
                  value={form.qualification}
                  onChange={(e) =>
                    updateField("qualification", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* JOINING DATE */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Joining Date
                </span>

                <input
                  type="date"
                  value={form.joining_date}
                  onChange={(e) =>
                    updateField("joining_date", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* SALARY */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Salary
                </span>

                <input
                  type="number"
                  step="any"
                  value={form.salary}
                  onChange={(e) =>
                    updateField("salary", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* STATUS */}

              <label className="block text-sm">
                <span className="mb-1 block font-medium">
                  Status
                </span>

                <select
                  value={form.status}
                  onChange={(e) =>
                    updateField("status", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>

              {/* ADDRESS */}

              <label className="block text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">
                  Address
                </span>

                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) =>
                    updateField("address", e.target.value)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2"
                />
              </label>

              {/* FORM BUTTONS */}

              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingTeacher
                      ? "Update Teacher"
                      : "Create Teacher & Login"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </main>
  );
}
