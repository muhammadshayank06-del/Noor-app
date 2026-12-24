"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "../../lib/supabase";
import { sendFeeReceiptToGuardianWhatsApp } from "../../lib/whatsappFeeReceipt";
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
  ClipboardList,
  ShieldCheck,
  Save,
  Loader2,
  Calculator,
  CheckCircle2,
  CalendarPlus,
  Sparkles,
  MessageCircle,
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
  department?: string | null;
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
  receipt_no?: string | null;
  amount: number;
  fines: number;
  paid_amount: number;
  discount: number;
  balance: number;
  status: "unpaid" | "partial" | "paid";
  due_date?: string | null;
  paid_at?: string | null;
  remarks?: string | null;
  created_at?: string | null;
};

type FeeBalanceRpc = {
  original_fee: number;
  total_fines: number;
  total_discounts: number;
  total_payments: number;
  total_due: number;
  balance: number;
};

type PaymentHistoryRow = {
  id: string;
  fee_record_id: string;
  student_id: string;
  amount: number;
  payment_method: string;
  receipt_no: string;
  payment_date: string;
  notes?: string | null;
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

type PrintPaperSize = "A4" | "A5" | "A6" | "THERMAL_80" | "THERMAL_58";

type NextMonthSlipData = {
  challanNo: string;
  targetMonth: string;
  dueDate: string;
  previousRemainingBalance: number;
  currentMonthTuition: number;
  transportFee: number;
  examOrLabFee: number;
  otherCharges: number;
  otherChargesLabel: string;
  discount: number;
  lateFineAfterDueDate: number;
  currentMonthNet: number;
  grandTotalPayable: number;
  totalAfterDueDate: number;
  remarks: string;
};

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
    rowPadding: string;
    padding: string;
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
    rowPadding: "7px 8px",
    padding: "14px 16px",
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
    rowPadding: "5px 6px",
    padding: "10px 12px",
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
    rowPadding: "3px 4px",
    padding: "6px 7px",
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
    rowPadding: "3px 2px",
    padding: "5px 5px",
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
    rowPadding: "2.5px 1px",
    padding: "4px 4px",
    isThermal: true,
    maxRows: 10,
  },
};

type Props = {
  student: MasterStudentProfile;
  institutionId: string;
  institutionName: string;
  onClose: () => void;
};

// Matches Student Portal & Fee Management statuses: 'unpaid' | 'partial' | 'paid'
function normalizePortalStatus(
  paid: number,
  netDue: number,
  rawStatus?: string
): "unpaid" | "partial" | "paid" {
  if (netDue <= 0 || paid >= netDue) return "paid";
  if (paid > 0) return "partial";
  const s = (rawStatus || "").toLowerCase();
  if (s === "paid") return "paid";
  if (s === "partial") return "partial";
  return "unpaid";
}

function mapPaymentMethodForDb(uiMethod: string): string {
  const m = uiMethod.toLowerCase();
  if (m.includes("bank")) return "bank";
  if (m.includes("easypaisa") || m.includes("jazzcash") || m.includes("online"))
    return "online";
  if (m.includes("card")) return "card";
  if (m.includes("cheque")) return "cheque";
  if (m.includes("cash")) return "cash";
  return "other";
}

function getNextMonthLabel(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function getNextMonthDefaultDueDate(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  d.setDate(10);
  return d.toISOString().slice(0, 10);
}

function deriveFeeMonthLabel(r: {
  billing_month?: unknown;
  month?: unknown;
  due_date?: unknown;
}): string {
  if (r.billing_month != null && String(r.billing_month).trim()) {
    return String(r.billing_month).trim();
  }
  if (r.month != null && String(r.month).trim()) {
    return String(r.month).trim();
  }
  if (r.due_date != null && String(r.due_date).trim()) {
    const parsed = new Date(String(r.due_date));
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
    }
  }
  return "";
}

