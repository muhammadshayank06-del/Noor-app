"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  Briefcase,
  ShieldCheck,
  Save,
  Loader2,
  Calculator,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

export type MasterTeacherProfile = {
  id: string;
  profile_id?: string | null;
  employee_id?: string | null;
  full_name: string | null;
  father_name?: string | null;
  designation?: string | null;
  subject?: string | null;
  qualification?: string | null;
  monthly_salary?: number | null;
  phone?: string | null;
  email?: string | null;
  username?: string | null;
  cnic?: string | null;
  joining_date?: string | null;
  status?: string | null;
};

type SalaryRecordRow = {
  id: string;
  teacher_id: string;
  institution_id: string;
  title: string;
  month: string | null;
  amount: number;
  paid_amount: number;
  deduction: number;
  bonus: number;
  status: string;
  paid_at: string | null;
  remarks: string | null;
  created_at: string | null;
};

type PrintPaperSize = "A4" | "A5" | "A6" | "THERMAL_80" | "THERMAL_58";

const PAPER_CONFIG: Record<
  PrintPaperSize,
  {
    label: string;
    pageSizeCss: string;
    pageMarginCss: string;
    sheetWidth: string;
    sheetHeight: string;
    fontSize: string;
    headingSize: string;
    subHeadingSize: string;
    cellPadding: string;
    containerPadding: string;
    isThermal: boolean;
    maxRows: number;
  }
> = {
  A4: {
    label: "A4 Page (210 × 297mm)",
    pageSizeCss: "210mm 297mm",
    pageMarginCss: "6mm",
    sheetWidth: "198mm",
    sheetHeight: "285mm",
    fontSize: "12px",
    headingSize: "20px",
    subHeadingSize: "12.5px",
    cellPadding: "7px 8px",
    containerPadding: "14px 16px",
    isThermal: false,
    maxRows: 18,
  },
  A5: {
    label: "A5 Slip (148 × 210mm)",
    pageSizeCss: "148mm 210mm",
    pageMarginCss: "5mm",
    sheetWidth: "138mm",
    sheetHeight: "200mm",
    fontSize: "10.5px",
    headingSize: "16px",
    subHeadingSize: "11px",
    cellPadding: "5px 6px",
    containerPadding: "10px 12px",
    isThermal: false,
    maxRows: 13,
  },
  A6: {
    label: "A6 Mini (105 × 148mm)",
    pageSizeCss: "105mm 148mm",
    pageMarginCss: "3.5mm",
    sheetWidth: "98mm",
    sheetHeight: "141mm",
    fontSize: "8.8px",
    headingSize: "12.5px",
    subHeadingSize: "9.2px",
    cellPadding: "3px 4px",
    containerPadding: "6px 7px",
    isThermal: false,
    maxRows: 9,
  },
  THERMAL_80: {
    label: "Thermal 80mm POS",
    pageSizeCss: "80mm auto",
    pageMarginCss: "2mm",
    sheetWidth: "76mm",
    sheetHeight: "auto",
    fontSize: "9px",
    headingSize: "12.5px",
    subHeadingSize: "9.5px",
    cellPadding: "3px 2px",
    containerPadding: "5px 5px",
    isThermal: true,
    maxRows: 12,
  },
  THERMAL_58: {
    label: "Thermal 58mm POS",
    pageSizeCss: "58mm auto",
    pageMarginCss: "1.5mm",
    sheetWidth: "55mm",
    sheetHeight: "auto",
    fontSize: "8px",
    headingSize: "11px",
    subHeadingSize: "8.5px",
    cellPadding: "2.5px 1px",
    containerPadding: "4px 4px",
    isThermal: true,
    maxRows: 10,
  },
};

type Props = {
  teacher: MasterTeacherProfile;
  institutionId: string;
  institutionName: string;
  onClose: () => void;
};

