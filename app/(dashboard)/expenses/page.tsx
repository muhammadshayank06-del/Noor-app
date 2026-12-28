"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type Expense = {
  id: string;
  institution_id: string;
  title: string;
  category: string;
  amount: number;
  payment_method: string;
  expense_date: string;
  month_key: string;
  notes: string | null;
  created_at?: string;
};

type TeacherSalaryRow = {
  id: string;
  teacher_id: string;
  teacher_name: string;
  employee_no: string;
  title: string;
  month: string;
  amount: number;
  bonus: number;
  deduction: number;
  paid_amount: number;
  status: string;
};

type FallbackTeacher = {
  id: string;
  full_name: string;
  employee_no: string;
  designation: string | null;
  salary: number | null;
  status: string | null;
};

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

const PRESET_CATEGORIES = [
  "Tea & Refreshments",
  "Maintenance & Repair",
  "Electricity & Utilities",
  "Stationery & Printing",
  "Transport / Fuel",
  "Rent",
  "Other",
  "Custom",
] as const;

const PAYMENT_METHODS = [
  "Cash",
  "Bank Transfer",
  "EasyPaisa / JazzCash",
  "Cheque",
] as const;

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthKeyToLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function formatRs(amount: number): string {
  return `Rs. ${Number(amount || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 0,
  })}`;
}

