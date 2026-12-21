"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Printer,
  Receipt,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

export type MasterStudentProfile = {
  id: string;
  profile_id?: string | null;
  admission_no: string;
  full_name: string | null;
  father_name: string | null;
  guardian_name?: string | null;
  date_of_birth?: string | null;
  admission_date?: string | null;
  gender?: string | null;
  class_id: string | null;
  class_name?: string;
  roll_no?: string | null;
  phone?: string | null;
  guardian_phone?: string | null;
  email?: string | null;
  username?: string | null;
  portal_password?: string | null;
  cnic_bform?: string | null;
  blood_group?: string | null;
  address?: string | null;
  status: string;
};

type FeeRecordRow = {
  id: string;
  student_id: string;
  institution_id: string;
  amount: number;
  due_date: string | null;
  paid_at: string | null;
  status: string;
  receipt_no: string | null;
  created_at?: string | null;
};

type FeeBalanceBreakdown = {
  original_fee: number;
  total_fines: number;
  total_discounts: number;
  total_payments: number;
  total_due: number;
  balance: number;
};

type FeePaymentRow = {
  id: string;
  fee_record_id: string;
  student_id: string;
  amount: number;
  payment_method: string;
  receipt_no: string;
  payment_date: string;
};

type ExamResultSummary = {
  id: string;
  exam_name: string;
  subject_name: string;
  marks_obtained: number;
  total_marks: number;
};

type Props = {
  student: MasterStudentProfile;
  institutionId: string;
  institutionName: string;
  onClose: () => void;
};

const money = (val: number) =>
  `Rs. ${Number(val || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  })}`;

