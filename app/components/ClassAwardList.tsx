"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Download,
  FileDown,
  FileText,
  Printer,
  Trophy,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Examination = {
  id: string;
  name: string;
  academic_year?: string | null;
};

type StudentRow = {
  id: string;
  full_name: string | null;
  father_name?: string | null;
  guardian_name?: string | null;
  admission_no: string;
  roll_no?: string | null;
  class_id: string | null;
  department?: string | null;
};

type ExamResultRow = {
  id: string;
  examination_id: string;
  student_id: string;
  subject: string;
  total_marks: number;
  obtained_marks: number;
};

type ClassAwardListProps = {
  institutionId: string;
  institutionName?: string;
  initialClassId?: string;
  initialExamId?: string;
  onClose?: () => void;
};

type RankedStudent = {
  student: StudentRow;
  subjectScores: Record<string, { obtained: number; total: number }>;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  rank: number | null;
  hasMarks: boolean;
};

function letterGrade(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B";
  if (pct >= 60) return "C";
  if (pct >= 50) return "D";
  return "F";
}

function formatOrdinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export default function ClassAwardList({
  institutionId,
  institutionName = "ZAMORA",
  initialClassId = "",
  initialExamId = "",
  onClose,
}: ClassAwardListProps) {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [results, setResults] = useState<ExamResultRow[]>([]);

  const [awardMode, setAwardMode] = useState<"exam" | "general">("exam");
  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId);
  const [selectedExamId, setSelectedExamId] = useState<string>(initialExamId);
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialClassId) setSelectedClassId(initialClassId);
  }, [initialClassId]);

  useEffect(() => {
    if (initialExamId) setSelectedExamId(initialExamId);
  }, [initialExamId]);

  useEffect(() => {
    let active = true;

    async function fetchAwardData() {
      if (!supabase || !institutionId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorMsg(null);

      const [classRes, examRes, studentRes, resultRes] = await Promise.all([
        supabase
          .from("classes")
          .select("id, name, section")
          .eq("institution_id", institutionId)
          .order("name"),
        supabase
          .from("examinations")
          .select("id, name, academic_year")
          .eq("institution_id", institutionId)
          .order("created_at", { ascending: false }),
        supabase
          .from("students")
          .select("*")
          .eq("institution_id", institutionId)
          .order("full_name"),
        supabase
          .from("exam_results")
          .select("id, examination_id, student_id, subject, total_marks, obtained_marks")
          .eq("institution_id", institutionId),
      ]);

      if (!active) return;

      if (classRes.error || examRes.error || studentRes.error || resultRes.error) {
        setErrorMsg(
          classRes.error?.message ||
            examRes.error?.message ||
            studentRes.error?.message ||
            resultRes.error?.message ||
            "Failed to load class award list data."
        );
        setLoading(false);
        return;
      }

      const loadedClasses = (classRes.data || []) as SchoolClass[];
      const loadedExams = (examRes.data || []) as Examination[];
      const rawStudents = (studentRes.data || []) as Record<string, unknown>[];

      const normalizedStudents: StudentRow[] = rawStudents.map((r) => ({
        id: String(r.id ?? ""),
        full_name: r.full_name != null ? String(r.full_name) : null,
        father_name:
          r.father_name != null
            ? String(r.father_name)
            : r.guardian_name != null
            ? String(r.guardian_name)
            : null,
        guardian_name: r.guardian_name != null ? String(r.guardian_name) : null,
        admission_no: String(r.admission_no ?? ""),
        roll_no: r.roll_no != null ? String(r.roll_no) : null,
        class_id: r.class_id != null ? String(r.class_id) : null,
        department:
          r.department != null && String(r.department).trim()
            ? String(r.department).trim()
            : null,
      }));

      setClasses(loadedClasses);
      setExaminations(loadedExams);
      setStudents(normalizedStudents);
      setResults((resultRes.data || []) as ExamResultRow[]);

      setSelectedClassId((prev) =>
        prev && loadedClasses.some((c) => c.id === prev)
          ? prev
          : loadedClasses[0]?.id || ""
      );
      setSelectedExamId((prev) =>
        prev && loadedExams.some((e) => e.id === prev)
          ? prev
          : loadedExams[0]?.id || ""
      );

      setLoading(false);
    }

    void fetchAwardData();
    return () => {
      active = false;
    };
  }, [institutionId]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId]
  );

  const activeExam = useMemo(
    () => examinations.find((e) => e.id === selectedExamId) || null,
    [examinations, selectedExamId]
  );

  const availableDepartments = useMemo(() => {
    const deptSet = new Set<string>();
    students
      .filter((s) => !selectedClassId || s.class_id === selectedClassId)
      .forEach((s) => {
        if (s.department) deptSet.add(s.department);
      });
    return Array.from(deptSet).sort((a, b) => a.localeCompare(b));
  }, [students, selectedClassId]);

  useEffect(() => {
    if (selectedDepartment && !availableDepartments.includes(selectedDepartment)) {
      setSelectedDepartment("");
    }
  }, [availableDepartments, selectedDepartment]);

  const { subjects, rankedRows } = useMemo(() => {
    if (!selectedClassId) {
      return { subjects: [] as string[], rankedRows: [] as RankedStudent[] };
    }

    const classStudents = students.filter((s) => {
      if (s.class_id !== selectedClassId) return false;
      if (selectedDepartment && (s.department || "") !== selectedDepartment) {
        return false;
      }
      return true;
    });
    const classStudentIds = new Set(classStudents.map((s) => s.id));

    const relevantResults = results.filter((r) => {
      if (!classStudentIds.has(r.student_id)) return false;
      if (selectedExamId && r.examination_id !== selectedExamId) return false;
      return true;
    });

    const subjectSet = new Set<string>();
    relevantResults.forEach((r) => {
      if (r.subject?.trim()) subjectSet.add(r.subject.trim());
    });
    const subjectList = Array.from(subjectSet);

    const computed: RankedStudent[] = classStudents.map((st) => {
      const stResults = relevantResults.filter((r) => r.student_id === st.id);
      const subjectScores: Record<string, { obtained: number; total: number }> = {};

      let totalObtained = 0;
      let totalMax = 0;

      for (const r of stResults) {
        const subj = r.subject.trim();
        const obt = Number(r.obtained_marks) || 0;
        const max = Number(r.total_marks) || 0;
        subjectScores[subj] = { obtained: obt, total: max };
        totalObtained += obt;
        totalMax += max;
      }

      const hasMarks = stResults.length > 0 && totalMax > 0;
      const percentage = hasMarks ? (totalObtained / totalMax) * 100 : 0;

      return {
        student: st,
        subjectScores,
        totalObtained,
        totalMax,
        percentage,
        grade: hasMarks ? letterGrade(percentage) : "—",
        rank: null,
        hasMarks,
      };
    });

    if (awardMode === "general") {
      // General use: sort cleanly by Roll No
      computed.sort((a, b) =>
        (a.student.roll_no || "").localeCompare(b.student.roll_no || "", undefined, {
          numeric: true,
          sensitivity: "base",
        })
      );
    } else {
      // Exam-based: rank by total obtained marks, then percentage, then name
      computed.sort((a, b) => {
        if (a.hasMarks !== b.hasMarks) return a.hasMarks ? -1 : 1;
        if (b.totalObtained !== a.totalObtained) return b.totalObtained - a.totalObtained;
        if (b.percentage !== a.percentage) return b.percentage - a.percentage;
        return (a.student.full_name || "").localeCompare(b.student.full_name || "");
      });

      let currentRank = 1;
      for (let i = 0; i < computed.length; i++) {
        if (!computed[i].hasMarks) {
          computed[i].rank = null;
          continue;
        }
        if (
          i > 0 &&
          computed[i - 1].hasMarks &&
          computed[i].totalObtained === computed[i - 1].totalObtained
        ) {
          computed[i].rank = computed[i - 1].rank;
        } else {
          computed[i].rank = currentRank;
        }
        currentRank++;
      }
    }

    return { subjects: subjectList, rankedRows: computed };
  }, [students, results, selectedClassId, selectedExamId, selectedDepartment, awardMode]);

  function handleDownloadCsv() {
    const classTitle = activeClass
      ? `${activeClass.name}${activeClass.section ? `-${activeClass.section}` : ""}`
      : "Class";
    const deptSuffix = selectedDepartment ? `_${selectedDepartment}` : "";

    let csvContent = "";
    let filename = "";

    if (awardMode === "general") {
      const lines: string[] = [
        `"${institutionName.replace(/"/g, '""')}"`,
        `"AWARD LIST"`,
        `"CLASS: ${classTitle.replace(/"/g, '""')}${selectedDepartment ? ` (${selectedDepartment})` : ""}","Total Students: ${rankedRows.length}"`,
        `"Roll No","Student Name","Father Name","","","",""`,
        ...rankedRows.map((row) =>
          [
            `"${(row.student.roll_no || "").replace(/"/g, '""')}"`,
            `"${(row.student.full_name || "").replace(/"/g, '""')}"`,
            `"${(row.student.father_name || row.student.guardian_name || "").replace(/"/g, '""')}"`,
            '""',
            '""',
            '""',
            '""',
          ].join(",")
        ),
      ];
      csvContent = "\uFEFF" + lines.join("\n");
      filename = `${institutionName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_${classTitle}${deptSuffix}_General_Award_List.csv`;
    } else {
      const examTitle = activeExam ? activeExam.name : "All_Exams";
      const headers = [
        "Position",
        "Adm_No",
        "Roll_No",
        "Student_Name",
        "Father_Name",
        "Department",
        ...subjects,
        "Obtained_Marks",
        "Total_Marks",
        "Percentage",
        "Grade",
      ];

      const csvRows = rankedRows.map((row) => [
        `"${row.rank ? formatOrdinal(row.rank) : "—"}"`,
        `"${(row.student.admission_no || "").replace(/"/g, '""')}"`,
        `"${(row.student.roll_no || "").replace(/"/g, '""')}"`,
        `"${(row.student.full_name || "Unnamed").replace(/"/g, '""')}"`,
        `"${(row.student.father_name || row.student.guardian_name || "—").replace(/"/g, '""')}"`,
        `"${(row.student.department || "—").replace(/"/g, '""')}"`,
        ...subjects.map((subj) =>
          row.subjectScores[subj] ? String(row.subjectScores[subj].obtained) : "—"
        ),
        String(row.totalObtained),
        String(row.totalMax),
        row.hasMarks ? `${row.percentage.toFixed(1)}%` : "—",
        `"${row.grade}"`,
      ]);

      csvContent =
        "\uFEFF" + [headers.join(","), ...csvRows.map((r) => r.join(","))].join("\n");
      filename = `${institutionName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_${classTitle}${deptSuffix}_${examTitle}_Exam_Award_List.csv`;
    }

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleDownloadGeneralPortraitPdf() {
    const classTitle = activeClass
      ? `${activeClass.name}${activeClass.section ? ` (${activeClass.section})` : ""}`
      : "Selected Class";
    const deptLabel = selectedDepartment ? `   |   Department: ${selectedDepartment}` : "";
    const cleanFilename = `${institutionName}_${classTitle}${selectedDepartment ? `_${selectedDepartment}` : ""}_General_Award_List`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const ROWS_PER_PAGE = 29;
    const width = 1190; // A4 Portrait 2x resolution
    const height = 1684;
    const marginX = 48;
    const tableW = width - marginX * 2;
    const rowHeight = 43;
    const tableTop = 232;
    const tableHeaderHeight = 52;
    const totalPages = Math.max(1, Math.ceil(rankedRows.length / ROWS_PER_PAGE));

    const colWidths = [
      Math.round(tableW * 0.11), // Roll No
      Math.round(tableW * 0.27), // Student Name
      Math.round(tableW * 0.24), // Father Name
      Math.round(tableW * 0.095), // Blank 1
      Math.round(tableW * 0.095), // Blank 2
      Math.round(tableW * 0.095), // Blank 3
      tableW -
        (Math.round(tableW * 0.11) +
          Math.round(tableW * 0.27) +
          Math.round(tableW * 0.24) +
          Math.round(tableW * 0.095) * 3), // Blank 4
    ];
    const colXs: number[] = [];
    let rx = marginX;
    for (const cw of colWidths) {
      colXs.push(rx);
      rx += cw;
    }

    const canvases: HTMLCanvasElement[] = [];

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const slice = rankedRows.slice(
        pageIdx * ROWS_PER_PAGE,
        (pageIdx + 1) * ROWS_PER_PAGE
      );
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "#b68d40";
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, width - 28, height - 28);

      ctx.textAlign = "center";
      ctx.fillStyle = "#2b2115";
      ctx.font = "900 38px Georgia, 'Times New Roman', serif";
      ctx.fillText(institutionName.toUpperCase(), width / 2, 82);

      const badgeW = 240;
      const badgeH = 38;
      ctx.fillStyle = "#2b2115";
      ctx.fillRect(width / 2 - badgeW / 2, 102, badgeW, badgeH);
      ctx.strokeStyle = "#b68d40";
      ctx.lineWidth = 2;
      ctx.strokeRect(width / 2 - badgeW / 2, 102, badgeW, badgeH);
      ctx.fillStyle = "#f4dfad";
      ctx.font = "800 19px system-ui, -apple-system, sans-serif";
      ctx.fillText("AWARD LIST", width / 2, 128);

      ctx.fillStyle = "#7d5b1b";
      ctx.font = "800 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(`CLASS: ${classTitle.toUpperCase()}${deptLabel}`, width / 2, 172);

      ctx.fillStyle = "#5c4d3c";
      ctx.font = "600 15px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Total Students: ${rankedRows.length}   |   Date: _________________`,
        width / 2,
        202
      );

      // Table Header
      ctx.fillStyle = "#f7f2e7";
      ctx.fillRect(marginX, tableTop, tableW, tableHeaderHeight);
      ctx.strokeStyle = "#b68d40";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(marginX, tableTop, tableW, tableHeaderHeight);

      const headers = ["Roll No", "Student Name", "Father Name", "", "", "", ""];
      ctx.fillStyle = "#2b2115";
      ctx.font = "800 15px system-ui, -apple-system, sans-serif";
      for (let c = 0; c < headers.length; c++) {
        if (c > 0) {
          ctx.beginPath();
          ctx.moveTo(colXs[c], tableTop);
          ctx.lineTo(colXs[c], tableTop + tableHeaderHeight);
          ctx.stroke();
        }
        if (headers[c]) {
          ctx.textAlign = c === 0 ? "center" : "left";
          ctx.fillText(
            headers[c],
            c === 0 ? colXs[c] + colWidths[c] / 2 : colXs[c] + 10,
            tableTop + 32
          );
        }
      }

      // Rows
      let y = tableTop + tableHeaderHeight;
      slice.forEach((row, rIdx) => {
        if (rIdx % 2 === 1) {
          ctx.fillStyle = "#fcfaf5";
          ctx.fillRect(marginX, y, tableW, rowHeight);
        }
        ctx.strokeStyle = "#d9ccb4";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(marginX, y, tableW, rowHeight);
        for (let c = 1; c < colXs.length; c++) {
          ctx.beginPath();
          ctx.moveTo(colXs[c], y);
          ctx.lineTo(colXs[c], y + rowHeight);
          ctx.stroke();
        }

        ctx.fillStyle = "#7d5b1b";
        ctx.textAlign = "center";
        ctx.font = "800 15px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          (row.student.roll_no || "").slice(0, 12),
          colXs[0] + colWidths[0] / 2,
          y + 27
        );

        ctx.fillStyle = "#2b2115";
        ctx.textAlign = "left";
        ctx.font = "700 14.5px system-ui, -apple-system, sans-serif";
        ctx.fillText((row.student.full_name || "Unnamed").slice(0, 26), colXs[1] + 10, y + 27);

        ctx.fillStyle = "#4a3b28";
        ctx.font = "500 14px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          (row.student.father_name || row.student.guardian_name || "").slice(0, 23),
          colXs[2] + 10,
          y + 27
        );
        y += rowHeight;
      });

      const footerY = height - 86;
      ctx.strokeStyle = "#e6d7b8";
      ctx.beginPath();
      ctx.moveTo(marginX, footerY);
      ctx.lineTo(width - marginX, footerY);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#5c4d3c";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("Class Teacher Signature: ______________________", marginX, footerY + 34);
      ctx.textAlign = "right";
      ctx.fillText(
        `Page ${pageIdx + 1} of ${totalPages}  •  ${classTitle}`,
        width - marginX,
        footerY + 34
      );

      canvases.push(canvas);
    }

    // Export multi-page A4 Portrait PDF
    const encoder = new TextEncoder();
    const parts: Uint8Array[] = [];
    const offsets: number[] = [];
    let pos = 0;
    const pushBytes = (b: Uint8Array) => {
      parts.push(b);
      pos += b.length;
    };
    const pushText = (s: string) => pushBytes(encoder.encode(s));
    const startObj = (n: number) => {
      offsets[n] = pos;
      pushText(`${n} 0 obj\n`);
    };

    const pdfW = 595;
    const pdfH = 842;
    pushText("%PDF-1.4\n");
    const kidsRefs = canvases.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
    startObj(1);
    pushText(`<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
    startObj(2);
    pushText(`<< /Type /Pages /Kids [${kidsRefs}] /Count ${canvases.length} >>\nendobj\n`);

    canvases.forEach((canvas, i) => {
      const pObj = 3 + i * 3;
      const iObj = pObj + 1;
      const cObj = pObj + 2;
      const base64 = canvas.toDataURL("image/jpeg", 0.92).split(",")[1];
      const bin = atob(base64);
      const imgBytes = new Uint8Array(bin.length);
      for (let j = 0; j < bin.length; j++) imgBytes[j] = bin.charCodeAt(j);

      startObj(pObj);
      pushText(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfW} ${pdfH}] /Resources << /XObject << /Im${i} ${iObj} 0 R >> >> /Contents ${cObj} 0 R >>\nendobj\n`
      );
      startObj(iObj);
      pushText(
        `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
      );
      pushBytes(imgBytes);
      pushText("\nendstream\nendobj\n");
      const stream = `q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n/Im${i} Do\nQ\n`;
      startObj(cObj);
      pushText(`<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);
    });

    const totalObjs = 2 + canvases.length * 3 + 1;
    const xrefStart = pos;
    const pad = (n: number) => String(n).padStart(10, "0");
    pushText(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
    for (let i = 1; i < totalObjs; i++) pushText(`${pad(offsets[i] || 0)} 00000 n \n`);
    pushText(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

    const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
    const pdfBytes = new Uint8Array(totalLen);
    let offset = 0;
    for (const p of parts) {
      pdfBytes.set(p, offset);
      offset += p.length;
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
  }

  function handleDownloadLandscapeAwardPdf() {
    if (awardMode === "general") {
      handleDownloadGeneralPortraitPdf();
      return;
    }

    const classTitle = activeClass
      ? `${activeClass.name}${activeClass.section ? ` (${activeClass.section})` : ""}`
      : "Selected Class";
    const deptLabel = selectedDepartment ? `   |   Department: ${selectedDepartment}` : "";
    const examTitle = activeExam
      ? `${activeExam.name.toUpperCase()} — CLASS AWARD LIST`
      : "OFFICIAL CLASS AWARD LIST";
    const cleanFilename = `${institutionName}_${classTitle}${selectedDepartment ? `_${selectedDepartment}` : ""}_Exam_Award_List`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const rowHeight = 34;
    const headerBlockHeight = 148;
    const tableHeaderHeight = 34;
    const bodyRowsCount = Math.max(rankedRows.length, 1);
    const footerBlockHeight = 76;
    const contentHeight =
      headerBlockHeight + tableHeaderHeight + bodyRowsCount * rowHeight + footerBlockHeight;
    const width = Math.max(1340, 860 + subjects.length * 85, Math.round(contentHeight * 1.44));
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
      `${institutionName.toUpperCase()}  •  OFFICIAL MERIT & CLASS AWARD LIST`,
      width / 2,
      34
    );

    ctx.fillStyle = "#2b2115";
    ctx.font = "800 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(examTitle, width / 2, 64);

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 13.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Class: ${classTitle}${deptLabel}   |   Session: ${activeExam?.academic_year || "2026-2027"}   |   Total Students: ${rankedRows.length}`,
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

    const fixedLeftWidth = 535;
    const fixedRightWidth = 250;
    const subjectAreaWidth = Math.max(innerWidth - fixedLeftWidth - fixedRightWidth, 120);
    const subjStep = subjects.length > 0 ? subjectAreaWidth / subjects.length : 0;

    ctx.textAlign = "left";
    ctx.fillStyle = "#5c4d3c";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.fillText("Pos", 44, tableTop + 21);
    ctx.fillText("Adm / Roll", 92, tableTop + 21);
    ctx.fillText("Student Name", 180, tableTop + 21);
    ctx.fillText("Father Name", 315, tableTop + 21);
    ctx.fillText("Department", 445, tableTop + 21);

    subjects.forEach((subj, idx) => {
      const x = 32 + fixedLeftWidth + idx * subjStep;
      const shortLabel = subj.length > 10 ? `${subj.slice(0, 9)}.` : subj;
      ctx.fillText(shortLabel, x, tableTop + 21);
    });

    const rightStart = width - 32 - fixedRightWidth;
    ctx.fillText("Obt / Total", rightStart, tableTop + 21);
    ctx.fillText("% Age", rightStart + 105, tableTop + 21);
    ctx.fillText("Grade", rightStart + 185, tableTop + 21);

    let y = tableTop + tableHeaderHeight;
    if (rankedRows.length === 0) {
      ctx.fillStyle = "#7c6b56";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("No students enrolled matching this filter.", 44, y + 22);
      y += rowHeight;
    } else {
      rankedRows.forEach((row) => {
        ctx.strokeStyle = "#f0e8d8";
        ctx.beginPath();
        ctx.moveTo(32, y + rowHeight);
        ctx.lineTo(width - 32, y + rowHeight);
        ctx.stroke();

        ctx.fillStyle = row.rank && row.rank <= 3 ? "#8f6922" : "#4a3b28";
        ctx.font = "800 12.5px system-ui, -apple-system, sans-serif";
        ctx.fillText(row.rank ? formatOrdinal(row.rank) : "—", 44, y + 22);

        ctx.fillStyle = "#5c4d3c";
        ctx.font = "600 11.5px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          row.student.roll_no ? `#${row.student.roll_no}` : row.student.admission_no || "—",
          92,
          y + 22
        );

        ctx.fillStyle = "#2b2115";
        ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
        ctx.fillText((row.student.full_name || "Unnamed").slice(0, 19), 180, y + 22);

        ctx.fillStyle = "#4a3b28";
        ctx.font = "500 12px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          (row.student.father_name || row.student.guardian_name || "—").slice(0, 17),
          315,
          y + 22
        );

        ctx.fillStyle = "#2c5282";
        ctx.font = "600 11.5px system-ui, -apple-system, sans-serif";
        ctx.fillText((row.student.department || "—").slice(0, 14), 445, y + 22);

        subjects.forEach((subj, idx) => {
          const x = 32 + fixedLeftWidth + idx * subjStep;
          const sc = row.subjectScores[subj];
          ctx.fillStyle = "#4a3b28";
          ctx.font = "500 12px system-ui, -apple-system, sans-serif";
          ctx.fillText(sc ? String(sc.obtained) : "—", x, y + 22);
        });

        ctx.fillStyle = "#2b2115";
        ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          row.hasMarks ? `${row.totalObtained} / ${row.totalMax}` : "—",
          rightStart,
          y + 22
        );

        ctx.fillStyle = row.percentage >= 50 ? "#1e5b3f" : "#9e2626";
        ctx.fillText(
          row.hasMarks ? `${row.percentage.toFixed(1)}%` : "—",
          rightStart + 105,
          y + 22
        );
        ctx.fillText(row.grade, rightStart + 185, y + 22);

        y += rowHeight;
      });
    }

    const footerY = y + 18;
    ctx.strokeStyle = "#ede2cc";
    ctx.beginPath();
    ctx.moveTo(32, footerY);
    ctx.lineTo(width - 32, footerY);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Official ${institutionName} Award List • Generated ${new Date().toLocaleDateString("en-GB")}`,
      32,
      footerY + 24
    );

    ctx.strokeStyle = "#8a7356";
    ctx.beginPath();
    ctx.moveTo(width - 220, footerY + 34);
    ctx.lineTo(width - 32, footerY + 34);
    ctx.stroke();

    ctx.textAlign = "right";
    ctx.fillText("Principal / Controller of Examinations", width - 32, footerY + 49);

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
  }

  return (
    <section style={awardCardStyle}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <div style={eyebrowStyle}>
            <Trophy size={13} />{" "}
            {awardMode === "exam"
              ? "EXAM-BASED MERIT & AWARD LIST"
              : "GENERAL USE AWARD LIST (BLANK COLUMNS)"}
          </div>
          <h2 style={headingStyle}>
            {activeClass
              ? `${activeClass.name}${activeClass.section ? ` (${activeClass.section})` : ""}${selectedDepartment ? ` · ${selectedDepartment}` : ""} — ${awardMode === "exam" ? "Exam Award List" : "General Award List"}`
              : "Select a Class to View Award List"}
          </h2>
          <p style={subStyle}>
            {awardMode === "exam"
              ? "Automatically ranks students by total obtained marks, subject scores, percentage, and position."
              : "Clean printable Roll No, Student Name, Father Name + 4 empty columns (no headings or dots) for general use."}
          </p>
        </div>

        <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={rankedRows.length === 0}
            style={excelBtn}
          >
            <Download size={15} /> Export CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadLandscapeAwardPdf}
            disabled={rankedRows.length === 0}
            style={pdfBtn}
          >
            <FileDown size={15} />{" "}
            {awardMode === "exam" ? "Exam Award PDF" : "General Award PDF"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={rankedRows.length === 0}
            style={goldOutlineBtn}
          >
            <Printer size={15} /> Print
          </button>
          {onClose && (
            <button type="button" onClick={onClose} style={closeBtn}>
              <X size={15} /> Close
            </button>
          )}
        </div>
      </div>

      {/* MODE SWITCHER: EXAM-BASED vs GENERAL USE */}
      <div className="no-print" style={modeBarStyle}>
        <button
          type="button"
          onClick={() => setAwardMode("exam")}
          style={awardMode === "exam" ? modeBtnActiveExam : modeBtnInactive}
        >
          <Trophy size={15} /> Exam-Based Award List
        </button>
        <button
          type="button"
          onClick={() => setAwardMode("general")}
          style={awardMode === "general" ? modeBtnActiveGeneral : modeBtnInactive}
        >
          <FileText size={15} /> General Use (4 Blank Columns)
        </button>
      </div>

      {/* CLASS, DEPARTMENT & EXAMINATION SELECTORS */}
      <div className="no-print" style={selectorBarStyle}>
        <label style={labelStyle}>
          Select Class *
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            style={inputStyle}
          >
            <option value="">-- Choose a Class --</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name} {cls.section ? `- ${cls.section}` : ""}
              </option>
            ))}
          </select>
        </label>

        <label style={labelStyle}>
          Filter by Department
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            style={inputStyle}
          >
            <option value="">All Departments</option>
            {availableDepartments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </label>

        {awardMode === "exam" && (
          <label style={labelStyle}>
            Examination Term
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              style={inputStyle}
            >
              <option value="">All Examinations Combined</option>
              {examinations.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.name} {exam.academic_year ? `(${exam.academic_year})` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {errorMsg && (
        <div
          style={{
            padding: "12px",
            borderRadius: 10,
            background: "#fff4f4",
            color: "#9e2626",
            fontSize: 13,
          }}
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <p style={subStyle}>Loading class award list...</p>
      ) : !selectedClassId ? (
        <div style={{ padding: "24px", textAlign: "center", color: "#7a6850" }}>
          <Award size={28} color="#b68d40" style={{ marginBottom: 6 }} />
          <p style={{ margin: 0, fontWeight: 600 }}>
            Please select a class above to display its award list.
          </p>
        </div>
      ) : rankedRows.length === 0 ? (
        <div style={{ padding: "24px", textAlign: "center", color: "#7a6850" }}>
          <p style={{ margin: 0, fontWeight: 600 }}>
            No students found matching the selected filters.
          </p>
        </div>
      ) : awardMode === "general" ? (
        /* GENERAL USE TABLE: Roll No | Student Name | Father Name | 4 Empty Columns */
        <div
          style={{
            width: "100%",
            overflowX: "auto",
            border: "1px solid #eadec6",
            borderRadius: 12,
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
            <thead>
              <tr style={{ background: "#f7f2e7" }}>
                <th style={{ ...thStyle, width: "11%", textAlign: "center" }}>Roll No</th>
                <th style={{ ...thStyle, width: "27%" }}>Student Name</th>
                <th style={{ ...thStyle, width: "24%" }}>Father Name</th>
                <th style={{ ...thStyle, width: "9.5%", borderLeft: "1px solid #e4d7be" }} />
                <th style={{ ...thStyle, width: "9.5%", borderLeft: "1px solid #e4d7be" }} />
                <th style={{ ...thStyle, width: "9.5%", borderLeft: "1px solid #e4d7be" }} />
                <th style={{ ...thStyle, width: "9.5%", borderLeft: "1px solid #e4d7be" }} />
              </tr>
            </thead>
            <tbody>
              {rankedRows.map((row) => (
                <tr key={row.student.id} style={{ background: "#ffffff" }}>
                  <td style={{ ...tdStyle, textAlign: "center", fontWeight: 800, color: "#7d5b1b" }}>
                    {row.student.roll_no || ""}
                  </td>
                  <td style={{ ...tdStyle, fontWeight: 700 }}>
                    {row.student.full_name || "Unnamed Student"}
                  </td>
                  <td style={tdStyle}>
                    {row.student.father_name || row.student.guardian_name || ""}
                  </td>
                  <td style={{ ...tdStyle, borderLeft: "1px solid #f0e8d8" }} />
                  <td style={{ ...tdStyle, borderLeft: "1px solid #f0e8d8" }} />
                  <td style={{ ...tdStyle, borderLeft: "1px solid #f0e8d8" }} />
                  <td style={{ ...tdStyle, borderLeft: "1px solid #f0e8d8" }} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* EXAM-BASED TABLE */
        <div
          style={{
            width: "100%",
            overflowX: "auto",
            border: "1px solid #eadec6",
            borderRadius: 12,
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 780 }}>
            <thead>
              <tr style={{ background: "#f7f2e7" }}>
                <th style={thStyle}>Position</th>
                <th style={thStyle}>Adm / Roll</th>
                <th style={thStyle}>Student Name</th>
                <th style={thStyle}>Father Name</th>
                <th style={thStyle}>Department</th>
                {subjects.map((subj) => (
                  <th key={subj} style={thStyle}>
                    {subj}
                  </th>
                ))}
                <th style={thStyle}>Obtained / Total</th>
                <th style={thStyle}>Percentage</th>
                <th style={thStyle}>Grade</th>
              </tr>
            </thead>
            <tbody>
              {rankedRows.map((row) => {
                const isTop3 = row.rank !== null && row.rank <= 3;
                return (
                  <tr
                    key={row.student.id}
                    style={{
                      background:
                        row.rank === 1
                          ? "#fff9ea"
                          : row.rank === 2 || row.rank === 3
                          ? "#fdfbf5"
                          : "#ffffff",
                    }}
                  >
                    <td style={tdStyle}>
                      {row.rank ? (
                        <span
                          style={{
                            ...rankBadge,
                            ...(row.rank === 1
                              ? rank1Style
                              : isTop3
                              ? rankTopStyle
                              : rankNormalStyle),
                          }}
                        >
                          {formatOrdinal(row.rank)}
                        </span>
                      ) : (
                        <span style={{ color: "#8c7a64" }}>—</span>
                      )}
                    </td>
                    <td style={tdStyle}>
                      <strong>{row.student.admission_no}</strong>
                      {row.student.roll_no && (
                        <div style={{ fontSize: 11.5, color: "#7a6850" }}>
                          Roll #{row.student.roll_no}
                        </div>
                      )}
                    </td>
                    <td style={tdStyle}>
                      <strong>{row.student.full_name || "Unnamed Student"}</strong>
                    </td>
                    <td style={tdStyle}>
                      {row.student.father_name || row.student.guardian_name || "—"}
                    </td>
                    <td style={tdStyle}>
                      {row.student.department ? (
                        <span style={deptPill}>{row.student.department}</span>
                      ) : (
                        <span style={{ color: "#a0907a" }}>—</span>
                      )}
                    </td>
                    {subjects.map((subj) => {
                      const sc = row.subjectScores[subj];
                      return (
                        <td key={subj} style={tdStyle}>
                          {sc ? (
                            <span>
                              <strong>{sc.obtained}</strong>
                              <span style={{ color: "#8c7a64", fontSize: 11.5 }}>
                                /{sc.total}
                              </span>
                            </span>
                          ) : (
                            <span style={{ color: "#a0907a" }}>—</span>
                          )}
                        </td>
                      );
                    })}
                    <td style={tdStyle}>
                      {row.hasMarks ? (
                        <strong>
                          {row.totalObtained} / {row.totalMax}
                        </strong>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td style={tdStyle}>
                      {row.hasMarks ? (
                        <strong
                          style={{
                            color: row.percentage >= 50 ? "#1e5b3f" : "#9e2626",
                          }}
                        >
                          {row.percentage.toFixed(1)}%
                        </strong>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td style={tdStyle}>
                      <span style={gradePill}>{row.grade}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const awardCardStyle: React.CSSProperties = {
  width: "100%",
  background: "#fffdf9",
  border: "2px solid #d4b46a",
  borderRadius: 18,
  padding: "20px 16px",
  boxShadow: "0 12px 32px rgba(84, 63, 30, 0.08)",
};

const eyebrowStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "4px 10px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#8f6922",
  fontSize: 10.5,
  fontWeight: 800,
  letterSpacing: 0.8,
  marginBottom: 6,
};

const headingStyle: React.CSSProperties = {
  margin: "0 0 4px",
  fontSize: 19,
  fontWeight: 800,
  color: "#2b2115",
};

const subStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 13,
  color: "#6d5c46",
};

const modeBarStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  marginBottom: 12,
};

const modeBtnActiveExam: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "9px 14px",
  borderRadius: 10,
  border: "1.5px solid #1e3a63",
  background: "#1e3a63",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
};

const modeBtnActiveGeneral: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "9px 14px",
  borderRadius: 10,
  border: "1.5px solid #8f6922",
  background: "#2b2115",
  color: "#f4dfad",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
};

const modeBtnInactive: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  padding: "9px 14px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#5c4d3c",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
};

const selectorBarStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 12,
  background: "#faf6ed",
  border: "1px solid #eadec6",
  borderRadius: 12,
  padding: "12px 14px",
  marginBottom: 14,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  fontWeight: 700,
  color: "#4a3b28",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "8px 11px",
  marginTop: 5,
  border: "1px solid #dccfb8",
  borderRadius: 10,
  background: "#ffffff",
  color: "#2b2115",
  fontSize: 13.5,
  minHeight: 38,
};

const thStyle: React.CSSProperties = {
  padding: "10px 9px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "10px 9px",
  fontSize: 13,
  color: "#2b2115",
  borderBottom: "1px solid #f0e8d8",
  whiteSpace: "nowrap",
};

const rankBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 10px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 800,
};

const rank1Style: React.CSSProperties = {
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
};

const rankTopStyle: React.CSSProperties = {
  background: "#f7f0df",
  border: "1px solid #d4b46a",
  color: "#7d5b1b",
};

const rankNormalStyle: React.CSSProperties = {
  background: "#f5f1e8",
  color: "#5c4d3c",
};

const deptPill: React.CSSProperties = {
  display: "inline-block",
  padding: "2px 8px",
  borderRadius: 999,
  background: "#eef4ff",
  border: "1px solid #c7d9fc",
  color: "#2c5282",
  fontWeight: 700,
  fontSize: 11.5,
};

const gradePill: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 9px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#735318",
  fontWeight: 700,
  fontSize: 12,
};

const excelBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 12px",
  borderRadius: 10,
  border: "1px solid #2b6e49",
  background: "#eef8f2",
  color: "#1f5939",
  fontWeight: 700,
  fontSize: 12.5,
  cursor: "pointer",
};

const pdfBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 12px",
  borderRadius: 10,
  border: "1px solid #8a3a2b",
  background: "#fdf2f0",
  color: "#7a2c1e",
  fontWeight: 700,
  fontSize: 12.5,
  cursor: "pointer",
};

const goldOutlineBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 12px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 12.5,
  cursor: "pointer",
};

const closeBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 12px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  fontWeight: 600,
  fontSize: 12.5,
  cursor: "pointer",
};
