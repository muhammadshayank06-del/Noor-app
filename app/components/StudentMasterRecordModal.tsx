"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import {
  X,
  Printer,
  Download,
  Pencil,
  Check,
  Plus,
  Trash2,
  Wallet,
  GraduationCap,
  CalendarCheck,
  ClipboardList,
  ShieldCheck,
  Save,
  Loader2,
} from "lucide-react";

export type MasterStudentProfile = {
  id: string;
  profile_id: string | null;
  admission_no: string;
  full_name: string | null;
  father_name: string | null;
  guardian_name: string | null;
  date_of_birth: string | null;
  admission_date: string | null;
  gender: string | null;
  class_id: string | null;
  class_name?: string;
  roll_no: string | null;
  phone: string | null;
  guardian_phone: string | null;
  email: string | null;
  username: string | null;
  portal_password: string | null;
  cnic_bform: string | null;
  blood_group: string | null;
  address: string | null;
  status: string | null;
};

type FeeRecordRow = {
  id: string;
  student_id: string;
  institution_id: string;
  fee_type?: string | null;
  month?: string | null;
  title?: string | null;
  amount: number;
  paid_amount?: number | null;
  discount?: number | null;
  status: string;
  due_date?: string | null;
  paid_at?: string | null;
  remarks?: string | null;
  created_at?: string | null;
};

type AttendanceSummary = {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  percentage: number;
};

type ExamResultRow = {
  id: string;
  subject_name?: string | null;
  exam_name?: string | null;
  marks_obtained?: number | null;
  total_marks?: number | null;
  grade?: string | null;
};

type Props = {
  student: MasterStudentProfile;
  institutionId: string;
  institutionName: string;
  onClose: () => void;
};

