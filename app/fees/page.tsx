"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { sendFeeReceiptToGuardianWhatsApp } from "../../lib/whatsappFeeReceipt";

type Institution = {
  id: string;
  name: string;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string | null;
};

type FeeRecord = {
  id: string;
  student_id: string;
  institution_id: string;
  amount: number;
  due_date: string | null;
  paid_at: string | null;
  status: "unpaid" | "partial" | "paid";
  receipt_no: string | null;
};

type Balance = {
  original_fee: number;
  total_fines: number;
  total_discounts: number;
  total_payments: number;
  total_due: number;
  balance: number;
};

type Payment = {
  id: string;
  fee_record_id: string;
  student_id: string;
  amount: number;
  payment_method: string;
  receipt_no: string;
  payment_date: string;
};

const emptyBalance: Balance = {
  original_fee: 0,
  total_fines: 0,
  total_discounts: 0,
  total_payments: 0,
  total_due: 0,
  balance: 0,
};

const money = (value: number) =>
  `Rs. ${Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value: string | null) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const ZAMORA_FEES_CSS = `
  .zamora-fees-page {
    width: 100%;
    max-width: 1140px;
    margin: 0 auto;
    padding: 24px 16px 60px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .zamora-fees-page *,
  .zamora-fees-page *::before,
  .zamora-fees-page *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zamora-fees-page {
      padding: 32px 24px 72px;
    }
  }

  /* Hero Banner */
  .zf-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 24px 22px;
    margin-bottom: 20px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zf-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 34px;
    }
  }

  .zf-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    margin-bottom: 10px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.85);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zf-badge-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c5a05d;
  }

  .zf-title {
    margin: 0;
    color: #454258;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  @media (min-width: 640px) {
    .zf-title {
      font-size: 28px;
    }
  }

  .zf-subtitle {
    margin: 6px 0 0;
    max-width: 580px;
    color: #7d798a;
    font-size: 13px;
    line-height: 1.55;
  }

  /* Notice Banner */
  .zf-notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 13px 16px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 14px;
    background: #fdf8ee;
    color: #6b4f26;
    font-size: 13px;
    font-weight: 600;
  }

  .zf-notice-close {
    border: 0;
    background: transparent;
    color: #8c682b;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    line-height: 1;
  }

  /* WhatsApp Action Button */
  .zf-btn-whatsapp {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 38px;
    padding: 7px 14px;
    border: 1px solid #16803c;
    border-radius: 10px;
    background: linear-gradient(135deg, #25d366, #128c7e);
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 800;
    text-decoration: none;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(18, 140, 126, 0.24);
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }

  .zf-btn-whatsapp:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(18, 140, 126, 0.34);
  }

  /* KPI Summary Cards */
  .zf-stats-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 20px;
  }

  @media (min-width: 720px) {
    .zf-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zf-stat-card {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 20px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zf-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zf-stat-card.gold::before {
    background: linear-gradient(90deg, #efd18f, #bf934c);
  }

  .zf-stat-card.green::before {
    background: linear-gradient(90deg, #70b99a, #31866a);
  }

  .zf-stat-card.amber::before {
    background: linear-gradient(90deg, #e7a977, #c26a32);
  }

  .zf-stat-label {
    margin: 0;
    color: #85899b;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }

  .zf-stat-value {
    margin: 6px 0 0;
    color: #3d3a4f;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.15;
  }

  .zf-stat-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 12px;
  }

  .zf-stat-icon.gold {
    background: #f8ecd1;
    color: #b88a43;
  }

  .zf-stat-icon.green {
    background: #dff0e7;
    color: #32866a;
  }

  .zf-stat-icon.amber {
    background: #fcebe0;
    color: #ba642d;
  }

  /* Forms Grid (Side-by-side on large screens) */
  .zf-forms-layout {
    display: grid;
    grid-template-columns: 1fr;
    gap: 18px;
    margin-bottom: 20px;
  }

  @media (min-width: 900px) {
    .zf-forms-layout {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
  }

  /* Panels */
  .zf-panel {
    padding: 20px;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zf-forms-layout .zf-panel {
    margin-bottom: 0;
  }

  @media (min-width: 640px) {
    .zf-panel {
      padding: 24px;
    }
  }

  .zf-panel-title {
    margin: 0;
    color: #454258;
    font-size: 17px;
    font-weight: 800;
  }

  .zf-panel-subtitle {
    margin: 5px 0 0;
    color: #85899b;
    font-size: 13px;
    line-height: 1.5;
  }

  .zf-form-fields {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
    margin-top: 18px;
  }

  .zf-two-col {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  @media (min-width: 520px) {
    .zf-two-col {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .zf-label {
    display: block;
    margin-bottom: 7px;
    color: #5c576b;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
  }

  .zf-input,
  .zf-select {
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 10px 14px;
    border: 1px solid #e3d8c5;
    border-radius: 12px;
    background: #ffffff;
    color: #30344b;
    font-family: inherit;
    font-size: 14px;
    outline: none;
    transition: border-color 0.18s ease, box-shadow 0.18s ease;
  }

  .zf-input:focus,
  .zf-select:focus {
    border-color: #c5a05d;
    box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16);
  }

  .zf-selected-box {
    padding: 13px 15px;
    border: 1px solid #e2d2b5;
    border-radius: 12px;
    background: #fdf8ee;
    color: #454258;
    font-size: 13px;
  }

  .zf-selected-box p {
    margin: 5px 0 0;
    color: #8c682b;
  }

  /* Buttons */
  .zf-btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 46px;
    padding: 0 20px;
    border: 1px solid #b9985d;
    border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250);
    color: #fffdf7;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .zf-btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(167, 134, 75, 0.35);
  }

  .zf-btn-primary:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .zf-btn-outline {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 38px;
    padding: 7px 14px;
    border: 1px solid #dfc99f;
    border-radius: 10px;
    background: #ffffff;
    color: #7c5e2c;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .zf-btn-outline:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  /* Data Cards & Responsive Tables */
  .zf-list-card {
    overflow: hidden;
    margin-bottom: 18px;
    border: 1px solid #e8dfd0;
    border-radius: 16px;
    background: #fffefa;
    box-shadow: 0 6px 20px rgba(89, 72, 39, 0.05);
  }

  .zf-list-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 20px;
    border-bottom: 1px solid #ebe2d2;
    background: linear-gradient(120deg, #fffdf8, #f8f2e6);
  }

  .zf-desktop-table-wrap {
    display: none;
  }

  .zf-mobile-list {
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 768px) {
    .zf-desktop-table-wrap {
      display: block;
      overflow-x: auto;
    }

    .zf-mobile-list {
      display: none;
    }
  }

  .zf-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }

  .zf-table th {
    padding: 13px 18px;
    border-bottom: 1px solid #ebe2d2;
    background: #faf5eb;
    color: #8b734b;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.7px;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .zf-table td {
    padding: 14px 18px;
    border-bottom: 1px solid #f2ece0;
    color: #3d3a4f;
    font-size: 13.5px;
    vertical-align: middle;
  }

  .zf-table tr:last-child td {
    border-bottom: 0;
  }

  .zf-table tr:hover td {
    background: #fffcf5;
  }

  /* Mobile Record Item */
  .zf-mobile-item {
    padding: 16px 18px;
    border-bottom: 1px solid #f2ece0;
  }

  .zf-mobile-item:last-child {
    border-bottom: 0;
  }

  .zf-mobile-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .zf-student-title {
    margin: 0;
    color: #3d3a4f;
    font-size: 14.5px;
    font-weight: 800;
  }

  .zf-mobile-meta {
    margin: 4px 0 0;
    color: #85899b;
    font-size: 12px;
  }

  .zf-mobile-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid #efe7d8;
    border-radius: 11px;
    background: #fcf9f2;
  }

  .zf-metric-label {
    display: block;
    color: #85899b;
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
  }

  .zf-metric-val {
    display: block;
    margin-top: 2px;
    color: #3d3a4f;
    font-size: 13px;
    font-weight: 800;
  }

  /* Status Pills */
  .zf-status-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.4px;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .zf-status-pill.paid {
    border: 1px solid #c5e6d5;
    background: #e4f4ec;
    color: #2b7556;
  }

  .zf-status-pill.partial {
    border: 1px solid #ecd8ac;
    background: #fdf6e7;
    color: #8c682b;
  }

  .zf-status-pill.unpaid {
    border: 1px solid #f4c7cb;
    background: #fff1f2;
    color: #b42318;
  }

  .zf-empty-msg {
    padding: 24px 20px;
    margin: 0;
    color: #85899b;
    font-size: 13.5px;
  }

  /* Print Styles */
  .receipt-print-root {
    display: none;
  }

  @page receiptA5 {
    size: A5 portrait;
    margin: 8mm;
  }

  @page receiptA6 {
    size: A6 portrait;
    margin: 5mm;
  }

  @page receipt80 {
    size: 80mm auto;
    margin: 3mm;
  }

  @page receipt58 {
    size: 58mm auto;
    margin: 2mm;
  }

  @media print {
    body * {
      visibility: hidden !important;
    }

    .receipt-print-root,
    .receipt-print-root * {
      visibility: visible !important;
    }

    .receipt-print-root {
      display: block !important;
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      margin: 0 !important;
      box-shadow: none !important;
      border: none !important;
      color: #111 !important;
      background: #fff !important;
    }

    .receipt-print-root.receipt-a5 {
      page: receiptA5;
      width: 148mm !important;
      padding: 4mm !important;
    }

    .receipt-print-root.receipt-a6 {
      page: receiptA6;
      width: 105mm !important;
      padding: 2mm !important;
    }

    .receipt-print-root.receipt-80mm {
      page: receipt80;
      width: 74mm !important;
      padding: 1mm !important;
      font-size: 11px !important;
    }

    .receipt-print-root.receipt-58mm {
      page: receipt58;
      width: 54mm !important;
      padding: 1mm !important;
      font-size: 10px !important;
    }

    .receipt-print-root h2 {
      font-size: 19px !important;
    }

    .receipt-print-root.receipt-80mm h2,
    .receipt-print-root.receipt-58mm h2 {
      font-size: 15px !important;
    }

    .receipt-print-root table {
      width: 100% !important;
      border-collapse: collapse !important;
    }

    .receipt-print-root td,
    .receipt-print-root th {
      padding: 5px 2px !important;
      border-bottom: 1px solid #bbb !important;
      text-align: left !important;
    }

    .receipt-print-root.receipt-80mm td,
    .receipt-print-root.receipt-80mm th,
    .receipt-print-root.receipt-58mm td,
    .receipt-print-root.receipt-58mm th {
      padding: 3px 1px !important;
      font-size: 9px !important;
    }

    .no-print {
      display: none !important;
    }
  }
`;

export default function FeesPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState<string | null>(null);

  const [userId, setUserId] = useState("");
  const [userRole, setUserRole] = useState("");

  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("");

  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<FeeRecord[]>([]);
  const [balances, setBalances] = useState<Record<string, Balance>>({});
  const [payments, setPayments] = useState<Payment[]>([]);

  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [selectedFeeId, setSelectedFeeId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paymentNotes, setPaymentNotes] = useState("");

  // Printable receipt settings
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [receiptFormat, setReceiptFormat] = useState("a5");

  const studentName = (id: string) => {
    const student = students.find((item) => item.id === id);

    return student
      ? `${student.full_name || "Unnamed"} (${
          student.admission_no || "No admission number"
        })`
      : "Student not found";
  };

  const getBalance = (id: string) => balances[id] || emptyBalance;

  async function loadData(
    institutionId: string,
    client: NonNullable<typeof supabase>
  ) {
    if (!institutionId) {
      setStudents([]);
      setRecords([]);
      setPayments([]);
      setBalances({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setBalances({});

    const [studentResult, feeResult, paymentResult] = await Promise.all([
      client
        .from("students")
        .select("id, full_name, admission_no")
        .eq("institution_id", institutionId)
        .order("full_name"),

      client
        .from("fee_records")
        .select(
          "id, student_id, institution_id, amount, due_date, paid_at, status, receipt_no"
        )
        .eq("institution_id", institutionId)
        .order("created_at", { ascending: false }),

      client
        .from("fee_payments")
        .select(
          "id, fee_record_id, student_id, amount, payment_method, receipt_no, payment_date"
        )
        .eq("institution_id", institutionId)
        .order("payment_date", { ascending: false }),
    ]);

    if (studentResult.error || feeResult.error || paymentResult.error) {
      setNotice(
        studentResult.error?.message ||
          feeResult.error?.message ||
          paymentResult.error?.message ||
          "Could not load fee information."
      );
      setLoading(false);
      return;
    }

    const loadedStudents = (studentResult.data ?? []) as Student[];
    const loadedRecords = (feeResult.data ?? []) as FeeRecord[];
    const loadedPayments = (paymentResult.data ?? []) as Payment[];

    setStudents(loadedStudents);
    setRecords(loadedRecords);
    setPayments(loadedPayments);

    let balanceError = "";

    const balanceEntries = await Promise.all(
      loadedRecords.map(async (record) => {
        const { data, error } = await client.rpc("get_fee_balance", {
          p_fee_record_id: record.id,
        });

        if (error) {
          balanceError = error.message;
          return [record.id, null] as const;
        }

        const rawResult = Array.isArray(data) ? data[0] : data;
        const result = rawResult as Balance | null;

        if (!result) {
          balanceError = "Balance function returned no data.";
          return [record.id, null] as const;
        }

        return [
          record.id,
          {
            original_fee: Number(result.original_fee),
            total_fines: Number(result.total_fines),
            total_discounts: Number(result.total_discounts),
            total_payments: Number(result.total_payments),
            total_due: Number(result.total_due),
            balance: Number(result.balance),
          },
        ] as const;
      })
    );

    const balanceMap: Record<string, Balance> = {};

    balanceEntries.forEach(([id, balance]) => {
      if (balance) {
        balanceMap[id] = balance;
      }
    });

    setBalances(balanceMap);

    if (balanceError) {
      setNotice(`Balance loading error: ${balanceError}`);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      const client = supabase;

      if (!client) {
        setNotice("Supabase is not configured.");
        setLoading(false);
        return;
      }

      const { data: authData, error: authError } = await client.auth.getUser();

      if (authError || !authData.user) {
        await client.auth.signOut();
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        !["admin", "platform_owner"].includes(profile.role)
      ) {
        await client.auth.signOut();
        router.replace("/login");
        return;
      }

      if (!active) return;

      setUserId(authData.user.id);
      setUserRole(profile.role);
      setAuthorized(true);

      if (profile.role === "platform_owner") {
        const { data, error } = await client
          .from("institutions")
          .select("id, name")
          .order("name");

        if (!active) return;

        if (error) {
          setNotice(error.message);
          setLoading(false);
          return;
        }

        const institutionList = (data ?? []) as Institution[];
        setInstitutions(institutionList);

        if (institutionList.length > 0) {
          setSelectedInstitutionId(institutionList[0].id);
          setInstitutionName(institutionList[0].name);
          await loadData(institutionList[0].id, client);
        } else {
          setLoading(false);
        }
      } else {
        if (!profile.institution_id) {
          setNotice("Your administrator account has no institution assigned.");
          setLoading(false);
          return;
        }

        const { data: institution } = await client
          .from("institutions")
          .select("id, name")
          .eq("id", profile.institution_id)
          .maybeSingle();

        if (!active) return;

        setSelectedInstitutionId(profile.institution_id);
        setInstitutionName(institution?.name || "Institution");
        await loadData(profile.institution_id, client);
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function changeInstitution(institutionId: string) {
    setSelectedInstitutionId(institutionId);
    setStudentId("");
    setSelectedFeeId("");
    setReceiptPayment(null);
    setNotice("");
    setLastWhatsappUrl(null);

    const selectedInstitution = institutions.find(
      (item) => item.id === institutionId
    );

    setInstitutionName(selectedInstitution?.name || "");

    const client = supabase;
    if (client) {
      await loadData(institutionId, client);
    }
  }

  async function addFee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client || !selectedInstitutionId) {
      setNotice("Please select an institution.");
      return;
    }

    const feeAmount = Number(amount);

    if (!studentId || !Number.isFinite(feeAmount) || feeAmount <= 0) {
      setNotice("Select a student and enter a valid amount.");
      return;
    }

    const { data: authData } = await client.auth.getUser();

    if (!authData.user || authData.user.id !== userId) {
      router.replace("/login");
      return;
    }

    setSaving(true);
    setNotice("");
    setLastWhatsappUrl(null);

    const { error } = await client.from("fee_records").insert({
      institution_id: selectedInstitutionId,
      student_id: studentId,
      amount: feeAmount,
      due_date: dueDate || null,
      status: "unpaid",
    });

    if (error) {
      setNotice(error.message);
    } else {
      setStudentId("");
      setAmount("");
      setDueDate("");
      setNotice("Fee record added successfully.");
      await loadData(selectedInstitutionId, client);
    }

    setSaving(false);
  }

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client || !selectedFeeId) {
      setNotice("Please select a fee record.");
      return;
    }

    const selectedRecord = records.find(
      (record) => record.id === selectedFeeId
    );

    if (!selectedRecord) {
      setNotice("Fee record not found.");
      return;
    }

    const balance = getBalance(selectedFeeId).balance;
    const amountToPay = Number(paymentAmount);

    if (
      !Number.isFinite(amountToPay) ||
      amountToPay <= 0 ||
      amountToPay > balance
    ) {
      setNotice(
        `Enter a valid payment amount. Outstanding balance: ${money(balance)}`
      );
      return;
    }

    const { data: authData } = await client.auth.getUser();

    if (!authData.user || authData.user.id !== userId) {
      router.replace("/login");
      return;
    }

    setSaving(true);
    setNotice("");
    setLastWhatsappUrl(null);

    const paymentIsoDate = new Date(`${paymentDate}T12:00:00`).toISOString();
    const cleanNotes = paymentNotes.trim() || undefined;

    const { data, error } = await client
      .from("fee_payments")
      .insert({
        institution_id: selectedRecord.institution_id,
        fee_record_id: selectedRecord.id,
        student_id: selectedRecord.student_id,
        amount: amountToPay,
        payment_method: paymentMethod,
        payment_date: paymentIsoDate,
        received_by: userId,
        notes: cleanNotes || null,
      })
      .select("receipt_no")
      .single();

    if (error) {
      setNotice(error.message);
    } else {
      // Send complete student & fee receipt directly to Guardian's WhatsApp
      const waResult = await sendFeeReceiptToGuardianWhatsApp({
        studentId: selectedRecord.student_id,
        feeRecordId: selectedRecord.id,
        paidAmount: amountToPay,
        paymentMethod,
        receiptNo: data?.receipt_no || undefined,
        paymentDate: paymentIsoDate,
        notes: cleanNotes,
      });

      if (waResult.whatsappUrl) {
        setLastWhatsappUrl(waResult.whatsappUrl);
      }

      setPaymentAmount("");
      setPaymentNotes("");
      setSelectedFeeId("");

      setNotice(
        waResult.ok
          ? `Payment recorded (Receipt: ${
              data?.receipt_no || "Generated"
            }). Opening Guardian's WhatsApp with full student & fee details...`
          : `Payment recorded (Receipt: ${
              data?.receipt_no || "Generated"
            }). ${waResult.error || ""}`
      );

      await loadData(selectedInstitutionId, client);
    }

    setSaving(false);
  }

  async function handleSendPaymentWhatsApp(payment: Payment) {
    const waResult = await sendFeeReceiptToGuardianWhatsApp({
      studentId: payment.student_id,
      feeRecordId: payment.fee_record_id,
      paidAmount: payment.amount,
      paymentMethod: payment.payment_method,
      receiptNo: payment.receipt_no,
      paymentDate: payment.payment_date,
    });

    if (!waResult.ok && waResult.error) {
      setNotice(waResult.error);
    } else if (waResult.whatsappUrl) {
      setLastWhatsappUrl(waResult.whatsappUrl);
    }
  }

  function printReceipt() {
    if (!receiptPayment) {
      setNotice("Please select a payment receipt first.");
      return;
    }

    window.print();
  }

  const totalCollected = records.reduce(
    (sum, record) => sum + getBalance(record.id).total_payments,
    0
  );

  const totalOutstanding = records.reduce(
    (sum, record) => sum + getBalance(record.id).balance,
    0
  );

  const selectedFee = records.find((record) => record.id === selectedFeeId);

  const selectedBalance = selectedFee ? getBalance(selectedFee.id).balance : 0;

  const receiptFee = receiptPayment
    ? records.find((record) => record.id === receiptPayment.fee_record_id)
    : undefined;

  const receiptStudent = receiptPayment
    ? students.find((student) => student.id === receiptPayment.student_id)
    : undefined;

  const receiptBalance = receiptFee
    ? getBalance(receiptFee.id)
    : emptyBalance;

  if (!authorized) {
    return (
      <main className="zamora-fees-page">
        <style dangerouslySetInnerHTML={{ __html: ZAMORA_FEES_CSS }} />
        <section className="zf-hero">
          <div>
            <div className="zf-badge">
              <span className="zf-badge-dot" />
              ZAMORA Management
            </div>
            <h1 className="zf-title">Fee Management</h1>
            <p className="zf-subtitle">
              {notice || "Verifying administrator access..."}
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="zamora-fees-page">
      <style dangerouslySetInnerHTML={{ __html: ZAMORA_FEES_CSS }} />

      {/* HERO BANNER */}
      <section className="zf-hero no-print">
        <div>
          <div className="zf-badge">
            <span className="zf-badge-dot" />
            ZAMORA Management
          </div>
          <h1 className="zf-title">Fee Management</h1>
          <p className="zf-subtitle">
            Manage fee records, outstanding balances, partial installments, and
            student payment receipts.
          </p>
        </div>
      </section>

      {/* NOTICE BANNER WITH DIRECT WHATSAPP RESEND BUTTON */}
      {notice && (
        <div role="status" className="zf-notice no-print">
          <span style={{ flex: 1 }}>{notice}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {lastWhatsappUrl && (
              <a
                href={lastWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="zf-btn-whatsapp"
              >
                Open WhatsApp Receipt ↗
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setNotice("");
                setLastWhatsappUrl(null);
              }}
              className="zf-notice-close"
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* INSTITUTION SELECTOR FOR PLATFORM OWNER */}
      {userRole === "platform_owner" && (
        <section className="zf-panel no-print">
          <h2 className="zf-panel-title">Select Institution</h2>
          <p className="zf-panel-subtitle">
            Switch between institutions to view and manage fee ledgers.
          </p>
          <div style={{ marginTop: 14 }}>
            <select
              value={selectedInstitutionId}
              onChange={(event) => void changeInstitution(event.target.value)}
              className="zf-select"
            >
              <option value="">Select institution</option>
              {institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>
                  {institution.name}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {/* KPI SUMMARY CARDS */}
      <section className="zf-stats-grid no-print">
        <div className="zf-stat-card gold">
          <div>
            <p className="zf-stat-label">Total Fee Records</p>
            <p className="zf-stat-value">{loading ? "-" : records.length}</p>
          </div>
          <div className="zf-stat-icon gold">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
        </div>

        <div className="zf-stat-card green">
          <div>
            <p className="zf-stat-label">Total Collected</p>
            <p className="zf-stat-value">
              {loading ? "-" : money(totalCollected)}
            </p>
          </div>
          <div className="zf-stat-icon green">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <path d="m5 12 4 4L19 6" />
            </svg>
          </div>
        </div>

        <div className="zf-stat-card amber">
          <div>
            <p className="zf-stat-label">Outstanding Balance</p>
            <p className="zf-stat-value">
              {loading ? "-" : money(totalOutstanding)}
            </p>
          </div>
          <div className="zf-stat-icon amber">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </div>
        </div>
      </section>

      {/* FORMS SECTION: ADD FEE + RECEIVE PAYMENT */}
      <div className="zf-forms-layout no-print">
        {/* ADD FEE RECORD */}
        <section className="zf-panel">
          <h2 className="zf-panel-title">Add Fee Record</h2>
          <p className="zf-panel-subtitle">Create a new fee bill for a student.</p>

          <form onSubmit={addFee} className="zf-form-fields">
            <div>
              <label className="zf-label">Student</label>
              <select
                required
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
                className="zf-select"
              >
                <option value="">Select student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.full_name || "Unnamed"} —{" "}
                    {student.admission_no || "No admission number"}
                  </option>
                ))}
              </select>
            </div>

            <div className="zf-two-col">
              <div>
                <label className="zf-label">Amount (Rs.)</label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="Enter amount"
                  className="zf-input"
                />
              </div>

              <div>
                <label className="zf-label">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="zf-input"
                />
              </div>
            </div>

            <button
              className="zf-btn-primary"
              type="submit"
              disabled={saving || !selectedInstitutionId}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {saving ? "Saving..." : "Add Fee Record"}
            </button>
          </form>
        </section>

        {/* RECEIVE PAYMENT */}
        <section className="zf-panel">
          <h2 className="zf-panel-title">Receive Payment</h2>
          <p className="zf-panel-subtitle">
            Accept full or partial payments. Automatically sends the full student
            &amp; fee receipt to the guardian&apos;s WhatsApp.
          </p>

          <form onSubmit={recordPayment} className="zf-form-fields">
            <div>
              <label className="zf-label">Fee Record</label>
              <select
                required
                value={selectedFeeId}
                onChange={(event) => {
                  setSelectedFeeId(event.target.value);
                  setPaymentAmount("");
                }}
                className="zf-select"
              >
                <option value="">Select fee record</option>
                {records
                  .filter((record) => getBalance(record.id).balance > 0)
                  .map((record) => (
                    <option key={record.id} value={record.id}>
                      {studentName(record.student_id)} —{" "}
                      {money(getBalance(record.id).balance)} due
                    </option>
                  ))}
              </select>
            </div>

            {selectedFee && (
              <div className="zf-selected-box">
                <strong>{studentName(selectedFee.student_id)}</strong>
                <p>
                  Outstanding Balance:{" "}
                  <strong>{money(selectedBalance)}</strong>
                </p>
              </div>
            )}

            <div className="zf-two-col">
              <div>
                <label className="zf-label">Payment Amount (Rs.)</label>
                <input
                  required
                  type="number"
                  min="0.01"
                  max={selectedBalance || undefined}
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  placeholder="Enter amount received"
                  className="zf-input"
                />
              </div>

              <div>
                <label className="zf-label">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  className="zf-select"
                >
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="online">Online</option>
                  <option value="card">Card</option>
                  <option value="cheque">Cheque</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="zf-two-col">
              <div>
                <label className="zf-label">Payment Date</label>
                <input
                  required
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  className="zf-input"
                />
              </div>

              <div>
                <label className="zf-label">Notes (Optional)</label>
                <input
                  value={paymentNotes}
                  onChange={(event) => setPaymentNotes(event.target.value)}
                  placeholder="Payment notes"
                  className="zf-input"
                />
              </div>
            </div>

            <button
              className="zf-btn-primary"
              type="submit"
              disabled={saving || !selectedFeeId}
            >
              {saving ? "Recording..." : "Record Payment & Send WhatsApp"}
            </button>
          </form>
        </section>
      </div>

      {/* PRINT & WHATSAPP RECEIPT PANEL (WHEN SELECTED) */}
      {receiptPayment && (
        <section className="zf-panel no-print" style={{ borderColor: "#c5a05d" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div>
              <h2 className="zf-panel-title">Print or Send Payment Receipt</h2>
              <p className="zf-panel-subtitle">
                Receipt Number: <strong>{receiptPayment.receipt_no}</strong>
              </p>
            </div>

            <button
              type="button"
              className="zf-btn-outline"
              onClick={() => setReceiptPayment(null)}
            >
              Close
            </button>
          </div>

          <div className="zf-form-fields">
            <div>
              <label className="zf-label">Receipt Paper Size</label>
              <select
                value={receiptFormat}
                onChange={(event) => setReceiptFormat(event.target.value)}
                className="zf-select"
              >
                <option value="a5">A5 paper</option>
                <option value="a6">A6 paper</option>
                <option value="80mm">80mm thermal printer</option>
                <option value="58mm">58mm thermal printer</option>
              </select>
            </div>

            <div className="zf-two-col">
              <button
                type="button"
                className="zf-btn-primary"
                onClick={printReceipt}
              >
                Print Receipt
              </button>

              <button
                type="button"
                className="zf-btn-whatsapp"
                style={{ minHeight: 46, borderRadius: 12, fontSize: 14 }}
                onClick={() => void handleSendPaymentWhatsApp(receiptPayment)}
              >
                Send to Guardian WhatsApp
              </button>
            </div>
          </div>
        </section>
      )}

      {/* FEE RECORDS SECTION */}
      <section className="zf-list-card no-print">
        <div className="zf-list-head">
          <div>
            <h2 className="zf-panel-title">Fee Records</h2>
            <p className="zf-panel-subtitle">
              Current student fee bills and outstanding balances.
            </p>
          </div>

          <button
            type="button"
            className="zf-btn-outline"
            onClick={() => {
              if (supabase && selectedInstitutionId) {
                void loadData(selectedInstitutionId, supabase);
              }
            }}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="zf-empty-msg">Loading fee records...</p>
        ) : records.length === 0 ? (
          <p className="zf-empty-msg">
            No fee records found for this institution.
          </p>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="zf-desktop-table-wrap">
              <table className="zf-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Fee</th>
                    <th>Paid</th>
                    <th>Balance</th>
                    <th>Due Date</th>
                    <th>Receipt</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((record) => {
                    const balance = getBalance(record.id);

                    return (
                      <tr key={record.id}>
                        <td style={{ fontWeight: 700 }}>
                          {studentName(record.student_id)}
                        </td>
                        <td>{money(record.amount)}</td>
                        <td style={{ color: "#2b7556", fontWeight: 700 }}>
                          {money(balance.total_payments)}
                        </td>
                        <td style={{ fontWeight: 700 }}>
                          {money(balance.balance)}
                        </td>
                        <td>{record.due_date || "—"}</td>
                        <td>{record.receipt_no || "—"}</td>
                        <td>
                          <span className={`zf-status-pill ${record.status}`}>
                            {record.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="zf-mobile-list">
              {records.map((record) => {
                const balance = getBalance(record.id);

                return (
                  <div key={record.id} className="zf-mobile-item">
                    <div className="zf-mobile-top">
                      <div>
                        <p className="zf-student-title">
                          {studentName(record.student_id)}
                        </p>
                        <p className="zf-mobile-meta">
                          Due: {record.due_date || "—"} • Bill:{" "}
                          {record.receipt_no || "—"}
                        </p>
                      </div>
                      <span className={`zf-status-pill ${record.status}`}>
                        {record.status}
                      </span>
                    </div>

                    <div className="zf-mobile-metrics">
                      <div>
                        <span className="zf-metric-label">Fee</span>
                        <span className="zf-metric-val">
                          {money(record.amount)}
                        </span>
                      </div>
                      <div>
                        <span className="zf-metric-label">Paid</span>
                        <span
                          className="zf-metric-val"
                          style={{ color: "#2b7556" }}
                        >
                          {money(balance.total_payments)}
                        </span>
                      </div>
                      <div>
                        <span className="zf-metric-label">Balance</span>
                        <span className="zf-metric-val">
                          {money(balance.balance)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* PAYMENT HISTORY SECTION */}
      <section className="zf-list-card no-print">
        <div className="zf-list-head">
          <div>
            <h2 className="zf-panel-title">Payment History</h2>
            <p className="zf-panel-subtitle">
              Separate receipts for every payment and installment received.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="zf-empty-msg">Loading payment history...</p>
        ) : payments.length === 0 ? (
          <p className="zf-empty-msg">No payments recorded yet.</p>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="zf-desktop-table-wrap">
              <table className="zf-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Receipt</th>
                    <th>Payment Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td style={{ fontWeight: 700 }}>
                        {studentName(payment.student_id)}
                      </td>
                      <td style={{ color: "#2b7556", fontWeight: 700 }}>
                        {money(payment.amount)}
                      </td>
                      <td>{payment.payment_method.toUpperCase()}</td>
                      <td>{payment.receipt_no}</td>
                      <td>{formatDate(payment.payment_date)}</td>
                      <td>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            className="zf-btn-outline"
                            onClick={() => {
                              setReceiptPayment(payment);
                              setReceiptFormat("a5");
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            View Receipt
                          </button>

                          <button
                            type="button"
                            className="zf-btn-whatsapp"
                            onClick={() =>
                              void handleSendPaymentWhatsApp(payment)
                            }
                          >
                            WhatsApp
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="zf-mobile-list">
              {payments.map((payment) => (
                <div key={payment.id} className="zf-mobile-item">
                  <div className="zf-mobile-top">
                    <div>
                      <p className="zf-student-title">
                        {studentName(payment.student_id)}
                      </p>
                      <p className="zf-mobile-meta">
                        {payment.receipt_no} •{" "}
                        {payment.payment_method.toUpperCase()} •{" "}
                        {formatDate(payment.payment_date)}
                      </p>
                      <p
                        style={{
                          margin: "6px 0 0",
                          color: "#2b7556",
                          fontSize: 14,
                          fontWeight: 800,
                        }}
                      >
                        {money(payment.amount)}
                      </p>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}
                    >
                      <button
                        type="button"
                        className="zf-btn-outline"
                        onClick={() => {
                          setReceiptPayment(payment);
                          setReceiptFormat("a5");
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        Receipt
                      </button>

                      <button
                        type="button"
                        className="zf-btn-whatsapp"
                        onClick={() => void handleSendPaymentWhatsApp(payment)}
                      >
                        WhatsApp
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* PRINTABLE RECEIPT ROOT (HIDDEN ON SCREEN, VISIBLE ON PRINT) */}
      {receiptPayment && receiptFee && (
        <div
          className={`receipt-print-root receipt-${receiptFormat}`}
          style={{
            boxSizing: "border-box",
            maxWidth: "100%",
            margin: "20px auto",
            padding: 24,
            background: "#fff",
            color: "#111",
            border: "1px solid #ddd",
            fontFamily: "Arial, sans-serif",
            fontSize: 13,
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <h2
              style={{
                margin: "0 0 6px",
                fontSize: 24,
                letterSpacing: 1,
              }}
            >
              ZAMORA
            </h2>

            <div style={{ fontSize: 11, letterSpacing: 2 }}>
              LEARN • GROW • SUCCEED
            </div>

            <h3 style={{ margin: "14px 0 4px" }}>{institutionName}</h3>

            <strong
              style={{
                display: "block",
                marginTop: 12,
                fontSize: 16,
                letterSpacing: 1,
              }}
            >
              PAYMENT RECEIPT
            </strong>
          </div>

          <div
            style={{
              borderTop: "1px solid #777",
              borderBottom: "1px solid #777",
              padding: "10px 0",
              marginBottom: 12,
            }}
          >
            <p style={{ margin: "4px 0" }}>
              <strong>Receipt No:</strong> {receiptPayment.receipt_no}
            </p>

            <p style={{ margin: "4px 0" }}>
              <strong>Payment Date:</strong>{" "}
              {formatDate(receiptPayment.payment_date)}
            </p>

            <p style={{ margin: "4px 0" }}>
              <strong>Student:</strong>{" "}
              {receiptStudent?.full_name || "Unknown student"}
            </p>

            <p style={{ margin: "4px 0" }}>
              <strong>Admission No:</strong>{" "}
              {receiptStudent?.admission_no || "—"}
            </p>

            <p style={{ margin: "4px 0" }}>
              <strong>Fee Bill No:</strong> {receiptFee.receipt_no || "—"}
            </p>
          </div>

          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              marginBottom: 12,
            }}
          >
            <tbody>
              <tr>
                <td>Original fee</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.original_fee)}
                </td>
              </tr>

              <tr>
                <td>Fine</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.total_fines)}
                </td>
              </tr>

              <tr>
                <td>Discount</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.total_discounts)}
                </td>
              </tr>

              <tr>
                <td>
                  <strong>Total fee after adjustments</strong>
                </td>
                <td style={{ textAlign: "right" }}>
                  <strong>{money(receiptBalance.total_due)}</strong>
                </td>
              </tr>

              <tr>
                <td>Previous and current payments total</td>
                <td style={{ textAlign: "right" }}>
                  {money(receiptBalance.total_payments)}
                </td>
              </tr>

              <tr>
                <td>
                  <strong>This payment received</strong>
                </td>
                <td style={{ textAlign: "right" }}>
                  <strong>{money(receiptPayment.amount)}</strong>
                </td>
              </tr>

              <tr>
                <td>
                  <strong>Current outstanding balance</strong>
                </td>
                <td style={{ textAlign: "right" }}>
                  <strong>{money(receiptBalance.balance)}</strong>
                </td>
              </tr>
            </tbody>
          </table>

          <div
            style={{
              borderTop: "1px solid #777",
              paddingTop: 10,
              marginTop: 12,
            }}
          >
            <p style={{ margin: "5px 0" }}>
              <strong>Payment method:</strong>{" "}
              {receiptPayment.payment_method.toUpperCase()}
            </p>

            <p style={{ margin: "5px 0" }}>
              <strong>Amount received:</strong>{" "}
              {money(receiptPayment.amount)}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 15,
              marginTop: 45,
            }}
          >
            <div
              style={{
                borderTop: "1px solid #555",
                width: "45%",
                paddingTop: 6,
                textAlign: "center",
                fontSize: 10,
              }}
            >
              Student / Parent
            </div>

            <div
              style={{
                borderTop: "1px solid #555",
                width: "45%",
                paddingTop: 6,
                textAlign: "center",
                fontSize: 10,
              }}
            >
              Authorized Signature
            </div>
          </div>

          <p
            style={{
              textAlign: "center",
              marginTop: 24,
              fontSize: 10,
            }}
          >
            Thank you.
            <br />
            Computer-generated receipt.
          </p>
        </div>
      )}
    </main>
  );
}
