
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Teacher = {
  id: string;
  full_name: string | null;
};

type TimetableEntry = {
  id: string;
  class_id: string;
  teacher_id: string | null;
  subject: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const emptyForm = {
  class_id: "",
  teacher_id: "",
  subject: "",
  day_of_week: "Monday",
  start_time: "08:00",
  end_time: "08:40",
  room: "",
};

export default function TimetablePage() {
  const router = useRouter();

  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterDay, setFilterDay] = useState("");
  const [filterTeacher, setFilterTeacher] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    checkAdmin();
  }, []);

  async function checkAdmin() {
    if (!supabase) {
      setError("Supabase configuration is missing. Please check environment variables.");
      setLoading(false);
      return;
    }

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      router.replace("/login");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .single();

    if (profileError || profile?.role !== "admin") {
      router.replace("/login");
      return;
    }

    await loadData();
  }

  async function loadData() {
    if (!supabase) {
      setError("Supabase client is not available.");
      setLoading(false);
      return;
    }

    setError("");

    const [classResult, teacherResult, timetableResult] =
      await Promise.all([
        supabase.from("classes").select("id, name, section"),
        supabase.from("teachers").select("id, full_name"),
        supabase
          .from("timetable")
          .select("*")
          .order("day_of_week")
          .order("start_time"),
      ]);

    if (classResult.error) {
      setError("Could not load classes: " + classResult.error.message);
    } else {
      setClasses(classResult.data || []);
    }

    if (teacherResult.error) {
      setError("Could not load teachers: " + teacherResult.error.message);
    } else {
      setTeachers(teacherResult.data || []);
    }

    if (timetableResult.error) {
      setError("Could not load timetable: " + timetableResult.error.message);
    } else {
      setEntries(timetableResult.data || []);
    }

    setLoading(false);
  }

  function getClassName(classId: string) {
    const item = classes.find((c) => c.id === classId);
    if (!item) return "Unknown class";
    return item.section ? `${item.name} - ${item.section}` : item.name;
  }

  function getTeacherName(teacherId: string | null) {
    if (!teacherId) return "Not assigned";
    return (
      teachers.find((t) => t.id === teacherId)?.full_name ||
      "Unknown teacher"
    );
  }

  function formatTime(time: string) {
    if (!time) return "";
    const [hourText, minute] = time.split(":");
    const hour = Number(hourText);
    const period = hour >= 12 ? "PM" : "AM";
    return `${hour % 12 || 12}:${minute} ${period}`;
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!supabase) {
      setError("Supabase client is not available.");
      return;
    }

    if (!form.class_id || !form.subject.trim()) {
      setError("Please select a class and enter a subject.");
      return;
    }

    if (form.end_time <= form.start_time) {
      setError("End time must be later than start time.");
      return;
    }

    setSaving(true);

    const payload = {
      class_id: form.class_id,
      teacher_id: form.teacher_id || null,
      subject: form.subject.trim(),
      day_of_week: form.day_of_week,
      start_time: form.start_time,
      end_time: form.end_time,
      room: form.room.trim() || null,
    };

    const result = editingId
      ? await supabase
          .from("timetable")
          .update(payload)
          .eq("id", editingId)
      : await supabase.from("timetable").insert(payload);

    if (result.error) {
      setError("Could not save timetable: " + result.error.message);
      setSaving(false);
      return;
    }

    setMessage(
      editingId
        ? "Timetable updated successfully."
        : "Timetable entry added successfully."
    );

    resetForm();
    await loadData();
    setSaving(false);
  }

  function startEdit(entry: TimetableEntry) {
    setEditingId(entry.id);

    setForm({
      class_id: entry.class_id,
      teacher_id: entry.teacher_id || "",
      subject: entry.subject,
      day_of_week: entry.day_of_week,
      start_time: entry.start_time.slice(0, 5),
      end_time: entry.end_time.slice(0, 5),
      room: entry.room || "",
    });

    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteEntry(id: string) {
    if (!supabase) {
      setError("Supabase client is not available.");
      return;
    }

    if (!window.confirm("Are you sure you want to delete this timetable entry?")) {
      return;
    }

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("timetable")
      .delete()
      .eq("id", id);

    if (deleteError) {
      setError("Could not delete entry: " + deleteError.message);
      return;
    }

    if (editingId === id) resetForm();

    setMessage("Timetable entry deleted successfully.");
    await loadData();
  }

  const filteredEntries = useMemo(() => {
    return entries
      .filter((entry) => {
        const className = getClassName(entry.class_id).toLowerCase();
        const teacherName = getTeacherName(entry.teacher_id).toLowerCase();
        const searchText = search.toLowerCase();

        const matchesSearch =
          entry.subject.toLowerCase().includes(searchText) ||
          className.includes(searchText) ||
          teacherName.includes(searchText) ||
          (entry.room || "").toLowerCase().includes(searchText);

        return (
          matchesSearch &&
          (!filterClass || entry.class_id === filterClass) &&
          (!filterDay || entry.day_of_week === filterDay) &&
          (!filterTeacher || entry.teacher_id === filterTeacher)
        );
      })
      .sort((a, b) => {
        const dayDifference =
          DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week);

        if (dayDifference !== 0) return dayDifference;
        return a.start_time.localeCompare(b.start_time);
      });
  }, [
    entries,
    classes,
    teachers,
    search,
    filterClass,
    filterDay,
    filterTeacher,
  ]);

  if (loading) {
    return (
      <main className="p-6 text-center text-gray-600">
        Loading timetable...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Timetable Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Create, edit and manage class timetables.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {message}
          </div>
        )}

        <section className="rounded-xl border bg-white p-4 shadow-sm md:p-6">
          <h2 className="mb-4 text-lg font-semibold text-gray-800">
            {editingId ? "Edit Timetable Entry" : "Add Timetable Entry"}
          </h2>

          <form
            onSubmit={handleSubmit}
            className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Class *
              </label>
              <select
                value={form.class_id}
                onChange={(e) =>
                  setForm({ ...form, class_id: e.target.value })
                }
                required
                className="w-full rounded-lg border p-2.5"
              >
                <option value="">Select class</option>
                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.section
                      ? `${item.name} - ${item.section}`
                      : item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Subject *
              </label>
              <input
                value={form.subject}
                onChange={(e) =>
                  setForm({ ...form, subject: e.target.value })
                }
                placeholder="Enter subject"
                required
                className="w-full rounded-lg border p-2.5"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Teacher
              </label>
              <select
                value={form.teacher_id}
                onChange={(e) =>
                  setForm({ ...form, teacher_id: e.target.value })
                }
                className="w-full rounded-lg border p-2.5"
              >
                <option value="">Select teacher (optional)</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.full_name || "Unnamed teacher"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Day *
              </label>
              <select
                value={form.day_of_week}
                onChange={(e) =>
                  setForm({ ...form, day_of_week: e.target.value })
                }
                className="w-full rounded-lg border p-2.5"
              >
                {DAYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Start Time *
              </label>
              <input
                type="time"
                value={form.start_time}
                onChange={(e) =>
                  setForm({ ...form, start_time: e.target.value })
                }
                required
                className="w-full rounded-lg border p-2.5"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                End Time *
              </label>
              <input
                type="time"
                value={form.end_time}
                onChange={(e) =>
                  setForm({ ...form, end_time: e.target.value })
                }
                required
                className="w-full rounded-lg border p-2.5"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Room / Classroom
              </label>
              <input
                value={form.room}
                onChange={(e) =>
                  setForm({ ...form, room: e.target.value })
                }
                placeholder="e.g. Room 1"
                className="w-full rounded-lg border p-2.5"
              />
            </div>

            <div className="flex items-end gap-2 md:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-700 px-5 py-2.5 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Entry"
                    : "Add Entry"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-100"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="rounded-xl border bg-white p-4 shadow-sm md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">
                Timetable Records
              </h2>
              <p className="text-sm text-gray-500">
                {filteredEntries.length} entries found
              </p>
            </div>

            <button
              onClick={loadData}
              className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-100"
            >
              Refresh
            </button>
          </div>

          <div className="mb-5 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, teacher, room..."
              className="rounded-lg border p-2.5"
            />

            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="rounded-lg border p-2.5"
            >
              <option value="">All Classes</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.section
                    ? `${item.name} - ${item.section}`
                    : item.name}
                </option>
              ))}
            </select>

            <select
              value={filterDay}
              onChange={(e) => setFilterDay(e.target.value)}
              className="rounded-lg border p-2.5"
            >
              <option value="">All Days</option>
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>

            <select
              value={filterTeacher}
              onChange={(e) => setFilterTeacher(e.target.value)}
              className="rounded-lg border p-2.5"
            >
              <option value="">All Teachers</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.full_name || "Unnamed teacher"}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-gray-100 text-gray-700">
                  <th className="border p-3">Day</th>
                  <th className="border p-3">Class</th>
                  <th className="border p-3">Subject</th>
                  <th className="border p-3">Teacher</th>
                  <th className="border p-3">Start</th>
                  <th className="border p-3">End</th>
                  <th className="border p-3">Room</th>
                  <th className="border p-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border p-6 text-center text-gray-500"
                    >
                      No timetable entries found.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-gray-50">
                      <td className="border p-3 font-medium">
                        {entry.day_of_week}
                      </td>
                      <td className="border p-3">
                        {getClassName(entry.class_id)}
                      </td>
                      <td className="border p-3">{entry.subject}</td>
                      <td className="border p-3">
                        {getTeacherName(entry.teacher_id)}
                      </td>
                      <td className="border p-3">
                        {formatTime(entry.start_time)}
                      </td>
                      <td className="border p-3">
                        {formatTime(entry.end_time)}
                      </td>
                      <td className="border p-3">
                        {entry.room || "-"}
                      </td>
                      <td className="border p-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => startEdit(entry)}
                            className="rounded bg-blue-100 px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-200"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => deleteEntry(entry.id)}
                            className="rounded bg-red-100 px-3 py-1.5 font-medium text-red-700 hover:bg-red-200"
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
      </div>
    </main>
  );
}