export default function TeacherMasterSalaryModal({
  teacher,
  institutionId,
  institutionName,
  onClose,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [printSize, setPrintSize] = useState<PrintPaperSize>("A4");
  const printSheetRef = useRef<HTMLDivElement | null>(null);
  const [salaryTableName, setSalaryTableName] =
    useState<string>("teacher_salaries");
  const [bannerMsg, setBannerMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [salaryRecords, setSalaryRecords] = useState<SalaryRecordRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    title: "",
    month: "",
    amount: "0",
    bonus: "0",
    deduction: "0",
    paid_amount: "0",
    status: "pending",
    remarks: "",
  });

  // Auto-Calculating Salary Disbursement & Advance Calculator
  const [paidNowInput, setPaidNowInput] = useState("");
  const [deductionNowInput, setDeductionNowInput] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [advanceForMonth, setAdvanceForMonth] = useState(() => {
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    return nextMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  });
  const [paymentNote, setPaymentNote] = useState("");
  const [applyingPayment, setApplyingPayment] = useState(false);
  const [lastVoucherSummary, setLastVoucherSummary] = useState<{
    voucherNo: string;
    date: string;
    previousPayable: number;
    paidNow: number;
    deductionNow: number;
    remainingAfter: number;
    advanceGiven: number;
    advanceMonth: string;
    method: string;
  } | null>(null);

  // Add Monthly Salary / Bonus / Advance Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [addingRecord, setAddingRecord] = useState(false);
  const [newEntry, setNewEntry] = useState({
    title: "Monthly Salary",
    month: new Date().toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    }),
    amount: teacher.monthly_salary ? String(teacher.monthly_salary) : "",
    bonus: "0",
    deduction: "0",
    paid_amount: "0",
    remarks: "",
  });

  const loadTeacherSalaries = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);

    // Try teacher_salaries first, fallback to staff_salaries if schema differs
    let tableUsed = "teacher_salaries";
    let res = await supabase
      .from("teacher_salaries")
      .select("*")
      .eq("teacher_id", teacher.id)
      .eq("institution_id", institutionId)
      .order("created_at", { ascending: true });

    if (res.error) {
      tableUsed = "staff_salaries";
      res = await supabase
        .from("staff_salaries")
        .select("*")
        .eq("teacher_id", teacher.id)
        .eq("institution_id", institutionId)
        .order("created_at", { ascending: true });
    }

    setSalaryTableName(tableUsed);

    if (!res.error && res.data) {
      const normalized = (res.data as Array<Record<string, unknown>>).map(
        (r) => {
          const baseAmt = Number(r.amount ?? r.base_salary ?? 0);
          const bonusAmt = Number(r.bonus ?? r.allowances ?? 0);
          const dedAmt = Number(r.deduction ?? r.deductions ?? 0);
          const netPayable = Math.max(0, baseAmt + bonusAmt - dedAmt);
          const status = String(r.status || "pending").toLowerCase();
          const paid =
            r.paid_amount != null
              ? Number(r.paid_amount)
              : status === "paid" || status === "advance"
              ? netPayable
              : 0;

          return {
            id: String(r.id),
            teacher_id: String(r.teacher_id || teacher.id),
            institution_id: String(r.institution_id || institutionId),
            title:
              r.title != null
                ? String(r.title)
                : r.salary_type != null
                ? String(r.salary_type)
                : "Monthly Salary",
            month: r.month != null ? String(r.month) : null,
            amount: baseAmt,
            bonus: bonusAmt,
            deduction: dedAmt,
            paid_amount: paid,
            status,
            paid_at: r.paid_at != null ? String(r.paid_at) : null,
            remarks: r.remarks != null ? String(r.remarks) : null,
            created_at: r.created_at != null ? String(r.created_at) : null,
          };
        }
      );
      setSalaryRecords(normalized);
    }

    setLoading(false);
  }, [teacher.id, institutionId]);

  useEffect(() => {
    loadTeacherSalaries();
  }, [loadTeacherSalaries]);

  // Real-Time Auto-Calculated Totals across Teacher Salary Ledger
  const totals = salaryRecords.reduce(
    (acc, item) => {
      const statusLower = item.status.toLowerCase();
      const isAdvance =
        statusLower === "advance" ||
        item.title.toLowerCase().includes("advance salary");

      const gross = Number(item.amount || 0) + Number(item.bonus || 0);
      const ded = Number(item.deduction || 0);
      const net = Math.max(0, gross - ded);

      if (isAdvance) {
        const advPaid =
          item.paid_amount > 0 ? Number(item.paid_amount) : gross;
        acc.totalAdvanceGiven += advPaid;
        acc.totalPaid += advPaid;
        return acc;
      }

      const paid =
        statusLower === "paid"
          ? net
          : Math.min(net, Number(item.paid_amount || 0));
      const rem = Math.max(0, net - paid);

      acc.totalSalaryBilled += gross;
      acc.totalDeductions += ded;
      acc.totalNetSalary += net;
      acc.totalPaid += paid;
      acc.remainingPayable += rem;
      return acc;
    },
    {
      totalSalaryBilled: 0,
      totalDeductions: 0,
      totalNetSalary: 0,
      totalPaid: 0,
      remainingPayable: 0,
      totalAdvanceGiven: 0,
    }
  );

  // Live Preview Calculations for Salary Disbursement & Advance Calculator
  const calcPaidNow = Math.max(0, Number(paidNowInput) || 0);
  const calcDedNow = Math.max(0, Number(deductionNowInput) || 0);
  const calcTotalSettled = calcPaidNow + calcDedNow;
  const calcRemainingAfter = Math.max(
    0,
    totals.remainingPayable - calcTotalSettled
  );
  const calcAdvanceGivenNow =
    calcPaidNow > Math.max(0, totals.remainingPayable - calcDedNow)
      ? calcPaidNow - Math.max(0, totals.remainingPayable - calcDedNow)
      : 0;

  // Live Preview for Add Entry Form
  const addGross =
    Math.max(0, Number(newEntry.amount) || 0) +
    Math.max(0, Number(newEntry.bonus) || 0);
  const addDed = Math.max(0, Number(newEntry.deduction) || 0);
  const addNet = Math.max(0, addGross - addDed);
  const addPaid = Math.min(
    addNet,
    Math.max(0, Number(newEntry.paid_amount) || 0)
  );
  const addRem = Math.max(0, addNet - addPaid);

  async function handleApplySalaryDisbursement(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    if (calcPaidNow <= 0 && calcDedNow <= 0) {
      setBannerMsg({
        type: "error",
        text: "Enter the salary amount given/received or deduction to calculate and save.",
      });
      return;
    }

    setApplyingPayment(true);
    setBannerMsg(null);

    const prevPayableSnapshot = totals.remainingPayable;
    let remainingCashToAllocate = calcPaidNow;
    let remainingDedToAllocate = calcDedNow;
    const nowIso = new Date().toISOString();

    for (const row of salaryRecords) {
      if (remainingCashToAllocate <= 0 && remainingDedToAllocate <= 0) break;

      const statusLower = row.status.toLowerCase();
      if (
        statusLower === "advance" ||
        row.title.toLowerCase().includes("advance salary")
      ) {
        continue;
      }

      const rowGross = Number(row.amount || 0) + Number(row.bonus || 0);
      const rowExistingDed = Number(row.deduction || 0);
      const rowExistingPaid =
        statusLower === "paid"
          ? Math.max(0, rowGross - rowExistingDed)
          : Number(row.paid_amount || 0);
      const rowDue = Math.max(0, rowGross - rowExistingDed - rowExistingPaid);

      if (rowDue <= 0) continue;

      const dedApplied = Math.min(rowDue, remainingDedToAllocate);
      remainingDedToAllocate -= dedApplied;

      const dueAfterDed = Math.max(0, rowDue - dedApplied);
      const cashApplied = Math.min(dueAfterDed, remainingCashToAllocate);
      remainingCashToAllocate -= cashApplied;

      const updatedDed = rowExistingDed + dedApplied;
      const updatedPaid = rowExistingPaid + cashApplied;
      const updatedNet = Math.max(0, rowGross - updatedDed);
      const updatedStatus =
        updatedPaid >= updatedNet
          ? "paid"
          : updatedPaid > 0
          ? "partial"
          : "pending";

      const noteAddition = `[${new Date().toLocaleDateString(
        "en-PK"
      )}: Rs. ${cashApplied.toLocaleString("en-PK")} received via ${paymentMethod}${
        paymentNote.trim() ? ` (${paymentNote.trim()})` : ""
      }]`;
      const combinedRemarks = [row.remarks, noteAddition]
        .filter(Boolean)
        .join(" ");

      const { error } = await supabase
        .from(salaryTableName)
        .update({
          deduction: updatedDed,
          paid_amount: updatedPaid,
          status: updatedStatus,
          paid_at: updatedStatus === "paid" ? nowIso : row.paid_at || nowIso,
          remarks: combinedRemarks,
        })
        .eq("id", row.id)
        .eq("institution_id", institutionId);

      if (error) {
        await supabase
          .from(salaryTableName)
          .update({
            status: updatedStatus,
            paid_at: updatedStatus === "paid" ? nowIso : row.paid_at,
          })
          .eq("id", row.id)
          .eq("institution_id", institutionId);
      }
    }

    // Record extra cash or Rs. 0 remaining balance payout as Next-Month Advance Salary
    const advanceRecorded = Math.max(0, remainingCashToAllocate);
    if (advanceRecorded > 0) {
      const targetMonth =
        advanceForMonth.trim() ||
        new Date(
          new Date().getFullYear(),
          new Date().getMonth() + 1,
          1
        ).toLocaleDateString("en-US", { month: "long", year: "numeric" });

      const advanceRemark = `Advance Salary Received via ${paymentMethod} on ${new Date().toLocaleDateString(
        "en-PK"
      )}${paymentNote.trim() ? ` (${paymentNote.trim()})` : ""}`;

      const { error: advErr } = await supabase.from(salaryTableName).insert({
        institution_id: institutionId,
        teacher_id: teacher.id,
        title: "Advance Salary",
        month: targetMonth,
        amount: advanceRecorded,
        bonus: 0,
        deduction: 0,
        paid_amount: advanceRecorded,
        status: "advance",
        paid_at: nowIso,
        remarks: advanceRemark,
      });

      if (advErr) {
        await supabase.from(salaryTableName).insert({
          institution_id: institutionId,
          teacher_id: teacher.id,
          amount: advanceRecorded,
          status: "paid",
          paid_at: nowIso,
        });
      }
    }

    const voucherNo = `SAL-${Date.now().toString().slice(-6)}`;
    setLastVoucherSummary({
      voucherNo,
      date: new Date().toLocaleString("en-PK"),
      previousPayable: prevPayableSnapshot,
      paidNow: calcPaidNow,
      deductionNow: calcDedNow,
      remainingAfter: calcRemainingAfter,
      advanceGiven: advanceRecorded,
      advanceMonth: advanceForMonth,
      method: paymentMethod,
    });

    setPaidNowInput("");
    setDeductionNowInput("0");
    setPaymentNote("");
    setApplyingPayment(false);

    if (advanceRecorded > 0) {
      setBannerMsg({
        type: "success",
        text: `Recorded Rs. ${calcPaidNow.toLocaleString(
          "en-PK"
        )}! Rs. ${advanceRecorded.toLocaleString(
          "en-PK"
        )} saved safely as Advance Salary for ${advanceForMonth}.`,
      });
    } else {
      setBannerMsg({
        type: "success",
        text: `Salary payment of Rs. ${calcPaidNow.toLocaleString(
          "en-PK"
        )} recorded! Remaining payable updated to Rs. ${calcRemainingAfter.toLocaleString(
          "en-PK"
        )}.`,
      });
    }

    await loadTeacherSalaries();
  }

  function startEditingRow(row: SalaryRecordRow) {
    setBannerMsg(null);
    setEditingId(row.id);
    const net = Math.max(
      0,
      Number(row.amount || 0) +
        Number(row.bonus || 0) -
        Number(row.deduction || 0)
    );
    setEditDraft({
      title: row.title || "Monthly Salary",
      month: row.month || "",
      amount: String(row.amount ?? 0),
      bonus: String(row.bonus ?? 0),
      deduction: String(row.deduction ?? 0),
      paid_amount: String(
        row.status.toLowerCase() === "paid" ||
          row.status.toLowerCase() === "advance"
          ? net
          : row.paid_amount ?? 0
      ),
      status: row.status.toLowerCase() || "pending",
      remarks: row.remarks || "",
    });
  }

  const editGross =
    Math.max(0, Number(editDraft.amount) || 0) +
    Math.max(0, Number(editDraft.bonus) || 0);
  const editDed = Math.max(0, Number(editDraft.deduction) || 0);
  const editNet = Math.max(0, editGross - editDed);
  const editPaid = Math.min(
    editNet,
    Math.max(0, Number(editDraft.paid_amount) || 0)
  );
  const editRem = Math.max(0, editNet - editPaid);
  const isEditingAdvance =
    editDraft.status.toLowerCase() === "advance" ||
    editDraft.title.toLowerCase().includes("advance salary");
  const editAutoStatus = isEditingAdvance
    ? "advance"
    : editNet === 0 || editPaid >= editNet
    ? "paid"
    : editPaid > 0
    ? "partial"
    : "pending";

  async function saveEditedRow(rowId: string) {
    if (!supabase) return;
    setSavingId(rowId);
    setBannerMsg(null);

    const { error } = await supabase
      .from(salaryTableName)
      .update({
        title: editDraft.title.trim() || "Monthly Salary",
        month: editDraft.month.trim() || null,
        amount: Math.max(0, Number(editDraft.amount) || 0),
        bonus: Math.max(0, Number(editDraft.bonus) || 0),
        deduction: editDed,
        paid_amount: isEditingAdvance ? editGross : editPaid,
        status: editAutoStatus,
        paid_at:
          editAutoStatus === "paid" || editAutoStatus === "advance"
            ? new Date().toISOString()
            : null,
        remarks: editDraft.remarks.trim() || null,
      })
      .eq("id", rowId)
      .eq("institution_id", institutionId);

    setSavingId(null);

    if (error) {
      setBannerMsg({
        type: "error",
        text: `Could not update salary record: ${error.message}`,
      });
      return;
    }

    setEditingId(null);
    setBannerMsg({
      type: "success",
      text: "Teacher salary entry updated and balances recalculated.",
    });
    await loadTeacherSalaries();
  }

  async function handleQuickMarkPaid(row: SalaryRecordRow) {
    if (!supabase) return;
    setSavingId(row.id);
    setBannerMsg(null);

    const net = Math.max(
      0,
      Number(row.amount || 0) +
        Number(row.bonus || 0) -
        Number(row.deduction || 0)
    );

    const { error } = await supabase
      .from(salaryTableName)
      .update({
        status: "paid",
        paid_amount: net,
        paid_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("institution_id", institutionId);

    setSavingId(null);

    if (error) {
      setBannerMsg({ type: "error", text: error.message });
      return;
    }

    setBannerMsg({
      type: "success",
      text: "Salary entry marked as Paid / Received by teacher.",
    });
    await loadTeacherSalaries();
  }

  async function handleDeleteRow(rowId: string) {
    if (!supabase) return;
    const confirmed = window.confirm(
      "Delete this salary record? The teacher's remaining/advance balance will recalculate automatically."
    );
    if (!confirmed) return;

    setSavingId(rowId);
    const { error } = await supabase
      .from(salaryTableName)
      .delete()
      .eq("id", rowId)
      .eq("institution_id", institutionId);

    setSavingId(null);

    if (error) {
      setBannerMsg({ type: "error", text: error.message });
      return;
    }

    setBannerMsg({
      type: "success",
      text: "Salary record deleted and totals recalculated.",
    });
    await loadTeacherSalaries();
  }

  async function handleAddNewSalaryEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    if (addGross <= 0) {
      setBannerMsg({
        type: "error",
        text: "Please enter a salary amount greater than Rs. 0.",
      });
      return;
    }

    setAddingRecord(true);
    setBannerMsg(null);

    const isAddingAdvance =
      newEntry.title.toLowerCase().includes("advance salary");

    const autoStatus = isAddingAdvance
      ? "advance"
      : addNet === 0 || addPaid >= addNet
      ? "paid"
      : addPaid > 0
      ? "partial"
      : "pending";

    const { error } = await supabase.from(salaryTableName).insert({
      institution_id: institutionId,
      teacher_id: teacher.id,
      title: newEntry.title.trim() || "Monthly Salary",
      month: newEntry.month.trim() || null,
      amount: Math.max(0, Number(newEntry.amount) || 0),
      bonus: Math.max(0, Number(newEntry.bonus) || 0),
      deduction: isAddingAdvance ? 0 : addDed,
      paid_amount: isAddingAdvance ? addGross : addPaid,
      status: autoStatus,
      paid_at:
        autoStatus === "paid" || autoStatus === "advance"
          ? new Date().toISOString()
          : null,
      remarks: newEntry.remarks.trim() || null,
    });

    setAddingRecord(false);

    if (error) {
      setBannerMsg({
        type: "error",
        text: `Failed to save salary entry: ${error.message}`,
      });
      return;
    }

    setShowAddForm(false);
    setBannerMsg({
      type: "success",
      text: isAddingAdvance
        ? `Advance Salary of Rs. ${addGross.toLocaleString(
            "en-PK"
          )} recorded safely!`
        : `Salary entry saved! Paid: Rs. ${addPaid.toLocaleString(
            "en-PK"
          )} • Remaining Payable: Rs. ${addRem.toLocaleString("en-PK")}.`,
    });
    await loadTeacherSalaries();
  }

  // ISOLATED SINGLE-SHEET PRINT ENGINE (FIXES 3x DUPLICATE COPIES + FITS A4, A5, A6, 80mm, 58mm)
  function handlePrintSlip() {
    const sheetEl = printSheetRef.current;
    if (!sheetEl) {
      window.print();
      return;
    }

    const cfg = PAPER_CONFIG[printSize];
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.opacity = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }

    const sheetInnerHtml = sheetEl.innerHTML;
    const fontFamily = cfg.isThermal
      ? '"Courier New", Courier, monospace'
      : 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif';

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${teacher.full_name || "Teacher"} - Salary Slip (${printSize})</title>
  <style>
    @page {
      size: ${cfg.pageSizeCss};
      margin: ${cfg.pageMarginCss};
    }

    *, *::before, *::after {
      box-sizing: border-box !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }

    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: ${cfg.sheetWidth} !important;
      ${cfg.isThermal ? "" : `height: ${cfg.sheetHeight} !important;`}
      background: #ffffff !important;
      color: #000000 !important;
      font-family: ${fontFamily} !important;
      font-size: ${cfg.fontSize} !important;
      line-height: 1.3 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      overflow: hidden !important;
    }

    .print-sheet-root {
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      width: 100% !important;
      ${
        cfg.isThermal
          ? "height: auto !important;"
          : `height: ${cfg.sheetHeight} !important; min-height: ${cfg.sheetHeight} !important; max-height: ${cfg.sheetHeight} !important;`
      }
      padding: ${cfg.containerPadding} !important;
      border: ${
        cfg.isThermal ? "1.5px dashed #000000" : "2px solid #1a1a1a"
      } !important;
      background: #ffffff !important;
      overflow: hidden !important;
    }
  </style>