function formatDate(value: string): string {
  if (!value) return "-";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const EXPENSES_CSS = `
  .ze-page {
    width: 100%;
    max-width: 1320px;
    margin: 0 auto;
    padding: 18px 14px 56px;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .ze-page *, .ze-page *::before, .ze-page *::after { box-sizing: border-box; }
  @media (min-width: 640px) { .ze-page { padding: 28px 24px 68px; } }

  .ze-hero {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 22px 20px;
    margin-bottom: 18px;
    border: 1px solid #dfc99f;
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 90% 10%, #f1dfbb 0%, transparent 42%),
      radial-gradient(ellipse at 10% 100%, #e9e7f3 0%, transparent 45%),
      linear-gradient(120deg, #fffdf7 0%, #f7f0e3 55%, #f4edf0 100%);
    box-shadow: 0 10px 28px rgba(128, 107, 66, 0.08), inset 0 1px 0 #ffffff;
  }
  @media (min-width: 768px) {
    .ze-hero { flex-direction: row; align-items: center; justify-content: space-between; padding: 28px 32px; }
  }
  .ze-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 11px;
    margin-bottom: 8px;
    border: 1px solid #ddc99f;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.88);
    color: #92713f;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .ze-badge-dot { width: 6px; height: 6px; border-radius: 50%; background: #c5a05d; }
  .ze-title { margin: 0; color: #454258; font-size: 23px; font-weight: 800; line-height: 1.2; }
  @media (min-width: 640px) { .ze-title { font-size: 28px; } }
  .ze-subtitle { margin: 5px 0 0; max-width: 620px; color: #7d798a; font-size: 13px; line-height: 1.5; }
  .ze-hero-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }

  .ze-btn-primary {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    min-height: 42px; padding: 0 18px; border: 1px solid #b9985d; border-radius: 12px;
    background: linear-gradient(135deg, #d9bd83, #b99250); color: #fffdf7;
    font-size: 13px; font-weight: 700; cursor: pointer;
    box-shadow: 0 6px 16px rgba(167, 134, 75, 0.25); white-space: nowrap;
  }
  .ze-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

  .ze-btn-secondary {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    min-height: 42px; padding: 0 16px; border: 1px solid #e1d5c0; border-radius: 12px;
    background: #fffefa; color: #454258; font-size: 13px; font-weight: 700;
    cursor: pointer; white-space: nowrap;
  }
  .ze-btn-secondary:disabled { opacity: 0.6; cursor: not-allowed; }
  .ze-btn-danger {
    display: inline-flex; align-items: center; justify-content: center;
    padding: 6px 12px; border: 1px solid #f2cfd6; border-radius: 9px;
    background: #fff6f8; color: #b84a62; font-size: 12px; font-weight: 700; cursor: pointer;
  }

  .ze-alert {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 12px 16px; margin-bottom: 16px; border-radius: 12px; font-size: 13px;
  }
  .ze-alert-error { border: 1px solid #f1c6ce; background: #fff4f6; color: #a3384f; }
  .ze-alert-success { border: 1px solid #c6e5d5; background: #f1fbf6; color: #266b4e; }

  .ze-month-bar {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: 12px; padding: 14px 18px; margin-bottom: 18px;
    border: 1px solid #e3d5ba; border-radius: 14px; background: #fffdf7;
  }
  .ze-month-group { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .ze-label-inline { font-size: 12px; font-weight: 800; color: #6b4f26; text-transform: uppercase; letter-spacing: 0.4px; }

  .ze-stats-grid {
    display: grid; grid-template-columns: 1fr; gap: 12px; margin-bottom: 18px;
  }
  @media (min-width: 640px) { .ze-stats-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; } }
  .ze-stat-card {
    position: relative; padding: 18px 20px;
    border: 1px solid #e8dfd0; border-radius: 16px;
    background: linear-gradient(145deg, #fffefa, #fbf8f1);
    box-shadow: 0 5px 16px rgba(89, 72, 39, 0.04);
  }
  .ze-stat-card::before {
    content: ""; position: absolute; top: 0; left: 16px; right: 16px; height: 3px; border-radius: 0 0 4px 4px;
  }
  .ze-stat-card.green::before { background: linear-gradient(90deg, #70b99a, #31866a); }
  .ze-stat-card.gold::before { background: linear-gradient(90deg, #efd18f, #bf934c); }
  .ze-stat-card.slate::before { background: linear-gradient(90deg, #98a2b3, #475467); }
  .ze-stat-label { margin: 0; color: #85899b; font-size: 11px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; }
  .ze-stat-value { margin: 6px 0 0; color: #3d3a4f; font-size: 24px; font-weight: 800; }
  .ze-stat-note { margin: 4px 0 0; color: #7d798a; font-size: 11.5px; }

  .ze-card {
    padding: 20px; margin-bottom: 18px;
    border: 1px solid #e8dfd0; border-radius: 16px;
    background: #fffefa; box-shadow: 0 6px 20px rgba(89, 72, 39, 0.04);
  }
  .ze-card-title { margin: 0 0 4px; color: #454258; font-size: 17px; font-weight: 800; }
  .ze-card-sub { margin: 0 0 16px; color: #7d798a; font-size: 12.5px; }

  .ze-form-grid {
    display: grid; grid-template-columns: 1fr; gap: 14px;
  }
  @media (min-width: 640px) { .ze-form-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (min-width: 1024px) { .ze-form-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  .ze-field-full { grid-column: 1 / -1; }
  .ze-label { display: block; margin-bottom: 6px; color: #5c576b; font-size: 11px; font-weight: 800; letter-spacing: 0.4px; text-transform: uppercase; }
  .ze-input, .ze-select {
    width: 100%; min-width: 0; padding: 10px 13px;
    border: 1px solid #e3d8c5; border-radius: 10px;
    background: #ffffff; color: #30344b; font-size: 13px; outline: none;
  }
  .ze-input:focus, .ze-select:focus { border-color: #c5a05d; box-shadow: 0 0 0 3px rgba(197, 160, 93, 0.16); }

  .ze-toolbar { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
  .ze-table-wrap { width: 100%; overflow-x: auto; border: 1px solid #e8dfd0; border-radius: 12px; }
  .ze-table { width: 100%; border-collapse: collapse; font-size: 13px; text-align: left; }
  .ze-table th {
    padding: 12px 14px; border-bottom: 1px solid #e8dfd0; background: #f8f3e8;
    color: #7c6d53; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px;
  }
  .ze-table td { padding: 12px 14px; border-bottom: 1px solid #f2ece0; color: #454258; vertical-align: middle; word-break: break-word; }
  .ze-table tbody tr:last-child td { border-bottom: 0; }
  .ze-pill {
    display: inline-block; padding: 3px 9px; border-radius: 999px;
    background: #faf7f0; border: 1px solid #e3d6b6; color: #74582b;
    font-size: 11px; font-weight: 700;
  }

  .ze-print-header { display: none; }
  .ze-signatures { display: none; }

  @media print {
    header,
    nav,
    aside,
    .zamora-global-sidebar,
    .zamora-global-scrim,
    .zamora-mobile-fab,
    .ze-no-print {
      display: none !important;
    }

    html,
    body {
      background: #ffffff !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    .ze-page {
      max-width: 100% !important;
      width: 100% !important;
      margin: 0 !important;
      padding: 12px 16px !important;
      color: #111111 !important;
    }

    .ze-print-header {
      display: block !important;
      text-align: center;
      margin-bottom: 16px;
      padding-bottom: 10px;
      border-bottom: 2px solid #222222;
    }
    .ze-print-header h1 {
      margin: 0;
      font-size: 20px;
      color: #111111;
    }
    .ze-print-header p {
      margin: 4px 0 0;
      font-size: 12px;
      color: #444444;
    }

    .ze-stats-grid {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      gap: 10px !important;
      margin-bottom: 14px !important;
    }

    .ze-stat-card,
    .ze-card {
      box-shadow: none !important;
      background: #ffffff !important;
      border: 1px solid #d4d4d4 !important;
      padding: 12px 14px !important;
      margin-bottom: 14px !important;
      break-inside: avoid;
    }
    .ze-stat-card::before {
      display: none !important;
    }

    .ze-table-wrap {
      overflow: visible !important;
      border: 1px solid #d4d4d4 !important;
      border-radius: 6px !important;
    }
    .ze-table {
      min-width: 0 !important;
      width: 100% !important;
      font-size: 11px !important;
      border-collapse: collapse !important;
    }
    .ze-table th,
    .ze-table td {
      padding: 7px 9px !important;
      border-bottom: 1px solid #e5e5e5 !important;
      word-break: break-word;
    }

    .ze-signatures {
      display: flex !important;
      justify-content: space-between;
      margin-top: 40px;
      padding-top: 10px;
      break-inside: avoid;
    }
    .ze-sig-box {
      width: 210px;
      text-align: center;
      border-top: 1px solid #222222;
      padding-top: 6px;
      font-size: 11.5px;
      font-weight: 700;
      color: #111111;
    }
  }
`;

export default function ExpensesPage() {
  const router = useRouter();

  const [authReady, setAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(null);
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [selectedInstitutionName, setSelectedInstitutionName] = useState("Institution");
  const [userId, setUserId] = useState<string | null>(null);

  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const monthLabel = useMemo(() => monthKeyToLabel(monthKey), [monthKey]);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [salaryRows, setSalaryRows] = useState<TeacherSalaryRow[]>([]);
  const [fallbackTeachers, setFallbackTeachers] = useState<FallbackTeacher[]>([]);
  const [salarySource, setSalarySource] = useState<"ledger" | "profile">("ledger");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [categoryChoice, setCategoryChoice] = useState<string>(PRESET_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [expenseDate, setExpenseDate] = useState(() => getTodayDateString());
  const [notes, setNotes] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const loadMonthData = useCallback(
    async (instId: string, targetMonthKey: string) => {
      const client = supabase;
      if (!client || !instId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      const targetMonthLabel = monthKeyToLabel(targetMonthKey);

      try {
        const expRes = await client
          .from("expenses")
          .select("*")
          .eq("institution_id", instId)
          .eq("month_key", targetMonthKey)
          .order("expense_date", { ascending: false });

        if (expRes.error) {
          throw new Error(expRes.error.message);
        }
        setExpenses((expRes.data as Expense[]) ?? []);

        const teachersRes = await client
          .from("teachers")
          .select("id, full_name, employee_no, designation, salary, status")
          .eq("institution_id", instId)
          .order("full_name", { ascending: true });

        const teacherList = (teachersRes.data as FallbackTeacher[]) ?? [];
        const teacherMap = new Map<string, FallbackTeacher>();
        for (const t of teacherList) teacherMap.set(t.id, t);

        let ledgerRes = await client
          .from("teacher_salaries")
          .select("id, teacher_id, title, month, amount, bonus, deduction, paid_amount, status")
          .eq("institution_id", instId)
          .eq("month", targetMonthLabel);

        if (ledgerRes.error) {
          ledgerRes = await client
            .from("staff_salaries")
            .select("id, teacher_id, title, month, amount, bonus, deduction, paid_amount, status")
            .eq("institution_id", instId)
            .eq("month", targetMonthLabel);
        }

        const ledgerData = ledgerRes.data ?? [];

        if (!ledgerRes.error && ledgerData.length > 0) {
          setSalarySource("ledger");
          const mapped: TeacherSalaryRow[] = ledgerData.map((r) => {
            const t = teacherMap.get(String(r.teacher_id));
            return {
              id: String(r.id),
              teacher_id: String(r.teacher_id),
              teacher_name: t?.full_name || "Teacher",
              employee_no: t?.employee_no || "-",
              title: String(r.title || "Monthly Salary"),
              month: String(r.month || targetMonthLabel),
              amount: Number(r.amount || 0),
              bonus: Number(r.bonus || 0),
              deduction: Number(r.deduction || 0),
              paid_amount: Number(r.paid_amount || 0),
              status: String(r.status || "pending"),
            };
          });
          setSalaryRows(mapped);
          setFallbackTeachers([]);
        } else {
          setSalarySource("profile");
          setSalaryRows([]);
          setFallbackTeachers(
            teacherList.filter(
              (t) =>
                (t.status ?? "").toLowerCase() === "active" &&
                Number(t.salary ?? 0) > 0
            )
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load expenses.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Effect 1: Authenticate & load institution list ONCE on mount
  useEffect(() => {
    let active = true;

    async function init() {
      const client = supabase;
      if (!client) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }

      const { data: userData, error: userErr } = await client.auth.getUser();
      if (userErr || !userData.user) {
        router.replace("/login");
        return;
      }
      if (active) setUserId(userData.user.id);

      const { data: profile, error: profErr } = await client
        .from("profiles")
        .select("role, institution_id")
        .eq("id", userData.user.id)
        .maybeSingle();

      if (profErr || !profile || !["admin", "platform_owner"].includes(profile.role)) {
        router.replace("/login");
        return;
      }

      const role = profile.role as "platform_owner" | "admin";
      if (active) setUserRole(role);

      if (role === "admin") {
        const instId = profile.institution_id ? String(profile.institution_id) : "";
        if (!instId) {
          setError("Your admin account is not linked to an institution.");
          setLoading(false);
          return;
        }
        const { data: inst } = await client
          .from("institutions")
          .select("id, name, code")
          .eq("id", instId)
          .maybeSingle();
        if (active) {
          setSelectedInstitutionId(instId);
          setSelectedInstitutionName(inst?.name || "Institution");
          setAuthReady(true);
        }
      } else {
        const { data: instList } = await client
          .from("institutions")
          .select("id, name, code")
          .order("name", { ascending: true });
        const list = (instList as InstitutionOption[]) ?? [];
        if (active) {
          setInstitutions(list);
          if (list.length > 0) {
            setSelectedInstitutionId(list[0].id);
            setSelectedInstitutionName(list[0].name);
          } else {
            setLoading(false);
          }
          setAuthReady(true);
        }
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, [router]);

  // Effect 2: Load monthly expenses & salaries whenever campus or month changes
  useEffect(() => {
    if (!authReady || !selectedInstitutionId) return;
    void loadMonthData(selectedInstitutionId, monthKey);
  }, [authReady, selectedInstitutionId, monthKey, loadMonthData]);

  const totalTeachersSalary = useMemo(() => {
    if (salarySource === "ledger") {
      return salaryRows.reduce(
        (sum, r) => sum + Math.max(0, r.amount + r.bonus - r.deduction),
        0
      );
    }
    return fallbackTeachers.reduce((sum, t) => sum + Number(t.salary ?? 0), 0);
  }, [salarySource, salaryRows, fallbackTeachers]);

  const totalOtherExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [expenses]
  );

  const grandTotal = totalTeachersSalary + totalOtherExpenses;

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    for (const e of expenses) {
      if (e.category) set.add(e.category);
    }
    return Array.from(set).sort();
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.payment_method || "").toLowerCase().includes(q) ||
        (e.notes || "").toLowerCase().includes(q)
      );
    });
  }, [expenses, search, categoryFilter]);

  const filteredExpensesTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [filteredExpenses]
  );

  const isFiltered = search.trim().length > 0 || categoryFilter !== "all";

  async function handleAddExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const client = supabase;
    if (!client || !selectedInstitutionId) return;

    const finalCategory =
      categoryChoice === "Custom" ? customCategory.trim() : categoryChoice;
    const numericAmount = Number(amount);

    if (!title.trim()) {
      setError("Please enter an expense title / description.");
      return;
    }
    if (!finalCategory) {
      setError("Please enter a custom category name.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Please enter a valid amount greater than 0.");
      return;
    }

    const derivedMonthKey = expenseDate ? expenseDate.slice(0, 7) : monthKey;

    setSaving(true);
    setError(null);
    setSuccess(null);

    const { error: insertErr } = await client.from("expenses").insert({
      institution_id: selectedInstitutionId,
      title: title.trim(),
      category: finalCategory,
      amount: numericAmount,
      payment_method: paymentMethod,
      expense_date: expenseDate || getTodayDateString(),
      month_key: derivedMonthKey,
      notes: notes.trim() || null,
      created_by: userId,
    });

    setSaving(false);

    if (insertErr) {
      setError(insertErr.message);
      return;
    }

    setSuccess(`Added expense "${title.trim()}" (${formatRs(numericAmount)}).`);
    setTitle("");
    setCustomCategory("");
    setAmount("");
    setNotes("");

    if (derivedMonthKey !== monthKey) {
      setSearch("");
      setCategoryFilter("all");
      setMonthKey(derivedMonthKey);
    } else {
      await loadMonthData(selectedInstitutionId, monthKey);
    }
  }

  async function handleDeleteExpense(exp: Expense) {
    const ok = window.confirm(`Delete "${exp.title}" (${formatRs(exp.amount)})?`);
    if (!ok || !supabase) return;

    setError(null);
    setSuccess(null);

    const { error: delErr } = await supabase
      .from("expenses")
      .delete()
      .eq("id", exp.id)
      .eq("institution_id", selectedInstitutionId);

    if (delErr) {
      setError(delErr.message);
      return;
    }

    setSuccess(`Deleted "${exp.title}".`);
    await loadMonthData(selectedInstitutionId, monthKey);
  }

  function handleMonthChange(newKey: string) {
    setMonthKey(newKey);
    setSearch("");
    setCategoryFilter("all");
    const today = getTodayDateString();
    if (today.startsWith(newKey)) {
      setExpenseDate(today);
    } else {
      setExpenseDate(`${newKey}-01`);
    }
  }

  function handleInstitutionChange(newInstId: string) {
    const inst = institutions.find((i) => i.id === newInstId);
    setSelectedInstitutionId(newInstId);
    setSelectedInstitutionName(inst?.name || "Institution");
    setSearch("");
    setCategoryFilter("all");
  }

  function handleExportCsv() {
    const lines: string[] = [];

    lines.push(
      [
        "Institution",
        escapeCsvCell(selectedInstitutionName),
        "Month",
        escapeCsvCell(monthLabel),
      ].join(",")
    );
    lines.push("");

    // Teachers Salaries Section
    lines.push("TEACHERS SALARIES BREAKDOWN");
    lines.push(["Employee No", "Teacher Name", "Details", "Status", "Net Salary (Rs.)"].join(","));

    if (salarySource === "ledger") {
      salaryRows.forEach((r) => {
        const net = Math.max(0, r.amount + r.bonus - r.deduction);
        lines.push(
          [
            escapeCsvCell(r.employee_no),
            escapeCsvCell(r.teacher_name),
            escapeCsvCell(r.title),
            escapeCsvCell(r.status),
            net,
          ].join(",")
        );
      });
    } else {
      fallbackTeachers.forEach((t) => {
        lines.push(
          [
            escapeCsvCell(t.employee_no || "-"),
            escapeCsvCell(t.full_name),
            escapeCsvCell(`${t.designation || "Teacher"} (Monthly Fixed)`),
            "Active",
            Number(t.salary || 0),
          ].join(",")
        );
      });
    }
    lines.push(["", "", "", "Total Teachers Salaries", totalTeachersSalary].join(","));
    lines.push("");

    // Other Expenses Section
    lines.push("OTHER INSTITUTIONAL EXPENSES");
    lines.push(["Date", "Title", "Category", "Payment Method", "Notes", "Amount (Rs.)"].join(","));

    expenses.forEach((exp) => {
      lines.push(
        [
          escapeCsvCell(exp.expense_date),
          escapeCsvCell(exp.title),
          escapeCsvCell(exp.category),
          escapeCsvCell(exp.payment_method),
          escapeCsvCell(exp.notes || ""),
          Number(exp.amount || 0),
        ].join(",")
      );
    });
    lines.push(["", "", "", "", "Total Other Expenses", totalOtherExpenses].join(","));
    lines.push("");
    lines.push(["", "", "", "", "GRAND TOTAL", grandTotal].join(","));

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeName = selectedInstitutionName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    link.download = `expenses-${safeName}-${monthKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <main className="ze-page">
      <style dangerouslySetInnerHTML={{ __html: EXPENSES_CSS }} />

      {/* Print-Only Official Header */}
      <div className="ze-print-header">
        <h1>{selectedInstitutionName}</h1>
        <p>
          Monthly Expenses &amp; Payroll Report — <strong>{monthLabel}</strong>
        </p>
      </div>

      {/* Hero */}
      <section className="ze-hero ze-no-print">
        <div>
          <div className="ze-badge">
            <span className="ze-badge-dot" />
            ZAMORA FINANCE &amp; ACCOUNTS
          </div>
          <h1 className="ze-title">Monthly Expenses &amp; Payroll</h1>
          <p className="ze-subtitle">
            Automatically tracks teachers&apos; salaries alongside daily campus
            expenses with preset or custom categories.
          </p>
        </div>

        <div className="ze-hero-actions">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading}
            className="ze-btn-secondary"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="ze-btn-primary"
          >
            Print Monthly Report
          </button>
        </div>
      </section>

      {/* Month & Institution Bar */}
      <section className="ze-month-bar ze-no-print">
        <div className="ze-month-group">
          <span className="ze-label-inline">Select Month:</span>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="ze-input"
            style={{ width: "auto" }}
          />
          <span style={{ fontSize: 13, fontWeight: 700, color: "#454258" }}>
            {monthLabel}
          </span>
        </div>

        {userRole === "platform_owner" && institutions.length > 0 && (
          <div className="ze-month-group">
            <span className="ze-label-inline">Campus:</span>
            <select
              className="ze-select"
              style={{ width: "auto" }}
              value={selectedInstitutionId}
              onChange={(e) => handleInstitutionChange(e.target.value)}
            >
              {institutions.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {/* Alerts */}
      {error && (
        <div role="alert" className="ze-alert ze-alert-error ze-no-print">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            style={{ background: "none", border: 0, cursor: "pointer", fontWeight: 700, color: "inherit" }}
          >
            Dismiss
          </button>
        </div>
      )}
      {success && (
        <div role="status" className="ze-alert ze-alert-success ze-no-print">
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess(null)}
            style={{ background: "none", border: 0, cursor: "pointer", fontWeight: 700, color: "inherit" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <section className="ze-stats-grid">
        <div className="ze-stat-card green">
          <p className="ze-stat-label">Teachers Salaries ({monthLabel})</p>
          <p className="ze-stat-value">{loading ? "-" : formatRs(totalTeachersSalary)}</p>
          <p className="ze-stat-note">
            {salarySource === "ledger"
              ? `Auto-collected from ${salaryRows.length} salary ledger record(s)`
              : `Auto-estimated from ${fallbackTeachers.length} active teacher profile(s)`}
          </p>
        </div>

        <div className="ze-stat-card gold">
          <p className="ze-stat-label">Other Expenses ({monthLabel})</p>
          <p className="ze-stat-value">{loading ? "-" : formatRs(totalOtherExpenses)}</p>
          <p className="ze-stat-note">{expenses.length} recorded expense item(s)</p>
        </div>

        <div className="ze-stat-card slate">
          <p className="ze-stat-label">Grand Total ({monthLabel})</p>
          <p className="ze-stat-value">{loading ? "-" : formatRs(grandTotal)}</p>
          <p className="ze-stat-note">Combined monthly outflow</p>
        </div>
      </section>

      {/* Add Expense Form */}
      <section className="ze-card ze-no-print">
        <h2 className="ze-card-title">Add New Expense</h2>
        <p className="ze-card-sub">
          Record daily or monthly costs like tea/refreshments, repairs, bills, or any custom category.
        </p>

        <form onSubmit={handleAddExpense} className="ze-form-grid">
          <div>
            <label className="ze-label">Expense Title *</label>
            <input
              className="ze-input"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Staff Tea & Snacks"
            />
          </div>

          <div>
            <label className="ze-label">Category *</label>
            <select
              className="ze-select"
              value={categoryChoice}
              onChange={(e) => setCategoryChoice(e.target.value)}
            >
              {PRESET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "Custom" ? "Custom (Write your own)" : cat}
                </option>
              ))}
            </select>
          </div>

          {categoryChoice === "Custom" && (
            <div>
              <label className="ze-label">Custom Category Name *</label>
              <input
                className="ze-input"
                required
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="e.g., Lab Equipment"
              />
            </div>
          )}

          <div>
            <label className="ze-label">Amount (Rs.) *</label>
            <input
              className="ze-input"
              required
              type="number"
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g., 1500"
            />
          </div>

          <div>
            <label className="ze-label">Payment Method</label>
            <select
              className="ze-select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ze-label">Date *</label>
            <input
              className="ze-input"
              required
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
            />
          </div>

          <div className="ze-field-full">
            <label className="ze-label">Notes (Optional)</label>
            <input
              className="ze-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receipt number, vendor name, or extra details..."
            />
          </div>

          <div className="ze-field-full">
            <button type="submit" disabled={saving} className="ze-btn-primary">
              {saving ? "Saving Expense..." : "+ Save Expense"}
            </button>
          </div>
        </form>
      </section>

      {/* Auto-Collected Teachers Salaries Section */}
      <section className="ze-card">
        <h2 className="ze-card-title">
          Teachers Salaries Breakdown — {monthLabel}
        </h2>
        <p className="ze-card-sub">
          {salarySource === "ledger"
            ? "Automatically pulled from your Teachers Salary ledger for this month."
            : "No generated salary ledger entries found for this month yet, so active teachers' fixed monthly salaries are shown automatically."}
        </p>

        <div className="ze-table-wrap">
          <table className="ze-table">
            <thead>
              <tr>
                <th>Employee No</th>
                <th>Teacher Name</th>
                <th>Details</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Net Salary</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 24 }}>
                    Loading teacher salaries...
                  </td>
                </tr>
              ) : salarySource === "ledger" ? (
                salaryRows.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.employee_no}</strong></td>
                    <td>{r.teacher_name}</td>
                    <td>{r.title}</td>
                    <td><span className="ze-pill">{r.status}</span></td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {formatRs(Math.max(0, r.amount + r.bonus - r.deduction))}
                    </td>
                  </tr>
                ))
              ) : fallbackTeachers.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 24 }}>
                    No active teachers with salary found.
                  </td>
                </tr>
              ) : (
                fallbackTeachers.map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.employee_no || "-"}</strong></td>
                    <td>{t.full_name}</td>
                    <td>{t.designation || "Teacher"} (Monthly Fixed)</td>
                    <td><span className="ze-pill">Active</span></td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {formatRs(Number(t.salary || 0))}
                    </td>
                  </tr>
                ))
              )}
              <tr style={{ background: "#faf7f0" }}>
                <td colSpan={4} style={{ fontWeight: 800 }}>
                  Total Teachers Salaries
                </td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>
                  {formatRs(totalTeachersSalary)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Other Expenses Table */}
      <section className="ze-card">
        <h2 className="ze-card-title">Other Institutional Expenses — {monthLabel}</h2>
        <p className="ze-card-sub">
          All manually recorded expenses for {monthLabel}.
        </p>

        <div className="ze-toolbar ze-no-print">
          <input
            className="ze-input"
            style={{ flex: "1 1 220px" }}
            placeholder="Search title, category, payment method..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="ze-select"
            style={{ width: "auto", minWidth: 180 }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {uniqueCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="ze-table-wrap">
          <table className="ze-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Title</th>
                <th>Category</th>
                <th>Payment</th>
                <th style={{ textAlign: "right" }}>Amount</th>
                <th className="ze-no-print" style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 24 }}>
                    Loading expenses...
                  </td>
                </tr>
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 24 }}>
                    {isFiltered
                      ? "No expenses match your search or category filter."
                      : `No other expenses recorded for ${monthLabel}.`}
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => (
                  <tr key={exp.id}>
                    <td>{formatDate(exp.expense_date)}</td>
                    <td>
                      <strong>{exp.title}</strong>
                      {exp.notes && (
                        <div style={{ fontSize: 11.5, color: "#7d798a", marginTop: 2 }}>
                          {exp.notes}
                        </div>
                      )}
                    </td>
                    <td><span className="ze-pill">{exp.category}</span></td>
                    <td>{exp.payment_method}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {formatRs(exp.amount)}
                    </td>
                    <td className="ze-no-print" style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        onClick={() => void handleDeleteExpense(exp)}
                        className="ze-btn-danger"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}

              {isFiltered && filteredExpenses.length > 0 && (
                <tr style={{ background: "#f5f7fb" }}>
                  <td colSpan={4} style={{ fontWeight: 700, color: "#334155" }}>
                    Filtered Subtotal ({filteredExpenses.length} item{filteredExpenses.length === 1 ? "" : "s"})
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700, color: "#334155" }}>
                    {formatRs(filteredExpensesTotal)}
                  </td>
                  <td className="ze-no-print" />
                </tr>
              )}

              <tr style={{ background: "#faf7f0" }}>
                <td colSpan={4} style={{ fontWeight: 800 }}>
                  Total Other Expenses ({monthLabel})
                </td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>
                  {formatRs(totalOtherExpenses)}
                </td>
                <td className="ze-no-print" />
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Print-Only Signature Lines */}
      <div className="ze-signatures">
        <div className="ze-sig-box">Admin / Accountant Signature</div>
        <div className="ze-sig-box">Principal Signature</div>
      </div>
    </main>
  );
}
