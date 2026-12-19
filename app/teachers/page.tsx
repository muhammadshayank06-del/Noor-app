"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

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

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="text-xs text-gray-600">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState<TeacherForm>(emptyForm);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadTeachers() {
    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase
      .from("teachers")
      .select("*")
      .order("full_name", { ascending: true });
    if (fetchError) setError(fetchError.message);
    else setTeachers((data as Teacher[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadTeachers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (statusFilter !== "all" && (t.status ?? "") !== statusFilter) return false;
      if (!q) return true;
      return (
        t.full_name.toLowerCase().includes(q) ||
        t.employee_no.toLowerCase().includes(q) ||
        (t.email ?? "").toLowerCase().includes(q) ||
        (t.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [teachers, search, statusFilter]);

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(t: Teacher) {
    setEditing(t);
    setForm({
      employee_no: t.employee_no ?? "",
      full_name: t.full_name ?? "",
      email: t.email ?? "",
      password: "",
      phone: t.phone ?? "",
      designation: t.designation ?? "",
      gender: t.gender ?? "",
      qualification: t.qualification ?? "",
      joining_date: t.joining_date ?? "",
      salary: t.salary != null ? String(t.salary) : "",
      status: t.status ?? "active",
      address: t.address ?? "",
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setForm(emptyForm);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        employee_no: form.employee_no.trim(),
        full_name: form.full_name.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        designation: form.designation.trim() || null,
        gender: form.gender.trim() || null,
        qualification: form.qualification.trim() || null,
        joining_date: form.joining_date || null,
        salary: form.salary ? Number(form.salary) : null,
        status: form.status || "active",
        address: form.address.trim() || null,
      };

      if (editing) {
        const { error: updateError } = await supabase
          .from("teachers")
          .update(payload)
          .eq("id", editing.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from("teachers")
          .insert(payload);
        if (insertError) throw insertError;
      }
      await loadTeachers();
      closeForm();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to save teacher";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this teacher?")) return;
    setDeletingId(id);
    const { error: deleteError } = await supabase
      .from("teachers")
      .delete()
      .eq("id", id);
    if (deleteError) setError(deleteError.message);
    await loadTeachers();
    setDeletingId(null);
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Teachers</h1>
        <button
          onClick={openAdd}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Add Teacher
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 rounded border border-red-200">
          {error}
        </div>
      )}

      <div className="flex gap-2 mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, employee #, email, phone…"
          className="border rounded px-3 py-2 flex-1"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border rounded px-3 py-2"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {loading ? (
        <div className="p-6 text-gray-500">Loading…</div>
      ) : (
        <div className="overflow-x-auto border rounded">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left p-2">Employee #</th>
                <th className="text-left p-2">Name</th>
                <th className="text-left p-2">Email</th>
                <th className="text-left p-2">Phone</th>
                <th className="text-left p-2">Designation</th>
                <th className="text-left p-2">Status</th>
                <th className="text-right p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id} className="border-t">
                  <td className="p-2">{t.employee_no}</td>
                  <td className="p-2">{t.full_name}</td>
                  <td className="p-2">{t.email ?? "—"}</td>
                  <td className="p-2">{t.phone ?? "—"}</td>
                  <td className="p-2">{t.designation ?? "—"}</td>
                  <td className="p-2">
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        t.status === "active"
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {t.status ?? "—"}
                    </span>
                  </td>
                  <td className="p-2 text-right space-x-3">
                    <button
                      onClick={() => openEdit(t)}
                      className="text-blue-600 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(t.id)}
                      disabled={deletingId === t.id}
                      className="text-red-600 hover:underline disabled:opacity-50"
                    >
                      {deletingId === t.id ? "Deleting…" : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-gray-500">
                    No teachers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
          >
            <h2 className="text-lg font-semibold mb-4">
              {editing ? "Edit Teacher" : "Add Teacher"}
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Employee #">
                <input
                  required
                  value={form.employee_no}
                  onChange={(e) =>
                    setForm({ ...form, employee_no: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              <Field label="Full Name">
                <input
                  required
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({ ...form, full_name: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              {!editing && (
                <Field label="Password">
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    className="border rounded px-2 py-1 w-full"
                  />
                </Field>
              )}
              <Field label="Phone">
                <input
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              <Field label="Designation">
                <input
                  value={form.designation}
                  onChange={(e) =>
                    setForm({ ...form, designation: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              <Field label="Gender">
                <select
                  value={form.gender}
                  onChange={(e) =>
                    setForm({ ...form, gender: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                >
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Qualification">
                <input
                  value={form.qualification}
                  onChange={(e) =>
                    setForm({ ...form, qualification: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              <Field label="Joining Date">
                <input
                  type="date"
                  value={form.joining_date}
                  onChange={(e) =>
                    setForm({ ...form, joining_date: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              <Field label="Salary">
                <input
                  type="number"
                  value={form.salary}
                  onChange={(e) =>
                    setForm({ ...form, salary: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                />
              </Field>
              <Field label="Status">
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
              <Field label="Address" className="col-span-2">
                <textarea
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  className="border rounded px-2 py-1 w-full"
                  rows={2}
                />
              </Field>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 border rounded"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