</head>
<body>
  <div class="print-sheet-root">
    ${sheetInnerHtml}
  </div>
</body>
</html>`);
    doc.close();

    const triggerIframePrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1200);
      }
    };

    setTimeout(triggerIframePrint, 180);
  }

  function handleDownloadCSV() {
    const rows = [
      ["ZAMORA COMPUTER-GENERATED TEACHER SALARY & ADVANCE VOUCHER"],
      ["Institution", institutionName],
      ["Generated On", new Date().toLocaleString("en-PK")],
      [],
      ["TEACHER PROFILE"],
      ["Full Name", teacher.full_name || "—"],
      ["Father / Guardian", teacher.father_name || "—"],
      ["Staff / Employee ID", teacher.employee_id || "—"],
      [
        "Designation / Subject",
        teacher.designation || teacher.subject || "Teacher",
      ],
      ["Portal Username", teacher.username || "—"],
      [],
      ["AUTO-CALCULATED SALARY & ADVANCE SUMMARY"],
      [
        "Total Salary Billed",
        `Rs. ${totals.totalSalaryBilled.toLocaleString("en-PK")}`,
      ],
      [
        "Total Deductions",
        `Rs. ${totals.totalDeductions.toLocaleString("en-PK")}`,
      ],
      [
        "Total Paid / Received by Teacher",
        `Rs. ${totals.totalPaid.toLocaleString("en-PK")}`,
      ],
      [
        "Advance Salary (Next Month)",
        `Rs. ${totals.totalAdvanceGiven.toLocaleString("en-PK")}`,
      ],
      [
        "Remaining Salary Payable",
        `Rs. ${totals.remainingPayable.toLocaleString("en-PK")}`,
      ],
      [],
      ["SALARY LEDGER DETAILS"],
      [
        "Head",
        "Month",
        "Base (Rs.)",
        "Bonus (Rs.)",
        "Deduction (Rs.)",
        "Paid (Rs.)",
        "Remaining (Rs.)",
        "Status",
      ],
      ...salaryRecords.map((r) => {
        const isAdv =
          r.status.toLowerCase() === "advance" ||
          r.title.toLowerCase().includes("advance salary");
        const net = Math.max(
          0,
          Number(r.amount || 0) + Number(r.bonus || 0) - Number(r.deduction || 0)
        );
        const paid = isAdv
          ? Number(r.paid_amount || r.amount || 0)
          : r.status.toLowerCase() === "paid"
          ? net
          : Math.min(net, Number(r.paid_amount || 0));
        const rem = isAdv ? 0 : Math.max(0, net - paid);
        return [
          r.title,
          r.month || "—",
          String(r.amount || 0),
          String(r.bonus || 0),
          String(r.deduction || 0),
          String(paid),
          String(rem),
          isAdv ? "ADVANCE SALARY" : r.status.toUpperCase(),
        ];
      }),
      [],
      ["Note: Computer-generated salary slip — valid without physical signature."],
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
    link.download = `${(teacher.full_name || "teacher")
      .toLowerCase()
      .replace(/\s+/g, "-")}-salary-statement.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const activePaper = PAPER_CONFIG[printSize];
  const visiblePrintRows = salaryRecords.slice(-activePaper.maxRows);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        background: "rgba(28, 24, 36, 0.6)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "14px",
        overflowY: "auto",
      }}
    >
      {/* HIDDEN TEMPLATE FOR ISOLATED SINGLE-SHEET PRINT ENGINE */}
      <div
        ref={printSheetRef}
        style={{
          display: "none",
        }}
      >
        {/* TOP HEADER & TEACHER PROFILE */}
        <div style={{ width: "100%" }}>
          <div
            style={{
              textAlign: "center",
              borderBottom: activePaper.isThermal
                ? "1.5px dashed #000"
                : "2px solid #111",
              paddingBottom: activePaper.isThermal ? 4 : 6,
              marginBottom: activePaper.isThermal ? 5 : 8,
            }}
          >
            <div
              style={{
                fontWeight: 900,
                fontSize: activePaper.headingSize,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              {institutionName}
            </div>
            <div
              style={{
                fontWeight: 800,
                fontSize: activePaper.subHeadingSize,
                marginTop: 2,
              }}
            >
              OFFICIAL TEACHER SALARY &amp; ADVANCE VOUCHER
            </div>
            <div style={{ fontSize: "0.86em", marginTop: 1 }}>
              Issued: {new Date().toLocaleString("en-PK")}
              {lastVoucherSummary
                ? ` • #${lastVoucherSummary.voucherNo}`
                : ""}
            </div>
          </div>

          <div
            style={{
              width: "100%",
              display: "grid",
              gridTemplateColumns: activePaper.isThermal ? "1fr" : "1fr 1fr",
              gap: activePaper.isThermal ? "1.5px" : "4px 12px",
              background: activePaper.isThermal ? "transparent" : "#f7f5f0",
              border: activePaper.isThermal ? "none" : "1px solid #cccccc",
              borderBottom: activePaper.isThermal
                ? "1.5px dashed #000"
                : "1px solid #cccccc",
              padding: activePaper.isThermal ? "0 0 4px 0" : "6px 8px",
              marginBottom: activePaper.isThermal ? 5 : 8,
            }}
          >
            <div>
              <strong>Teacher:</strong> {teacher.full_name || "—"}
            </div>
            <div>
              <strong>Father:</strong> {teacher.father_name || "—"}
            </div>
            <div>
              <strong>Staff ID:</strong>{" "}
              {teacher.employee_id || teacher.id.slice(0, 8)}
            </div>
            <div>
              <strong>Role:</strong>{" "}
              {teacher.designation || teacher.subject || "Faculty"}
            </div>
            {!activePaper.isThermal && (
              <>
                <div>
                  <strong>Username:</strong> {teacher.username || "—"}
                </div>
                <div>
                  <strong>Monthly Salary:</strong> Rs.{" "}
                  {Number(teacher.monthly_salary || 0).toLocaleString("en-PK")}
                </div>
              </>
            )}
          </div>
        </div>

        {/* MIDDLE SALARY LEDGER TABLE (FLEX: 1 TO FILL PAGE HEIGHT CLEANLY) */}
        <div
          style={{
            width: "100%",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-start",
            marginBottom: activePaper.isThermal ? 5 : 8,
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "0.94em",
            }}
          >
            <thead>
              <tr
                style={{
                  borderTop: "1.5px solid #000",
                  borderBottom: "1.5px solid #000",
                  background: activePaper.isThermal ? "transparent" : "#ece7dc",
                  textAlign: "left",
                }}
              >
                <th style={{ padding: activePaper.cellPadding }}>
                  Salary / Month
                </th>
                <th
                  style={{
                    padding: activePaper.cellPadding,
                    textAlign: "right",
                  }}
                >
                  Net
                </th>
                <th
                  style={{
                    padding: activePaper.cellPadding,
                    textAlign: "right",
                  }}
                >
                  Paid
                </th>
                <th
                  style={{
                    padding: activePaper.cellPadding,
                    textAlign: "right",
                  }}
                >
                  Rem.
                </th>
              </tr>
            </thead>
            <tbody>
              {visiblePrintRows.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ padding: activePaper.cellPadding }}>
                    No salary records recorded yet.
                  </td>
                </tr>
              ) : (
                visiblePrintRows.map((r) => {
                  const isAdv =
                    r.status.toLowerCase() === "advance" ||
                    r.title.toLowerCase().includes("advance salary");
                  const net = Math.max(
                    0,
                    Number(r.amount || 0) +
                      Number(r.bonus || 0) -
                      Number(r.deduction || 0)
                  );
                  const paid = isAdv
                    ? Number(r.paid_amount || r.amount || 0)
                    : r.status.toLowerCase() === "paid"
                    ? net
                    : Math.min(net, Number(r.paid_amount || 0));
                  const rem = isAdv ? 0 : Math.max(0, net - paid);

                  return (
                    <tr
                      key={r.id}
                      style={{ borderBottom: "1px solid #d4d4d4" }}
                    >
                      <td style={{ padding: activePaper.cellPadding }}>
                        <strong>{isAdv ? "Advance Salary" : r.title}</strong>
                        {r.month ? ` (${r.month})` : ""}
                      </td>
                      <td
                        style={{
                          padding: activePaper.cellPadding,
                          textAlign: "right",
                        }}
                      >
                        {net.toLocaleString("en-PK")}
                      </td>
                      <td
                        style={{
                          padding: activePaper.cellPadding,
                          textAlign: "right",
                        }}
                      >
                        {paid.toLocaleString("en-PK")}
                      </td>
                      <td
                        style={{
                          padding: activePaper.cellPadding,
                          textAlign: "right",
                          fontWeight: 800,
                        }}
                      >
                        {isAdv ? "ADV" : rem.toLocaleString("en-PK")}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {salaryRecords.length > visiblePrintRows.length && (
            <div
              style={{
                fontSize: "0.82em",
                marginTop: 4,
                fontStyle: "italic",
              }}
            >
              Showing latest {visiblePrintRows.length} of {salaryRecords.length}{" "}
              entries (full cumulative totals calculated below).
            </div>
          )}
        </div>

        {/* BOTTOM SUMMARY BOX */}
        <div style={{ width: "100%" }}>
          <div
            style={{
              width: "100%",
              border: activePaper.isThermal
                ? "1.5px dashed #000"
                : "1.5px solid #111",
              background: activePaper.isThermal ? "transparent" : "#faf8f3",
              padding: activePaper.isThermal ? "4px 4px" : "7px 10px",
              marginBottom: activePaper.isThermal ? 4 : 6,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 2,
              }}
            >
              <span>Total Salary &amp; Allowances:</span>
              <strong>
                Rs. {totals.totalSalaryBilled.toLocaleString("en-PK")}
              </strong>
            </div>

            {totals.totalDeductions > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <span>Deductions:</span>
                <strong>
                  - Rs. {totals.totalDeductions.toLocaleString("en-PK")}
                </strong>
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 2,
              }}
            >
              <span>Total Paid / Received by Teacher:</span>
              <strong>Rs. {totals.totalPaid.toLocaleString("en-PK")}</strong>
            </div>

            {totals.totalAdvanceGiven > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <span>Advance Salary Taken (Next Month):</span>
                <strong>
                  Rs. {totals.totalAdvanceGiven.toLocaleString("en-PK")}
                </strong>
              </div>
            )}

            {lastVoucherSummary && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <span>Paid Today ({lastVoucherSummary.method}):</span>
                <strong>
                  Rs. {lastVoucherSummary.paidNow.toLocaleString("en-PK")}
                </strong>
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "1.12em",
                marginTop: 3,
                paddingTop: 3,
                borderTop: "1.5px solid #000",
              }}
            >
              <strong>REMAINING SALARY PAYABLE:</strong>
              <strong>
                Rs. {totals.remainingPayable.toLocaleString("en-PK")}
              </strong>
            </div>
          </div>

          <div
            style={{
              textAlign: "center",
              fontSize: "0.82em",
              paddingTop: 3,
              borderTop: activePaper.isThermal
                ? "1px dashed #000"
                : "1px solid #bbb",
            }}
          >
            <div>
              <strong>Computer-Generated Official Salary Voucher</strong> — Valid
              without physical signature or stamp.
            </div>
            <div>
              {institutionName} • ZAMORA School &amp; College ERP
            </div>
          </div>
        </div>
      </div>

      {/* ON-SCREEN INTERACTIVE TEACHER SALARY MODAL */}
      <div
        style={{
          width: "100%",
          maxWidth: 1040,
          maxHeight: "94vh",
          overflowY: "auto",
          background: "#fffdf9",
          border: "1px solid #dfc99f",
          borderRadius: 22,
          padding: "22px",
          boxShadow: "0 24px 60px rgba(25, 20, 12, 0.3)",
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
            paddingBottom: 14,
            borderBottom: "2px solid #e6d7b9",
            marginBottom: 16,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#276e56",
              }}
            >
              {institutionName} • TEACHER SALARY &amp; ADVANCE PAYROLL LEDGER
            </div>
            <h2
              style={{
                margin: "4px 0 2px",
                fontSize: 22,
                fontWeight: 800,
                color: "#2b2115",
              }}
            >
              {teacher.full_name || "Teacher Record"}
            </h2>
            <p style={{ margin: 0, fontSize: 12.5, color: "#6d5c46" }}>
              Teacher profile is read-only • Single-copy isolated print fits A4, A5, A6 &amp; Thermal 80mm / 58mm
            </p>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                background: "#f8f3e8",
                border: "1px solid #dfc99f",
                borderRadius: 11,
                padding: "4px 8px",
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: "#7c5e2c",
                  whiteSpace: "nowrap",
                }}
              >
                Full-Page Size:
              </span>
              <select
                value={printSize}
                onChange={(e) => setPrintSize(e.target.value as PrintPaperSize)}
                aria-label="Select printable page size"
                style={{
                  border: 0,
                  background: "transparent",
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#2b2115",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                <option value="A4">A4 Page (210 × 297mm)</option>
                <option value="A5">A5 Slip (148 × 210mm)</option>
                <option value="A6">A6 Mini (105 × 148mm)</option>
                <option value="THERMAL_80">Thermal 80mm POS</option>
                <option value="THERMAL_58">Thermal 58mm POS</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleDownloadCSV}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 13px",
                borderRadius: 11,
                border: "1px solid #dfc99f",
                background: "#ffffff",
                color: "#454258",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Download size={15} /> CSV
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
                border: "1px solid #276e56",
                background: "#32866a",
                color: "#ffffff",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Printer size={15} /> Print 1-Copy (
              {printSize.replace("THERMAL_", "")})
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

        {/* BANNER */}
        {bannerMsg && (
          <div
            style={{
              padding: "11px 14px",
              borderRadius: 12,
              marginBottom: 14,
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

        {/* SECTION 1: READ-ONLY TEACHER PROFILE */}
        <div
          style={{
            background: "#f1faf5",
            border: "1px solid #bfe3cf",
            borderRadius: 16,
            padding: "14px 18px",
            marginBottom: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              fontSize: 11.5,
              fontWeight: 800,
              color: "#1f6b4e",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 10,
            }}
          >
            <Briefcase size={16} /> Teacher Verified Profile (Read-Only)
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
              gap: 10,
              fontSize: 13,
            }}
          >
            <div>
              <span style={{ color: "#5c7569", display: "block", fontSize: 11 }}>
                Teacher Name
              </span>
              <strong>{teacher.full_name || "—"}</strong>
            </div>
            <div>
              <span style={{ color: "#5c7569", display: "block", fontSize: 11 }}>
                Father / Guardian Name
              </span>
              <strong>{teacher.father_name || "—"}</strong>
            </div>
            <div>
              <span style={{ color: "#5c7569", display: "block", fontSize: 11 }}>
                Staff / Employee ID
              </span>
              <strong>
                {teacher.employee_id || teacher.id.slice(0, 8).toUpperCase()}
              </strong>
            </div>
            <div>
              <span style={{ color: "#5c7569", display: "block", fontSize: 11 }}>
                Designation / Subject
              </span>
              <strong>
                {teacher.designation || teacher.subject || "Faculty Member"}
              </strong>
            </div>
            <div>
              <span style={{ color: "#5c7569", display: "block", fontSize: 11 }}>
                Portal Username
              </span>
              <strong style={{ color: "#1e5b3f" }}>
                {teacher.username || "—"}
              </strong>
            </div>
            <div>
              <span style={{ color: "#5c7569", display: "block", fontSize: 11 }}>
                Fixed Monthly Salary
              </span>
              <strong>
                Rs. {Number(teacher.monthly_salary || 0).toLocaleString("en-PK")}
              </strong>
            </div>
          </div>
        </div>

        {/* SECTION 2: LIVE KPI SUMMARY CARDS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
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
              Total Salary Billed
            </div>
            <div
              style={{
                fontSize: 19,
                fontWeight: 800,
                color: "#3d3a4f",
                marginTop: 4,
              }}
            >
              Rs. {totals.totalSalaryBilled.toLocaleString("en-PK")}
            </div>
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderRadius: 14,
              background: "#f1faf5",
              border: "1.5px solid #bfe3cf",
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, color: "#276e56" }}>
              PAID / RECEIVED BY TEACHER
            </div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 900,
                color: "#1f6b4e",
                marginTop: 4,
              }}
            >
              Rs. {totals.totalPaid.toLocaleString("en-PK")}
            </div>
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderRadius: 14,
              background: "#eef4ff",
              border: "1.5px solid #bdd3f7",
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, color: "#355fa3" }}>
              ADVANCE SALARY (NEXT MONTH)
            </div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 900,
                color: "#295296",
                marginTop: 4,
              }}
            >
              Rs. {totals.totalAdvanceGiven.toLocaleString("en-PK")}
            </div>
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderRadius: 14,
              background: totals.remainingPayable > 0 ? "#fff5f7" : "#f3f7f5",
              border: `1.5px solid ${
                totals.remainingPayable > 0 ? "#e59ab0" : "#b7e2ce"
              }`,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                color: totals.remainingPayable > 0 ? "#be4b68" : "#276e56",
              }}
            >
              REMAINING SALARY PAYABLE
            </div>
            <div
              style={{
                fontSize: 21,
                fontWeight: 900,
                color: totals.remainingPayable > 0 ? "#be4b68" : "#1f6b4e",
                marginTop: 4,
              }}
            >
              Rs. {totals.remainingPayable.toLocaleString("en-PK")}
            </div>
          </div>
        </div>

        {/* SECTION 3: AUTO-CALCULATING SALARY PAYOUT & ADVANCE CALCULATOR */}
        <div
          style={{
            background: "linear-gradient(135deg, #f5fcf8 0%, #e4f3eb 100%)",
            border: "2px solid #32866a",
            borderRadius: 16,
            padding: "16px 18px",
            marginBottom: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Calculator size={19} color="#1f6b4e" />
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: 15.5,
                    fontWeight: 800,
                    color: "#1b3d2f",
                  }}
                >
                  Auto-Calculating Teacher Salary &amp; Advance Payout Calculator
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: "#416354" }}>
                  Record salary given/received by teacher — if remaining payable is Rs. 0 (or extra is paid), surplus records automatically as <strong>Advance Salary</strong>
                </p>
              </div>
            </div>

            {totals.remainingPayable > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setPaidNowInput(String(totals.remainingPayable));
                  setDeductionNowInput("0");
                }}
                style={{
                  padding: "7px 12px",
                  borderRadius: 9,
                  border: "1px solid #276e56",
                  background: "#ffffff",
                  color: "#1f6b4e",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Pay Full Remaining (Rs.{" "}
                {totals.remainingPayable.toLocaleString("en-PK")})
              </button>
            ) : (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "6px 11px",
                  borderRadius: 9,
                  background: "#eef4ff",
                  border: "1px solid #bdd3f7",
                  color: "#295296",
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                <Sparkles size={14} /> Rs. 0 Payable — Payouts Record as Advance
              </span>
            )}
          </div>

          <form onSubmit={handleApplySalaryDisbursement}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 800,
                    marginBottom: 4,
                    color: "#2b4d3e",
                  }}
                >
                  Salary Given / Received (Rs.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={paidNowInput}
                  onChange={(e) => setPaidNowInput(e.target.value)}
                  placeholder="Enter amount Rs."
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1.5px solid #32866a",
                    background: "#ffffff",
                    fontSize: 14,
                    fontWeight: 800,
                    color: "#1f6b4e",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 800,
                    marginBottom: 4,
                    color: "#2b4d3e",
                  }}
                >
                  Advance For Month (If Extra)
                </label>
                <input
                  type="text"
                  value={advanceForMonth}
                  onChange={(e) => setAdvanceForMonth(e.target.value)}
                  placeholder="e.g. January 2027"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid #9ab7e8",
                    background: "#f8fbff",
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#295296",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 800,
                    marginBottom: 4,
                    color: "#2b4d3e",
                  }}
                >
                  Leave / Tax Deduction (Rs.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={deductionNowInput}
                  onChange={(e) => setDeductionNowInput(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid #b7d6c6",
                    background: "#ffffff",
                    fontSize: 13.5,
                    fontWeight: 700,
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 800,
                    marginBottom: 4,
                    color: "#2b4d3e",
                  }}
                >
                  Payment Mode
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid #b7d6c6",
                    background: "#ffffff",
                    fontSize: 13.5,
                    fontWeight: 700,
                  }}
                >
                  <option value="Cash">Cash Counter</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Easypaisa / JazzCash">
                    Easypaisa / JazzCash
                  </option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 800,
                    marginBottom: 4,
                    color: "#2b4d3e",
                  }}
                >
                  Voucher / Remarks (Optional)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="e.g. Received by Teacher"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid #b7d6c6",
                    background: "#ffffff",
                    fontSize: 13,
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "12px 14px",
                borderRadius: 12,
                background: "#ffffff",
                border: "1px solid #bfe3cf",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 18,
                  fontSize: 13,
                }}
              >
                <div>
                  <span
                    style={{ color: "#5c7569", display: "block", fontSize: 11 }}
                  >
                    Current Payable
                  </span>
                  <strong>
                    Rs. {totals.remainingPayable.toLocaleString("en-PK")}
                  </strong>
                </div>

                <div>
                  <span
                    style={{ color: "#1f6b4e", display: "block", fontSize: 11 }}
                  >
                    Given / Received Now
                  </span>
                  <strong style={{ color: "#1f6b4e" }}>
                    Rs. {calcPaidNow.toLocaleString("en-PK")}
                  </strong>
                </div>

                <div>
                  <span
                    style={{ color: "#be4b68", display: "block", fontSize: 11 }}
                  >
                    Remaining Payable
                  </span>
                  <strong
                    style={{
                      fontSize: 15,
                      color: calcRemainingAfter > 0 ? "#be4b68" : "#1f6b4e",
                    }}
                  >
                    Rs. {calcRemainingAfter.toLocaleString("en-PK")}
                  </strong>
                </div>

                {calcAdvanceGivenNow > 0 && (
                  <div
                    style={{
                      padding: "2px 10px",
                      borderRadius: 8,
                      background: "#eef4ff",
                      border: "1px solid #bdd3f7",
                    }}
                  >
                    <span
                      style={{
                        color: "#295296",
                        display: "block",
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      Advance Salary ({advanceForMonth})
                    </span>
                    <strong style={{ color: "#295296", fontSize: 14.5 }}>
                      + Rs. {calcAdvanceGivenNow.toLocaleString("en-PK")}
                    </strong>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  applyingPayment || (calcPaidNow <= 0 && calcDedNow <= 0)
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "10px 18px",
                  borderRadius: 11,
                  border: "1px solid #276e56",
                  background:
                    calcPaidNow > 0 || calcDedNow > 0 ? "#32866a" : "#a7b8b1",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 800,
                  cursor:
                    calcPaidNow > 0 || calcDedNow > 0
                      ? "pointer"
                      : "not-allowed",
                }}
              >
                {applyingPayment ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                {calcAdvanceGivenNow > 0
                  ? "Record Salary & Save Advance"
                  : "Record Salary Paid"}
              </button>
            </div>
          </form>
        </div>

        {/* SECTION 4: FULL EDITABLE SALARY & ADVANCE LEDGER TABLE */}
        <div
          style={{
            background: "#ffffff",
            border: "1.5px solid #dfc99f",
            borderRadius: 16,
            padding: "16px 18px",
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
              <Wallet size={18} color="#276e56" />
              <div>
                <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 800 }}>
                  Complete Teacher Salary &amp; Advance Ledger (Editable)
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: "#7d705e" }}>
                  Add monthly salary, advance salary, or bonus — or edit any row directly
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 14px",
                borderRadius: 11,
                border: "1px solid #276e56",
                background: showAddForm ? "#e3f4ec" : "#32866a",
                color: showAddForm ? "#1f6b4e" : "#ffffff",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Plus size={15} />{" "}
              {showAddForm
                ? "Close Form"
                : "Add Monthly Salary / Advance / Bonus"}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddNewSalaryEntry}
              style={{
                background: "#f5fcf8",
                border: "1px solid #bfe3cf",
                borderRadius: 14,
                padding: "14px",
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: 10,
                }}
              >
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Salary Head
                  </label>
                  <select
                    value={newEntry.title}
                    onChange={(e) =>
                      setNewEntry({ ...newEntry, title: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #b7d6c6",
                      fontSize: 13,
                      background: "#ffffff",
                    }}
                  >
                    <option value="Monthly Salary">Monthly Salary</option>
                    <option value="Advance Salary">
                      Advance Salary (Next Month)
                    </option>
                    <option value="Bonus / Extra Duty">
                      Bonus / Extra Duty
                    </option>
                    <option value="Previous Salary Arrears">
                      Previous Salary Arrears
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Month
                  </label>
                  <input
                    type="text"
                    value={newEntry.month}
                    onChange={(e) =>
                      setNewEntry({ ...newEntry, month: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #b7d6c6",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Salary Amount (Rs.)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newEntry.amount}
                    onChange={(e) =>
                      setNewEntry({ ...newEntry, amount: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #b7d6c6",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Bonus / Allowance (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newEntry.bonus}
                    onChange={(e) =>
                      setNewEntry({ ...newEntry, bonus: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #b7d6c6",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Deduction (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newEntry.deduction}
                    onChange={(e) =>
                      setNewEntry({ ...newEntry, deduction: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #b7d6c6",
                      fontSize: 13,
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Already Paid Now (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newEntry.paid_amount}
                    onChange={(e) =>
                      setNewEntry({ ...newEntry, paid_amount: e.target.value })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #b7d6c6",
                      fontSize: 13,
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  marginTop: 12,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "#ffffff",
                  border: "1px solid #bfe3cf",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  fontSize: 12.5,
                }}
              >
                <div>
                  Net Salary:{" "}
                  <strong>Rs. {addNet.toLocaleString("en-PK")}</strong> • Paid:{" "}
                  <strong style={{ color: "#1f6b4e" }}>
                    Rs. {addPaid.toLocaleString("en-PK")}
                  </strong>{" "}
                  • Remaining:{" "}
                  <strong
                    style={{ color: addRem > 0 ? "#be4b68" : "#1f6b4e" }}
                  >
                    Rs. {addRem.toLocaleString("en-PK")}
                  </strong>
                </div>

                <button
                  type="submit"
                  disabled={addingRecord}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 16px",
                    borderRadius: 10,
                    border: "1px solid #276e56",
                    background: "#32866a",
                    color: "#ffffff",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {addingRecord ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
                  Save Salary Record
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <p style={{ fontSize: 13, color: "#7d705e", padding: "14px 0" }}>
              Loading teacher salary records...
            </p>
          ) : salaryRecords.length === 0 ? (
            <p style={{ fontSize: 13, color: "#7d705e", padding: "14px 0" }}>
              No salary entries recorded yet. Click{" "}
              <strong>Add Monthly Salary / Advance / Bonus</strong> above to
              record this teacher&apos;s salary.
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
                    <th style={{ padding: "10px 8px" }}>Salary Head / Month</th>
                    <th style={{ padding: "10px 8px" }}>Base + Bonus</th>
                    <th style={{ padding: "10px 8px" }}>Deduction</th>
                    <th style={{ padding: "10px 8px" }}>Paid / Received</th>
                    <th style={{ padding: "10px 8px" }}>Remaining</th>
                    <th style={{ padding: "10px 8px" }}>Status</th>
                    <th style={{ padding: "10px 8px", textAlign: "right" }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {salaryRecords.map((row) => {
                    const isEditing = editingId === row.id;
                    const isAdvance =
                      row.status.toLowerCase() === "advance" ||
                      row.title.toLowerCase().includes("advance salary");
                    const gross =
                      Number(row.amount || 0) + Number(row.bonus || 0);
                    const net = Math.max(0, gross - Number(row.deduction || 0));
                    const paidVal = isAdvance
                      ? Number(row.paid_amount || gross)
                      : row.status.toLowerCase() === "paid"
                      ? net
                      : Math.min(net, Number(row.paid_amount || 0));
                    const remVal = isAdvance ? 0 : Math.max(0, net - paidVal);

                    if (isEditing) {
                      return (
                        <tr
                          key={row.id}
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
                                setEditDraft({
                                  ...editDraft,
                                  title: e.target.value,
                                })
                              }
                              style={{
                                width: "100%",
                                minWidth: 115,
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
                                setEditDraft({
                                  ...editDraft,
                                  month: e.target.value,
                                })
                              }
                              style={{
                                width: "100%",
                                minWidth: 115,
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
                                setEditDraft({
                                  ...editDraft,
                                  amount: e.target.value,
                                })
                              }
                              style={{
                                width: 82,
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
                              value={editDraft.deduction}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  deduction: e.target.value,
                                })
                              }
                              style={{
                                width: 72,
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
                                width: 82,
                                padding: "6px 8px",
                                borderRadius: 7,
                                border: "1px solid #c5a05d",
                                fontSize: 12.5,
                              }}
                            />
                          </td>

                          <td
                            style={{
                              padding: "10px 8px",
                              fontWeight: 800,
                              color: editRem > 0 ? "#be4b68" : "#1f6b4e",
                            }}
                          >
                            Rs. {editRem.toLocaleString("en-PK")}
                          </td>

                          <td style={{ padding: "10px 8px" }}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 8px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 800,
                                textTransform: "uppercase",
                                background: "#dff0e7",
                                color: "#276e56",
                              }}
                            >
                              {editAutoStatus}
                            </span>
                          </td>

                          <td
                            style={{
                              padding: "10px 8px",
                              textAlign: "right",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <button
                              type="button"
                              disabled={savingId === row.id}
                              onClick={() => saveEditedRow(row.id)}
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
                              onClick={() => setEditingId(null)}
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
                        key={row.id}
                        style={{
                          borderBottom: "1px solid #efe7d8",
                          background: isAdvance ? "#f8fbff" : "transparent",
                        }}
                      >
                        <td style={{ padding: "11px 8px" }}>
                          <strong style={{ display: "block", color: "#2b2115" }}>
                            {row.title}
                          </strong>
                          {row.month && (
                            <span style={{ fontSize: 11.5, color: "#7d705e" }}>
                              {row.month}
                            </span>
                          )}
                          {row.remarks && (
                            <div
                              style={{
                                fontSize: 11,
                                color: "#6d5c46",
                                marginTop: 2,
                              }}
                            >
                              {row.remarks}
                            </div>
                          )}
                        </td>

                        <td style={{ padding: "11px 8px", fontWeight: 700 }}>
                          Rs. {gross.toLocaleString("en-PK")}
                        </td>

                        <td style={{ padding: "11px 8px", color: "#be4b68" }}>
                          Rs.{" "}
                          {Number(row.deduction || 0).toLocaleString("en-PK")}
                        </td>

                        <td
                          style={{
                            padding: "11px 8px",
                            color: "#1f6b4e",
                            fontWeight: 800,
                          }}
                        >
                          Rs. {paidVal.toLocaleString("en-PK")}
                        </td>

                        <td
                          style={{
                            padding: "11px 8px",
                            fontWeight: 800,
                            color: isAdvance
                              ? "#295296"
                              : remVal > 0
                              ? "#be4b68"
                              : "#276e56",
                          }}
                        >
                          {isAdvance
                            ? "Advance Salary"
                            : `Rs. ${remVal.toLocaleString("en-PK")}`}
                        </td>

                        <td style={{ padding: "11px 8px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 9px",
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 800,
                              textTransform: "uppercase",
                              background: isAdvance
                                ? "#eef4ff"
                                : row.status.toLowerCase() === "paid"
                                ? "#dff0e7"
                                : row.status.toLowerCase() === "partial"
                                ? "#f8ecd1"
                                : "#f8e4ea",
                              color: isAdvance
                                ? "#295296"
                                : row.status.toLowerCase() === "paid"
                                ? "#276e56"
                                : row.status.toLowerCase() === "partial"
                                ? "#8f6922"
                                : "#be4b68",
                            }}
                          >
                            {isAdvance ? "ADVANCE" : row.status}
                          </span>
                        </td>

                        <td
                          style={{
                            padding: "11px 8px",
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => startEditingRow(row)}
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

                          {!isAdvance && row.status.toLowerCase() !== "paid" && (
                            <button
                              type="button"
                              disabled={savingId === row.id}
                              onClick={() => handleQuickMarkPaid(row)}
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
                            disabled={savingId === row.id}
                            onClick={() => handleDeleteRow(row.id)}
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

        {/* COMPUTER-GENERATED FOOTER */}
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
            <strong>Computer-Generated Salary &amp; Advance Voucher:</strong>{" "}
            Valid without manual stamp or physical signature.
          </span>
          <span>
            Printed: {new Date().toLocaleString("en-PK")} • ZAMORA Portal
          </span>
        </div>
      </div>
    </div>
  );
}
