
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

type PrintMode = "today" | "all" | null;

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
  const [printMode, setPrintMode] = useState<PrintMode>(null);

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
  });

  const todayDate = new Date().toLocaleDateString("en-PK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  useEffect(() => {
    checkAdmin();
  }, []);

  useEffect(() => {
    if (!printMode) return;

    const handleAfterPrint = () => {
      setPrintMode(null);
    };

    window.addEventListener("afterprint", handleAfterPrint);

    const printTimer = window.setTimeout(() => {
      window.print();
    }, 300);

    return () => {
      window.clearTimeout(printTimer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [printMode]);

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

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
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

  const printEntries = useMemo(() => {
    const selectedEntries =
      printMode === "today"
        ? entries.filter((entry) => entry.day_of_week === today)
        : entries;

    return [...selectedEntries].sort((a, b) => {
      const dayDifference =
        DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week);

      if (dayDifference !== 0) return dayDifference;
      return a.start_time.localeCompare(b.start_time);
    });
  }, [entries, printMode, today]);

  function escapeCSV(value: string) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  function downloadExcel() {
    const headings = [
      "Day",
      "Class",
      "Subject",
      "Teacher",
      "Start Time",
      "End Time",
      "Room",
    ];

    const rows = filteredEntries.map((entry) => [
      entry.day_of_week,
      getClassName(entry.class_id),
      entry.subject,
      getTeacherName(entry.teacher_id),
      formatTime(entry.start_time),
      formatTime(entry.end_time),
      entry.room || "-",
    ]);

    const csvContent = [
      headings.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "ZAMORA-Timetable.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    setMessage("Excel-compatible timetable file downloaded.");
  }

  if (loading) {
    return (
      <main className="p-6 text-center text-gray-600">
        Loading timetable...
      </main>
    );
  }

  return (
    <>
      <style jsx global>{`
        .print-only {
          display: none;
        }

        @media print {
          @page {
            size: A4 landscape;
            margin: 12mm;
          }

          body {
            background: white !important;
            color: black !important;
          }

          body * {
            visibility: hidden !important;
          }

          .print-only,
          .print-only * {
            visibility: visible !important;
          }

          .print-only {
            display: block !important;
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
          }

          .print-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10pt;
          }

          .print-table th,
          .print-table td {
            border: 1px solid black !important;
            padding: 8px;
            text-align: left;
          }

          .print-table th {
            background: #eeeeee !important;
            color: black !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          .print-heading {
            text-align: center;
            margin-bottom: 20px;
          }

          .print-heading h1 {
            font-size: 22pt;
            font-weight: bold;
          }

          .print-heading p {
            margin-top: 5px;
            font-size: 11pt;
          }

          tr {
            page-break-inside: avoid;
          }
        }
      `}</style>

      <main className="min-h-screen bg-gray-50 p-4 md:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Timetable Management
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Create, edit, print and download class timetables.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (entries.filter((entry) => entry.day_of_week === today).length === 0) {
                    setMessage(`No timetable entries found for ${today}.`);
                    return;
                  }
                  setPrintMode("today");
                }}
                className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-800"
              >
                Print Today's Timetable
              </button>

              <button
                type="button"
                onClick={() => {
                  if (entries.length === 0) {
                    setMessage("There are no timetable entries to print.");
                    return;
                  }
                  setPrintMode("all");
                }}
                className="rounded-lg bg-gray-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-black"
              >
                Print Full Timetable
              </button>

              <button
                type="button"
                onClick={downloadExcel}
                className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-green-800"
              >
                Download Excel
              </button>
            </div>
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
                  <tr className="bg-emerald-800 text-white">
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      Day
                    </th>
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      Class
                    </th>
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      Subject
                    </th>
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      Teacher
                    </th>
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      Start
                    </th>
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      End
                    </th>
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      Room
                    </th>
                    <th className="border border-emerald-700 px-5 py-4 text-center font-bold tracking-wide">
                      Actions
                    </th>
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

      <div className="print-only">
        <div className="print-heading">
          <h1>ZAMORA</h1>
          <h2>Quaid-e-Azam Model College</h2>
          <p>
            {printMode === "today"
              ? `Today's Timetable — ${today}`
              : "Weekly Class Timetable"}
          </p>
          <p>Printed on: {todayDate}</p>
        </div>

        <table className="print-table">
          <thead>
            <tr>
              <th>Day</th>
              <th>Class</th>
              <th>Subject</th>
              <th>Teacher</th>
              <th>Start Time</th>
              <th>End Time</th>
              <th>Room</th>
            </tr>
          </thead>

          <tbody>
            {printEntries.length === 0 ? (
              <tr>
                <td colSpan={7}>No timetable entries found.</td>
              </tr>
            ) : (
              printEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.day_of_week}</td>
                  <td>{getClassName(entry.class_id)}</td>
                  <td>{entry.subject}</td>
                  <td>{getTeacherName(entry.teacher_id)}</td>
                  <td>{formatTime(entry.start_time)}</td>
                  <td>{formatTime(entry.end_time)}</td>
                  <td>{entry.room || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <p style={{ marginTop: "25px", fontSize: "10pt" }}>
          Authorized Signature: __________________________
        </p>
      </div>
    </>
  );
}
