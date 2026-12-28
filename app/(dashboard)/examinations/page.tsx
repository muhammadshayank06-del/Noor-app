"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileDown,
  FileSpreadsheet,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type AuthContext = {
  role: "platform_owner" | "admin";
  institutionId: string | null;
};

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Examination = {
  id: string;
  name: string;
  class_id: string | null;
  exam_date: string | null;
  academic_year: string;
  institution_id?: string | null;
};

type ExamSchedule = {
  id: string;
  examination_id: string;
  class_id: string | null;
  subject_name: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  room_no: string;
  total_marks: number;
  institution_id?: string | null;
};

export default function ExaminationsPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(null);
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");
  const [institutionName, setInstitutionName] = useState<string>("ZAMORA");

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);

  // Exam form state
  const [name, setName] = useState("");
  const [classId, setClassId] = useState("");
  const [examDate, setExamDate] = useState("");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Date Sheet Builder state
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedSheetClassId, setSelectedSheetClassId] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [paperDate, setPaperDate] = useState("");
  const [startTime, setStartTime] = useState("09:00 AM");
  const [endTime, setEndTime] = useState("12:00 PM");
  const [roomNo, setRoomNo] = useState("Hall A");
  const [totalMarks, setTotalMarks] = useState("100");
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [uploadingExcel, setUploadingExcel] = useState(false);

  // Clone Date Sheet modal/inline state
  const [showCloneBar, setShowCloneBar] = useState(false);
  const [cloneTargetClassId, setCloneTargetClassId] = useState("");
  const [cloning, setCloning] = useState(false);
  const [clearingSheet, setClearingSheet] = useState(false);

  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPaper, setSavingPaper] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin(): Promise<AuthContext | null> {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return null;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, institution_id")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const role = profile.role as "platform_owner" | "admin";
    setUserRole(role);

    return {
      role,
      institutionId: profile.institution_id ?? null,
    };
  }

  async function loadData(targetInstitutionId: string, preserveSelections = false) {
    if (!supabase || !targetInstitutionId) {
      setClasses([]);
      setExaminations([]);
      setSchedules([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const [classResult, examResult, scheduleResult] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, section")
        .eq("institution_id", targetInstitutionId)
        .order("name"),
      supabase
        .from("examinations")
        .select("id, name, class_id, exam_date, academic_year, institution_id")
        .eq("institution_id", targetInstitutionId)
        .order("created_at", { ascending: false }),
      supabase
        .from("exam_schedules")
        .select(
          "id, examination_id, class_id, subject_name, exam_date, start_time, end_time, room_no, total_marks, institution_id"
        )
        .eq("institution_id", targetInstitutionId)
        .order("exam_date", { ascending: true }),
    ]);

    if (classResult.error || examResult.error || scheduleResult.error) {
      setNotice({
        type: "err",
        text:
          classResult.error?.message ||
          examResult.error?.message ||
          scheduleResult.error?.message ||
          "Could not load examination data.",
      });
    } else {
      const loadedClasses = classResult.data || [];
      const loadedExams = examResult.data || [];
      setClasses(loadedClasses);
      setExaminations(loadedExams);
      setSchedules(scheduleResult.data || []);

      if (!preserveSelections) {
        setSelectedExamId(loadedExams[0]?.id || "");
        setSelectedSheetClassId(loadedClasses[0]?.id || "");
      } else {
        setSelectedExamId((prev) =>
          loadedExams.some((e) => e.id === prev) ? prev : loadedExams[0]?.id || ""
        );
        setSelectedSheetClassId((prev) =>
          prev === "" || loadedClasses.some((c) => c.id === prev)
            ? prev
            : loadedClasses[0]?.id || ""
        );
      }
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      const auth = await verifyAdmin();
      if (!active || !auth || !supabase) return;

      setAuthorized(true);

      if (auth.role === "admin") {
        if (!auth.institutionId) {
          setNotice({
            type: "err",
            text: "Your administrator account has no institution assigned.",
          });
          setLoading(false);
          return;
        }

        const { data: inst } = await supabase
          .from("institutions")
          .select("name")
          .eq("id", auth.institutionId)
          .maybeSingle();

        if (!active) return;

        setSelectedInstitutionId(auth.institutionId);
        setInstitutionName(inst?.name || "ZAMORA");
        await loadData(auth.institutionId, false);
        return;
      }

      const { data: instList, error: instError } = await supabase
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (!active) return;

      if (instError) {
        setNotice({ type: "err", text: instError.message });
        setLoading(false);
        return;
      }

      const available = (instList as InstitutionOption[]) || [];
      setInstitutions(available);

      const defaultInst = available[0];
      if (defaultInst) {
        setSelectedInstitutionId(defaultInst.id);
        setInstitutionName(defaultInst.name);
        await loadData(defaultInst.id, false);
      } else {
        setNotice({
          type: "err",
          text: "No institutions registered yet. Create an institution in the Platform Owner Console first.",
        });
        setLoading(false);
      }
    }
    void initialize();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    const chosen = institutions.find((i) => i.id === newInstitutionId);
    setInstitutionName(chosen?.name || "ZAMORA");
    resetForm();
    resetPaperForm();
    setShowCloneBar(false);
    setNotice(null);
    await loadData(newInstitutionId, false);
  }

  function resetForm() {
    setName("");
    setClassId("");
    setExamDate("");
    setAcademicYear("2026-2027");
    setEditingId(null);
  }

  function handleEdit(exam: Examination) {
    setEditingId(exam.id);
    setName(exam.name);
    setClassId(exam.class_id || "");
    setExamDate(exam.exam_date || "");
    setAcademicYear(exam.academic_year || "2026-2027");
    setNotice({ type: "ok", text: `Editing examination: ${exam.name}` });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !name.trim()) {
      setNotice({ type: "err", text: "Please enter the examination name." });
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) return;

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice({ type: "err", text: "Please select an institution first." });
      return;
    }

    setSaving(true);
    setNotice(null);

    const examinationData = {
      name: name.trim(),
      class_id: classId || null,
      exam_date: examDate || null,
      academic_year: academicYear.trim() || "2026-2027",
      institution_id: activeInstitutionId,
    };

    const result = editingId
      ? await supabase
          .from("examinations")
          .update(examinationData)
          .eq("id", editingId)
          .eq("institution_id", activeInstitutionId)
      : await supabase
          .from("examinations")
          .insert(examinationData)
          .select("id")
          .single();

    if (result.error) {
      setNotice({ type: "err", text: result.error.message });
    } else {
      setNotice({
        type: "ok",
        text: editingId
          ? "Examination updated successfully."
          : "Examination created successfully! You can now build or upload its Date Sheet below.",
      });
      if (!editingId && result.data && "id" in result.data) {
        setSelectedExamId(result.data.id);
      }
      resetForm();
      await loadData(activeInstitutionId, true);
    }
    setSaving(false);
  }

  async function handleDelete(exam: Examination) {
    if (!supabase) return;

    const linkedScheduleCount = schedules.filter((s) => s.examination_id === exam.id).length;
    const confirmMsg =
      linkedScheduleCount > 0
        ? `Are you sure you want to delete "${exam.name}"?\n\nThis will also delete its ${linkedScheduleCount} scheduled date sheet paper(s).`
        : `Are you sure you want to delete "${exam.name}"?`;

    if (!window.confirm(confirmMsg)) return;

    const auth = await verifyAdmin();
    if (!auth) return;

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;
    if (!activeInstitutionId) return;

    setDeletingId(exam.id);
    setNotice(null);

    const { count, error: resultCheckError } = await supabase
      .from("exam_results")
      .select("examination_id", { count: "exact", head: true })
      .eq("examination_id", exam.id);

    if (resultCheckError) {
      setNotice({
        type: "err",
        text: "Could not check linked exam results: " + resultCheckError.message,
      });
      setDeletingId(null);
      return;
    }

    if ((count || 0) > 0) {
      setNotice({
        type: "err",
        text: "Cannot delete this examination because exam results are linked to it.",
      });
      setDeletingId(null);
      return;
    }

    // Delete linked schedules first to avoid FK constraint errors
    if (linkedScheduleCount > 0) {
      const { error: schedDelError } = await supabase
        .from("exam_schedules")
        .delete()
        .eq("examination_id", exam.id)
        .eq("institution_id", activeInstitutionId);

      if (schedDelError) {
        setNotice({
          type: "err",
          text: "Could not delete linked date sheet papers: " + schedDelError.message,
        });
        setDeletingId(null);
        return;
      }
    }

    const { error } = await supabase
      .from("examinations")
      .delete()
      .eq("id", exam.id)
      .eq("institution_id", activeInstitutionId);

    if (error) {
      setNotice({ type: "err", text: "Could not delete examination: " + error.message });
    } else {
      setNotice({ type: "ok", text: "Examination deleted successfully." });
      if (editingId === exam.id) resetForm();
      await loadData(activeInstitutionId, true);
    }
    setDeletingId(null);
  }

  // --- DATE SHEET BUILDER HANDLERS ---
  function resetPaperForm() {
    setSubjectName("");
    setPaperDate("");
    setStartTime("09:00 AM");
    setEndTime("12:00 PM");
    setRoomNo("Hall A");
    setTotalMarks("100");
    setEditingScheduleId(null);
  }

  function handleEditSchedule(item: ExamSchedule) {
    setEditingScheduleId(item.id);
    setSelectedExamId(item.examination_id);
    setSelectedSheetClassId(item.class_id || "");
    setSubjectName(item.subject_name);
    setPaperDate(item.exam_date);
    setStartTime(item.start_time || "09:00 AM");
    setEndTime(item.end_time || "12:00 PM");
    setRoomNo(item.room_no || "Hall A");
    setTotalMarks(String(item.total_marks ?? 100));
  }

  async function handleSaveSchedule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || !selectedExamId) {
      setNotice({ type: "err", text: "Please select an Examination first." });
      return;
    }

    const cleanSubject = subjectName.trim();
    if (!cleanSubject || !paperDate) {
      setNotice({ type: "err", text: "Please enter both Subject Name and Exam Date." });
      return;
    }

    const parsedMarks = Number(totalMarks);
    if (!Number.isFinite(parsedMarks) || parsedMarks <= 0) {
      setNotice({ type: "err", text: "Total Marks must be a valid number greater than 0." });
      return;
    }

    // Prevent duplicate subject in the same exam & class
    const duplicate = schedules.find(
      (s) =>
        s.id !== editingScheduleId &&
        s.examination_id === selectedExamId &&
        (s.class_id || "") === (selectedSheetClassId || "") &&
        s.subject_name.toLowerCase() === cleanSubject.toLowerCase()
    );
    if (duplicate) {
      setNotice({
        type: "err",
        text: `"${cleanSubject}" is already scheduled for this class in the selected examination. Edit the existing row instead.`,
      });
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) return;

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;
    if (!activeInstitutionId) {
      setNotice({ type: "err", text: "Please select an institution first." });
      return;
    }

    setSavingPaper(true);
    setNotice(null);

    const payload = {
      examination_id: selectedExamId,
      class_id: selectedSheetClassId || null,
      subject_name: cleanSubject,
      exam_date: paperDate,
      start_time: startTime.trim() || "09:00 AM",
      end_time: endTime.trim() || "12:00 PM",
      room_no: roomNo.trim() || "Hall A",
      total_marks: parsedMarks,
      institution_id: activeInstitutionId,
    };

    const res = editingScheduleId
      ? await supabase
          .from("exam_schedules")
          .update(payload)
          .eq("id", editingScheduleId)
          .eq("institution_id", activeInstitutionId)
      : await supabase.from("exam_schedules").insert(payload);

    if (res.error) {
      setNotice({ type: "err", text: res.error.message });
    } else {
      setNotice({
        type: "ok",
        text: editingScheduleId
          ? `Updated ${cleanSubject} in the date sheet.`
          : `Added ${cleanSubject} to the class date sheet.`,
      });
      resetPaperForm();
      await loadData(activeInstitutionId, true);
    }
    setSavingPaper(false);
  }

  async function handleDeleteSchedule(item: ExamSchedule) {
    if (!supabase) return;
    if (!window.confirm(`Remove "${item.subject_name}" (${item.exam_date}) from this date sheet?`)) {
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) return;

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;
    if (!activeInstitutionId) return;

    const { error } = await supabase
      .from("exam_schedules")
      .delete()
      .eq("id", item.id)
      .eq("institution_id", activeInstitutionId);

    if (error) {
      setNotice({ type: "err", text: error.message });
    } else {
      if (editingScheduleId === item.id) resetPaperForm();
      setNotice({ type: "ok", text: `Removed "${item.subject_name}" from date sheet.` });
      await loadData(activeInstitutionId, true);
    }
  }

  async function handleCloneDateSheet() {
    if (!supabase || !selectedExamId || !cloneTargetClassId) {
      setNotice({ type: "err", text: "Please select a destination class to copy to." });
      return;
    }
    if (cloneTargetClassId === selectedSheetClassId) {
      setNotice({ type: "err", text: "Please select a different destination class." });
      return;
    }
    if (activeClassSchedules.length === 0) {
      setNotice({ type: "err", text: "No papers to copy from the current class." });
      return;
    }

    const targetClassObj = classes.find((c) => c.id === cloneTargetClassId);
    const targetName = targetClassObj
      ? `${targetClassObj.name}${targetClassObj.section ? ` - ${targetClassObj.section}` : ""}`
      : "selected class";

    if (
      !window.confirm(
        `Copy ${activeClassSchedules.length} paper(s) into "${targetName}"? Existing subjects with the same name will be updated.`
      )
    ) {
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) return;
    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;
    if (!activeInstitutionId) return;

    setCloning(true);
    setNotice(null);

    try {
      for (const item of activeClassSchedules) {
        const existing = schedules.find(
          (s) =>
            s.examination_id === selectedExamId &&
            s.class_id === cloneTargetClassId &&
            s.subject_name.toLowerCase() === item.subject_name.toLowerCase()
        );
        if (existing) {
          const { error } = await supabase
            .from("exam_schedules")
            .update({
              exam_date: item.exam_date,
              start_time: item.start_time,
              end_time: item.end_time,
              room_no: item.room_no,
              total_marks: item.total_marks,
            })
            .eq("id", existing.id)
            .eq("institution_id", activeInstitutionId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("exam_schedules").insert({
            examination_id: selectedExamId,
            class_id: cloneTargetClassId,
            subject_name: item.subject_name,
            exam_date: item.exam_date,
            start_time: item.start_time,
            end_time: item.end_time,
            room_no: item.room_no,
            total_marks: item.total_marks,
            institution_id: activeInstitutionId,
          });
          if (error) throw error;
        }
      }

      setNotice({
        type: "ok",
        text: `Successfully copied ${activeClassSchedules.length} paper(s) to ${targetName}!`,
      });
      setShowCloneBar(false);
      setCloneTargetClassId("");
      await loadData(activeInstitutionId, true);
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to copy date sheet.",
      });
    } finally {
      setCloning(false);
    }
  }

  async function handleClearClassDateSheet() {
    if (!supabase || !selectedExamId || activeClassSchedules.length === 0) return;

    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
      : "All Classes (Combined)";

    if (
      !window.confirm(
        `Delete ALL ${activeClassSchedules.length} paper(s) from "${classLabel}" for this examination? This cannot be undone.`
      )
    ) {
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) return;
    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;
    if (!activeInstitutionId) return;

    setClearingSheet(true);
    let query = supabase
      .from("exam_schedules")
      .delete()
      .eq("examination_id", selectedExamId)
      .eq("institution_id", activeInstitutionId);

    query = selectedSheetClassId
      ? query.eq("class_id", selectedSheetClassId)
      : query.is("class_id", null);

    const { error } = await query;
    if (error) {
      setNotice({ type: "err", text: error.message });
    } else {
      resetPaperForm();
      setNotice({ type: "ok", text: `Cleared all papers from "${classLabel}".` });
      await loadData(activeInstitutionId, true);
    }
    setClearingSheet(false);
  }

  // --- EXCEL / CSV DOWNLOAD ---
  function handleDownloadExcelTemplate() {
    if (!selectedExam) {
      setNotice({
        type: "err",
        text: "Select an Examination first to download its Excel Date Sheet.",
      });
      return;
    }

    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `-${selectedClassObj.section}` : ""}`
      : "All-Classes";

    const headers = [
      "Subject",
      "Exam_Date_YYYY_MM_DD",
      "Start_Time",
      "End_Time",
      "Room_No",
      "Total_Marks",
    ];

    const rows =
      activeClassSchedules.length > 0
        ? activeClassSchedules.map((s) => [
            `"${s.subject_name.replace(/"/g, '""')}"`,
            s.exam_date,
            `"${s.start_time}"`,
            `"${s.end_time}"`,
            `"${s.room_no}"`,
            String(s.total_marks),
          ])
        : [
            ['"English"', "2026-10-15", '"09:00 AM"', '"12:00 PM"', '"Room 101"', "100"],
            ['"Mathematics"', "2026-10-17", '"09:00 AM"', '"12:00 PM"', '"Room 101"', "100"],
            ['"Science"', "2026-10-19", '"09:00 AM"', '"12:00 PM"', '"Lab 02"', "100"],
          ];

    const csvContent =
      "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedExam.name.replace(/\s+/g, "_")}_${classLabel}_DateSheet.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice({
      type: "ok",
      text: `Downloaded Excel Date Sheet (${classLabel}). Edit the dates/subjects, save it, and click "Choose File & Update" to upload!`,
    });
  }

  // --- CSV PARSING (TIMEZONE-SAFE) ---
  function parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  function normalizeDateString(raw: string): string | null {
    const clean = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;

    const dmy = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
      const [, d, m, y] = dmy;
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }

    const parsed = new Date(clean);
    if (!Number.isNaN(parsed.getTime())) {
      // Use local date components to avoid UTC day-shift bugs
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      const d = String(parsed.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    return null;
  }

  async function handleExcelFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;

    if (!selectedExamId || !selectedInstitutionId) {
      setNotice({
        type: "err",
        text: "Please select an Institution and Examination before uploading a Date Sheet file.",
      });
      e.target.value = "";
      return;
    }

    setUploadingExcel(true);
    setNotice(null);

    try {
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error("The uploaded file is empty or missing data rows.");
      }

      const dataLines = lines.slice(1);
      const parsedRows: Array<{
        examination_id: string;
        class_id: string | null;
        subject_name: string;
        exam_date: string;
        start_time: string;
        end_time: string;
        room_no: string;
        total_marks: number;
        institution_id: string;
      }> = [];

      for (const line of dataLines) {
        const cols = parseCsvLine(line);
        const subj = cols[0]?.trim();
        const isoDate = cols[1] ? normalizeDateString(cols[1]) : null;
        if (!subj || !isoDate) continue;

        const rawMarks = Number(cols[5]);
        parsedRows.push({
          examination_id: selectedExamId,
          class_id: selectedSheetClassId || null,
          subject_name: subj,
          exam_date: isoDate,
          start_time: cols[2]?.trim() || "09:00 AM",
          end_time: cols[3]?.trim() || "12:00 PM",
          room_no: cols[4]?.trim() || "Main Hall",
          total_marks: Number.isFinite(rawMarks) && rawMarks > 0 ? rawMarks : 100,
          institution_id: selectedInstitutionId,
        });
      }

      if (parsedRows.length === 0) {
        throw new Error(
          "No valid rows found. Make sure Column A has Subject and Column B has Date (YYYY-MM-DD)."
        );
      }

      for (const row of parsedRows) {
        const existing = schedules.find(
          (s) =>
            s.examination_id === row.examination_id &&
            (s.class_id || "") === (row.class_id || "") &&
            s.subject_name.toLowerCase() === row.subject_name.toLowerCase()
        );

        if (existing) {
          const { error } = await supabase
            .from("exam_schedules")
            .update({
              exam_date: row.exam_date,
              start_time: row.start_time,
              end_time: row.end_time,
              room_no: row.room_no,
              total_marks: row.total_marks,
            })
            .eq("id", existing.id)
            .eq("institution_id", selectedInstitutionId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("exam_schedules").insert(row);
          if (error) throw error;
        }
      }

      setNotice({
        type: "ok",
        text: `Successfully updated ${parsedRows.length} date sheet paper(s) from "${file.name}"!`,
      });
      await loadData(selectedInstitutionId, true);
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to import file.",
      });
    } finally {
      setUploadingExcel(false);
      e.target.value = "";
    }
  }

  // --- LANDSCAPE EXACT-BORDER PDF DOWNLOAD ---
  function handleDownloadExactPdf() {
    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
      : "All Classes";
    const examTitle = selectedExam ? selectedExam.name.toUpperCase() : "EXAMINATION DATE SHEET";
    const academicSession = selectedExam?.academic_year || "2026-2027";
    const cleanFilename = `${selectedExam ? selectedExam.name : "Examination"}_${classLabel}_DateSheet_Landscape`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const rowHeight = 36;
    const headerBlockHeight = 148;
    const tableHeaderHeight = 34;
    const bodyRowsCount = Math.max(activeClassSchedules.length, 1);
    const summaryRowHeight = activeClassSchedules.length > 0 ? 34 : 0;
    const footerBlockHeight = 76;
    const contentHeight =
      headerBlockHeight +
      tableHeaderHeight +
      bodyRowsCount * rowHeight +
      summaryRowHeight +
      footerBlockHeight;
    const width = Math.max(1140, Math.round(contentHeight * 1.42));
    const height = contentHeight;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(scale, scale);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#b68d40";
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, width - 8, height - 8);

    ctx.textAlign = "center";
    ctx.fillStyle = "#9c752b";
    ctx.font = "700 11.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `${institutionName.toUpperCase()}  •  OFFICIAL EXAMINATION SCHEDULE`,
      width / 2,
      34
    );

    ctx.fillStyle = "#2b2115";
    ctx.font = "800 23px system-ui, -apple-system, sans-serif";
    ctx.fillText(examTitle, width / 2, 64);

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 13.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Class: ${classLabel}     |     Academic Year: ${academicSession}     |     Total Papers: ${activeClassSchedules.length}     |     Total Marks: ${totalClassMarks}`,
      width / 2,
      90
    );

    ctx.strokeStyle = "#e6d7b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 108);
    ctx.lineTo(width - 32, 108);
    ctx.stroke();

    const tableTop = 122;
    const innerWidth = width - 64;
    ctx.fillStyle = "#f7f2e7";
    ctx.fillRect(32, tableTop, innerWidth, tableHeaderHeight);
    ctx.strokeStyle = "#e4d7be";
    ctx.lineWidth = 1;
    ctx.strokeRect(32, tableTop, innerWidth, tableHeaderHeight);

    const cols = [
      { label: "Date", x: 48 },
      { label: "Day", x: 48 + Math.round(innerWidth * 0.15) },
      { label: "Subject", x: 48 + Math.round(innerWidth * 0.3) },
      { label: "Timing", x: 48 + Math.round(innerWidth * 0.52) },
      { label: "Room / Hall", x: 48 + Math.round(innerWidth * 0.74) },
      { label: "Max Marks", x: 48 + Math.round(innerWidth * 0.89) },
    ];

    ctx.textAlign = "left";
    ctx.fillStyle = "#5c4d3c";
    ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
    cols.forEach((c) => ctx.fillText(c.label, c.x, tableTop + 21));

    let y = tableTop + tableHeaderHeight;
    if (activeClassSchedules.length === 0) {
      ctx.fillStyle = "#7c6b56";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("No papers scheduled for this class yet.", 48, y + 23);
      y += rowHeight;
    } else {
      activeClassSchedules.forEach((item) => {
        ctx.strokeStyle = "#f0e8d8";
        ctx.beginPath();
        ctx.moveTo(32, y + rowHeight);
        ctx.lineTo(width - 32, y + rowHeight);
        ctx.stroke();

        ctx.fillStyle = "#2b2115";
        ctx.font = "700 13px system-ui, -apple-system, sans-serif";
        ctx.fillText(item.exam_date, cols[0].x, y + 23);

        ctx.font = "400 13px system-ui, -apple-system, sans-serif";
        ctx.fillText(getDayName(item.exam_date), cols[1].x, y + 23);

        ctx.fillStyle = "#735318";
        ctx.font = "700 13px system-ui, -apple-system, sans-serif";
        ctx.fillText(item.subject_name, cols[2].x, y + 23);

        ctx.fillStyle = "#2b2115";
        ctx.font = "400 13px system-ui, -apple-system, sans-serif";
        ctx.fillText(`${item.start_time} – ${item.end_time}`, cols[3].x, y + 23);
        ctx.fillText(item.room_no || "Main Hall", cols[4].x, y + 23);
        ctx.fillText(String(item.total_marks), cols[5].x, y + 23);

        y += rowHeight;
      });

      // Summary Row
      ctx.fillStyle = "#faf6ed";
      ctx.fillRect(32, y, innerWidth, summaryRowHeight);
      ctx.strokeStyle = "#e4d7be";
      ctx.strokeRect(32, y, innerWidth, summaryRowHeight);

      ctx.fillStyle = "#2b2115";
      ctx.font = "800 12.5px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Summary: ${activeClassSchedules.length} Paper(s) Scheduled`,
        cols[0].x,
        y + 21
      );
      ctx.fillText(`Total: ${totalClassMarks}`, cols[5].x, y + 21);
      y += summaryRowHeight;
    }

    const footerY = y + 18;
    ctx.strokeStyle = "#ede2cc";
    ctx.beginPath();
    ctx.moveTo(32, footerY);
    ctx.lineTo(width - 32, footerY);
    ctx.stroke();

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Important Instructions: Students must arrive 15 minutes before the paper starts with their ${institutionName} Admit Card.`,
      32,
      footerY + 24
    );

    ctx.strokeStyle = "#8a7356";
    ctx.beginPath();
    ctx.moveTo(width - 220, footerY + 34);
    ctx.lineTo(width - 32, footerY + 34);
    ctx.stroke();

    ctx.textAlign = "right";
    ctx.fillText("Controller of Examinations", width - 32, footerY + 49);

    const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.96);
    const base64 = jpegDataUrl.split(",")[1];
    const binaryStr = atob(base64);
    const imgBytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      imgBytes[i] = binaryStr.charCodeAt(i);
    }

    const encoder = new TextEncoder();
    const obj1 = encoder.encode("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    const obj2 = encoder.encode("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    const obj3 = encoder.encode(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );
    const obj4Header = encoder.encode(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    const obj4Footer = encoder.encode("\nendstream\nendobj\n");
    const contentStream = `q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`;
    const obj5 = encoder.encode(
      `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
    );

    const header = encoder.encode("%PDF-1.4\n");
    const parts: Uint8Array[] = [header, obj1, obj2, obj3, obj4Header, imgBytes, obj4Footer, obj5];
    const offsets: number[] = [];
    let pos = header.length;
    offsets[1] = pos;
    pos += obj1.length;
    offsets[2] = pos;
    pos += obj2.length;
    offsets[3] = pos;
    pos += obj3.length;
    offsets[4] = pos;
    pos += obj4Header.length + imgBytes.length + obj4Footer.length;
    offsets[5] = pos;
    pos += obj5.length;

    const xrefStart = pos;
    const pad = (n: number) => String(n).padStart(10, "0");
    const xref = encoder.encode(
      `xref\n0 6\n0000000000 65535 f \n${pad(offsets[1])} 00000 n \n${pad(offsets[2])} 00000 n \n${pad(offsets[3])} 00000 n \n${pad(offsets[4])} 00000 n \n${pad(offsets[5])} 00000 n \ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
    );
    parts.push(xref);

    const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
    const pdfBytes = new Uint8Array(totalLen);
    let offset = 0;
    for (const part of parts) {
      pdfBytes.set(part, offset);
      offset += part.length;
    }

    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${cleanFilename}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice({
      type: "ok",
      text: `Downloaded "${cleanFilename}.pdf" in Landscape orientation!`,
    });
  }

  function handlePrintExactDateSheet() {
    const classLabel = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `-${selectedClassObj.section}` : ""}`
      : "All-Classes";
    const examLabel = selectedExam ? selectedExam.name : "Examination_Date_Sheet";
    const cleanFilename = `${examLabel}_${classLabel}_DateSheet_Landscape`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const originalTitle = document.title;
    document.title = cleanFilename;
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = originalTitle;
      }, 600);
    }, 60);
  }

  function getDayName(dateStr: string) {
    const d = new Date(dateStr + "T00:00:00");
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", { weekday: "long" });
  }

  const filteredExaminations = examinations.filter((exam) => {
    const selectedClass = classes.find((item) => item.id === exam.class_id);
    const className = selectedClass
      ? `${selectedClass.name} ${selectedClass.section || ""}`
      : "All Classes";
    const searchableText = [exam.name, className, exam.academic_year, exam.exam_date || ""]
      .join(" ")
      .toLowerCase();
    return searchableText.includes(searchTerm.trim().toLowerCase());
  });

  const selectedExam = examinations.find((e) => e.id === selectedExamId) || null;
  const selectedClassObj = classes.find((c) => c.id === selectedSheetClassId) || null;

  const activeClassSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (s.examination_id !== selectedExamId) return false;
      if (!selectedSheetClassId) return s.class_id === null;
      return s.class_id === selectedSheetClassId;
    });
  }, [schedules, selectedExamId, selectedSheetClassId]);

  const totalClassMarks = useMemo(
    () => activeClassSchedules.reduce((sum, s) => sum + (Number(s.total_marks) || 0), 0),
    [activeClassSchedules]
  );

  // Detect time-slot conflicts (same date & start time)
  const timeConflicts = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of activeClassSchedules) {
      const key = `${s.exam_date}__${(s.start_time || "").trim().toLowerCase()}`;
      const list = map.get(key) || [];
      list.push(s.subject_name);
      map.set(key, list);
    }
    const conflicts: string[] = [];
    map.forEach((subjects, key) => {
      if (subjects.length > 1) {
        const [dt, tm] = key.split("__");
        conflicts.push(`${dt} (${tm.toUpperCase()}): ${subjects.join(" & ")}`);
      }
    });
    return conflicts;
  }, [activeClassSchedules]);

  const displaySession =
    selectedExam?.academic_year || examinations[0]?.academic_year || "2026–2027";

  if (!authorized) {
    return (
      <div style={{ padding: 40, background: "#faf8f3", minHeight: "100vh", color: "#5c4d3c" }}>
        Verifying administrator access...
      </div>
    );
  }

  return (
    <div style={pageShell} className="zex-shell">
      <style>{`
        .zex-shell, .zex-shell * { box-sizing: border-box; }
        .zex-kpi-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-top: 18px;
        }
        @media (min-width: 768px) {
          .zex-kpi-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 14px;
          }
        }
        .zex-filter-bar {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          background: #faf6ed;
          border: 1px solid #eadec6;
          border-radius: 12px;
          padding: 14px;
          margin-bottom: 16px;
        }
        @media (min-width: 700px) {
          .zex-filter-bar {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            padding: 16px;
          }
        }
        .zex-paper-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          margin-bottom: 20px;
          padding-bottom: 18px;
          border-bottom: 1px dashed #e2d5bc;
        }
        @media (min-width: 640px) {
          .zex-paper-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (min-width: 1024px) {
          .zex-paper-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        }
        .zex-two-col {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 18px;
        }
        @media (min-width: 960px) {
          .zex-two-col {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
            gap: 22px;
          }
        }
        .zex-btn-group {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          width: 100%;
        }
        @media (min-width: 640px) {
          .zex-btn-group { width: auto; }
        }
        .zex-table-wrap {
          width: 100%;
          max-width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        @media print {
          @page { size: landscape; margin: 0; }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          .zamora-global-back-bar, .no-print { display: none !important; }
          .zex-shell, .zex-container, .zex-datesheet-section {
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
            min-height: 0 !important;
            height: auto !important;
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
          }
          #printable-datesheet {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 18px 22px !important;
            background: #ffffff !important;
            border: 2px solid #b68d40 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .zex-table-wrap { overflow: visible !important; }
          #printable-datesheet table { min-width: 0 !important; width: 100% !important; }
        }
      `}</style>

      <div style={containerStyle} className="zex-container">
        {/* Header */}
        <header style={headerCard} className="no-print">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <div style={eyebrowBadge}>
                <Sparkles size={13} /> {institutionName.toUpperCase()} EXAMINATION SUITE
              </div>
              <h1 style={titleStyle}>Examinations & Printable Date Sheets</h1>
              <p style={subtitleStyle}>
                Create exams, build separate class-wise date sheets, clone schedules across classes, and export Excel or Landscape PDFs.
              </p>
            </div>
            <div className="zex-btn-group">
              <Link href="/results" style={goldOutlineBtn}>
                Manage Exam Results
              </Link>
              <Link href="/" style={backBtn}>
                <ArrowLeft size={16} /> Admin Overview
              </Link>
            </div>
          </div>

          {userRole === "platform_owner" && institutions.length > 0 && (
            <div
              style={{
                marginTop: 16,
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid #e2cfa4",
                background: "#fbf6ea",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#7d5b1b",
                  letterSpacing: 0.6,
                }}
              >
                <Building2 size={15} /> VIEWING INSTITUTION CAMPUS
              </span>
              <select
                value={selectedInstitutionId}
                onChange={(e) => void handleInstitutionSwitch(e.target.value)}
                style={{ ...inputStyle, marginTop: 0, width: "auto", minWidth: 240, fontWeight: 700 }}
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                    {inst.code ? ` (${inst.code})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="zex-kpi-grid">
            <div style={kpiBox}>
              <span style={kpiLabel}>Total Examinations</span>
              <strong style={kpiValue}>{examinations.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Scheduled Papers</span>
              <strong style={kpiValue}>{schedules.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Active Classes</span>
              <strong style={kpiValue}>{classes.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Academic Session</span>
              <strong style={kpiValue}>{displaySession}</strong>
            </div>
          </div>
        </header>

        {notice && (
          <div
            className="no-print"
            role="status"
            style={{
              ...noticeBanner,
              background: notice.type === "ok" ? "#f4fbf7" : "#fff5f5",
              borderColor: notice.type === "ok" ? "#b7dec8" : "#f1c2c2",
              color: notice.type === "ok" ? "#1e5b3f" : "#992626",
            }}
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{notice.text}</span>
          </div>
        )}

        {/* SECTION 1: DATE SHEET BUILDER */}
        <section style={cardStyle} className="zex-datesheet-section">
          <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14, marginBottom: 18 }}>
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <h2 style={sectionHeading}>
                <Calendar size={20} color="#b68d40" style={{ flexShrink: 0 }} />
                <span>Separate Class Date Sheet & Excel / Landscape PDF</span>
              </h2>
              <p style={mutedText}>
                Choose an examination and class to manage papers, copy schedules to other classes, upload CSV updates, or print.
              </p>
            </div>

            <div className="zex-btn-group">
              <button type="button" onClick={handleDownloadExcelTemplate} style={excelBtn}>
                <Download size={16} /> Download Excel
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingExcel}
                style={goldOutlineBtn}
              >
                <Upload size={16} />
                {uploadingExcel ? "Uploading..." : "Choose File & Update"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleExcelFileUpload}
                style={{ display: "none" }}
              />
              <button type="button" onClick={handleDownloadExactPdf} style={pdfBtn}>
                <FileDown size={16} /> Landscape PDF
              </button>
              <button type="button" onClick={handlePrintExactDateSheet} style={goldPrimaryBtn}>
                <Printer size={16} /> Print Landscape
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="no-print zex-filter-bar">
            <label style={labelStyle}>
              1. Select Examination
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                style={inputStyle}
              >
                <option value="">-- Choose Examination --</option>
                {examinations.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name} ({exam.academic_year})
                  </option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              2. Select Separate Class / Section
              <select
                value={selectedSheetClassId}
                onChange={(e) => setSelectedSheetClassId(e.target.value)}
                style={inputStyle}
              >
                <option value="">All Classes (Combined Schedule)</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} {cls.section ? `- ${cls.section}` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Quick Utility Bar: Clone & Clear */}
          {selectedExamId && (
            <div
              className="no-print"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() => setShowCloneBar((v) => !v)}
                  disabled={activeClassSchedules.length === 0 || classes.length < 2}
                  style={goldSmallBtn}
                >
                  <Copy size={13} style={{ marginRight: 4, verticalAlign: "middle" }} />
                  Copy Date Sheet to Another Class
                </button>
                {activeClassSchedules.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearClassDateSheet()}
                    disabled={clearingSheet}
                    style={dangerSmallBtn}
                  >
                    <Trash2 size={13} style={{ marginRight: 4, verticalAlign: "middle" }} />
                    {clearingSheet ? "Clearing..." : "Clear Class Sheet"}
                  </button>
                )}
              </div>

              {showCloneBar && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <select
                    value={cloneTargetClassId}
                    onChange={(e) => setCloneTargetClassId(e.target.value)}
                    style={{ ...inputStyle, marginTop: 0, width: "auto", minWidth: 180, minHeight: 34, padding: "6px 10px" }}
                  >
                    <option value="">-- Target Class --</option>
                    {classes
                      .filter((c) => c.id !== selectedSheetClassId)
                      .map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name} {cls.section ? `- ${cls.section}` : ""}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleCloneDateSheet()}
                    disabled={cloning || !cloneTargetClassId}
                    style={{ ...goldPrimaryBtn, minHeight: 34, padding: "6px 12px" }}
                  >
                    {cloning ? "Copying..." : "Confirm Copy"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Time-Slot Conflict Warning */}
          {timeConflicts.length > 0 && (
            <div
              className="no-print"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "10px 14px",
                borderRadius: 10,
                background: "#fff9e6",
                border: "1px solid #f0d38a",
                color: "#7a5308",
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 14,
              }}
            >
              <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <strong>Schedule Conflict Detected:</strong> Multiple papers share the same date & start time —{" "}
                {timeConflicts.join(" | ")}
              </div>
            </div>
          )}

          {/* Add / Edit Single Subject Form */}
          <form onSubmit={handleSaveSchedule} className="no-print zex-paper-grid">
            <label style={labelStyle}>
              Subject Name
              <input
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Mathematics"
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Paper Date
              <input
                type="date"
                value={paperDate}
                onChange={(e) => setPaperDate(e.target.value)}
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Start Time
              <input
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                placeholder="09:00 AM"
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              End Time
              <input
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                placeholder="12:00 PM"
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Room / Hall
              <input
                value={roomNo}
                onChange={(e) => setRoomNo(e.target.value)}
                placeholder="Hall A"
                style={inputStyle}
              />
            </label>
            <label style={labelStyle}>
              Max Marks
              <input
                type="number"
                min="1"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                style={inputStyle}
              />
            </label>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
              <button type="submit" disabled={savingPaper} style={{ ...goldPrimaryBtn, flex: 1 }}>
                <Plus size={16} />
                {savingPaper ? "Saving..." : editingScheduleId ? "Update Paper" : "Add Paper"}
              </button>
              {editingScheduleId && (
                <button type="button" onClick={resetPaperForm} style={backBtn}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* PRINTABLE & PDF SHEET */}
          <div id="printable-datesheet" style={printableSheetBox}>
            <div style={sheetLetterhead}>
              <div style={{ fontSize: 10.5, letterSpacing: 2, color: "#9c752b", fontWeight: 700 }}>
                {institutionName.toUpperCase()} • OFFICIAL EXAMINATION SCHEDULE
              </div>
              <h3 style={{ margin: "6px 0 4px", fontSize: 20, color: "#2b2115", overflowWrap: "anywhere" }}>
                {selectedExam ? selectedExam.name.toUpperCase() : "EXAMINATION DATE SHEET"}
              </h3>
              <div style={{ display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap", fontSize: 13, color: "#5c4d3c", marginTop: 6 }}>
                <span>
                  <strong>Class:</strong>{" "}
                  {selectedClassObj
                    ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
                    : "All Classes"}
                </span>
                <span>
                  <strong>Academic Year:</strong> {selectedExam?.academic_year || displaySession}
                </span>
                <span>
                  <strong>Total Papers:</strong> {activeClassSchedules.length}
                </span>
                <span>
                  <strong>Total Marks:</strong> {totalClassMarks}
                </span>
              </div>
            </div>

            {activeClassSchedules.length === 0 ? (
              <div style={{ padding: "24px 12px", textAlign: "center", color: "#7c6b56" }}>
                <FileSpreadsheet size={28} color="#b68d40" style={{ marginBottom: 8 }} />
                <p style={{ margin: 0, fontWeight: 600 }}>No papers scheduled for this class yet.</p>
                <p style={{ margin: "4px 0 0", fontSize: 13 }}>
                  Add subjects above or click <strong>Download Excel</strong>, fill it in, and upload it with <strong>Choose File & Update</strong>.
                </p>
              </div>
            ) : (
              <div className="zex-table-wrap">
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f7f2e7" }}>
                      <th style={thStyle}>Date</th>
                      <th style={thStyle}>Day</th>
                      <th style={thStyle}>Subject</th>
                      <th style={thStyle}>Timing</th>
                      <th style={thStyle}>Room / Hall</th>
                      <th style={thStyle}>Max Marks</th>
                      <th style={thStyle} className="no-print">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeClassSchedules.map((item) => (
                      <tr key={item.id}>
                        <td style={tdStyle}>
                          <strong>{item.exam_date}</strong>
                        </td>
                        <td style={tdStyle}>{getDayName(item.exam_date)}</td>
                        <td style={tdStyle}>
                          <span style={subjectPill}>{item.subject_name}</span>
                        </td>
                        <td style={tdStyle}>
                          {item.start_time} – {item.end_time}
                        </td>
                        <td style={tdStyle}>{item.room_no || "Main Hall"}</td>
                        <td style={tdStyle}>{item.total_marks}</td>
                        <td style={tdStyle} className="no-print">
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => handleEditSchedule(item)}
                              style={iconActionBtn}
                              title="Edit paper"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSchedule(item)}
                              style={iconDeleteBtn}
                              title="Delete paper"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: "#faf6ed" }}>
                      <td colSpan={5} style={{ ...tdStyle, fontWeight: 700, borderBottom: "none" }}>
                        Summary: {activeClassSchedules.length} Paper(s) Scheduled
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 800, borderBottom: "none" }}>
                        {totalClassMarks}
                      </td>
                      <td className="no-print" style={{ borderBottom: "none" }} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            <div style={sheetFooter}>
              <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                <strong>Important Instructions:</strong> Students must arrive 15 minutes before the paper starts with their {institutionName} Admit Card.
              </div>
              <div style={{ textAlign: "right", minWidth: 160 }}>
                <div style={{ borderTop: "1px solid #8a7356", paddingTop: 4, marginTop: 22, fontSize: 12, fontWeight: 600 }}>
                  Controller of Examinations
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: CREATE / EDIT EXAMINATIONS */}
        <div className="no-print zex-two-col">
          <section style={cardStyle}>
            <h2 style={sectionHeading}>
              {editingId ? "Update Examination" : "Create New Examination"}
            </h2>
            <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
              <label style={labelStyle}>
                Examination Title
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. First Term Examination"
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Target Class (Optional)
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">All Classes / School-Wide</option>
                  {classes.map((schoolClass) => (
                    <option key={schoolClass.id} value={schoolClass.id}>
                      {schoolClass.name}
                      {schoolClass.section ? ` - ${schoolClass.section}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label style={labelStyle}>
                Commencement Date
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  style={inputStyle}
                />
              </label>

              <label style={labelStyle}>
                Academic Year
                <input
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  required
                  placeholder="2026-2027"
                  style={inputStyle}
                />
              </label>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                <button type="submit" disabled={saving || !selectedInstitutionId} style={goldPrimaryBtn}>
                  {saving ? "Saving..." : editingId ? "Update Examination" : "Save Examination"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setNotice(null);
                    }}
                    style={backBtn}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
              <h2 style={{ ...sectionHeading, margin: 0 }}>All Examinations</h2>
              <div style={{ position: "relative", width: "100%", maxWidth: 320 }}>
                <Search
                  size={15}
                  color="#8c7a64"
                  style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search exams..."
                  style={{ ...inputStyle, marginTop: 0, paddingLeft: 34 }}
                />
              </div>
            </div>

            {loading ? (
              <p style={mutedText}>Loading examinations...</p>
            ) : filteredExaminations.length === 0 ? (
              <p style={mutedText}>No examinations found.</p>
            ) : (
              <div className="zex-table-wrap">
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f7f2e7" }}>
                      <th style={thStyle}>Examination</th>
                      <th style={thStyle}>Class</th>
                      <th style={thStyle}>Start Date</th>
                      <th style={thStyle}>Session</th>
                      <th style={thStyle}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExaminations.map((exam) => {
                      const cls = classes.find((item) => item.id === exam.class_id);
                      return (
                        <tr key={exam.id}>
                          <td style={tdStyle}>
                            <strong>{exam.name}</strong>
                          </td>
                          <td style={tdStyle}>
                            {cls ? `${cls.name}${cls.section ? ` - ${cls.section}` : ""}` : "All Classes"}
                          </td>
                          <td style={tdStyle}>{exam.exam_date || "Not set"}</td>
                          <td style={tdStyle}>{exam.academic_year}</td>
                          <td style={tdStyle}>
                            <div style={{ display: "flex", gap: 6, flexWrap: "nowrap" }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedExamId(exam.id);
                                  if (exam.class_id) setSelectedSheetClassId(exam.class_id);
                                  window.scrollTo({ top: 180, behavior: "smooth" });
                                }}
                                style={goldSmallBtn}
                              >
                                Date Sheet
                              </button>
                              <Link
                                href={`/results?exam=${encodeURIComponent(exam.id)}`}
                                style={{ ...goldSmallBtn, textDecoration: "none" }}
                              >
                                Results
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleEdit(exam)}
                                style={iconActionBtn}
                                title="Edit"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(exam)}
                                disabled={deletingId === exam.id}
                                style={iconDeleteBtn}
                                title="Delete"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

// --- STYLES ---
const pageShell: React.CSSProperties = {
  minHeight: "100vh",
  width: "100%",
  maxWidth: "100vw",
  overflowX: "hidden",
  background: "linear-gradient(180deg, #faf8f3 0%, #f3ede0 100%)",
  color: "#2b2115",
  padding: "16px 12px 56px",
  fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

const containerStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 1220,
  minWidth: 0,
  margin: "0 auto",
  display: "grid",
  gap: 18,
};

const headerCard: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 16px",
  boxShadow: "0 10px 30px rgba(84, 63, 30, 0.06)",
};

const eyebrowBadge: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 11px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#8f6922",
  fontSize: 10.5,
  fontWeight: 700,
  letterSpacing: 0.9,
  marginBottom: 8,
  maxWidth: "100%",
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: "clamp(22px, 5.5vw, 28px)",
  fontWeight: 800,
  color: "#2b2115",
  lineHeight: 1.2,
  overflowWrap: "anywhere",
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: "#6d5c46",
  fontSize: 14,
  lineHeight: 1.5,
};

const kpiBox: React.CSSProperties = {
  minWidth: 0,
  background: "#faf6ed",
  border: "1px solid #eadec6",
  borderRadius: 12,
  padding: "12px 13px",
  display: "flex",
  flexDirection: "column",
  gap: 4,
};

const kpiLabel: React.CSSProperties = {
  fontSize: 11.5,
  color: "#7a6850",
  fontWeight: 600,
};

const kpiValue: React.CSSProperties = {
  fontSize: 20,
  color: "#2b2115",
  fontWeight: 800,
};

const cardStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 16px",
  boxShadow: "0 8px 24px rgba(84, 63, 30, 0.05)",
};

const sectionHeading: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 18,
  fontWeight: 700,
  color: "#2b2115",
  display: "flex",
  alignItems: "center",
  gap: 8,
  lineHeight: 1.25,
};

const mutedText: React.CSSProperties = {
  margin: 0,
  fontSize: 13.5,
  color: "#6d5c46",
  lineHeight: 1.45,
};

const printableSheetBox: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#ffffff",
  border: "1.5px solid #d9c59a",
  borderRadius: 14,
  padding: "18px 14px",
};