export default function StudentMasterRecordModal({
  student,
  institutionId,
  institutionName,
  onClose,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Fee records state (Fully Editable)
  const [feeRecords, setFeeRecords] = useState<FeeRecordRow[]>([]);
  const [editingFeeId, setEditingFeeId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    month: string;
    amount: string;
    paid_amount: string;
    discount: string;
    status: string;
    due_date: string;
    remarks: string;
  }>({
    title: "",
    month: "",
    amount: "0",
    paid_amount: "0",
    discount: "0",
    status: "pending",
    due_date: "",
    remarks: "",
  });

  // Add New Fee / Receivable Row state
  const [showAddFee, setShowAddFee] = useState(false);
  const [addingFee, setAddingFee] = useState(false);
  const [newFee, setNewFee] = useState({
    title: "Monthly Tuition Fee",
    month: new Date().toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    }),
    amount: "",
    paid_amount: "0",
    discount: "0",
    status: "pending",
    due_date: new Date().toISOString().slice(0, 10),
    remarks: "",
  });

  // Read-only Attendance & Exam summaries
  const [attendance, setAttendance] = useState<AttendanceSummary>({
    totalDays: 0,
    presentDays: 0,
    absentDays: 0,
    leaveDays: 0,
    percentage: 0,
  });
  const [examResults, setExamResults] = useState<ExamResultRow[]>([]);

  const loadStudentFullData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);

    const [feesRes, attRes, resultsRes] = await Promise.all([
      supabase
        .from("fee_records")
        .select("*")
        .eq("student_id", student.id)
        .eq("institution_id", institutionId)
        .order("created_at", { ascending: false }),
      supabase
        .from("attendance")
        .select("status")
        .eq("student_id", student.id)
        .eq("institution_id", institutionId),
      supabase
        .from("exam_results")
        .select("*")
        .eq("student_id", student.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    if (!feesRes.error && feesRes.data) {
      const normalized = (feesRes.data as Array<Record<string, unknown>>).map(
        (r) => {
          const amt = Number(r.amount || 0);
          const status = String(r.status || "pending").toLowerCase();
          const paid =
            r.paid_amount != null
              ? Number(r.paid_amount)
              : status === "paid"
              ? amt
              : 0;
          return {
            id: String(r.id),
            student_id: String(r.student_id),
            institution_id: String(r.institution_id),
            fee_type: r.fee_type != null ? String(r.fee_type) : null,
            month: r.month != null ? String(r.month) : null,
            title:
              r.title != null
                ? String(r.title)
                : r.fee_type != null
                ? String(r.fee_type)
                : "Tuition Fee",
            amount: amt,
            paid_amount: paid,
            discount: r.discount != null ? Number(r.discount) : 0,
            status,
            due_date: r.due_date != null ? String(r.due_date) : null,
            paid_at: r.paid_at != null ? String(r.paid_at) : null,
            remarks: r.remarks != null ? String(r.remarks) : null,
            created_at: r.created_at != null ? String(r.created_at) : null,
          };
        }
      );
      setFeeRecords(normalized);
    }

    if (!attRes.error && attRes.data) {
      const rows = attRes.data as Array<{ status?: string | null }>;
      const present = rows.filter(
        (x) => x.status?.toLowerCase() === "present"
      ).length;
      const absent = rows.filter(
        (x) => x.status?.toLowerCase() === "absent"
      ).length;
      const leave = rows.filter(
        (x) => x.status?.toLowerCase() === "leave"
      ).length;
      const total = rows.length;
      setAttendance({
        totalDays: total,
        presentDays: present,
        absentDays: absent,
        leaveDays: leave,
        percentage: total > 0 ? Math.round((present / total) * 100) : 0,
      });
    }

    if (!resultsRes.error && resultsRes.data) {
      setExamResults(resultsRes.data as ExamResultRow[]);
    }

    setLoading(false);
  }, [student.id, institutionId]);

  useEffect(() => {
    loadStudentFullData();
  }, [loadStudentFullData]);

  // Auto-calculated Fee & Receivable Totals
  const totals = feeRecords.reduce(
    (acc, item) => {
      const gross = Number(item.amount || 0);
      const disc = Number(item.discount || 0);
      const netDue = Math.max(0, gross - disc);
      const paid =
        item.status.toLowerCase() === "paid"
          ? netDue
          : Math.min(netDue, Number(item.paid_amount || 0));
      const balance = Math.max(0, netDue - paid);

      acc.totalBilled += gross;
      acc.totalDiscount += disc;
      acc.totalPaid += paid;
      acc.netReceivable += balance;
      return acc;
    },
    { totalBilled: 0, totalDiscount: 0, totalPaid: 0, netReceivable: 0 }
  );

  function startEditingFee(fee: FeeRecordRow) {
    setBannerMsg(null);
    setEditingFeeId(fee.id);
    setEditDraft({
      title: fee.title || fee.fee_type || "Tuition Fee",
      month: fee.month || "",
      amount: String(fee.amount ?? 0),
      paid_amount: String(
        fee.status.toLowerCase() === "paid"
          ? Math.max(0, Number(fee.amount || 0) - Number(fee.discount || 0))
          : fee.paid_amount ?? 0
      ),
      discount: String(fee.discount ?? 0),
      status: fee.status.toLowerCase() || "pending",
      due_date: fee.due_date ? fee.due_date.slice(0, 10) : "",
      remarks: fee.remarks || "",
    });
  }

  async function saveEditedFee(feeId: string) {
    if (!supabase) return;
    setSavingId(feeId);
    setBannerMsg(null);

    const parsedAmount = Math.max(0, Number(editDraft.amount) || 0);
    const parsedDiscount = Math.max(0, Number(editDraft.discount) || 0);
    const netDue = Math.max(0, parsedAmount - parsedDiscount);
    let parsedPaid = Math.max(0, Number(editDraft.paid_amount) || 0);
    let normalizedStatus = editDraft.status.toLowerCase();

    if (normalizedStatus === "paid") {
      parsedPaid = netDue;
    } else if (parsedPaid >= netDue && netDue > 0) {
      normalizedStatus = "paid";
      parsedPaid = netDue;
    } else if (parsedPaid > 0 && parsedPaid < netDue) {
      normalizedStatus = "partial";
    }

    const updatePayload: Record<string, unknown> = {
      amount: parsedAmount,
      status: normalizedStatus,
      paid_at: normalizedStatus === "paid" ? new Date().toISOString() : null,
    };

    // Safely include extended columns if present on schema
    updatePayload.title = editDraft.title.trim() || "Tuition Fee";
    updatePayload.fee_type = editDraft.title.trim() || "Tuition Fee";
    updatePayload.month = editDraft.month.trim() || null;
    updatePayload.paid_amount = parsedPaid;
    updatePayload.discount = parsedDiscount;
    updatePayload.due_date = editDraft.due_date || null;
    updatePayload.remarks = editDraft.remarks.trim() || null;

    let { error } = await supabase
      .from("fee_records")
      .update(updatePayload)
      .eq("id", feeId)
      .eq("institution_id", institutionId);

    // Fallback if optional columns (like discount/remarks/title) don't exist in older schema
    if (error) {
      const fallbackRes = await supabase
        .from("fee_records")
        .update({
          amount: parsedAmount,
          status: normalizedStatus,
          paid_at: normalizedStatus === "paid" ? new Date().toISOString() : null,
        })
        .eq("id", feeId)
        .eq("institution_id", institutionId);
      error = fallbackRes.error;
    }

    setSavingId(null);

    if (error) {
      setBannerMsg({
        type: "error",
        text: `Could not update fee record: ${error.message}`,
      });
      return;
    }

    setEditingFeeId(null);
    setBannerMsg({
      type: "success",
      text: "Fee & receivable record updated successfully.",
    });
    await loadStudentFullData();
  }

  async function handleQuickMarkPaid(fee: FeeRecordRow) {
    if (!supabase) return;
    setSavingId(fee.id);
    setBannerMsg(null);

    const netDue = Math.max(0, Number(fee.amount || 0) - Number(fee.discount || 0));

    let { error } = await supabase
      .from("fee_records")
      .update({
        status: "paid",
        paid_amount: netDue,
        paid_at: new Date().toISOString(),
      })
      .eq("id", fee.id)
      .eq("institution_id", institutionId);

    if (error) {
      const fallback = await supabase
        .from("fee_records")
        .update({
          status: "paid",
          paid_at: new Date().toISOString(),
        })
        .eq("id", fee.id)
        .eq("institution_id", institutionId);
      error = fallback.error;
    }

    setSavingId(null);

    if (error) {
      setBannerMsg({ type: "error", text: error.message });
      return;
    }

    setBannerMsg({
      type: "success",
      text: "Fee marked as Paid and receivable balance recalculated.",
    });
    await loadStudentFullData();
  }

  async function handleDeleteFee(feeId: string) {
    if (!supabase) return;
    const confirmed = window.confirm(
      "Delete this fee entry? This will update the student's receivable balance."
    );
    if (!confirmed) return;

    setSavingId(feeId);
    const { error } = await supabase
      .from("fee_records")
      .delete()
      .eq("id", feeId)
      .eq("institution_id", institutionId);

    setSavingId(null);

    if (error) {
      setBannerMsg({ type: "error", text: error.message });
      return;
    }

    setBannerMsg({
      type: "success",
      text: "Fee entry removed and receivable recalculated.",
    });
    await loadStudentFullData();
  }

  async function handleAddNewFee(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    const amt = Math.max(0, Number(newFee.amount) || 0);
    if (amt <= 0) {
      setBannerMsg({
        type: "error",
        text: "Please enter a valid fee or receivable amount greater than 0.",
      });
      return;
    }

    setAddingFee(true);
    setBannerMsg(null);

    const disc = Math.max(0, Number(newFee.discount) || 0);
    const netDue = Math.max(0, amt - disc);
    let paid = Math.max(0, Number(newFee.paid_amount) || 0);
    let status = newFee.status.toLowerCase();

    if (status === "paid") {
      paid = netDue;
    } else if (paid >= netDue && netDue > 0) {
      status = "paid";
      paid = netDue;
    } else if (paid > 0) {
      status = "partial";
    }

    const fullPayload = {
      institution_id: institutionId,
      student_id: student.id,
      title: newFee.title.trim() || "Tuition Fee",
      fee_type: newFee.title.trim() || "Tuition Fee",
      month: newFee.month.trim() || null,
      amount: amt,
      paid_amount: paid,
      discount: disc,
      status,
      due_date: newFee.due_date || null,
      paid_at: status === "paid" ? new Date().toISOString() : null,
      remarks: newFee.remarks.trim() || null,
    };

    let { error } = await supabase.from("fee_records").insert(fullPayload);

    if (error) {
      const minimalInsert = await supabase.from("fee_records").insert({
        institution_id: institutionId,
        student_id: student.id,
        amount: amt,
        status,
        paid_at: status === "paid" ? new Date().toISOString() : null,
      });
      error = minimalInsert.error;
    }

    setAddingFee(false);

    if (error) {
      setBannerMsg({
        type: "error",
        text: `Failed to add fee entry: ${error.message}`,
      });
      return;
    }

    setShowAddFee(false);
    setNewFee({
      title: "Monthly Tuition Fee",
      month: new Date().toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
      amount: "",
      paid_amount: "0",
      discount: "0",
      status: "pending",
      due_date: new Date().toISOString().slice(0, 10),
      remarks: "",
    });
    setBannerMsg({
      type: "success",
      text: "New fee / receivable added to student ledger.",
    });
    await loadStudentFullData();
  }

  function handlePrintSlip() {
    window.print();
  }

  function handleDownloadStatementCSV() {
    const rows = [
      ["ZAMORA COMPUTER-GENERATED STUDENT RECORD & FEE RECEIVABLE STATEMENT"],
      ["Institution", institutionName],
      ["Generated On", new Date().toLocaleString("en-PK")],
      [],
      ["STUDENT PROFILE (VERIFIED RECORD)"],
      ["Full Name", student.full_name || "—"],
      ["Father / Guardian Name", student.father_name || student.guardian_name || "—"],
      ["Admission No", student.admission_no || "—"],
      ["Roll No", student.roll_no || "—"],
      ["Class", student.class_name || "Unassigned"],
      ["Portal Username", student.username || "—"],
      ["Contact Phone", student.guardian_phone || student.phone || "—"],
      [],
      ["FEE & RECEIVABLE SUMMARY"],
      ["Total Billed", `Rs. ${totals.totalBilled.toLocaleString("en-PK")}`],
      ["Total Concession / Discount", `Rs. ${totals.totalDiscount.toLocaleString("en-PK")}`],
      ["Total Paid", `Rs. ${totals.totalPaid.toLocaleString("en-PK")}`],
      ["Net Receivable Balance", `Rs. ${totals.netReceivable.toLocaleString("en-PK")}`],
      [],
      ["FEE LEDGER BREAKDOWN"],
      ["Fee Head", "Month / Period", "Amount (Rs.)", "Discount (Rs.)", "Paid (Rs.)", "Receivable Balance (Rs.)", "Status"],
      ...feeRecords.map((f) => {
        const net = Math.max(0, Number(f.amount || 0) - Number(f.discount || 0));
        const paid =
          f.status.toLowerCase() === "paid"
            ? net
            : Math.min(net, Number(f.paid_amount || 0));
        const bal = Math.max(0, net - paid);
        return [
          f.title || f.fee_type || "Tuition Fee",
          f.month || "—",
          String(f.amount || 0),
          String(f.discount || 0),
          String(paid),
          String(bal),
          f.status.toUpperCase(),
        ];
      }),
      [],
      ["Note: This is a computer-generated statement and does not require a physical signature."],
    ];

    const csv = rows
      .map((r) =>
        r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(student.full_name || "student")
      .toLowerCase()
      .replace(/\s+/g, "-")}-fee-statement.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        background: "rgba(28, 24, 36, 0.58)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        overflowY: "auto",
      }}
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #zamora-printable-master-slip,
          #zamora-printable-master-slip * {
            visibility: visible !important;
          }
          #zamora-printable-master-slip {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: none !important;
            padding: 12px !important;
            background: #ffffff !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        id="zamora-printable-master-slip"
        style={{
          width: "100%",
          maxWidth: 960,
          maxHeight: "92vh",
          overflowY: "auto",
          background: "#fffdf9",
          border: "1px solid #dfc99f",
          borderRadius: 22,
          padding: "24px",
          boxShadow: "0 24px 60px rgba(25, 20, 12, 0.28)",
          color: "#2b2115",
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        {/* TOP HEADER */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingBottom: 16,
            borderBottom: "2px solid #e6d7b9",
            marginBottom: 18,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#8f6922",
              }}
            >
              {institutionName} • MASTER STUDENT & FEE LEDGER
            </div>
            <h2
              style={{
                margin: "4px 0 2px",
                fontSize: 22,
                fontWeight: 800,
                color: "#2b2115",
              }}
            >
              {student.full_name || "Student Record"}
            </h2>
            <p style={{ margin: 0, fontSize: 12.5, color: "#6d5c46" }}>
              Student personal information is locked (read-only) • Fee & receivable entries are live-editable below
            </p>
          </div>

          <div
            className="no-print"
            style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}
          >
            <button
              type="button"
              onClick={handleDownloadStatementCSV}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 14px",
                borderRadius: 11,
                border: "1px solid #dfc99f",
                background: "#ffffff",
                color: "#454258",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Download size={15} /> Download Statement
            </button>

            <button
              type="button"
              onClick={handlePrintSlip}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 15px",
                borderRadius: 11,
                border: "1px solid #b9985d",
                background: "linear-gradient(135deg, #d9bd83, #b99250)",
                color: "#fffdf7",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Printer size={15} /> Print Fee Slip
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                border: "1px solid #e6dccb",
                background: "#ffffff",
                color: "#5c576b",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* STATUS NOTIFICATION BANNER */}
        {bannerMsg && (
          <div
            className="no-print"
            style={{
              padding: "11px 14px",
              borderRadius: 12,
              marginBottom: 16,
              fontSize: 13,
              fontWeight: 700,
              background: bannerMsg.type === "success" ? "#e3f4ec" : "#fde8ec",
              color: bannerMsg.type === "success" ? "#1f6b4e" : "#a82c48",
              border: `1px solid ${
                bannerMsg.type === "success" ? "#b7e2ce" : "#f5c2cd"
              }`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span>{bannerMsg.text}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              style={{
                border: 0,
                background: "transparent",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* SECTION 1: READ-ONLY STUDENT RECORD DETAILS */}
        <div
          style={{
            background: "#f8f3e8",
            border: "1px solid #e4d6bc",
            borderRadius: 16,
            padding: "16px 18px",
            marginBottom: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              fontSize: 12,
              fontWeight: 800,
              color: "#7c5e2c",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 12,
            }}
          >
            <GraduationCap size={16} /> Student Verified Profile (Read-Only)
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: 12,
              fontSize: 13,
            }}
          >
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Student Name
              </span>
              <strong>{student.full_name || "—"}</strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Father / Guardian Name
              </span>
              <strong>{student.father_name || student.guardian_name || "—"}</strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Admission No & Roll No
              </span>
              <strong>
                {student.admission_no || "—"} • Roll: {student.roll_no || "—"}
              </strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Class & Section
              </span>
              <strong>{student.class_name || "Unassigned"}</strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Portal Username
              </span>
              <strong style={{ color: "#1e5b3f" }}>
                {student.username || "—"}
              </strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Contact Number
              </span>
              <strong>{student.guardian_phone || student.phone || "—"}</strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                CNIC / B-Form
              </span>
              <strong>{student.cnic_bform || "—"}</strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Attendance Summary
              </span>
              <strong>
                {attendance.presentDays}/{attendance.totalDays} Days (
                {attendance.percentage}%)
              </strong>
            </div>
          </div>
        </div>

        {/* SECTION 2: LIVE AUTO-CALCULATED FEE & RECEIVABLE SUMMARY CARDS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div
            style={{
              padding: "14px 16px",
              borderRadius: 14,
              background: "#ffffff",
              border: "1px solid #e6dccb",
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 700, color: "#7d705e" }}>
              Total Fee Billed
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#3d3a4f", marginTop: 4 }}>
              Rs. {totals.totalBilled.toLocaleString("en-PK")}
            </div>
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderRadius: 14,
              background: "#ffffff",
              border: "1px solid #e6dccb",
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 700, color: "#7d705e" }}>
              Concession / Discount
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#4b74b8", marginTop: 4 }}>
              Rs. {totals.totalDiscount.toLocaleString("en-PK")}
            </div>
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderRadius: 14,
              background: "#f1faf5",
              border: "1px solid #bfe3cf",
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 700, color: "#276e56" }}>
              Total Paid Amount
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#1f6b4e", marginTop: 4 }}>
              Rs. {totals.totalPaid.toLocaleString("en-PK")}
            </div>
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderRadius: 14,
              background: totals.netReceivable > 0 ? "#fff5f7" : "#f6f8fa",
              border: `1.5px solid ${
                totals.netReceivable > 0 ? "#e59ab0" : "#d8dee6"
              }`,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                color: totals.netReceivable > 0 ? "#be4b68" : "#5c576b",
              }}
            >
              NET RECEIVABLE BALANCE
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 900,
                color: totals.netReceivable > 0 ? "#be4b68" : "#276e56",
                marginTop: 4,
              }}
            >
              Rs. {totals.netReceivable.toLocaleString("en-PK")}
            </div>
          </div>
        </div>

        {/* SECTION 3: EDITABLE FEE & RECEIVABLE LEDGER */}
        <div
          style={{
            background: "#ffffff",
            border: "1.5px solid #dfc99f",
            borderRadius: 16,
            padding: "18px",
            marginBottom: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Wallet size={18} color="#8f6922" />
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                  Editable Fee &amp; Receivable Ledger
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: "#7d705e" }}>
                  Click <strong>Edit</strong> on any row to modify fee amounts, paid amounts, discounts, or status
                </p>
              </div>
            </div>

            <button
              type="button"
              className="no-print"
              onClick={() => setShowAddFee((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 14px",
                borderRadius: 11,
                border: "1px solid #b9985d",
                background: showAddFee
                  ? "#f4ead4"
                  : "linear-gradient(135deg, #d9bd83, #b99250)",
                color: showAddFee ? "#6b4f26" : "#fffdf7",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Plus size={15} /> {showAddFee ? "Cancel New Entry" : "Add Fee / Receivable"}
            </button>
          </div>

          {/* ADD NEW FEE / RECEIVABLE FORM */}
          {showAddFee && (
            <form
              onSubmit={handleAddNewFee}
              className="no-print"
              style={{
                background: "#fbf7ee",
                border: "1px solid #dfc99f",
                borderRadius: 14,
                padding: "14px",
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#7c5e2c",
                  marginBottom: 10,
                }}
              >
                ADD NEW FEE OR PREVIOUS RECEIVABLE BALANCE
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: 10,
                }}
              >
                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                    Fee Head / Title
                  </label>
                  <input
                    type="text"
                    required
                    value={newFee.title}
                    onChange={(e) =>
                      setNewFee({ ...newFee, title: e.target.value })
                    }
                    placeholder="e.g. Monthly Tuition Fee"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #d4c2a1",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                    Month / Session
                  </label>
                  <input
                    type="text"
                    value={newFee.month}
                    onChange={(e) =>
                      setNewFee({ ...newFee, month: e.target.value })
                    }
                    placeholder="e.g. December 2026"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #d4c2a1",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                    Fee Amount (Rs.)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newFee.amount}
                    onChange={(e) =>
                      setNewFee({ ...newFee, amount: e.target.value })
                    }
                    placeholder="3500"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #d4c2a1",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                    Paid Amount (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newFee.paid_amount}
                    onChange={(e) =>
                      setNewFee({ ...newFee, paid_amount: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #d4c2a1",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                    Discount (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newFee.discount}
                    onChange={(e) =>
                      setNewFee({ ...newFee, discount: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #d4c2a1",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>
                    Status
                  </label>
                  <select
                    value={newFee.status}
                    onChange={(e) =>
                      setNewFee({ ...newFee, status: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #d4c2a1",
                      fontSize: 13,
                      background: "#ffffff",
                    }}
                  >
                    <option value="pending">Pending (Receivable)</option>
                    <option value="partial">Partial Paid</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
              </div>

              <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="submit"
                  disabled={addingFee}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "9px 16px",
                    borderRadius: 10,
                    border: "1px solid #276e56",
                    background: "#32866a",
                    color: "#ffffff",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {addingFee ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
                  Save Fee Entry
                </button>
              </div>
            </form>
          )}

          {/* FEE TABLE */}
          {loading ? (
            <p style={{ fontSize: 13, color: "#7d705e", padding: "16px 0" }}>
              Loading student fee &amp; receivable records...
            </p>
          ) : feeRecords.length === 0 ? (
            <p style={{ fontSize: 13, color: "#7d705e", padding: "14px 0" }}>
              No fee records found yet. Click <strong>Add Fee / Receivable</strong> above to add one.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 13,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#f8f3e8",
                      borderBottom: "1.5px solid #e4d6bc",
                      textAlign: "left",
                      color: "#5c4d3c",
                    }}
                  >
                    <th style={{ padding: "10px 10px" }}>Fee Head / Month</th>
                    <th style={{ padding: "10px 10px" }}>Billed (Rs.)</th>
                    <th style={{ padding: "10px 10px" }}>Discount</th>
                    <th style={{ padding: "10px 10px" }}>Paid (Rs.)</th>
                    <th style={{ padding: "10px 10px" }}>Receivable</th>
                    <th style={{ padding: "10px 10px" }}>Status</th>
                    <th className="no-print" style={{ padding: "10px 10px", textAlign: "right" }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {feeRecords.map((fee) => {
                    const isEditing = editingFeeId === fee.id;
                    const netDue = Math.max(
                      0,
                      Number(fee.amount || 0) - Number(fee.discount || 0)
                    );
                    const paidVal =
                      fee.status.toLowerCase() === "paid"
                        ? netDue
                        : Math.min(netDue, Number(fee.paid_amount || 0));
                    const receivableVal = Math.max(0, netDue - paidVal);

                    if (isEditing) {
                      return (
                        <tr
                          key={fee.id}
                          style={{
                            background: "#fff9eb",
                            borderBottom: "1px solid #e6dccb",
                          }}
                        >
                          <td style={{ padding: "10px 8px" }}>
                            <input
                              type="text"
                              value={editDraft.title}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, title: e.target.value })
                              }
                              style={{
                                width: "100%",
                                minWidth: 120,
                                padding: "6px 8px",
                                borderRadius: 7,
                                border: "1px solid #c5a05d",
                                marginBottom: 4,
                                fontSize: 12.5,
                              }}
                            />
                            <input
                              type="text"
                              value={editDraft.month}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, month: e.target.value })
                              }
                              placeholder="Month"
                              style={{
                                width: "100%",
                                minWidth: 120,
                                padding: "5px 8px",
                                borderRadius: 7,
                                border: "1px solid #d8cab0",
                                fontSize: 12,
                              }}
                            />
                          </td>

                          <td style={{ padding: "10px 8px" }}>
                            <input
                              type="number"
                              min="0"
                              value={editDraft.amount}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, amount: e.target.value })
                              }
                              style={{
                                width: 88,
                                padding: "6px 8px",
                                borderRadius: 7,
                                border: "1px solid #c5a05d",
                                fontSize: 12.5,
                              }}
                            />
                          </td>

                          <td style={{ padding: "10px 8px" }}>
                            <input
                              type="number"
                              min="0"
                              value={editDraft.discount}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, discount: e.target.value })
                              }
                              style={{
                                width: 78,
                                padding: "6px 8px",
                                borderRadius: 7,
                                border: "1px solid #c5a05d",
                                fontSize: 12.5,
                              }}
                            />
                          </td>

                          <td style={{ padding: "10px 8px" }}>
                            <input
                              type="number"
                              min="0"
                              value={editDraft.paid_amount}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  paid_amount: e.target.value,
                                })
                              }
                              style={{
                                width: 88,
                                padding: "6px 8px",
                                borderRadius: 7,
                                border: "1px solid #c5a05d",
                                fontSize: 12.5,
                              }}
                            />
                          </td>

                          <td style={{ padding: "10px 8px", fontWeight: 800, color: "#be4b68" }}>
                            Rs.{" "}
                            {Math.max(
                              0,
                              (Number(editDraft.amount) || 0) -
                                (Number(editDraft.discount) || 0) -
                                (editDraft.status === "paid"
                                  ? (Number(editDraft.amount) || 0) -
                                    (Number(editDraft.discount) || 0)
                                  : Number(editDraft.paid_amount) || 0)
                            ).toLocaleString("en-PK")}
                          </td>

                          <td style={{ padding: "10px 8px" }}>
                            <select
                              value={editDraft.status}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, status: e.target.value })
                              }
                              style={{
                                padding: "6px 8px",
                                borderRadius: 7,
                                border: "1px solid #c5a05d",
                                fontSize: 12.5,
                                background: "#ffffff",
                              }}
                            >
                              <option value="pending">Pending</option>
                              <option value="partial">Partial</option>
                              <option value="paid">Paid</option>
                            </select>
                          </td>

                          <td
                            className="no-print"
                            style={{ padding: "10px 8px", textAlign: "right", whiteSpace: "nowrap" }}
                          >
                            <button
                              type="button"
                              disabled={savingId === fee.id}
                              onClick={() => saveEditedFee(fee.id)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "6px 10px",
                                borderRadius: 8,
                                border: 0,
                                background: "#32866a",
                                color: "#ffffff",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                                marginRight: 6,
                              }}
                            >
                              <Check size={14} /> Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingFeeId(null)}
                              style={{
                                padding: "6px 9px",
                                borderRadius: 8,
                                border: "1px solid #d8cab0",
                                background: "#ffffff",
                                color: "#5c576b",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr
                        key={fee.id}
                        style={{ borderBottom: "1px solid #efe7d8" }}
                      >
                        <td style={{ padding: "11px 10px" }}>
                          <strong style={{ display: "block", color: "#2b2115" }}>
                            {fee.title || fee.fee_type || "Tuition Fee"}
                          </strong>
                          {fee.month && (
                            <span style={{ fontSize: 11.5, color: "#7d705e" }}>
                              {fee.month}
                            </span>
                          )}
                        </td>

                        <td style={{ padding: "11px 10px", fontWeight: 700 }}>
                          Rs. {Number(fee.amount || 0).toLocaleString("en-PK")}
                        </td>

                        <td style={{ padding: "11px 10px", color: "#4b74b8" }}>
                          Rs. {Number(fee.discount || 0).toLocaleString("en-PK")}
                        </td>

                        <td style={{ padding: "11px 10px", color: "#1f6b4e", fontWeight: 700 }}>
                          Rs. {paidVal.toLocaleString("en-PK")}
                        </td>

                        <td
                          style={{
                            padding: "11px 10px",
                            fontWeight: 800,
                            color: receivableVal > 0 ? "#be4b68" : "#276e56",
                          }}
                        >
                          Rs. {receivableVal.toLocaleString("en-PK")}
                        </td>

                        <td style={{ padding: "11px 10px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 9px",
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 800,
                              textTransform: "uppercase",
                              background:
                                fee.status.toLowerCase() === "paid"
                                  ? "#dff0e7"
                                  : fee.status.toLowerCase() === "partial"
                                  ? "#f8ecd1"
                                  : "#f8e4ea",
                              color:
                                fee.status.toLowerCase() === "paid"
                                  ? "#276e56"
                                  : fee.status.toLowerCase() === "partial"
                                  ? "#8f6922"
                                  : "#be4b68",
                            }}
                          >
                            {fee.status}
                          </span>
                        </td>

                        <td
                          className="no-print"
                          style={{
                            padding: "11px 10px",
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => startEditingFee(fee)}
                            title="Edit Fee & Receivable"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "6px 10px",
                              borderRadius: 8,
                              border: "1px solid #dfc99f",
                              background: "#fffdf8",
                              color: "#6b4f26",
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: "pointer",
                              marginRight: 6,
                            }}
                          >
                            <Pencil size={13} /> Edit
                          </button>

                          {fee.status.toLowerCase() !== "paid" && (
                            <button
                              type="button"
                              disabled={savingId === fee.id}
                              onClick={() => handleQuickMarkPaid(fee)}
                              title="Mark Full Amount Paid"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "6px 10px",
                                borderRadius: 8,
                                border: 0,
                                background: "#dff0e7",
                                color: "#1f6b4e",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                                marginRight: 6,
                              }}
                            >
                              <Check size={13} /> Mark Paid
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={savingId === fee.id}
                            onClick={() => handleDeleteFee(fee.id)}
                            title="Delete Entry"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: 28,
                              height: 28,
                              borderRadius: 8,
                              border: "1px solid #f2ccd6",
                              background: "#fff5f7",
                              color: "#be4b68",
                              cursor: "pointer",
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SECTION 4: EXAM RESULTS SNAPSHOT (READ-ONLY) */}
        {examResults.length > 0 && (
          <div
            style={{
              background: "#f8f5ee",
              border: "1px solid #e6dccb",
              borderRadius: 14,
              padding: "14px 16px",
              marginBottom: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                fontWeight: 800,
                color: "#5c4d3c",
                marginBottom: 8,
              }}
            >
              <ClipboardList size={15} /> RECENT EXAM RESULTS (READ-ONLY)
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {examResults.map((res) => (
                <span
                  key={res.id}
                  style={{
                    padding: "5px 10px",
                    borderRadius: 8,
                    background: "#ffffff",
                    border: "1px solid #e4d6bc",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {res.subject_name || res.exam_name || "Subject"}:{" "}
                  <strong>
                    {res.marks_obtained ?? 0}/{res.total_marks ?? 100}
                  </strong>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* COMPUTER-GENERATED FOOTER NOTICE (NO SIGNATURE REQUIRED) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            paddingTop: 12,
            borderTop: "1px dashed #d8cab0",
            fontSize: 11.5,
            color: "#7d705e",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ShieldCheck size={15} color="#32866a" />
            <strong>Computer-Generated Statement:</strong> Valid without manual stamp or physical signature.
          </span>
          <span>
            Printed: {new Date().toLocaleString("en-PK")} • ZAMORA Portal
          </span>
        </div>
      </div>
    </div>
  );
}