export default function StudentMasterRecordModal({
  student,
  institutionId,
  institutionName,
  onClose,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [printSize, setPrintSize] = useState<PrintPaperSize>("A4");
  const printSheetRef = useRef<HTMLDivElement | null>(null);
  const nextMonthSlipRef = useRef<HTMLDivElement | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{
    type: "success" | "error";
    text: string;
    whatsappUrl?: string;
  } | null>(null);

  // Fee ledger & payment history state (synced with Student Portal)
  const [feeRecords, setFeeRecords] = useState<FeeRecordRow[]>([]);
  const [resolvedDepartment, setResolvedDepartment] = useState<string>(
    student.department || ""
  );
  const displayDepartment =
    student.department?.trim() || resolvedDepartment.trim() || "—";

  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryRow[]>([]);
  const [editingFeeId, setEditingFeeId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    title: "",
    month: "",
    amount: "0",
    paid_amount: "0",
    discount: "0",
    status: "unpaid" as "unpaid" | "partial" | "paid",
    due_date: "",
    remarks: "",
  });

  // Auto-Calculating Lump-Sum Payment Calculator State
  const [receivedInput, setReceivedInput] = useState("");
  const [extraDiscountInput, setExtraDiscountInput] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentNote, setPaymentNote] = useState("");
  const [applyingPayment, setApplyingPayment] = useState(false);
  const [lastReceiptSummary, setLastReceiptSummary] = useState<{
    receiptNo: string;
    date: string;
    previousBalance: number;
    receivedNow: number;
    discountNow: number;
    remainingAfter: number;
    method: string;
    feeRecordId?: string;
    notes?: string;
    whatsappUrl?: string;
  } | null>(null);

  // Add New Fee / Previous Balance / Fine Form State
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
    due_date: new Date().toISOString().slice(0, 10),
    remarks: "",
  });

  // Auto Next-Month Fee Slip / Challan Generator State
  const [showNextMonthGenerator, setShowNextMonthGenerator] = useState(false);
  const [generatingNextSlip, setGeneratingNextSlip] = useState(false);
  const [nextMonthForm, setNextMonthForm] = useState({
    targetMonth: getNextMonthLabel(),
    dueDate: getNextMonthDefaultDueDate(),
    currentMonthTuition: "",
    transportFee: "0",
    examOrLabFee: "0",
    otherCharges: "0",
    otherChargesLabel: "Activity / Misc Fee",
    discount: "0",
    lateFineAfterDueDate: "200",
    saveToLedger: true,
    remarks: "Payable at Admin Office / Accounts Counter before due date.",
  });
  const [generatedNextSlip, setGeneratedNextSlip] =
    useState<NextMonthSlipData | null>(null);

  // Read-only Attendance & Exam summaries
  const [attendance, setAttendance] = useState<AttendanceSummary>({
    totalDays: 0,
    presentDays: 0,
    absentDays: 0,
    leaveDays: 0,
    percentage: 0,
  });
  const [examResults, setExamResults] = useState<ExamResultRow[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user?.id) {
        setCurrentUserId(data.user.id);
      }
    });
  }, []);

  const loadStudentFullData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);

    const [feesRes, paymentsRes, attRes, resultsRes, studentDeptRes] =
      await Promise.all([
        supabase
          .from("fee_records")
          .select("*")
          .eq("student_id", student.id)
          .eq("institution_id", institutionId)
          .order("created_at", { ascending: true }),
        supabase
          .from("fee_payments")
          .select(
            "id, fee_record_id, student_id, amount, payment_method, receipt_no, payment_date, notes"
          )
          .eq("student_id", student.id)
          .eq("institution_id", institutionId)
          .order("payment_date", { ascending: false }),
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
        supabase
          .from("students")
          .select("department")
          .eq("id", student.id)
          .maybeSingle(),
      ]);

    if (
      !studentDeptRes.error &&
      studentDeptRes.data?.department &&
      String(studentDeptRes.data.department).trim()
    ) {
      setResolvedDepartment(String(studentDeptRes.data.department).trim());
    }

    const loadedPayments = (!paymentsRes.error && paymentsRes.data
      ? paymentsRes.data
      : []) as PaymentHistoryRow[];
    setPaymentHistory(loadedPayments);

    if (!feesRes.error && feesRes.data) {
      const rawRows = feesRes.data as Array<Record<string, unknown>>;

      // Query get_fee_balance RPC for every fee_record so numbers match Student Portal 100%
      const normalized = await Promise.all(
        rawRows.map(async (r) => {
          const recordId = String(r.id);
          let rpcBal: FeeBalanceRpc | null = null;

          if (supabase) {
            const { data: balData } = await supabase.rpc("get_fee_balance", {
              p_fee_record_id: recordId,
            });
            const first = Array.isArray(balData) ? balData[0] : balData;
            if (first) {
              rpcBal = {
                original_fee: Number(first.original_fee || 0),
                total_fines: Number(first.total_fines || 0),
                total_discounts: Number(first.total_discounts || 0),
                total_payments: Number(first.total_payments || 0),
                total_due: Number(first.total_due || 0),
                balance: Number(first.balance || 0),
              };
            }
          }

          const amt = rpcBal ? rpcBal.original_fee : Number(r.amount || 0);
          const fines = rpcBal ? rpcBal.total_fines : 0;
          const disc = rpcBal
            ? rpcBal.total_discounts
            : Number(r.discount || 0);

          // Sum payments from fee_payments table if RPC isn't available
          const paymentsForRecord = loadedPayments
            .filter((p) => p.fee_record_id === recordId)
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);

          const paid = rpcBal
            ? rpcBal.total_payments
            : paymentsForRecord > 0
            ? paymentsForRecord
            : Number(r.paid_amount || 0);

          const netDue = rpcBal
            ? rpcBal.total_due
            : Math.max(0, amt + fines - disc);

          const balance = rpcBal
            ? rpcBal.balance
            : Math.max(0, netDue - paid);

          const displayStatus = normalizePortalStatus(
            paid,
            netDue,
            String(r.status || "unpaid")
          );

          return {
            id: recordId,
            student_id: String(r.student_id),
            institution_id: String(r.institution_id),
            fee_type: r.fee_type != null ? String(r.fee_type) : null,
            month: deriveFeeMonthLabel(r) || null,
            title:
              r.title != null
                ? String(r.title)
                : r.fee_type != null
                ? String(r.fee_type)
                : r.receipt_no != null
                ? `Fee Bill (${String(r.receipt_no)})`
                : "Monthly Tuition Fee",
            receipt_no: r.receipt_no != null ? String(r.receipt_no) : null,
            amount: amt,
            fines,
            paid_amount: paid,
            discount: disc,
            balance,
            status: displayStatus,
            due_date: r.due_date != null ? String(r.due_date) : null,
            paid_at: r.paid_at != null ? String(r.paid_at) : null,
            remarks: r.remarks != null ? String(r.remarks) : null,
            created_at: r.created_at != null ? String(r.created_at) : null,
          } satisfies FeeRecordRow;
        })
      );

      setFeeRecords(normalized);

      const latestTuition = [...normalized]
        .reverse()
        .find((x) =>
          (x.title || x.fee_type || "").toLowerCase().includes("tuition")
        );
      if (latestTuition && latestTuition.amount > 0) {
        setNextMonthForm((prev) => ({
          ...prev,
          currentMonthTuition:
            prev.currentMonthTuition || String(latestTuition.amount),
        }));
      }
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

  // Real-time Auto-Calculated Totals synced with Student Portal
  const totals = feeRecords.reduce(
    (acc, item) => {
      const gross = Number(item.amount || 0) + Number(item.fines || 0);
      const disc = Number(item.discount || 0);
      const netDue = Math.max(0, gross - disc);
      const paid = Number(item.paid_amount || 0);
      const balance = Math.max(0, Number(item.balance ?? netDue - paid));

      acc.totalBilled += gross;
      acc.totalDiscount += disc;
      acc.totalNetFee += netDue;
      acc.totalPaid += paid;
      acc.netReceivable += balance;
      return acc;
    },
    {
      totalBilled: 0,
      totalDiscount: 0,
      totalNetFee: 0,
      totalPaid: 0,
      netReceivable: 0,
    }
  );

  // Live Preview Calculations for Lump-Sum Payment Calculator
  const calcReceivedNow = Math.max(0, Number(receivedInput) || 0);
  const calcDiscountNow = Math.max(0, Number(extraDiscountInput) || 0);
  const calcTotalSettled = calcReceivedNow + calcDiscountNow;
  const calcRemainingAfter = Math.max(
    0,
    totals.netReceivable - calcTotalSettled
  );
  const calcOverpayment =
    calcTotalSettled > totals.netReceivable
      ? calcTotalSettled - totals.netReceivable
      : 0;

  // Live Preview Calculations for Add New Fee Form
  const newGross = Math.max(0, Number(newFee.amount) || 0);
  const newDisc = Math.max(0, Number(newFee.discount) || 0);
  const newNet = Math.max(0, newGross - newDisc);
  const newPaid = Math.min(
    newNet,
    Math.max(0, Number(newFee.paid_amount) || 0)
  );
  const newRemaining = Math.max(0, newNet - newPaid);

  // Live Preview Calculations for Auto Next-Month Fee Slip Generator
  const nmTuition = Math.max(0, Number(nextMonthForm.currentMonthTuition) || 0);
  const nmTransport = Math.max(0, Number(nextMonthForm.transportFee) || 0);
  const nmExamLab = Math.max(0, Number(nextMonthForm.examOrLabFee) || 0);
  const nmOther = Math.max(0, Number(nextMonthForm.otherCharges) || 0);
  const nmDiscount = Math.max(0, Number(nextMonthForm.discount) || 0);
  const nmLateFine = Math.max(
    0,
    Number(nextMonthForm.lateFineAfterDueDate) || 0
  );
  const nmCurrentGross = nmTuition + nmTransport + nmExamLab + nmOther;
  const nmCurrentNet = Math.max(0, nmCurrentGross - nmDiscount);
  const nmPreviousRemaining = totals.netReceivable;
  const nmGrandTotal = nmPreviousRemaining + nmCurrentNet;
  const nmAfterDueDateTotal = nmGrandTotal + nmLateFine;

  // Helper: Record payment into `fee_payments` AND sync `fee_records.status` so Student Portal updates immediately
  async function syncPaymentToPortalTables(params: {
    feeRecordId: string;
    amountPaid: number;
    method: string;
    paymentDateIso: string;
    notes?: string;
    newRemainingBalance: number;
  }): Promise<string | null> {
    if (!supabase || params.amountPaid <= 0) return null;

    const dbMethod = mapPaymentMethodForDb(params.method);

    const { data: insertedPayment, error: payErr } = await supabase
      .from("fee_payments")
      .insert({
        institution_id: institutionId,
        fee_record_id: params.feeRecordId,
        student_id: student.id,
        amount: params.amountPaid,
        payment_method: dbMethod,
        payment_date: params.paymentDateIso,
        received_by: currentUserId || null,
        notes: params.notes || null,
      })
      .select("receipt_no")
      .maybeSingle();

    if (payErr) {
      throw new Error(`Payment ledger sync error: ${payErr.message}`);
    }

    const portalStatus: "paid" | "partial" =
      params.newRemainingBalance <= 0 ? "paid" : "partial";

    await supabase
      .from("fee_records")
      .update({
        status: portalStatus,
        paid_at: portalStatus === "paid" ? params.paymentDateIso : null,
      })
      .eq("id", params.feeRecordId)
      .eq("institution_id", institutionId);

    return insertedPayment?.receipt_no || null;
  }

  // Apply Auto-Calculated Lump-Sum Payment across Pending / Partial Fee Rows + Sync Student Portal + Send WhatsApp
  async function handleApplyAutoPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    if (calcReceivedNow <= 0 && calcDiscountNow <= 0) {
      setBannerMsg({
        type: "error",
        text: "Enter the amount received or concession discount to calculate and save.",
      });
      return;
    }

    if (totals.netReceivable <= 0) {
      setBannerMsg({
        type: "error",
        text: "This student has Rs. 0 remaining balance. Add a new fee entry first if needed.",
      });
      return;
    }

    setApplyingPayment(true);
    setBannerMsg(null);

    const previousBalanceSnapshot = totals.netReceivable;
    let remainingCashToAllocate = calcReceivedNow;
    let remainingDiscountToAllocate = calcDiscountNow;
    const nowIso = new Date().toISOString();
    let firstAffectedFeeId: string | undefined;
    let officialReceiptNo: string | null = null;

    try {
      for (const row of feeRecords) {
        if (remainingCashToAllocate <= 0 && remainingDiscountToAllocate <= 0) {
          break;
        }

        const rowDue = Math.max(0, Number(row.balance || 0));
        if (rowDue <= 0) continue;

        if (!firstAffectedFeeId) {
          firstAffectedFeeId = row.id;
        }

        const discApplied = Math.min(rowDue, remainingDiscountToAllocate);
        remainingDiscountToAllocate -= discApplied;

        const dueAfterDisc = Math.max(0, rowDue - discApplied);
        const cashApplied = Math.min(dueAfterDisc, remainingCashToAllocate);
        remainingCashToAllocate -= cashApplied;

        const newRowRemaining = Math.max(0, dueAfterDisc - cashApplied);
        const updatedDiscount = Number(row.discount || 0) + discApplied;
        const updatedPaid = Number(row.paid_amount || 0) + cashApplied;
        const portalStatus: "unpaid" | "partial" | "paid" =
          newRowRemaining <= 0
            ? "paid"
            : updatedPaid > 0
            ? "partial"
            : "unpaid";

        // Update fee_records discount/status
        await supabase
          .from("fee_records")
          .update({
            discount: updatedDiscount,
            paid_amount: updatedPaid,
            status: portalStatus,
            paid_at: portalStatus === "paid" ? nowIso : row.paid_at,
          })
          .eq("id", row.id)
          .eq("institution_id", institutionId);

        // Insert into fee_payments so Student Portal ("My Fee Bills" & "Payment History") updates immediately
        if (cashApplied > 0) {
          const generatedNo = await syncPaymentToPortalTables({
            feeRecordId: row.id,
            amountPaid: cashApplied,
            method: paymentMethod,
            paymentDateIso: nowIso,
            notes: paymentNote.trim() || undefined,
            newRemainingBalance: newRowRemaining,
          });
          if (generatedNo && !officialReceiptNo) {
            officialReceiptNo = generatedNo;
          }
        }
      }
    } catch (err) {
      setApplyingPayment(false);
      setBannerMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not record payment.",
      });
      return;
    }

    const receiptNo =
      officialReceiptNo || `RCP-${Date.now().toString().slice(-6)}`;
    const summaryNote = [
      `Prev Balance: Rs. ${previousBalanceSnapshot.toLocaleString("en-PK")}`,
      calcDiscountNow > 0
        ? `Concession: Rs. ${calcDiscountNow.toLocaleString("en-PK")}`
        : null,
      `Remaining Balance: Rs. ${calcRemainingAfter.toLocaleString("en-PK")}`,
      paymentNote.trim() || null,
    ]
      .filter(Boolean)
      .join(" | ");

    // Send full student profile & fee receipt directly to Guardian's WhatsApp
    const waResult = await sendFeeReceiptToGuardianWhatsApp({
      studentId: student.id,
      feeRecordId: firstAffectedFeeId || null,
      paidAmount: calcReceivedNow,
      paymentMethod,
      receiptNo,
      paymentDate: nowIso,
      notes: summaryNote,
    });

    setLastReceiptSummary({
      receiptNo,
      date: new Date().toLocaleString("en-PK"),
      previousBalance: previousBalanceSnapshot,
      receivedNow: calcReceivedNow,
      discountNow: calcDiscountNow,
      remainingAfter: calcRemainingAfter,
      method: paymentMethod,
      feeRecordId: firstAffectedFeeId,
      notes: summaryNote,
      whatsappUrl: waResult.whatsappUrl,
    });

    setReceivedInput("");
    setExtraDiscountInput("0");
    setPaymentNote("");
    setApplyingPayment(false);
    setBannerMsg({
      type: "success",
      text: waResult.ok
        ? `Payment of Rs. ${calcReceivedNow.toLocaleString(
            "en-PK"
          )} synced to Student Portal! Remaining: Rs. ${calcRemainingAfter.toLocaleString(
            "en-PK"
          )}. Opening Guardian's WhatsApp...`
        : `Payment of Rs. ${calcReceivedNow.toLocaleString(
            "en-PK"
          )} synced to Student Portal! Remaining: Rs. ${calcRemainingAfter.toLocaleString(
            "en-PK"
          )}. (${waResult.error || "WhatsApp number missing"})`,
      whatsappUrl: waResult.whatsappUrl,
    });

    await loadStudentFullData();
  }

  function startEditingFee(fee: FeeRecordRow) {
    setBannerMsg(null);
    setEditingFeeId(fee.id);
    setEditDraft({
      title: fee.title || fee.fee_type || "Monthly Tuition Fee",
      month: fee.month || "",
      amount: String(fee.amount ?? 0),
      paid_amount: String(fee.paid_amount ?? 0),
      discount: String(fee.discount ?? 0),
      status: fee.status,
      due_date: fee.due_date ? fee.due_date.slice(0, 10) : "",
      remarks: fee.remarks || "",
    });
  }

  const editGross = Math.max(0, Number(editDraft.amount) || 0);
  const editDisc = Math.max(0, Number(editDraft.discount) || 0);
  const editNet = Math.max(0, editGross - editDisc);
  const editPaid = Math.min(
    editNet,
    Math.max(0, Number(editDraft.paid_amount) || 0)
  );
  const editRemaining = Math.max(0, editNet - editPaid);
  const editAutoStatus: "unpaid" | "partial" | "paid" =
    editNet === 0 || editPaid >= editNet
      ? "paid"
      : editPaid > 0
      ? "partial"
      : "unpaid";

  async function saveEditedFee(feeId: string) {
    if (!supabase) return;
    setSavingId(feeId);
    setBannerMsg(null);

    const existingFee = feeRecords.find((f) => f.id === feeId);
    const previousPaid = existingFee ? Number(existingFee.paid_amount || 0) : 0;
    const nowIso = new Date().toISOString();

    const { error } = await supabase
      .from("fee_records")
      .update({
        amount: editGross,
        discount: editDisc,
        paid_amount: editPaid,
        status: editAutoStatus,
        due_date: editDraft.due_date || null,
        paid_at: editAutoStatus === "paid" ? nowIso : null,
      })
      .eq("id", feeId)
      .eq("institution_id", institutionId);

    if (error) {
      setSavingId(null);
      setBannerMsg({
        type: "error",
        text: `Could not update fee record: ${error.message}`,
      });
      return;
    }

    // If paid amount increased during edit, insert the difference into fee_payments for Student Portal
    const paidDiff = editPaid - previousPaid;
    if (paidDiff > 0) {
      try {
        await syncPaymentToPortalTables({
          feeRecordId: feeId,
          amountPaid: paidDiff,
          method: "cash",
          paymentDateIso: nowIso,
          notes: "Adjusted via Admin Fee Ledger",
          newRemainingBalance: editRemaining,
        });
      } catch (syncErr) {
        setSavingId(null);
        setBannerMsg({
          type: "error",
          text:
            syncErr instanceof Error
              ? syncErr.message
              : "Could not sync payment to portal.",
        });
        return;
      }
    } else if (editPaid === 0 && previousPaid > 0) {
      // If admin reset paid amount to 0 (Unpaid), clear fee_payments for this bill so Student Portal shows UNPAID
      await supabase
        .from("fee_payments")
        .delete()
        .eq("fee_record_id", feeId)
        .eq("institution_id", institutionId);
    }

    setSavingId(null);
    setEditingFeeId(null);
    setBannerMsg({
      type: "success",
      text: "Fee row saved and synced with Student Portal.",
    });
    await loadStudentFullData();
  }

  async function handleQuickMarkPaid(fee: FeeRecordRow) {
    if (!supabase) return;
    setSavingId(fee.id);
    setBannerMsg(null);

    const remainingToPay = Math.max(0, Number(fee.balance || 0));
    const nowIso = new Date().toISOString();

    if (remainingToPay <= 0) {
      await supabase
        .from("fee_records")
        .update({ status: "paid", paid_at: nowIso })
        .eq("id", fee.id)
        .eq("institution_id", institutionId);

      setSavingId(null);
      await loadStudentFullData();
      return;
    }

    let officialReceiptNo: string | null = null;
    try {
      officialReceiptNo = await syncPaymentToPortalTables({
        feeRecordId: fee.id,
        amountPaid: remainingToPay,
        method: "cash",
        paymentDateIso: nowIso,
        notes: `${fee.title || fee.fee_type || "Fee Bill"} (${
          fee.receipt_no || fee.month || "Full Payment"
        })`,
        newRemainingBalance: 0,
      });
    } catch (err) {
      setSavingId(null);
      setBannerMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not mark paid.",
      });
      return;
    }

    setSavingId(null);

    const waResult = await sendFeeReceiptToGuardianWhatsApp({
      studentId: student.id,
      feeRecordId: fee.id,
      paidAmount: remainingToPay,
      paymentMethod: "Cash",
      receiptNo: officialReceiptNo || fee.receipt_no || undefined,
      paymentDate: nowIso,
      notes: `${fee.title || fee.fee_type || "Fee"} (${fee.month || "Paid"})`,
    });

    setBannerMsg({
      type: "success",
      text: waResult.ok
        ? "Marked Paid in Admin & Student Portal! Opening Guardian WhatsApp receipt..."
        : "Marked Paid in Admin & Student Portal!",
      whatsappUrl: waResult.whatsappUrl,
    });
    await loadStudentFullData();
  }

  async function handleDeleteFee(feeId: string) {
    if (!supabase) return;
    const confirmed = window.confirm(
      "Delete this fee record and its payment receipts? Both Admin and Student Portal will update."
    );
    if (!confirmed) return;

    setSavingId(feeId);
    // Remove linked payments first so Student Portal Payment History stays clean
    await supabase
      .from("fee_payments")
      .delete()
      .eq("fee_record_id", feeId)
      .eq("institution_id", institutionId);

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
      text: "Fee entry deleted from Admin & Student Portal.",
    });
    await loadStudentFullData();
  }

  async function handleAddNewFee(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    if (newGross <= 0) {
      setBannerMsg({
        type: "error",
        text: "Please enter a fee amount greater than Rs. 0.",
      });
      return;
    }

    setAddingFee(true);
    setBannerMsg(null);

    const initialPortalStatus: "unpaid" | "partial" | "paid" =
      newNet === 0 || newPaid >= newNet
        ? "paid"
        : newPaid > 0
        ? "partial"
        : "unpaid";
    const nowIso = new Date().toISOString();

    const { data: insertedRow, error } = await supabase
      .from("fee_records")
      .insert({
        institution_id: institutionId,
        student_id: student.id,
        amount: newGross,
        due_date: newFee.due_date || null,
        status: initialPortalStatus,
        paid_at: initialPortalStatus === "paid" ? nowIso : null,
      })
      .select("id, receipt_no")
      .single();

    if (error || !insertedRow) {
      setAddingFee(false);
      setBannerMsg({
        type: "error",
        text: `Failed to save fee entry: ${error?.message || "Unknown error"}`,
      });
      return;
    }

    // If an upfront payment was received while creating this fee, record in fee_payments & send WhatsApp
    let waUrl: string | undefined;
    if (newPaid > 0) {
      try {
        const payReceiptNo = await syncPaymentToPortalTables({
          feeRecordId: insertedRow.id,
          amountPaid: newPaid,
          method: "cash",
          paymentDateIso: nowIso,
          notes: `${newFee.title} (${newFee.month})`,
          newRemainingBalance: newRemaining,
        });

        const waResult = await sendFeeReceiptToGuardianWhatsApp({
          studentId: student.id,
          feeRecordId: insertedRow.id,
          paidAmount: newPaid,
          paymentMethod: "Cash",
          receiptNo: payReceiptNo || insertedRow.receipt_no || undefined,
          paymentDate: nowIso,
          notes: `${newFee.title} (${newFee.month}) • Remaining: Rs. ${newRemaining.toLocaleString(
            "en-PK"
          )}`,
        });
        waUrl = waResult.whatsappUrl;
      } catch (err) {
        setAddingFee(false);
        setBannerMsg({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Fee created, but payment sync failed.",
        });
        await loadStudentFullData();
        return;
      }
    }

    setAddingFee(false);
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
      due_date: new Date().toISOString().slice(0, 10),
      remarks: "",
    });
    setBannerMsg({
      type: "success",
      text: `Fee bill (${
        insertedRow.receipt_no || "Created"
      }) added and synced to Student Portal! Status: ${initialPortalStatus.toUpperCase()}.`,
      whatsappUrl: waUrl,
    });
    await loadStudentFullData();
  }

  // AUTO NEXT-MONTH FEE SLIP GENERATOR (CARRIES REMAINING BALANCE + CURRENT MONTH + GRAND TOTAL)
  async function handleGenerateNextMonthSlip(e: React.FormEvent) {
    e.preventDefault();
    setGeneratingNextSlip(true);
    setBannerMsg(null);

    const slipSnapshot: NextMonthSlipData = {
      challanNo: `CHL-${Date.now().toString().slice(-6)}`,
      targetMonth: nextMonthForm.targetMonth.trim() || getNextMonthLabel(),
      dueDate: nextMonthForm.dueDate || getNextMonthDefaultDueDate(),
      previousRemainingBalance: nmPreviousRemaining,
      currentMonthTuition: nmTuition,
      transportFee: nmTransport,
      examOrLabFee: nmExamLab,
      otherCharges: nmOther,
      otherChargesLabel:
        nextMonthForm.otherChargesLabel.trim() || "Activity / Misc Fee",
      discount: nmDiscount,
      lateFineAfterDueDate: nmLateFine,
      currentMonthNet: nmCurrentNet,
      grandTotalPayable: nmGrandTotal,
      totalAfterDueDate: nmAfterDueDateTotal,
      remarks: nextMonthForm.remarks.trim(),
    };

    if (nextMonthForm.saveToLedger && supabase && nmCurrentGross > 0) {
      const portalStatus: "unpaid" | "paid" =
        nmCurrentNet === 0 ? "paid" : "unpaid";

      await supabase.from("fee_records").insert({
        institution_id: institutionId,
        student_id: student.id,
        amount: nmCurrentNet,
        status: portalStatus,
        due_date: slipSnapshot.dueDate,
      });

      await loadStudentFullData();
    }

    setGeneratedNextSlip(slipSnapshot);
    setGeneratingNextSlip(false);
    setBannerMsg({
      type: "success",
      text: `Next-Month Fee Slip (${
        slipSnapshot.targetMonth
      }) ready and synced to Student Portal! Grand Total: Rs. ${slipSnapshot.grandTotalPayable.toLocaleString(
        "en-PK"
      )}.`,
    });
  }

  // ISOLATED SINGLE-SHEET PRINT ENGINE
  function printElementInIsolatedFrame(
    sheetEl: HTMLDivElement | null,
    docTitle: string
  ) {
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
  <title>${docTitle}</title>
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
      padding: ${cfg.padding} !important;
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

  function handlePrintSlip() {
    printElementInIsolatedFrame(
      printSheetRef.current,
      `${student.full_name || "Student"} - Fee Slip (${printSize})`
    );
  }

  function handlePrintNextMonthChallan() {
    printElementInIsolatedFrame(
      nextMonthSlipRef.current,
      `${student.full_name || "Student"} - ${
        generatedNextSlip?.targetMonth || "Next Month"
      } Fee Challan (${printSize})`
    );
  }

  function handleDownloadStatementCSV() {
    const rows = [
      ["ZAMORA COMPUTER-GENERATED STUDENT RECORD & FEE RECEIVABLE STATEMENT"],
      ["Institution", institutionName],
      ["Generated On", new Date().toLocaleString("en-PK")],
      [],
      ["STUDENT VERIFIED PROFILE"],
      ["Full Name", student.full_name || "—"],
      [
        "Father / Guardian Name",
        student.father_name || student.guardian_name || "—",
      ],
      ["Admission No", student.admission_no || "—"],
      ["Roll No", student.roll_no || "—"],
      ["Class", student.class_name || "Unassigned"],
      ["Department", displayDepartment],
      ["Portal Username", student.username || "—"],
      [],
      ["AUTO-CALCULATED FEE & RECEIVABLE SUMMARY"],
      ["Total Gross Fee", `Rs. ${totals.totalBilled.toLocaleString("en-PK")}`],
      [
        "Total Concession / Discount",
        `Rs. ${totals.totalDiscount.toLocaleString("en-PK")}`,
      ],
      ["Total Net Payable", `Rs. ${totals.totalNetFee.toLocaleString("en-PK")}`],
      ["Total Received / Paid", `Rs. ${totals.totalPaid.toLocaleString("en-PK")}`],
      [
        "Total Remaining Balance",
        `Rs. ${totals.netReceivable.toLocaleString("en-PK")}`,
      ],
      [],
      ["DETAILED FEE LEDGER"],
      [
        "Bill Receipt No",
        "Billing Month",
        "Fee Head",
        "Billed (Rs.)",
        "Discount (Rs.)",
        "Received / Paid (Rs.)",
        "Remaining (Rs.)",
        "Status",
      ],
      ...feeRecords.map((f) => [
        f.receipt_no || "—",
        f.month || "—",
        f.title || f.fee_type || "Monthly Tuition Fee",
        String(f.amount || 0),
        String(f.discount || 0),
        String(f.paid_amount || 0),
        String(f.balance || 0),
        f.status.toUpperCase(),
      ]),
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

  const activePaper = PAPER_CONFIG[printSize];
  const visiblePrintRows = feeRecords.slice(-activePaper.maxRows);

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
      {/* HIDDEN TEMPLATE 1: FULL LEDGER STATEMENT FOR ISOLATED SINGLE-SHEET PRINT ENGINE */}
      <div ref={printSheetRef} style={{ display: "none" }}>
        <div>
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
              OFFICIAL STUDENT FEE &amp; RECEIVABLE SLIP
            </div>
            <div style={{ fontSize: "0.86em", marginTop: 1 }}>
              Issued: {new Date().toLocaleString("en-PK")}
              {lastReceiptSummary
                ? ` • #${lastReceiptSummary.receiptNo}`
                : ""}
            </div>
          </div>

          <div
            style={{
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
              <strong>Student:</strong> {student.full_name || "—"}
            </div>
            <div>
              <strong>Father:</strong>{" "}
              {student.father_name || student.guardian_name || "—"}
            </div>
            <div>
              <strong>Adm / Roll:</strong> {student.admission_no || "—"} /{" "}
              {student.roll_no || "—"}
            </div>
            <div>
              <strong>Class:</strong> {student.class_name || "Unassigned"}
            </div>
            <div>
              <strong>Department:</strong> {displayDepartment}
            </div>
            {!activePaper.isThermal && (
              <>
                <div>
                  <strong>Username:</strong> {student.username || "—"}
                </div>
                <div>
                  <strong>Attendance:</strong> {attendance.presentDays}/
                  {attendance.totalDays} ({attendance.percentage}%)
                </div>
              </>
            )}
          </div>
        </div>

        <div
          style={{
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
                  background: activePaper.isThermal ? "transparent" : "#ece7dc",
                  borderTop: "1.5px solid #000",
                  borderBottom: "1.5px solid #000",
                  textAlign: "left",
                }}
              >
                <th style={{ padding: activePaper.rowPadding }}>
                  Bill / Fee Head
                </th>
                {!activePaper.isThermal && (
                  <th
                    style={{
                      padding: activePaper.rowPadding,
                      textAlign: "right",
                    }}
                  >
                    Billed
                  </th>
                )}
                <th
                  style={{
                    padding: activePaper.rowPadding,
                    textAlign: "right",
                  }}
                >
                  Paid
                </th>
                <th
                  style={{
                    padding: activePaper.rowPadding,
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
                  <td
                    colSpan={activePaper.isThermal ? 3 : 4}
                    style={{ padding: activePaper.rowPadding }}
                  >
                    No fee entries recorded.
                  </td>
                </tr>
              ) : (
                visiblePrintRows.map((f) => (
                  <tr
                    key={f.id}
                    style={{ borderBottom: "1px solid #d4d4d4" }}
                  >
                    <td style={{ padding: activePaper.rowPadding }}>
                      <strong>
                        {f.receipt_no || f.title || "Tuition"}
                      </strong>
                      {f.month ? ` (${f.month})` : ""}
                    </td>
                    {!activePaper.isThermal && (
                      <td
                        style={{
                          padding: activePaper.rowPadding,
                          textAlign: "right",
                        }}
                      >
                        {Number(f.amount || 0).toLocaleString("en-PK")}
                      </td>
                    )}
                    <td
                      style={{
                        padding: activePaper.rowPadding,
                        textAlign: "right",
                      }}
                    >
                      {Number(f.paid_amount || 0).toLocaleString("en-PK")}
                    </td>
                    <td
                      style={{
                        padding: activePaper.rowPadding,
                        textAlign: "right",
                        fontWeight: 800,
                      }}
                    >
                      {Number(f.balance || 0).toLocaleString("en-PK")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div>
          <div
            style={{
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
              <span>Total Gross Fee Billed:</span>
              <strong>Rs. {totals.totalBilled.toLocaleString("en-PK")}</strong>
            </div>

            {totals.totalDiscount > 0 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <span>Concession / Discount:</span>
                <strong>
                  - Rs. {totals.totalDiscount.toLocaleString("en-PK")}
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
              <span>Total Received (Paid):</span>
              <strong>Rs. {totals.totalPaid.toLocaleString("en-PK")}</strong>
            </div>

            {lastReceiptSummary && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <span>Paid Today ({lastReceiptSummary.method}):</span>
                <strong>
                  Rs. {lastReceiptSummary.receivedNow.toLocaleString("en-PK")}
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
              <strong>REMAINING BALANCE:</strong>
              <strong>
                Rs. {totals.netReceivable.toLocaleString("en-PK")}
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
              <strong>Computer-Generated Statement</strong> — Valid without
              physical signature or stamp.
            </div>
            <div>
              {institutionName} • ZAMORA School &amp; College ERP
            </div>
          </div>
        </div>
      </div>

      {/* HIDDEN TEMPLATE 2: DEDICATED NEXT-MONTH FEE CHALLAN / SLIP */}
      {generatedNextSlip && (
        <div ref={nextMonthSlipRef} style={{ display: "none" }}>
          <div>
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
                MONTHLY FEE CHALLAN —{" "}
                {generatedNextSlip.targetMonth.toUpperCase()}
              </div>
              <div style={{ fontSize: "0.86em", marginTop: 1 }}>
                Challan #: <strong>{generatedNextSlip.challanNo}</strong> • Due
                Date: <strong>{generatedNextSlip.dueDate}</strong>
              </div>
            </div>

            <div
              style={{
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
                <strong>Student:</strong> {student.full_name || "—"}
              </div>
              <div>
                <strong>Father:</strong>{" "}
                {student.father_name || student.guardian_name || "—"}
              </div>
              <div>
                <strong>Adm / Roll:</strong> {student.admission_no || "—"} /{" "}
                {student.roll_no || "—"}
              </div>
              <div>
                <strong>Class:</strong> {student.class_name || "Unassigned"}
              </div>
              <div>
                <strong>Department:</strong> {displayDepartment}
              </div>
            </div>
          </div>

          <div
            style={{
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
                fontSize: "0.96em",
              }}
            >
              <thead>
                <tr
                  style={{
                    background: activePaper.isThermal
                      ? "transparent"
                      : "#ece7dc",
                    borderTop: "1.5px solid #000",
                    borderBottom: "1.5px solid #000",
                    textAlign: "left",
                  }}
                >
                  <th style={{ padding: activePaper.rowPadding }}>
                    Fee Particulars
                  </th>
                  <th
                    style={{
                      padding: activePaper.rowPadding,
                      textAlign: "right",
                    }}
                  >
                    Amount (Rs.)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: "1px solid #d4d4d4" }}>
                  <td style={{ padding: activePaper.rowPadding }}>
                    <strong>Previous Remaining Balance (Arrears)</strong>
                  </td>
                  <td
                    style={{
                      padding: activePaper.rowPadding,
                      textAlign: "right",
                      fontWeight: 800,
                    }}
                  >
                    {generatedNextSlip.previousRemainingBalance.toLocaleString(
                      "en-PK"
                    )}
                  </td>
                </tr>

                <tr style={{ borderBottom: "1px solid #d4d4d4" }}>
                  <td style={{ padding: activePaper.rowPadding }}>
                    Current Month Tuition Fee ({generatedNextSlip.targetMonth})
                  </td>
                  <td
                    style={{
                      padding: activePaper.rowPadding,
                      textAlign: "right",
                    }}
                  >
                    {generatedNextSlip.currentMonthTuition.toLocaleString(
                      "en-PK"
                    )}
                  </td>
                </tr>

                {generatedNextSlip.transportFee > 0 && (
                  <tr style={{ borderBottom: "1px solid #d4d4d4" }}>
                    <td style={{ padding: activePaper.rowPadding }}>
                      Transport / Van Fee
                    </td>
                    <td
                      style={{
                        padding: activePaper.rowPadding,
                        textAlign: "right",
                      }}
                    >
                      {generatedNextSlip.transportFee.toLocaleString("en-PK")}
                    </td>
                  </tr>
                )}

                {generatedNextSlip.examOrLabFee > 0 && (
                  <tr style={{ borderBottom: "1px solid #d4d4d4" }}>
                    <td style={{ padding: activePaper.rowPadding }}>
                      Exam / Computer / Lab Fee
                    </td>
                    <td
                      style={{
                        padding: activePaper.rowPadding,
                        textAlign: "right",
                      }}
                    >
                      {generatedNextSlip.examOrLabFee.toLocaleString("en-PK")}
                    </td>
                  </tr>
                )}

                {generatedNextSlip.otherCharges > 0 && (
                  <tr style={{ borderBottom: "1px solid #d4d4d4" }}>
                    <td style={{ padding: activePaper.rowPadding }}>
                      {generatedNextSlip.otherChargesLabel}
                    </td>
                    <td
                      style={{
                        padding: activePaper.rowPadding,
                        textAlign: "right",
                      }}
                    >
                      {generatedNextSlip.otherCharges.toLocaleString("en-PK")}
                    </td>
                  </tr>
                )}

                {generatedNextSlip.discount > 0 && (
                  <tr style={{ borderBottom: "1px solid #d4d4d4" }}>
                    <td style={{ padding: activePaper.rowPadding }}>
                      Scholarship / Concession Discount
                    </td>
                    <td
                      style={{
                        padding: activePaper.rowPadding,
                        textAlign: "right",
                      }}
                    >
                      - {generatedNextSlip.discount.toLocaleString("en-PK")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div>
            <div
              style={{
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
                <span>Previous Remaining Balance:</span>
                <strong>
                  Rs.{" "}
                  {generatedNextSlip.previousRemainingBalance.toLocaleString(
                    "en-PK"
                  )}
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 2,
                }}
              >
                <span>Current Month Fee ({generatedNextSlip.targetMonth}):</span>
                <strong>
                  Rs.{" "}
                  {generatedNextSlip.currentMonthNet.toLocaleString("en-PK")}
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "1.14em",
                  marginTop: 3,
                  paddingTop: 3,
                  borderTop: "1.5px solid #000",
                }}
              >
                <strong>TOTAL PAYABLE (BY DUE DATE):</strong>
                <strong>
                  Rs.{" "}
                  {generatedNextSlip.grandTotalPayable.toLocaleString("en-PK")}
                </strong>
              </div>
              {generatedNextSlip.lateFineAfterDueDate > 0 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.9em",
                    marginTop: 2,
                  }}
                >
                  <span>
                    Payable After Due Date (+Rs.{" "}
                    {generatedNextSlip.lateFineAfterDueDate} fine):
                  </span>
                  <strong>
                    Rs.{" "}
                    {generatedNextSlip.totalAfterDueDate.toLocaleString(
                      "en-PK"
                    )}
                  </strong>
                </div>
              )}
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
              {generatedNextSlip.remarks && (
                <div style={{ marginBottom: 2 }}>
                  {generatedNextSlip.remarks}
                </div>
              )}
              <div>
                <strong>Computer-Generated Fee Challan</strong> — Valid
                without physical signature.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ON-SCREEN INTERACTIVE MODAL */}
      <div
        style={{
          width: "100%",
          maxWidth: 1020,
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
                color: "#8f6922",
              }}
            >
              {institutionName} • STUDENT RECORD &amp; PORTAL-SYNCED FEE LEDGER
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
              Synced directly with Student Portal (&quot;My Fee Bills&quot; &amp; &quot;Payment History&quot;)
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
            {/* PAPER SIZE SELECTOR */}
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
              onClick={() => setShowNextMonthGenerator((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 13px",
                borderRadius: 11,
                border: "1px solid #295296",
                background: showNextMonthGenerator ? "#eef4ff" : "#355fa3",
                color: showNextMonthGenerator ? "#295296" : "#ffffff",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <CalendarPlus size={15} /> Next-Month Fee Slip
            </button>

            <button
              type="button"
              onClick={handleDownloadStatementCSV}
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
                border: "1px solid #b9985d",
                background: "linear-gradient(135deg, #d9bd83, #b99250)",
                color: "#fffdf7",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Printer size={15} /> Print 1-Copy ({printSize.replace("THERMAL_", "")})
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

        {/* STATUS BANNER WITH ONE-TAP WHATSAPP LINK */}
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
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <span style={{ flex: 1 }}>{bannerMsg.text}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {bannerMsg.whatsappUrl && (
                <a
                  href={bannerMsg.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: "linear-gradient(135deg, #25d366, #128c7e)",
                    color: "#ffffff",
                    fontSize: 12,
                    fontWeight: 800,
                    textDecoration: "none",
                  }}
                >
                  <MessageCircle size={14} /> Open Guardian WhatsApp ↗
                </a>
              )}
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
          </div>
        )}

        {/* AUTO NEXT-MONTH FEE SLIP / CHALLAN GENERATOR PANEL */}
        {showNextMonthGenerator && (
          <div
            style={{
              background: "linear-gradient(135deg, #f3f7ff 0%, #e5eeff 100%)",
              border: "2px solid #355fa3",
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
                <Sparkles size={19} color="#295296" />
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 15.5,
                      fontWeight: 800,
                      color: "#1b3664",
                    }}
                  >
                    Auto Next-Month Fee Slip / Challan Generator
                  </h3>
                  <p style={{ margin: 0, fontSize: 12, color: "#3e5782" }}>
                    Combines{" "}
                    <strong>
                      Previous Remaining Balance (Rs.{" "}
                      {nmPreviousRemaining.toLocaleString("en-PK")})
                    </strong>{" "}
                    + <strong>Current Month Fee</strong> ={" "}
                    <strong>Grand Total Payable</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowNextMonthGenerator(false)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  border: "1px solid #9ab7e8",
                  background: "#ffffff",
                  color: "#295296",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Hide Generator
              </button>
            </div>

            <form onSubmit={handleGenerateNextMonthSlip}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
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
                      color: "#1b3664",
                    }}
                  >
                    Billing Month
                  </label>
                  <input
                    type="text"
                    required
                    value={nextMonthForm.targetMonth}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        targetMonth: e.target.value,
                      })
                    }
                    placeholder="e.g. January 2027"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1.5px solid #355fa3",
                      background: "#ffffff",
                      fontSize: 13,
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
                      color: "#1b3664",
                    }}
                  >
                    Due Date
                  </label>
                  <input
                    type="date"
                    required
                    value={nextMonthForm.dueDate}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        dueDate: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #9ab7e8",
                      background: "#ffffff",
                      fontSize: 13,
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
                      color: "#1b3664",
                    }}
                  >
                    Current Month Tuition (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={nextMonthForm.currentMonthTuition}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        currentMonthTuition: e.target.value,
                      })
                    }
                    placeholder="e.g. 3500"
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1.5px solid #355fa3",
                      background: "#ffffff",
                      fontSize: 13.5,
                      fontWeight: 800,
                      color: "#1b3664",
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
                      color: "#1b3664",
                    }}
                  >
                    Transport / Van Fee (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={nextMonthForm.transportFee}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        transportFee: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #9ab7e8",
                      background: "#ffffff",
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
                      color: "#1b3664",
                    }}
                  >
                    Exam / Lab Fee (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={nextMonthForm.examOrLabFee}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        examOrLabFee: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #9ab7e8",
                      background: "#ffffff",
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
                      color: "#1b3664",
                    }}
                  >
                    Discount / Scholarship (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={nextMonthForm.discount}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        discount: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #9ab7e8",
                      background: "#ffffff",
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
                      color: "#1b3664",
                    }}
                  >
                    Late Fine After Due Date (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={nextMonthForm.lateFineAfterDueDate}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        lateFineAfterDueDate: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #9ab7e8",
                      background: "#ffffff",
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
                      color: "#1b3664",
                    }}
                  >
                    Other Charges (Rs.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={nextMonthForm.otherCharges}
                    onChange={(e) =>
                      setNextMonthForm({
                        ...nextMonthForm,
                        otherCharges: e.target.value,
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 9,
                      border: "1px solid #9ab7e8",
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
                  border: "1px solid #bdd3f7",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 16,
                    fontSize: 13,
                  }}
                >
                  <div>
                    <span
                      style={{
                        color: "#be4b68",
                        display: "block",
                        fontSize: 11,
                      }}
                    >
                      Previous Remaining
                    </span>
                    <strong style={{ color: "#be4b68" }}>
                      Rs. {nmPreviousRemaining.toLocaleString("en-PK")}
                    </strong>
                  </div>

                  <div>
                    <span
                      style={{
                        color: "#295296",
                        display: "block",
                        fontSize: 11,
                      }}
                    >
                      Current Month Net
                    </span>
                    <strong style={{ color: "#295296" }}>
                      + Rs. {nmCurrentNet.toLocaleString("en-PK")}
                    </strong>
                  </div>

                  <div>
                    <span
                      style={{
                        color: "#1f6b4e",
                        display: "block",
                        fontSize: 11,
                      }}
                    >
                      Grand Total Payable
                    </span>
                    <strong style={{ fontSize: 15.5, color: "#1f6b4e" }}>
                      Rs. {nmGrandTotal.toLocaleString("en-PK")}
                    </strong>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#1b3664",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={nextMonthForm.saveToLedger}
                      onChange={(e) =>
                        setNextMonthForm({
                          ...nextMonthForm,
                          saveToLedger: e.target.checked,
                        })
                      }
                    />
                    Post to Student Portal Bills
                  </label>

                  <button
                    type="submit"
                    disabled={generatingNextSlip}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "1px solid #295296",
                      background: "#355fa3",
                      color: "#ffffff",
                      fontSize: 13,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    {generatingNextSlip ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <CalendarPlus size={15} />
                    )}
                    Generate Fee Slip
                  </button>

                  {generatedNextSlip && (
                    <button
                      type="button"
                      onClick={handlePrintNextMonthChallan}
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
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      <Printer size={15} /> Print Challan (
                      {printSize.replace("THERMAL_", "")})
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        )}

        {/* SECTION 1: READ-ONLY STUDENT PROFILE */}
        <div
          style={{
            background: "#f8f3e8",
            border: "1px solid #e4d6bc",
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
              color: "#7c5e2c",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              marginBottom: 10,
            }}
          >
            <GraduationCap size={16} /> Student Verified Profile (Read-Only)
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
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Student Name
              </span>
              <strong>{student.full_name || "—"}</strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Father / Guardian Name
              </span>
              <strong>
                {student.father_name || student.guardian_name || "—"}
              </strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Admission No &amp; Roll No
              </span>
              <strong>
                {student.admission_no || "—"} • Roll: {student.roll_no || "—"}
              </strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Class &amp; Section
              </span>
              <strong>{student.class_name || "Unassigned"}</strong>
            </div>
            <div>
              <span style={{ color: "#7d705e", display: "block", fontSize: 11 }}>
                Department
              </span>
              <strong style={{ color: "#2c5282" }}>
                {displayDepartment}
              </strong>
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
                Guardian WhatsApp &amp; Attendance
              </span>
              <strong>
                {student.guardian_phone || student.phone || "—"} (
                {attendance.percentage}%)
              </strong>
            </div>
          </div>
        </div>

        {/* SECTION 2: LIVE SUMMARY KPI CARDS */}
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
              Total Fee Billed
            </div>
            <div
              style={{
                fontSize: 19,
                fontWeight: 800,
                color: "#3d3a4f",
                marginTop: 4,
              }}
            >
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
              Discount / Concession
            </div>
            <div
              style={{
                fontSize: 19,
                fontWeight: 800,
                color: "#4b74b8",
                marginTop: 4,
              }}
            >
              Rs. {totals.totalDiscount.toLocaleString("en-PK")}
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
              TOTAL RECEIVED (PAID)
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
              background: totals.netReceivable > 0 ? "#fff5f7" : "#f3f7f5",
              border: `1.5px solid ${
                totals.netReceivable > 0 ? "#e59ab0" : "#b7e2ce"
              }`,
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                color: totals.netReceivable > 0 ? "#be4b68" : "#276e56",
              }}
            >
              TOTAL REMAINING BALANCE
            </div>
            <div
              style={{
                fontSize: 21,
                fontWeight: 900,
                color: totals.netReceivable > 0 ? "#be4b68" : "#1f6b4e",
                marginTop: 4,
              }}
            >
              Rs. {totals.netReceivable.toLocaleString("en-PK")}
            </div>
          </div>
        </div>

        {/* SECTION 3: AUTO-CALCULATING RECEIVE PAYMENT & REMAINING CALCULATOR */}
        <div
          style={{
            background: "linear-gradient(135deg, #fffdf7 0%, #f7edd6 100%)",
            border: "2px solid #c59b43",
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
              <Calculator size={19} color="#8f6922" />
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: 15.5,
                    fontWeight: 800,
                    color: "#2b2115",
                  }}
                >
                  Auto-Calculating Fee Receipt &amp; Remaining Balance Calculator
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: "#6d5c46" }}>
                  Records official payment receipt in Student Portal (&quot;My Fee Bills&quot; &amp; &quot;Payment History&quot;) and opens Guardian&apos;s WhatsApp
                </p>
              </div>
            </div>

            {totals.netReceivable > 0 && (
              <button
                type="button"
                onClick={() => {
                  setReceivedInput(String(totals.netReceivable));
                  setExtraDiscountInput("0");
                }}
                style={{
                  padding: "7px 12px",
                  borderRadius: 9,
                  border: "1px solid #276e56",
                  background: "#dff0e7",
                  color: "#1f6b4e",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Fill Full Balance (Rs.{" "}
                {totals.netReceivable.toLocaleString("en-PK")})
              </button>
            )}
          </div>

          <form onSubmit={handleApplyAutoPayment}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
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
                    color: "#5c4d3c",
                  }}
                >
                  Amount Received Now (Rs.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={receivedInput}
                  onChange={(e) => setReceivedInput(e.target.value)}
                  placeholder="Enter received Rs."
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1.5px solid #b68d40",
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
                    color: "#5c4d3c",
                  }}
                >
                  Extra Discount / Waiver (Rs.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={extraDiscountInput}
                  onChange={(e) => setExtraDiscountInput(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid #d4c2a1",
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
                    color: "#5c4d3c",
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
                    border: "1px solid #d4c2a1",
                    background: "#ffffff",
                    fontSize: 13.5,
                    fontWeight: 700,
                  }}
                >
                  <option value="cash">Cash Counter</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="online">Easypaisa / JazzCash / Online</option>
                  <option value="card">Card</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 800,
                    marginBottom: 4,
                    color: "#5c4d3c",
                  }}
                >
                  Receipt / Remarks (Optional)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="e.g. Paid by Father"
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid #d4c2a1",
                    background: "#ffffff",
                    fontSize: 13,
                  }}
                />
              </div>
            </div>

            {/* LIVE AUTO-CALCULATION BAR */}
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
                border: "1px solid #e4d6bc",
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
                    style={{ color: "#7d705e", display: "block", fontSize: 11 }}
                  >
                    Current Receivable
                  </span>
                  <strong>
                    Rs. {totals.netReceivable.toLocaleString("en-PK")}
                  </strong>
                </div>

                <div>
                  <span
                    style={{ color: "#1f6b4e", display: "block", fontSize: 11 }}
                  >
                    Received + Discount
                  </span>
                  <strong style={{ color: "#1f6b4e" }}>
                    − Rs. {calcTotalSettled.toLocaleString("en-PK")}
                  </strong>
                </div>

                <div>
                  <span
                    style={{ color: "#be4b68", display: "block", fontSize: 11 }}
                  >
                    Auto-Calculated Remaining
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

                {calcOverpayment > 0 && (
                  <div>
                    <span
                      style={{
                        color: "#8f6922",
                        display: "block",
                        fontSize: 11,
                      }}
                    >
                      Excess / Advance
                    </span>
                    <strong style={{ color: "#8f6922" }}>
                      Rs. {calcOverpayment.toLocaleString("en-PK")}
                    </strong>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  applyingPayment ||
                  (calcReceivedNow <= 0 && calcDiscountNow <= 0)
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "10px 18px",
                  borderRadius: 11,
                  border: "1px solid #276e56",
                  background:
                    calcReceivedNow > 0 || calcDiscountNow > 0
                      ? "#32866a"
                      : "#a7b8b1",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 800,
                  cursor:
                    calcReceivedNow > 0 || calcDiscountNow > 0
                      ? "pointer"
                      : "not-allowed",
                }}
              >
                {applyingPayment ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                Apply, Save &amp; Send WhatsApp
              </button>
            </div>
          </form>
        </div>

        {/* INSTANT RECEIPT BANNER WHEN PAYMENT WAS JUST RECORDED */}
        {lastReceiptSummary && (
          <div
            style={{
              background: "#f1faf5",
              border: "1.5px solid #32866a",
              borderRadius: 14,
              padding: "14px 16px",
              marginBottom: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 8,
              }}
            >
              <strong style={{ color: "#1f6b4e", fontSize: 14 }}>
                LATEST PAYMENT RECEIPT ({lastReceiptSummary.receiptNo})
              </strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  onClick={() =>
                    void sendFeeReceiptToGuardianWhatsApp({
                      studentId: student.id,
                      feeRecordId: lastReceiptSummary.feeRecordId || null,
                      paidAmount: lastReceiptSummary.receivedNow,
                      paymentMethod: lastReceiptSummary.method,
                      receiptNo: lastReceiptSummary.receiptNo,
                      notes: lastReceiptSummary.notes,
                    })
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: 0,
                    background: "linear-gradient(135deg, #25d366, #128c7e)",
                    color: "#ffffff",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <MessageCircle size={14} /> Send to Guardian WhatsApp
                </button>

                <button
                  type="button"
                  onClick={handlePrintSlip}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: 0,
                    background: "#1f6b4e",
                    color: "#ffffff",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Printer size={14} /> Print Full-Page Receipt Now
                </button>
              </div>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: 10,
                fontSize: 13,
              }}
            >
              <div>
                <span
                  style={{ color: "#5c4d3c", display: "block", fontSize: 11 }}
                >
                  Previous Balance
                </span>
                <strong>
                  Rs.{" "}
                  {lastReceiptSummary.previousBalance.toLocaleString("en-PK")}
                </strong>
              </div>
              <div>
                <span
                  style={{ color: "#1f6b4e", display: "block", fontSize: 11 }}
                >
                  Amount Received
                </span>
                <strong style={{ color: "#1f6b4e" }}>
                  Rs. {lastReceiptSummary.receivedNow.toLocaleString("en-PK")}
                </strong>
              </div>
              <div>
                <span
                  style={{ color: "#4b74b8", display: "block", fontSize: 11 }}
                >
                  Concession / Discount
                </span>
                <strong>
                  Rs. {lastReceiptSummary.discountNow.toLocaleString("en-PK")}
                </strong>
              </div>
              <div>
                <span
                  style={{ color: "#be4b68", display: "block", fontSize: 11 }}
                >
                  Remaining Balance
                </span>
                <strong style={{ color: "#be4b68" }}>
                  Rs. {lastReceiptSummary.remainingAfter.toLocaleString("en-PK")}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 4: FULL EDITABLE FEE LEDGER TABLE (SYNCED WITH STUDENT PORTAL "MY FEE BILLS") */}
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
              <Wallet size={18} color="#8f6922" />
              <div>
                <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 800 }}>
                  Student Fee Bills (100% Synced with Student Portal)
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: "#7d705e" }}>
                  UNPAID, PARTIAL, and PAID statuses mirror identically in the student&apos;s portal
                </p>
              </div>
            </div>

            <button
              type="button"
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
              <Plus size={15} />{" "}
              {showAddFee ? "Close New Fee Form" : "Add Fee / Arrears / Fine"}
            </button>
          </div>

          {/* ADD NEW FEE FORM WITH LIVE AUTO-CALCULATION */}
          {showAddFee && (
            <form
              onSubmit={handleAddNewFee}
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
                ADD NEW FEE BILL (SYNCS TO STUDENT PORTAL)
              </div>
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
                    Fee Category / Head
                  </label>
                  <select
                    value={newFee.title}
                    onChange={(e) =>
                      setNewFee({ ...newFee, title: e.target.value })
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
                    <option value="Monthly Tuition Fee">
                      Monthly Tuition Fee
                    </option>
                    <option value="Previous Arrears / Balance">
                      Previous Arrears / Balance
                    </option>
                    <option value="Admission Fee">Admission Fee</option>
                    <option value="Annual / Exam Fee">Annual / Exam Fee</option>
                    <option value="Transport / Van Fee">
                      Transport / Van Fee
                    </option>
                    <option value="Late Fine / Other">Late Fine / Other</option>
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
                    Month / Term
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
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Total Fee Amount (Rs.)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newFee.amount}
                    onChange={(e) =>
                      setNewFee({ ...newFee, amount: e.target.value })
                    }
                    placeholder="4500"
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
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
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
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Received / Paid Now (Rs.)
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
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={newFee.due_date}
                    onChange={(e) =>
                      setNewFee({ ...newFee, due_date: e.target.value })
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
              </div>

              <div
                style={{
                  marginTop: 12,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "#ffffff",
                  border: "1px solid #e4d6bc",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  fontSize: 12.5,
                }}
              >
                <div>
                  Net Fee: <strong>Rs. {newNet.toLocaleString("en-PK")}</strong>{" "}
                  • Received:{" "}
                  <strong style={{ color: "#1f6b4e" }}>
                    Rs. {newPaid.toLocaleString("en-PK")}
                  </strong>{" "}
                  • Remaining Receivable:{" "}
                  <strong
                    style={{
                      color: newRemaining > 0 ? "#be4b68" : "#1f6b4e",
                    }}
                  >
                    Rs. {newRemaining.toLocaleString("en-PK")}
                  </strong>
                </div>

                <button
                  type="submit"
                  disabled={addingFee}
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
                  {addingFee ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
                  Save Entry
                </button>
              </div>
            </form>
          )}

          {/* FEE TABLE */}
          {loading ? (
            <p style={{ fontSize: 13, color: "#7d705e", padding: "14px 0" }}>
              Loading student fee &amp; receivable records...
            </p>
          ) : feeRecords.length === 0 ? (
            <p style={{ fontSize: 13, color: "#7d705e", padding: "14px 0" }}>
              No fee records found yet. Click{" "}
              <strong>Add Fee / Arrears / Fine</strong> above to create the
              student&apos;s first bill.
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
                    <th style={{ padding: "10px 8px" }}>Bill Receipt / Head</th>
                    <th style={{ padding: "10px 8px" }}>Billed</th>
                    <th style={{ padding: "10px 8px" }}>Discount</th>
                    <th style={{ padding: "10px 8px" }}>Received (Paid)</th>
                    <th style={{ padding: "10px 8px" }}>Remaining</th>
                    <th style={{ padding: "10px 8px" }}>Portal Status</th>
                    <th style={{ padding: "10px 8px", textAlign: "right" }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {feeRecords.map((fee) => {
                    const isEditing = editingFeeId === fee.id;
                    const paidVal = Number(fee.paid_amount || 0);
                    const remainingVal = Math.max(0, Number(fee.balance || 0));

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
                            <strong>{fee.receipt_no || fee.title}</strong>
                            <div style={{ fontSize: 11, color: "#7d705e" }}>
                              {fee.month ? `${fee.month} • ` : ""}Due:{" "}
                              {fee.due_date || "—"}
                            </div>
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
                                width: 84,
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
                                setEditDraft({
                                  ...editDraft,
                                  discount: e.target.value,
                                })
                              }
                              style={{
                                width: 74,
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
                                width: 84,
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
                              color: editRemaining > 0 ? "#be4b68" : "#1f6b4e",
                            }}
                          >
                            Rs. {editRemaining.toLocaleString("en-PK")}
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
                                background:
                                  editAutoStatus === "paid"
                                    ? "#dff0e7"
                                    : editAutoStatus === "partial"
                                    ? "#f8ecd1"
                                    : "#f8e4ea",
                                color:
                                  editAutoStatus === "paid"
                                    ? "#276e56"
                                    : editAutoStatus === "partial"
                                    ? "#8f6922"
                                    : "#be4b68",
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
                        <td style={{ padding: "11px 8px" }}>
                          <strong style={{ display: "block", color: "#2b2115" }}>
                            {fee.receipt_no ||
                              fee.title ||
                              fee.fee_type ||
                              "Fee Bill"}
                          </strong>
                          <span style={{ fontSize: 11.5, color: "#7d705e" }}>
                            {fee.month ? `${fee.month} • ` : ""}Due:{" "}
                            {fee.due_date || "—"}
                          </span>
                        </td>

                        <td style={{ padding: "11px 8px", fontWeight: 700 }}>
                          Rs. {Number(fee.amount || 0).toLocaleString("en-PK")}
                        </td>

                        <td style={{ padding: "11px 8px", color: "#4b74b8" }}>
                          Rs.{" "}
                          {Number(fee.discount || 0).toLocaleString("en-PK")}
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
                            color: remainingVal > 0 ? "#be4b68" : "#276e56",
                          }}
                        >
                          Rs. {remainingVal.toLocaleString("en-PK")}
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
                              background:
                                fee.status === "paid"
                                  ? "#dff0e7"
                                  : fee.status === "partial"
                                  ? "#f8ecd1"
                                  : "#f8e4ea",
                              color:
                                fee.status === "paid"
                                  ? "#276e56"
                                  : fee.status === "partial"
                                  ? "#8f6922"
                                  : "#be4b68",
                            }}
                          >
                            {fee.status}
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
                            onClick={() => startEditingFee(fee)}
                            title="Edit Fee Entry"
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

                          {fee.status !== "paid" && (
                            <button
                              type="button"
                              disabled={savingId === fee.id}
                              onClick={() => handleQuickMarkPaid(fee)}
                              title="Mark Entry Paid in Admin & Student Portal"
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
                              <Check size={13} /> Paid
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

        {/* SECTION 5: PORTAL PAYMENT HISTORY (MIRRORS STUDENT PORTAL "PAYMENT HISTORY") */}
        {paymentHistory.length > 0 && (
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
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#5c4d3c",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Recorded Payment Receipts (Visible in Student Portal &quot;Payment History&quot;)
              </span>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              {paymentHistory.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "9px 12px",
                    borderRadius: 10,
                    background: "#ffffff",
                    border: "1px solid #e4d6bc",
                    fontSize: 12.5,
                  }}
                >
                  <div>
                    <strong style={{ color: "#1f6b4e" }}>
                      {p.receipt_no}
                    </strong>{" "}
                    • Rs. {Number(p.amount || 0).toLocaleString("en-PK")} (
                    {p.payment_method.toUpperCase()}) •{" "}
                    {new Date(p.payment_date).toLocaleDateString("en-PK", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void sendFeeReceiptToGuardianWhatsApp({
                        studentId: student.id,
                        feeRecordId: p.fee_record_id,
                        paidAmount: p.amount,
                        paymentMethod: p.payment_method,
                        receiptNo: p.receipt_no,
                        paymentDate: p.payment_date,
                        notes: p.notes || undefined,
                      })
                    }
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "5px 10px",
                      borderRadius: 8,
                      border: 0,
                      background: "linear-gradient(135deg, #25d366, #128c7e)",
                      color: "#ffffff",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <MessageCircle size={13} /> Resend WhatsApp
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 6: EXAM RESULTS SNAPSHOT (READ-ONLY) */}
        {examResults.length > 0 && (
          <div
            style={{
              background: "#f8f5ee",
              border: "1px solid #e6dccb",
              borderRadius: 14,
              padding: "12px 16px",
              marginBottom: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 11.5,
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

        {/* COMPUTER-GENERATED FOOTER NOTICE */}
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
            <strong>Computer-Generated Fee &amp; Receivable Statement:</strong>{" "}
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