const sheetLetterhead: React.CSSProperties = {
  textAlign: "center",
  borderBottom: "2px solid #e6d7b8",
  paddingBottom: 14,
  marginBottom: 16,
};

const sheetFooter: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  flexWrap: "wrap",
  gap: 16,
  marginTop: 22,
  paddingTop: 14,
  borderTop: "1px solid #ede2cc",
  fontSize: 12.5,
  color: "#5c4d3c",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  minWidth: 0,
  fontSize: 12.5,
  fontWeight: 600,
  color: "#4a3b28",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  maxWidth: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  marginTop: 5,
  border: "1px solid #dccfb8",
  borderRadius: 10,
  background: "#ffffff",
  color: "#2b2115",
  fontSize: 14,
  minHeight: 42,
};

const goldPrimaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const pdfBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #8a3a2b",
  background: "#fdf2f0",
  color: "#7a2c1e",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  minHeight: 42,
};

const goldOutlineBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const excelBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #2b6e49",
  background: "#eef8f2",
  color: "#1f5939",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  minHeight: 42,
};

const backBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const goldSmallBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  padding: "6px 10px",
  borderRadius: 8,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
};

const dangerSmallBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  padding: "6px 10px",
  borderRadius: 8,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
};

const iconActionBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const iconDeleteBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const noticeBanner: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "13px 14px",
  borderRadius: 12,
  border: "1px solid",
  fontSize: 13.5,
  fontWeight: 600,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 560,
};

const thStyle: React.CSSProperties = {
  padding: "10px 10px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "10px 10px",
  fontSize: 13,
  color: "#2b2115",
  borderBottom: "1px solid #f0e8d8",
};

const subjectPill: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#735318",
  fontWeight: 700,
  fontSize: 12,
};