const formatDate = (val: string | null | undefined) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function StudentMasterRecordModal({
  student,
  institutionId,
  institutionName,
  onClose,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [feeRecords, setFeeRecords] = useState<FeeRecordRow[]>([]);
  const [balances, setBalances] = useState<Record<string, FeeBalanceBreakdown>>({});
  const [payments, setPayments] = useState<FeePaymentRow[]>([]);
  const [attendanceStats, setAttendanceStats] = useState({
    totalDays: 0,
    presentDays: 0,
    absentDays: 0,
    percentage: 0,
  });
  const [examResults, setExamResults] = useState<ExamResultSummary[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<FeePaymentRow | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchCompleteDossier() {
      if (!supabase) {
        setLoading(false);
        return;
      }

      setLoading(true);

      const [feesRes, paymentsRes, attendanceRes, resultsRes] = await Promise.all([
        supabase
          .from("fee_records")
          .select("id, student_id, institution_id, amount, due_date, paid_at, status, receipt_no, created_at")
          .eq("institution_id", institutionId)
          .eq("student_id", student.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("fee_payments")
          .select("id, fee_record_id, student_id, amount, payment_method, receipt_no, payment_date")
          .eq("institution_id", institutionId)
          .eq("student_id", student.id)
          .order("payment_date", { ascending: false }),
        supabase
          .from("attendance")
          .select("status")
          .eq("institution_id", institutionId)
          .eq("student_id", student.id),
        supabase
          .from("exam_results")
          .select("id, marks_obtained, total_marks, exam_id, subject_id, exams(name), subjects(name)")
          .eq("institution_id", institutionId)
          .eq("student_id", student.id)
          .limit(12),
      ]);

      if (!active) return;

      const loadedFees = (feesRes.data ?? []) as FeeRecordRow[];
      const loadedPayments = (paymentsRes.data ?? []) as FeePaymentRow[];

      const balanceMap: Record<string, FeeBalanceBreakdown> = {};
      await Promise.all(
        loadedFees.map(async (rec) => {
          if (!supabase) return;
          const { data, error } = await supabase.rpc("get_fee_balance", {
            p_fee_record_id: rec.id,
          });
          if (!error && data) {
            const raw = Array.isArray(data) ? data[0] : data;
            if (raw) {
              balanceMap[rec.id] = {
                original_fee: Number(raw.original_fee ?? rec.amount ?? 0),
                total_fines: Number(raw.total_fines ?? 0),
                total_discounts: Number(raw.total_discounts ?? 0),
                total_payments: Number(raw.total_payments ?? 0),
                total_due: Number(raw.total_due ?? rec.amount ?? 0),
                balance: Number(raw.balance ?? 0),
              };
              return;
            }
          }
          // Fallback calculation from payments if RPC unavailable
          const paidForThis = loadedPayments
            .filter((p) => p.fee_record_id === rec.id)
            .reduce((s, p) => s + Number(p.amount || 0), 0);
          const orig = Number(rec.amount || 0);
          balanceMap[rec.id] = {
            original_fee: orig,
            total_fines: 0,
            total_discounts: 0,
            total_payments: paidForThis,
            total_due: orig,
            balance: Math.max(0, orig - paidForThis),
          };
        })
      );

      if (!active) return;

      // Attendance summary
      const attRows = (attendanceRes.data ?? []) as Array<{ status?: string | null }>;
      const validAtt = attRows.filter((r) =>
        ["present", "absent", "late", "leave"].includes((r.status || "").toLowerCase())
      );
      const presentCount = validAtt.filter(
        (r) => (r.status || "").toLowerCase() === "present"
      ).length;
      const absentCount = validAtt.filter(
        (r) => (r.status || "").toLowerCase() === "absent"
      ).length;
      const attPct =
        validAtt.length > 0 ? Math.round((presentCount / validAtt.length) * 100) : 0;

      // Exam results summary
      const mappedResults: ExamResultSummary[] = ((resultsRes.data ?? []) as Array<Record<string, unknown>>).map(
        (row) => {
          const examObj = row.exams as { name?: string } | null;
          const subjObj = row.subjects as { name?: string } | null;
          return {
            id: String(row.id ?? ""),
            exam_name: examObj?.name || "Examination",
            subject_name: subjObj?.name || "Subject",
            marks_obtained: Number(row.marks_obtained ?? 0),
            total_marks: Number(row.total_marks ?? 100),
          };
        }
      );

      setFeeRecords(loadedFees);
      setBalances(balanceMap);
      setPayments(loadedPayments);
      setAttendanceStats({
        totalDays: validAtt.length,
        presentDays: presentCount,
        absentDays: absentCount,
        percentage: attPct,
      });
      setExamResults(mappedResults);
      setLoading(false);
    }

    void fetchCompleteDossier();

    return () => {
      active = false;
    };
  }, [student.id, institutionId]);

  // --- AUTO-CALCULATED FEE & PREVIOUS BALANCE LEDGER ---
  const todayStr = new Date().toISOString().slice(0, 10);

  let totalOriginalFee = 0;
  let totalFines = 0;
  let totalDiscounts = 0;
  let totalNetBilled = 0;
  let totalPaid = 0;
  let previousBalanceArrears = 0;
  let currentReceivable = 0;

  feeRecords.forEach((rec, index) => {
    const b = balances[rec.id] || {
      original_fee: Number(rec.amount || 0),
      total_fines: 0,
      total_discounts: 0,
      total_payments: 0,
      total_due: Number(rec.amount || 0),
      balance: rec.status === "paid" ? 0 : Number(rec.amount || 0),
    };

    totalOriginalFee += b.original_fee;
    totalFines += b.total_fines;
    totalDiscounts += b.total_discounts;
    totalNetBilled += b.total_due;
    totalPaid += b.total_payments;

    if (b.balance > 0) {
      const isPastDue = rec.due_date ? rec.due_date < todayStr : index < feeRecords.length - 1;
      if (isPastDue) {
        previousBalanceArrears += b.balance;
      } else {
        currentReceivable += b.balance;
      }
    }
  });

  const totalOutstandingReceivable = previousBalanceArrears + currentReceivable;

  // --- DOWNLOAD COMPUTER-GENERATED MASTER PDF ---
  function handleDownloadMasterStatementPdf() {
    const cleanFilename = `ZAMORA_${(student.full_name || student.admission_no || "Student")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")}_Record_and_Fee_Statement`;

    const feeRowsCount = Math.max(feeRecords.length, 1);
    const payRowsCount = Math.max(payments.length, 1);
    const width = 1120;
    const height = Math.max(920, 560 + feeRowsCount * 34 + payRowsCount * 34);
    const scale = 2;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(scale, scale);

    // Background & Gold Border
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#b68d40";
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, width - 12, height - 12);

    // Header
    ctx.textAlign = "center";
    ctx.fillStyle = "#9c752b";
    ctx.font = "800 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `${institutionName.toUpperCase()}  •  OFFICIAL STUDENT RECORD & FEE STATEMENT`,
      width / 2,
      36
    );

    ctx.fillStyle = "#2b2115";
    ctx.font = "800 23px system-ui, -apple-system, sans-serif";
    ctx.fillText("STUDENT MASTER RECORD & FEE RECEIVABLE SLIP", width / 2, 66);

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Generated On: ${new Date().toLocaleString("en-PK")}   |   Status: ${(student.status || "ACTIVE").toUpperCase()}`,
      width / 2,
      90
    );

    ctx.strokeStyle = "#e6d7b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 106);
    ctx.lineTo(width - 32, 106);
    ctx.stroke();

    // Student Bio Box
    ctx.fillStyle = "#faf6ed";
    ctx.fillRect(32, 120, width - 64, 118);
    ctx.strokeStyle = "#e4d7be";
    ctx.lineWidth = 1;
    ctx.strokeRect(32, 120, width - 64, 118);

    ctx.textAlign = "left";
    const col1X = 48;
    const col2X = 410;
    const col3X = 760;

    const drawField = (label: string, val: string, x: number, y: number) => {
      ctx.fillStyle = "#7a6850";
      ctx.font = "700 11px system-ui, -apple-system, sans-serif";
      ctx.fillText(label.toUpperCase(), x, y);
      ctx.fillStyle = "#2b2115";
      ctx.font = "700 13.5px system-ui, -apple-system, sans-serif";
      ctx.fillText(val || "—", x, y + 18);
    };

    drawField("Student Name", student.full_name || "Unnamed", col1X, 144);
    drawField("Father / Guardian Name", student.father_name || student.guardian_name || "—", col2X, 144);
    drawField("Admission / Roll No", `${student.admission_no}${student.roll_no ? ` (Roll #${student.roll_no})` : ""}`, col3X, 144);

    drawField("Class & Section", student.class_name || "Unassigned", col1X, 194);
    drawField("Portal Username", student.username || student.admission_no || "—", col2X, 194);
    drawField("Contact / B-Form", `${student.guardian_phone || student.phone || "—"} ${student.cnic_bform ? `• ${student.cnic_bform}` : ""}`, col3X, 194);

    // Fee Summary KPI Boxes
    const boxY = 254;
    const boxW = (width - 64 - 36) / 4;
    const summaryBoxes = [
      { label: "Total Billed Fee", val: money(totalNetBilled), color: "#2b2115", bg: "#f8f4eb" },
      { label: "Total Fee Paid", val: money(totalPaid), color: "#1e5b3f", bg: "#eaf7f0" },
      { label: "Previous Balance (Arrears)", val: money(previousBalanceArrears), color: "#992626", bg: "#fff2f2" },
      { label: "Net Receivable Balance", val: money(totalOutstandingReceivable), color: "#8f6922", bg: "#fbf3e0" },
    ];

    summaryBoxes.forEach((b, i) => {
      const bx = 32 + i * (boxW + 12);
      ctx.fillStyle = b.bg;
      ctx.fillRect(bx, boxY, boxW, 66);
      ctx.strokeStyle = "#dfd2b8";
      ctx.strokeRect(bx, boxY, boxW, 66);

      ctx.fillStyle = "#5c4d3c";
      ctx.font = "700 11px system-ui, -apple-system, sans-serif";
      ctx.fillText(b.label.toUpperCase(), bx + 12, boxY + 22);

      ctx.fillStyle = b.color;
      ctx.font = "800 17px system-ui, -apple-system, sans-serif";
      ctx.fillText(b.val, bx + 12, boxY + 48);
    });

    // Fee Bills Table
    let curY = 342;
    ctx.fillStyle = "#2b2115";
    ctx.font = "800 14px system-ui, -apple-system, sans-serif";
    ctx.fillText("FEE BILLS & AUTO-CALCULATED BALANCES", 32, curY);
    curY += 12;

    ctx.fillStyle = "#f7f2e7";
    ctx.fillRect(32, curY, width - 64, 32);
    ctx.strokeStyle = "#e4d7be";
    ctx.strokeRect(32, curY, width - 64, 32);

    const fCols = [44, 190, 340, 480, 620, 770, 940];
    const fHeaders = ["Bill / Ref No", "Due Date", "Original Fee", "Fines/Disc.", "Paid Amount", "Balance Due", "Status"];
    ctx.fillStyle = "#5c4d3c";
    ctx.font = "700 11.5px system-ui, -apple-system, sans-serif";
    fHeaders.forEach((h, idx) => ctx.fillText(h, fCols[idx], curY + 20));
    curY += 32;

    if (feeRecords.length === 0) {
      ctx.fillStyle = "#7a6850";
      ctx.font = "500 12.5px system-ui, -apple-system, sans-serif";
      ctx.fillText("No fee bills recorded for this student.", 44, curY + 22);
      curY += 34;
    } else {
      feeRecords.forEach((rec) => {
        const b = balances[rec.id];
        const orig = b ? b.original_fee : Number(rec.amount || 0);
        const adj = b ? b.total_fines - b.total_discounts : 0;
        const paid = b ? b.total_payments : 0;
        const bal = b ? b.balance : 0;

        ctx.strokeStyle = "#f0e8d8";
        ctx.beginPath();
        ctx.moveTo(32, curY + 34);
        ctx.lineTo(width - 32, curY + 34);
        ctx.stroke();

        ctx.fillStyle = "#2b2115";
        ctx.font = "600 12px system-ui, -apple-system, sans-serif";
        ctx.fillText(rec.receipt_no || rec.id.slice(0, 8).toUpperCase(), fCols[0], curY + 22);
        ctx.fillText(formatDate(rec.due_date), fCols[1], curY + 22);
        ctx.fillText(money(orig), fCols[2], curY + 22);
        ctx.fillText(adj === 0 ? "Rs. 0" : money(adj), fCols[3], curY + 22);

        ctx.fillStyle = "#1e5b3f";
        ctx.fillText(money(paid), fCols[4], curY + 22);

        ctx.fillStyle = bal > 0 ? "#992626" : "#2b2115";
        ctx.font = "700 12px system-ui, -apple-system, sans-serif";
        ctx.fillText(money(bal), fCols[5], curY + 22);
        ctx.fillText((rec.status || "unpaid").toUpperCase(), fCols[6], curY + 22);

        curY += 34;
      });
    }

    // Payment Receipts Table
    curY += 22;
    ctx.fillStyle = "#2b2115";
    ctx.font = "800 14px system-ui, -apple-system, sans-serif";
    ctx.fillText("FEE PAYMENT & RECEIPT HISTORY", 32, curY);
    curY += 12;

    ctx.fillStyle = "#f7f2e7";
    ctx.fillRect(32, curY, width - 64, 32);
    ctx.strokeStyle = "#e4d7be";
    ctx.strokeRect(32, curY, width - 64, 32);

    const pCols = [44, 280, 520, 760];
    const pHeaders = ["Receipt No", "Payment Date", "Payment Method", "Amount Received"];
    ctx.fillStyle = "#5c4d3c";
    ctx.font = "700 11.5px system-ui, -apple-system, sans-serif";
    pHeaders.forEach((h, idx) => ctx.fillText(h, pCols[idx], curY + 20));
    curY += 32;

    if (payments.length === 0) {
      ctx.fillStyle = "#7a6850";
      ctx.font = "500 12.5px system-ui, -apple-system, sans-serif";
      ctx.fillText("No fee payments recorded yet.", 44, curY + 22);
      curY += 34;
    } else {
      payments.forEach((p) => {
        ctx.strokeStyle = "#f0e8d8";
        ctx.beginPath();
        ctx.moveTo(32, curY + 34);
        ctx.lineTo(width - 32, curY + 34);
        ctx.stroke();

        ctx.fillStyle = "#2b2115";
        ctx.font = "600 12px system-ui, -apple-system, sans-serif";
        ctx.fillText(p.receipt_no || "—", pCols[0], curY + 22);
        ctx.fillText(formatDate(p.payment_date), pCols[1], curY + 22);
        ctx.fillText((p.payment_method || "CASH").toUpperCase(), pCols[2], curY + 22);

        ctx.fillStyle = "#1e5b3f";
        ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
        ctx.fillText(money(p.amount), pCols[3], curY + 22);
        curY += 34;
      });
    }

    // Computer-Generated Notice Footer (NO SIGNATURE REQUIRED)
    const footerY = height - 62;
    ctx.strokeStyle = "#e6d7b8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(32, footerY);
    ctx.lineTo(width - 32, footerY);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#4a3b28";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "COMPUTER-GENERATED OFFICIAL STUDENT RECORD & FEE STATEMENT — NO SIGNATURE REQUIRED",
      width / 2,
      footerY + 22
    );
    ctx.fillStyle = "#7a6850";
    ctx.font = "500 11px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `Issued digitally by ${institutionName} via ZAMORA School Management System • Valid without manual signature or stamp.`,
      width / 2,
      footerY + 40
    );

    // Build exact PDF file
    const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.96);
    const base64 = jpegDataUrl.split(",")[1];
    const binaryStr = atob(base64);
    const imgBytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      imgBytes[i] = binaryStr.charCodeAt(i);
    }

    const pdfW = canvas.width / 2;
    const pdfH = canvas.height / 2;
    const encoder = new TextEncoder();

    const obj1 = encoder.encode("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    const obj2 = encoder.encode("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    const obj3 = encoder.encode(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfW} ${pdfH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );
    const obj4Header = encoder.encode(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    const obj4Footer = encoder.encode("\nendstream\nendobj\n");
    const contentStream = `q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n/Im0 Do\nQ\n`;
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

  function handlePrintDocument() {
    window.print();
  }

  const activeReceiptFee = activeReceipt
    ? feeRecords.find((r) => r.id === activeReceipt.fee_record_id)
    : undefined;
  const activeReceiptBal = activeReceiptFee ? balances[activeReceiptFee.id] : undefined;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #zamora-master-printable-sheet,
          #zamora-master-printable-sheet * {
            visibility: visible !important;
          }
          #zamora-master-printable-sheet {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            border: 2px solid #b68d40 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            padding: 18px !important;
            background: #ffffff !important;
          }
          .zmr-no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        id="zamora-master-printable-sheet"
        style={modalBoxStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP ACTION BAR (HIDDEN WHEN PRINTING) */}
        <div className="zmr-no-print" style={topBarStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={badgeStyle}>
              <GraduationCap size={14} /> MASTER STUDENT RECORD & FEE LEDGER
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              onClick={handleDownloadMasterStatementPdf}
              style={goldBtnStyle}
            >
              <Download size={15} /> Download Full PDF
            </button>
            <button
              type="button"
              onClick={handlePrintDocument}
              style={outlineBtnStyle}
            >
              <Printer size={15} /> Print Record & Fee Slip
            </button>
            <button
              type="button"
              onClick={onClose}
              style={closeBtnStyle}
              aria-label="Close student record"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* OFFICIAL INSTITUTION HEADER */}
        <div style={docHeaderStyle}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#9c752b", letterSpacing: 1.2 }}>
            {institutionName.toUpperCase()} • ZAMORA ACADEMIC & ACCOUNTS OFFICE
          </div>
          <h2 style={{ margin: "4px 0", fontSize: 22, fontWeight: 800, color: "#2b2115" }}>
            {student.full_name || "Unnamed Student"}
          </h2>
          <div style={{ fontSize: 13, color: "#5c4d3c", fontWeight: 600 }}>
            Admission No: <strong>{student.admission_no || "—"}</strong>
            {student.roll_no ? ` • Roll #${student.roll_no}` : ""} • Class:{" "}
            <strong>{student.class_name || "Unassigned"}</strong> • Status:{" "}
            <strong style={{ color: "#1e5b3f" }}>
              {(student.status || "active").toUpperCase()}
            </strong>
          </div>
        </div>

        {/* SINGLE INDIVIDUAL RECEIPT SLIP VIEW (IF USER CLICKS A SPECIFIC RECEIPT) */}
        {activeReceipt && (
          <div style={receiptBoxStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <strong style={{ fontSize: 15, color: "#2b2115" }}>
                OFFICIAL FEE PAYMENT RECEIPT — {activeReceipt.receipt_no}
              </strong>
              <button
                type="button"
                className="zmr-no-print"
                onClick={() => setActiveReceipt(null)}
                style={outlineBtnStyle}
              >
                Back to Full Statement
              </button>
            </div>

            <div style={gridTwoStyle}>
              <div>
                <span style={fieldLbl}>Receipt Number</span>
                <strong>{activeReceipt.receipt_no}</strong>
              </div>
              <div>
                <span style={fieldLbl}>Payment Date</span>
                <strong>{formatDate(activeReceipt.payment_date)}</strong>
              </div>
              <div>
                <span style={fieldLbl}>Student & Father Name</span>
                <strong>
                  {student.full_name} (S/O, D/O {student.father_name || student.guardian_name || "—"})
                </strong>
              </div>
              <div>
                <span style={fieldLbl}>Payment Method</span>
                <strong>{activeReceipt.payment_method.toUpperCase()}</strong>
              </div>
              <div>
                <span style={fieldLbl}>Amount Paid in This Receipt</span>
                <strong style={{ color: "#1e5b3f", fontSize: 16 }}>
                  {money(activeReceipt.amount)}
                </strong>
              </div>
              <div>
                <span style={fieldLbl}>Remaining Balance on Bill</span>
                <strong style={{ color: "#992626" }}>
                  {money(activeReceiptBal ? activeReceiptBal.balance : 0)}
                </strong>
              </div>
            </div>

            <div style={computerNoteStyle}>
              <CheckCircle2 size={14} color="#1e5b3f" />
              <span>
                Computer-generated payment receipt. No physical signature or stamp is required.
              </span>
            </div>
          </div>
        )}

        {/* STUDENT BIO & PORTAL ACCESS DETAILS */}
        <section style={sectionCardStyle}>
          <h3 style={secTitleStyle}>
            <UserCheck size={16} color="#9c752b" /> Student Profile & Login Credentials
          </h3>
          <div style={gridThreeStyle}>
            <div>
              <span style={fieldLbl}>Father / Guardian Name</span>
              <strong>{student.father_name || student.guardian_name || "—"}</strong>
            </div>
            <div>
              <span style={fieldLbl}>Date of Birth</span>
              <strong>{formatDate(student.date_of_birth)}</strong>
            </div>
            <div>
              <span style={fieldLbl}>Gender</span>
              <strong>{student.gender || "—"}</strong>
            </div>
            <div>
              <span style={fieldLbl}>Guardian Phone / WhatsApp</span>
              <strong>{student.guardian_phone || student.phone || "—"}</strong>
            </div>
            <div>
              <span style={fieldLbl}>B-Form / CNIC</span>
              <strong>{student.cnic_bform || "—"}</strong>
            </div>
            <div>
              <span style={fieldLbl}>Admission Date</span>
              <strong>{formatDate(student.admission_date)}</strong>
            </div>
            <div>
              <span style={fieldLbl}>Portal Username</span>
              <strong style={{ color: "#1e5b3f" }}>
                {student.username || student.admission_no || "—"}
              </strong>
            </div>
            <div>
              <span style={fieldLbl}>Portal Password</span>
              <strong style={{ color: "#735318", fontFamily: "monospace" }}>
                {student.portal_password || "Set in Student Registry"}
              </strong>
            </div>
            <div>
              <span style={fieldLbl}>Attendance Summary</span>
              <strong>
                {loading
                  ? "Calculating..."
                  : `${attendanceStats.percentage}% (${attendanceStats.presentDays}/${attendanceStats.totalDays} days)`}
              </strong>
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <span style={fieldLbl}>Residential Address</span>
              <strong>{student.address || "—"}</strong>
            </div>
          </div>
        </section>

        {/* AUTO-CALCULATED FEE & PREVIOUS BALANCE SUMMARY */}
        <section style={sectionCardStyle}>
          <h3 style={secTitleStyle}>
            <Wallet size={16} color="#9c752b" /> Auto-Calculated Fee Summary & Previous Balances
          </h3>

          {loading ? (
            <p style={{ margin: 0, fontSize: 13, color: "#6d5c46" }}>
              Calculating fee ledgers and previous balances...
            </p>
          ) : (
            <>
              <div style={kpiRowStyle}>
                <div style={kpiTile("#f8f4eb", "#2b2115")}>
                  <span style={fieldLbl}>Total Billed Fee</span>
                  <strong style={{ fontSize: 17 }}>{money(totalNetBilled)}</strong>
                  <small style={{ fontSize: 11, color: "#7a6850" }}>
                    Orig: {money(totalOriginalFee)}
                    {totalFines > 0 ? ` + Fine: ${money(totalFines)}` : ""}
                    {totalDiscounts > 0 ? ` - Disc: ${money(totalDiscounts)}` : ""}
                  </small>
                </div>

                <div style={kpiTile("#eaf7f0", "#1e5b3f")}>
                  <span style={fieldLbl}>Total Paid to Date</span>
                  <strong style={{ fontSize: 17, color: "#1e5b3f" }}>
                    {money(totalPaid)}
                  </strong>
                  <small style={{ fontSize: 11, color: "#2d6e4e" }}>
                    {payments.length} receipt(s) recorded
                  </small>
                </div>

                <div style={kpiTile("#fff2f2", "#992626")}>
                  <span style={fieldLbl}>Previous Balance (Arrears)</span>
                  <strong style={{ fontSize: 17, color: "#992626" }}>
                    {money(previousBalanceArrears)}
                  </strong>
                  <small style={{ fontSize: 11, color: "#992626" }}>
                    Past-due unpaid balance
                  </small>
                </div>

                <div style={kpiTile("#fbf3e0", "#8f6922")}>
                  <span style={fieldLbl}>Total Receivable Balance</span>
                  <strong style={{ fontSize: 17, color: "#8f6922" }}>
                    {money(totalOutstandingReceivable)}
                  </strong>
                  <small style={{ fontSize: 11, color: "#735318" }}>
                    Prev: {money(previousBalanceArrears)} + Current: {money(currentReceivable)}
                  </small>
                </div>
              </div>

              {/* FEE BILLS TABLE */}
              <div style={{ overflowX: "auto", marginTop: 14 }}>
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f7f2e7" }}>
                      <th style={thStyle}>Bill / Ref No</th>
                      <th style={thStyle}>Due Date</th>
                      <th style={thStyle}>Original Fee</th>
                      <th style={thStyle}>Paid</th>
                      <th style={thStyle}>Balance / Receivable</th>
                      <th style={thStyle}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feeRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ ...tdStyle, color: "#7a6850" }}>
                          No fee bills generated for this student yet.
                        </td>
                      </tr>
                    ) : (
                      feeRecords.map((rec, idx) => {
                        const b = balances[rec.id];
                        const orig = b ? b.original_fee : Number(rec.amount || 0);
                        const paid = b ? b.total_payments : 0;
                        const bal = b ? b.balance : 0;
                        const isArrears =
                          bal > 0 &&
                          (rec.due_date ? rec.due_date < todayStr : idx < feeRecords.length - 1);

                        return (
                          <tr key={rec.id}>
                            <td style={tdStyle}>
                              <strong>{rec.receipt_no || rec.id.slice(0, 8).toUpperCase()}</strong>
                            </td>
                            <td style={tdStyle}>{formatDate(rec.due_date)}</td>
                            <td style={tdStyle}>{money(orig)}</td>
                            <td style={{ ...tdStyle, color: "#1e5b3f", fontWeight: 700 }}>
                              {money(paid)}
                            </td>
                            <td
                              style={{
                                ...tdStyle,
                                color: bal > 0 ? "#992626" : "#2b2115",
                                fontWeight: 700,
                              }}
                            >
                              {money(bal)}
                              {isArrears ? " (Prev. Bal)" : ""}
                            </td>
                            <td style={tdStyle}>
                              <span
                                style={{
                                  padding: "3px 8px",
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  background:
                                    rec.status === "paid"
                                      ? "#e7f6ee"
                                      : rec.status === "partial"
                                      ? "#fdf5e4"
                                      : "#fff1f2",
                                  color:
                                    rec.status === "paid"
                                      ? "#1e5b3f"
                                      : rec.status === "partial"
                                      ? "#8a621b"
                                      : "#992626",
                                }}
                              >
                                {(rec.status || "unpaid").toUpperCase()}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* PAYMENT RECEIPTS TABLE */}
        <section style={sectionCardStyle}>
          <h3 style={secTitleStyle}>
            <Receipt size={16} color="#9c752b" /> Payment Receipts History ({payments.length})
          </h3>
          <div style={{ overflowX: "auto" }}>
            <table style={tableStyle}>
              <thead>
                <tr style={{ background: "#f7f2e7" }}>
                  <th style={thStyle}>Receipt No</th>
                  <th style={thStyle}>Payment Date</th>
                  <th style={thStyle}>Method</th>
                  <th style={thStyle}>Amount Paid</th>
                  <th style={thStyle} className="zmr-no-print">
                    Receipt Slip
                  </th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ ...tdStyle, color: "#7a6850" }}>
                      No fee payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((pay) => (
                    <tr key={pay.id}>
                      <td style={tdStyle}>
                        <strong>{pay.receipt_no}</strong>
                      </td>
                      <td style={tdStyle}>{formatDate(pay.payment_date)}</td>
                      <td style={tdStyle}>{pay.payment_method.toUpperCase()}</td>
                      <td style={{ ...tdStyle, color: "#1e5b3f", fontWeight: 700 }}>
                        {money(pay.amount)}
                      </td>
                      <td style={tdStyle} className="zmr-no-print">
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(pay)}
                          style={miniBtnStyle}
                        >
                          <FileText size={13} /> Open & Print Slip
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* EXAM RESULTS SUMMARY (IF AVAILABLE) */}
        {examResults.length > 0 && (
          <section style={sectionCardStyle}>
            <h3 style={secTitleStyle}>
              <GraduationCap size={16} color="#9c752b" /> Recent Academic Exam Marks
            </h3>
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr style={{ background: "#f7f2e7" }}>
                    <th style={thStyle}>Examination</th>
                    <th style={thStyle}>Subject</th>
                    <th style={thStyle}>Marks Obtained</th>
                    <th style={thStyle}>Total Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {examResults.map((res) => (
                    <tr key={res.id}>
                      <td style={tdStyle}>{res.exam_name}</td>
                      <td style={tdStyle}>{res.subject_name}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>{res.marks_obtained}</td>
                      <td style={tdStyle}>{res.total_marks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* COMPUTER-GENERATED FOOTER — NO SIGNATURE REQUIRED */}
        <footer style={footerNoticeStyle}>
          <strong>
            COMPUTER-GENERATED OFFICIAL STUDENT RECORD & FEE RECEIVABLE SLIP
          </strong>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6d5c46" }}>
            This document is electronically generated by {institutionName} (ZAMORA Management System) and is valid without any physical signature or manual stamp.
          </p>
        </footer>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 9999,
  background: "rgba(28, 22, 14, 0.62)",
  backdropFilter: "blur(3px)",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  padding: "20px 12px",
  overflowY: "auto",
};

const modalBoxStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 960,
  background: "#fffdf9",
  border: "2px solid #b68d40",
  borderRadius: 18,
  padding: "20px",
  boxShadow: "0 24px 60px rgba(0, 0, 0, 0.3)",
  color: "#2b2115",
  display: "grid",
  gap: 16,
};

const topBarStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 10,
  paddingBottom: 12,
  borderBottom: "1px solid #eadec6",
};

const badgeStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 11px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #dfc99f",
  color: "#8f6922",
  fontSize: 11,
  fontWeight: 800,
};

const docHeaderStyle: React.CSSProperties = {
  textAlign: "center",
  padding: "12px",
  borderRadius: 12,
  background: "#faf6ed",
  border: "1px solid #e6d7b8",
};

const sectionCardStyle: React.CSSProperties = {
  padding: "14px 16px",
  borderRadius: 14,
  background: "#ffffff",
  border: "1px solid #e6dcc8",
};

const secTitleStyle: React.CSSProperties = {
  margin: "0 0 12px",
  fontSize: 15,
  fontWeight: 800,
  color: "#2b2115",
  display: "flex",
  alignItems: "center",
  gap: 7,
};

const gridThreeStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
  gap: 12,
  fontSize: 13.5,
};

const gridTwoStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 10,
  fontSize: 13.5,
};

const fieldLbl: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 700,
  color: "#7a6850",
  textTransform: "uppercase",
  marginBottom: 2,
};

const kpiRowStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
  gap: 10,
};

const kpiTile = (bg: string, borderColor: string): React.CSSProperties => ({
  padding: "12px",
  borderRadius: 12,
  background: bg,
  border: `1px solid ${borderColor}33`,
  display: "flex",
  flexDirection: "column",
  gap: 3,
});

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: 13,
};

const thStyle: React.CSSProperties = {
  padding: "9px 10px",
  textAlign: "left",
  fontSize: 11.5,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "9px 10px",
  borderBottom: "1px solid #f0e8d8",
};

const receiptBoxStyle: React.CSSProperties = {
  padding: "16px",
  borderRadius: 14,
  background: "#fdfaf2",
  border: "2px dashed #b68d40",
};

const computerNoteStyle: React.CSSProperties = {
  marginTop: 12,
  paddingTop: 10,
  borderTop: "1px solid #e4d7be",
  display: "flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12,
  fontWeight: 700,
  color: "#1e5b3f",
};

const footerNoticeStyle: React.CSSProperties = {
  textAlign: "center",
  padding: "14px 16px",
  borderRadius: 12,
  background: "#faf6ed",
  border: "1px solid #e4d7be",
  fontSize: 12.5,
  color: "#4a3b28",
};

const goldBtnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 14px",
  borderRadius: 10,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 12.5,
  cursor: "pointer",
};

const outlineBtnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 13px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 12.5,
  cursor: "pointer",
};

const miniBtnStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  padding: "5px 10px",
  borderRadius: 8,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 11.5,
  cursor: "pointer",
};

const closeBtnStyle: React.CSSProperties = {
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};
