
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
      <main className="tm-loading">
        <div className="tm-loading-card">
          <div className="tm-spinner" />
          <h2>Loading Timetable</h2>
          <p>Please wait while your records are prepared.</p>
        </div>

        <style jsx>{`
          .tm-loading {
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 24px;
            background: #f4f1f8;
            font-family: Arial, sans-serif;
          }

          .tm-loading-card {
            text-align: center;
            padding: 35px;
            background: white;
            border-radius: 20px;
            box-shadow: 0 15px 45px rgba(30, 35, 65, 0.1);
          }

          .tm-spinner {
            width: 35px;
            height: 35px;
            margin: 0 auto 18px;
            border: 4px solid #e6dfef;
            border-top-color: #68518f;
            border-radius: 50%;
            animation: tm-spin 0.8s linear infinite;
          }

          h2 {
            color: #202b45;
            font-size: 20px;
            font-weight: 800;
          }

          p {
            color: #777b8a;
            margin-top: 7px;
            font-size: 13px;
          }

          @keyframes tm-spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </main>
    );
  }

  return (
    <>
      <style jsx global>{`
        .tm-page {
          --tm-navy: #19243d;
          --tm-purple: #66518c;
          --tm-purple-dark: #493963;
          --tm-gold: #c5a66c;
          --tm-gold-light: #f2e7cf;
          --tm-ivory: #faf8f3;
          --tm-muted: #777d8e;
          --tm-border: #e9e3ed;
          min-height: 100vh;
          padding: 25px;
          color: var(--tm-navy);
          background:
            radial-gradient(ellipse at 5% 5%, rgba(190, 168, 211, 0.22), transparent 35%),
            radial-gradient(ellipse at 95% 30%, rgba(211, 184, 131, 0.18), transparent 30%),
            linear-gradient(135deg, #f4f1f8 0%, #faf8f3 48%, #f0edf6 100%);
          font-family: Arial, Helvetica, sans-serif;
        }

        .tm-container {
          width: 100%;
          max-width: 1450px;
          margin: 0 auto;
        }

        .tm-hero {
          position: relative;
          overflow: hidden;
          padding: 34px 36px;
          border: 1px solid rgba(255,255,255,0.16);
          border-radius: 25px;
          color: white;
          background:
            radial-gradient(circle at 85% 15%, rgba(197,166,108,0.25), transparent 25%),
            radial-gradient(circle at 60% 120%, rgba(120,91,160,0.55), transparent 48%),
            linear-gradient(115deg, #17233c 0%, #302c50 56%, #574477 100%);
          box-shadow: 0 18px 45px rgba(31, 34, 64, 0.18);
        }

        .tm-hero::before,
        .tm-hero::after {
          content: "";
          position: absolute;
          border: 1px solid rgba(225,203,160,0.23);
          border-radius: 50%;
          pointer-events: none;
        }

        .tm-hero::before {
          width: 280px;
          height: 280px;
          right: -85px;
          top: -155px;
        }

        .tm-hero::after {
          width: 190px;
          height: 190px;
          right: 5px;
          top: -105px;
        }

        .tm-hero-content {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 25px;
          flex-wrap: wrap;
        }

        .tm-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 12px;
          color: #e7d2a8;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 2.5px;
          text-transform: uppercase;
        }

        .tm-eyebrow::before {
          content: "";
          width: 24px;
          height: 2px;
          background: var(--tm-gold);
        }

        .tm-hero h1 {
          margin: 0;
          color: #fff;
          font-size: clamp(26px, 4vw, 38px);
          font-weight: 850;
          letter-spacing: -1px;
          line-height: 1.15;
        }

        .tm-hero-description {
          margin-top: 11px;
          color: #d6d4e0;
          font-size: 14px;
          line-height: 1.7;
        }

        .tm-brand-mark {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 84px;
          height: 84px;
          flex-shrink: 0;
          border: 1px solid rgba(225,203,160,0.55);
          border-radius: 24px;
          color: #f1dcae;
          background: rgba(255,255,255,0.07);
          font-size: 25px;
          font-weight: 900;
          letter-spacing: -2px;
          box-shadow: inset 0 0 25px rgba(255,255,255,0.04);
        }

        .tm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 23px;
        }

        .tm-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 42px;
          padding: 10px 17px;
          border: 1px solid transparent;
          border-radius: 11px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 800;
          transition: transform 0.2s, box-shadow 0.2s, background 0.2s;
        }

        .tm-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 7px 18px rgba(20,25,45,0.13);
        }

        .tm-btn:disabled {
          cursor: not-allowed;
          opacity: 0.55;
          transform: none;
        }

        .tm-btn-gold {
          color: #29243a;
          background: linear-gradient(135deg, #f1dfb9, #c5a66c);
        }

        .tm-btn-light {
          color: #fff;
          border-color: rgba(255,255,255,0.24);
          background: rgba(255,255,255,0.10);
        }

        .tm-btn-purple {
          color: white;
          background: linear-gradient(135deg, #76609d, #4f416e);
        }

        .tm-btn-navy {
          color: white;
          background: linear-gradient(135deg, #283751, #19243d);
        }

        .tm-btn-outline {
          color: #4e426c;
          border-color: #dcd2e8;
          background: #fff;
        }

        .tm-btn-danger {
          color: #a33d4b;
          background: #fff0f1;
          border-color: #f5d4d8;
        }

        .tm-notice {
          margin-top: 18px;
          padding: 13px 16px;
          border-radius: 12px;
          font-size: 13px;
          font-weight: 650;
          line-height: 1.5;
        }

        .tm-error {
          color: #a52e43;
          border: 1px solid #f2cbd1;
          background: #fff1f2;
        }

        .tm-success {
          color: #4d4670;
          border: 1px solid #ded5ec;
          background: #f4f0fa;
        }

        .tm-panel {
          margin-top: 23px;
          padding: 25px;
          border: 1px solid rgba(222,215,231,0.85);
          border-radius: 21px;
          background: rgba(255,255,255,0.94);
          box-shadow: 0 12px 35px rgba(37, 35, 65, 0.065);
        }

        .tm-panel-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 22px;
        }

        .tm-heading-group {
          display: flex;
          align-items: center;
          gap: 13px;
        }

        .tm-heading-icon {
          display: grid;
          place-items: center;
          width: 43px;
          height: 43px;
          flex-shrink: 0;
          border: 1px solid #e9dfc9;
          border-radius: 13px;
          color: #715b86;
          background: linear-gradient(145deg, #faf5e9, #eee8f5);
          font-size: 19px;
          font-weight: 900;
        }

        .tm-panel h2 {
          margin: 0;
          color: #202b45;
          font-size: 19px;
          font-weight: 850;
          letter-spacing: -0.3px;
        }

        .tm-panel-subtitle {
          margin-top: 5px;
          color: #858493;
          font-size: 12px;
        }

        .tm-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .tm-field {
          min-width: 0;
          padding: 12px;
          border: 1px solid #eee8f0;
          border-radius: 13px;
          background: linear-gradient(145deg, #fff, #fcfaff);
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .tm-field:focus-within {
          border-color: #b9a5d1;
          box-shadow: 0 0 0 3px rgba(111,83,148,0.08);
        }

        .tm-label {
          display: block;
          margin-bottom: 9px;
          color: #493b66;
          font-size: 13px;
          font-weight: 850;
          letter-spacing: 0.1px;
        }

        .tm-label span {
          color: #b08c4c;
        }

        .tm-control {
          display: block;
          width: 100%;
          min-height: 43px;
          padding: 10px 12px;
          border: 1px solid #e4deea;
          border-radius: 9px;
          outline: none;
          color: #26314a;
          background: #fff;
          font-family: inherit;
          font-size: 13px;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .tm-control:focus {
          border-color: #8d76ad;
          box-shadow: 0 0 0 3px rgba(111,83,148,0.10);
        }

        .tm-control::placeholder {
          color: #a5a1ae;
        }

        .tm-form-footer {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 19px;
          padding-top: 19px;
          border-top: 1px solid #eee9f1;
        }

        .tm-record-count {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 12px;
          border: 1px solid #e9dfc9;
          border-radius: 20px;
          color: #66517f;
          background: #faf6ec;
          font-size: 12px;
          font-weight: 800;
        }

        .tm-record-count strong {
          color: #9a7842;
          font-size: 14px;
        }

        .tm-filter-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 20px;
        }

        .tm-table-wrap {
          width: 100%;
          overflow-x: auto;
          border: 1px solid #e9e3ed;
          border-radius: 13px;
        }

        .tm-table {
          width: 100%;
          min-width: 900px;
          border-collapse: separate;
          border-spacing: 0;
          text-align: left;
          font-size: 12px;
        }

        .tm-table thead {
          color: #fff;
          background: linear-gradient(100deg, #202c46, #51416f);
        }

        .tm-table th {
          padding: 16px 14px;
          border-right: 1px solid rgba(255,255,255,0.10);
          color: #f5e9ce;
          font-size: 11px;
          font-weight: 850;
          letter-spacing: 0.65px;
          text-align: center;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .tm-table td {
          padding: 14px;
          border-bottom: 1px solid #eeeaf1;
          color: #4e5363;
          vertical-align: middle;
        }

        .tm-table tbody tr:nth-child(even) {
          background: #faf9fc;
        }

        .tm-table tbody tr:hover {
          background: #f4f0f9;
        }

        .tm-table tbody tr:last-child td {
          border-bottom: 0;
        }

        .tm-day-pill {
          display: inline-block;
          padding: 6px 10px;
          border: 1px solid #e4d9ef;
          border-radius: 20px;
          color: #5d4a7b;
          background: #f5f0fa;
          font-weight: 800;
          white-space: nowrap;
        }

        .tm-subject {
          color: #293650;
          font-weight: 850;
        }

        .tm-time {
          color: #62517d;
          font-weight: 750;
          white-space: nowrap;
        }

        .tm-action-group {
          display: flex;
          gap: 7px;
        }

        .tm-empty {
          padding: 35px 15px !important;
          color: #858493 !important;
          text-align: center;
          font-size: 13px;
        }

        .tm-footer-note {
          margin-top: 15px;
          color: #918c9c;
          font-size: 11px;
          text-align: right;
        }

        .print-only {
          display: none;
        }

        @media (min-width: 1100px) {
          .tm-form-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 760px) {
          .tm-page {
            padding: 13px;
          }

          .tm-hero {
            padding: 25px 21px;
            border-radius: 19px;
          }

          .tm-brand-mark {
            width: 61px;
            height: 61px;
            border-radius: 18px;
            font-size: 20px;
          }

          .tm-hero-description {
            font-size: 12px;
          }

          .tm-actions {
            display: grid;
            grid-template-columns: 1fr;
          }

          .tm-actions .tm-btn {
            width: 100%;
          }

          .tm-panel {
            padding: 17px 13px;
            border-radius: 17px;
          }

          .tm-form-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }

          .tm-filter-grid {
            grid-template-columns: 1fr;
          }

          .tm-panel h2 {
            font-size: 17px;
          }

          .tm-form-footer .tm-btn {
            flex: 1;
          }

          .tm-footer-note {
            text-align: left;
          }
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

          .print-heading h2 {
            margin-top: 5px;
            font-size: 15pt;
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

      <main className="tm-page">
        <div className="tm-container">
          <header className="tm-hero">
            <div className="tm-hero-content">
              <div>
                <div className="tm-eyebrow">
                  ZAMORA MANAGEMENT PORTAL
                </div>

                <h1>Timetable Management</h1>

                <p className="tm-hero-description">
                  Organize class schedules, manage teaching periods,
                  and prepare professional timetable records.
                </p>
              </div>

              <div className="tm-brand-mark">Z</div>
            </div>

            <div className="tm-actions">
              <button
                type="button"
                onClick={() => {
                  if (
                    entries.filter((entry) => entry.day_of_week === today)
                      .length === 0
                  ) {
                    setMessage(`No timetable entries found for ${today}.`);
                    return;
                  }
                  setPrintMode("today");
                }}
                className="tm-btn tm-btn-gold"
              >
                <span>▤</span> Print Today's Timetable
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
                className="tm-btn tm-btn-light"
              >
                <span>▤</span> Print Full Timetable
              </button>

              <button
                type="button"
                onClick={downloadExcel}
                className="tm-btn tm-btn-light"
              >
                <span>⇩</span> Download Excel
              </button>
            </div>
          </header>

          {error && (
            <div className="tm-notice tm-error">
              ⚠ {error}
            </div>
          )}

          {message && (
            <div className="tm-notice tm-success">
              ✓ {message}
            </div>
          )}

          <section className="tm-panel">
            <div className="tm-panel-heading">
              <div className="tm-heading-group">
                <div className="tm-heading-icon">✦</div>
                <div>
                  <h2>
                    {editingId ? "Edit Timetable Entry" : "Add Timetable Entry"}
                  </h2>
                  <p className="tm-panel-subtitle">
                    Enter the class, subject, teacher and period details.
                  </p>
                </div>
              </div>

              {editingId && (
                <span className="tm-record-count">
                  EDITING RECORD
                </span>
              )}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="tm-form-grid">
                <div className="tm-field">
                  <label className="tm-label">
                    Class <span>*</span>
                  </label>
                  <select
                    value={form.class_id}
                    onChange={(e) =>
                      setForm({ ...form, class_id: e.target.value })
                    }
                    required
                    className="tm-control"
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

                <div className="tm-field">
                  <label className="tm-label">
                    Subject <span>*</span>
                  </label>
                  <input
                    value={form.subject}
                    onChange={(e) =>
                      setForm({ ...form, subject: e.target.value })
                    }
                    placeholder="Enter subject name"
                    required
                    className="tm-control"
                  />
                </div>

                <div className="tm-field">
                  <label className="tm-label">Teacher</label>
                  <select
                    value={form.teacher_id}
                    onChange={(e) =>
                      setForm({ ...form, teacher_id: e.target.value })
                    }
                    className="tm-control"
                  >
                    <option value="">Select teacher (optional)</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.full_name || "Unnamed teacher"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="tm-field">
                  <label className="tm-label">
                    Day <span>*</span>
                  </label>
                  <select
                    value={form.day_of_week}
                    onChange={(e) =>
                      setForm({ ...form, day_of_week: e.target.value })
                    }
                    className="tm-control"
                  >
                    {DAYS.map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="tm-field">
                  <label className="tm-label">
                    Start Time <span>*</span>
                  </label>
                  <input
                    type="time"
                    value={form.start_time}
                    onChange={(e) =>
                      setForm({ ...form, start_time: e.target.value })
                    }
                    required
                    className="tm-control"
                  />
                </div>

                <div className="tm-field">
                  <label className="tm-label">
                    End Time <span>*</span>
                  </label>
                  <input
                    type="time"
                    value={form.end_time}
                    onChange={(e) =>
                      setForm({ ...form, end_time: e.target.value })
                    }
                    required
                    className="tm-control"
                  />
                </div>

                <div className="tm-field">
                  <label className="tm-label">Room / Classroom</label>
                  <input
                    value={form.room}
                    onChange={(e) =>
                      setForm({ ...form, room: e.target.value })
                    }
                    placeholder="e.g. Room 1"
                    className="tm-control"
                  />
                </div>
              </div>

              <div className="tm-form-footer">
                <button
                  type="submit"
                  disabled={saving}
                  className="tm-btn tm-btn-purple"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "✓ Update Entry"
                      : "+ Add Entry"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="tm-btn tm-btn-outline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="tm-panel">
            <div className="tm-panel-heading">
              <div className="tm-heading-group">
                <div className="tm-heading-icon">▦</div>
                <div>
                  <h2>Timetable Records</h2>
                  <p className="tm-panel-subtitle">
                    Search, filter, edit and manage saved timetable entries.
                  </p>
                </div>
              </div>

              <div className="tm-record-count">
                TOTAL RECORDS <strong>{filteredEntries.length}</strong>
              </div>
            </div>

            <div className="tm-filter-grid">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="⌕  Search subject, teacher, room..."
                className="tm-control"
              />

              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="tm-control"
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
                className="tm-control"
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
                className="tm-control"
              >
                <option value="">All Teachers</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.full_name || "Unnamed teacher"}
                  </option>
                ))}
              </select>
            </div>

            <div className="tm-table-wrap">
              <table className="tm-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Class</th>
                    <th>Subject</th>
                    <th>Teacher</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Room</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="tm-empty">
                        No timetable entries found.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          <span className="tm-day-pill">
                            {entry.day_of_week}
                          </span>
                        </td>
                        <td>{getClassName(entry.class_id)}</td>
                        <td className="tm-subject">{entry.subject}</td>
                        <td>{getTeacherName(entry.teacher_id)}</td>
                        <td className="tm-time">
                          {formatTime(entry.start_time)}
                        </td>
                        <td className="tm-time">
                          {formatTime(entry.end_time)}
                        </td>
                        <td>{entry.room || "-"}</td>
                        <td>
                          <div className="tm-action-group">
                            <button
                              type="button"
                              onClick={() => startEdit(entry)}
                              className="tm-btn tm-btn-outline"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteEntry(entry.id)}
                              className="tm-btn tm-btn-danger"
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

            <div className="tm-footer-note">
              ZAMORA · Timetable Management
            </div>

            <div style={{ marginTop: "16px" }}>
              <button
                type="button"
                onClick={loadData}
                className="tm-btn tm-btn-outline"
              >
                ↻ Refresh Records
              </button>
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
