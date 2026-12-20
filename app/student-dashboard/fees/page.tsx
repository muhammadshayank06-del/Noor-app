"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Wallet,
  Receipt,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";

type FeeRecord = {
  id: string;
  amount: number;
  due_date: string;
  paid_at: string | null;
  status: string;
  receipt_no: string | null;
  fee_month: string | null;
  academic_year: string | null;
};

type Payment = {
  id: string;
  fee_record_id: string;
  amount: number;
  payment_method: string;
  receipt_no: string | null;
  payment_date: string;
};

type Adjustment = {
  id: string;
  fee_record_id: string;
  adjustment_type: string;
  amount: number;
  reason: string | null;
};

type FeeSummary = {
  fee: FeeRecord;
  original: number;
  fines: number;
  discounts: number;
  paid: number;
  total: number;
  balance: number;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(value);

const formatDate = (value: string | null) => {
  if (!value) return "—";

  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(
    "en-PK",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
};

const ZAMORA_STUDENT_FEES_CSS = `
  /* Suppress any global admin sidebar or "Back to Sidebar" bar on Student Portal */
  body:has(.zsf-shell) aside,
  body:has(.zsf-shell) [data-sidebar],
  body:has(.zsf-shell) .sidebar-back-bar,
  body:has(.zsf-shell) [aria-label*="sidebar" i],
  body:has(.zsf-shell) [aria-label*="Back to Sidebar" i] {
    display: none !important;
  }

  .zsf-shell {
    min-height: 100vh;
    width: 100%;
    overflow-x: hidden;
    background:
      radial-gradient(circle at 12% 0%, #fcf7ec 0%, transparent 45%),
      radial-gradient(circle at 92% 14%, #f4eff8 0%, transparent 42%),
      #faf8f3;
    color: #30344b;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding: 16px 14px 56px;
  }

  .zsf-shell *,
  .zsf-shell *::before,
  .zsf-shell *::after {
    box-sizing: border-box;
  }

  @media (min-width: 640px) {
    .zsf-shell {
      padding: 26px 24px 64px;
    }
  }

  .zsf-container {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
  }

  /* TOP NAV BAR */
  .zsf-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 16px;
    margin-bottom: 18px;
    border: 1px solid #e7decb;
    border-radius: 15px;
    background: rgba(255, 254, 250, 0.92);
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 16px rgba(105, 86, 48, 0.04);
  }

  .zsf-back-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border: 1px solid #dfd2b8;
    border-radius: 999px;
    background: linear-gradient(145deg, #fffdf8, #f7efe0);
    color: #6c5127;
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none !important;
    transition: all 0.18s ease;
  }

  .zsf-back-link:hover {
    border-color: #c5a05d;
    background: #fff9ec;
  }

  .zsf-nav-brand {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #8f6d37;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 1.8px;
    text-transform: uppercase;
  }

  /* HERO HEADER */
  .zsf-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 24px 20px;
    margin-bottom: 20px;
    border: 1px solid #e2cfa9;
    border-radius: 20px;
    background:
      radial-gradient(ellipse at 92% 12%, #f5e5c3 0%, transparent 45%),
      radial-gradient(ellipse at 8% 95%, #edeaf6 0%, transparent 48%),
      linear-gradient(125deg, #fffefb 0%, #faf3e4 56%, #f6eff3 100%);
    box-shadow: 0 10px 28px rgba(132, 108, 63, 0.07), inset 0 1px 0 #ffffff;
  }

  @media (min-width: 768px) {
    .zsf-hero {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 30px 36px;
    }
  }

  .zsf-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 11px;
    border: 1px solid #dec99d;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.9);
    color: #8f6d37;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .zsf-hero-title {
    margin: 11px 0 6px;
    color: #3a374c;
    font-size: clamp(23px, 4vw, 31px);
    font-weight: 800;
    letter-spacing: -0.4px;
  }

  .zsf-hero-subtitle {
    margin: 0;
    color: #757285;
    font-size: 13.5px;
    line-height: 1.6;
  }

  /* 3-CARD KPI SUMMARY */
  .zsf-stats-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    margin-bottom: 24px;
  }

  @media (min-width: 640px) {
    .zsf-stats-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
  }

  .zsf-stat-card {
    position: relative;
    overflow: hidden;
    min-width: 0;
    padding: 19px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: linear-gradient(145deg, #ffffff, #fcf9f2);
    box-shadow: 0 6px 18px rgba(96, 78, 44, 0.04);
  }

  .zsf-stat-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 16px;
    right: 16px;
    height: 3px;
    border-radius: 0 0 4px 4px;
  }

  .zsf-stat-card.azure::before {
    background: linear-gradient(90deg, #8ab7e8, #2b6cb0);
  }

  .zsf-stat-card.sage::before {
    background: linear-gradient(90deg, #7ec2a5, #3b8d6e);
  }

  .zsf-stat-card.gold::before {
    background: linear-gradient(90deg, #ebd094, #c2954b);
  }

  .zsf-stat-icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    margin-bottom: 12px;
  }

  .zsf-stat-icon.azure {
    background: #e8f1fc;
    color: #2b6cb0;
  }

  .zsf-stat-icon.sage {
    background: #e7f5ee;
    color: #2b7a5b;
  }

  .zsf-stat-icon.gold {
    background: #fbf0d8;
    color: #9e7330;
  }

  .zsf-stat-label {
    display: block;
    color: #848799;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.3px;
  }

  .zsf-stat-val {
    margin: 6px 0 0;
    color: #363447;
    font-size: 24px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  /* SECTIONS */
  .zsf-section {
    margin-bottom: 24px;
    padding: 20px 18px;
    border: 1px solid #e8dfd0;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 22px rgba(96, 78, 44, 0.04);
  }

  @media (min-width: 640px) {
    .zsf-section {
      padding: 25px;
      margin-bottom: 28px;
    }
  }

  .zsf-section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 18px;
  }

  .zsf-title-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .zsf-badge-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    border: 1px solid #e6d7b8;
    background: #fcf6e8;
    color: #9b7435;
    display: grid;
    place-items: center;
  }

  .zsf-section-head h2 {
    margin: 0;
    color: #3a374c;
    font-size: 18.5px;
    font-weight: 800;
  }

  .zsf-section-head p {
    margin: 3px 0 0;
    color: #848799;
    font-size: 12.5px;
  }

  .zsf-count-chip {
    padding: 6px 12px;
    border: 1px solid #e4cfa3;
    border-radius: 999px;
    background: #f8edd5;
    color: #8b672e;
    font-size: 11.5px;
    font-weight: 800;
  }

  /* BILL CARDS */
  .zsf-bill-list {
    display: grid;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .zsf-bill-card {
    padding: 18px 16px;
    border: 1px solid #ebe2d0;
    border-radius: 16px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
  }

  @media (min-width: 640px) {
    .zsf-bill-card {
      padding: 20px 22px;
    }
  }

  .zsf-bill-top {
    display: flex;
    align-items: center;
    gap: 13px;
    margin-bottom: 18px;
  }

  .zsf-bill-icon {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 13px;
    background: #e8f1fc;
    color: #2b6cb0;
    display: grid;
    place-items: center;
  }

  .zsf-bill-title-wrap {
    flex: 1;
    min-width: 0;
  }

  .zsf-bill-title-wrap h3 {
    margin: 0 0 3px;
    color: #363447;
    font-size: 16px;
    font-weight: 800;
  }

  .zsf-bill-title-wrap small {
    display: block;
    color: #848799;
    font-size: 12px;
  }

  .zsf-status-pill {
    flex-shrink: 0;
    padding: 5px 11px;
    border-radius: 999px;
    border: 1px solid transparent;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.4px;
  }

  .zsf-status-pill.paid {
    background: #eefaf4;
    border-color: #c5e6d5;
    color: #236b4c;
  }

  .zsf-status-pill.partial {
    background: #fcf4e3;
    border-color: #e6d7b8;
    color: #9b7435;
  }

  .zsf-status-pill.unpaid {
    background: #fff2f4;
    border-color: #f4cfd6;
    color: #a83850;
  }

  .zsf-bill-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 16px;
  }

  @media (min-width: 640px) {
    .zsf-bill-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
  }

  @media (min-width: 920px) {
    .zsf-bill-grid {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }

  .zsf-metric-box {
    padding: 10px 12px;
    border: 1px solid #f0e8d8;
    border-radius: 11px;
    background: #ffffff;
    min-width: 0;
  }

  .zsf-metric-box small {
    display: block;
    margin-bottom: 4px;
    color: #8b8e9e;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .zsf-metric-box strong {
    display: block;
    color: #363447;
    font-size: 13.5px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .zsf-bill-footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-top: 13px;
    border-top: 1px solid #ebe2d0;
    color: #6b687c;
    font-size: 12.5px;
  }

  .zsf-bill-footer strong {
    color: #363447;
    font-size: 13.5px;
    font-weight: 800;
  }

  /* PAYMENT HISTORY */
  .zsf-payment-list {
    display: grid;
    grid-template-columns: 1fr;
    gap: 11px;
  }

  .zsf-payment-card {
    display: flex;
    align-items: center;
    gap: 13px;
    padding: 15px 16px;
    border: 1px solid #ebe2d0;
    border-radius: 14px;
    background: linear-gradient(145deg, #fffefb, #faf6ed);
    min-width: 0;
  }

  .zsf-payment-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    background: #eefaf4;
    border: 1px solid #c5e6d5;
    color: #236b4c;
    display: grid;
    place-items: center;
  }

  .zsf-payment-info {
    flex: 1;
    min-width: 0;
  }

  .zsf-payment-info strong {
    display: block;
    color: #363447;
    font-size: 15px;
    font-weight: 800;
  }

  .zsf-payment-info small {
    display: block;
    margin-top: 3px;
    color: #848799;
    font-size: 12px;
    text-transform: capitalize;
  }

  .zsf-receipt-box {
    text-align: right;
    flex-shrink: 0;
    overflow-wrap: anywhere;
  }

  .zsf-receipt-box small {
    display: block;
    color: #8b8e9e;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  .zsf-receipt-box strong {
    display: block;
    margin-top: 2px;
    color: #8b672e;
    font-size: 12.5px;
    font-weight: 800;
  }

  /* EMPTY, LOADING & ERROR */
  .zsf-empty {
    padding: 36px 20px;
    border: 1px dashed #decfa9;
    border-radius: 15px;
    background: #fcfaf4;
    text-align: center;
    color: #9b7435;
  }

  .zsf-empty h3 {
    margin: 10px 0 5px;
    color: #3a374c;
    font-size: 16px;
  }

  .zsf-empty p {
    margin: 0;
    color: #848799;
    font-size: 13px;
  }

  .zsf-error-box {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    padding: 16px 18px;
    margin-bottom: 22px;
    border: 1px solid #f4cfd6;
    border-radius: 14px;
    background: #fff2f4;
    color: #a83850;
    font-size: 13.5px;
    font-weight: 600;
  }

  .zsf-retry-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border: 1px solid #e7b8c1;
    border-radius: 9px;
    background: #ffffff;
    color: #a83850;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .zsf-state-screen {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 20px;
    background: #faf8f3;
    color: #4b485c;
    font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  }

  .zsf-footer {
    margin-top: 34px;
    padding-top: 18px;
    border-top: 1px solid #e6decb;
    text-align: center;
  }

  .zsf-footer strong {
    display: block;
    margin-bottom: 4px;
    color: #9e7d45;
    font-size: 10px;
    letter-spacing: 1.8px;
  }

  .zsf-footer p {
    margin: 0;
    color: #848799;
    font-size: 11.5px;
    font-weight: 600;
  }

  .zsf-spin {
    animation: zsfSpin 1s linear infinite;
  }

  @keyframes zsfSpin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export default function StudentFeesPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [records, setRecords] = useState<FeeRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);

  useEffect(() => {
    const removeBackToSidebar = () => {
      document.querySelectorAll("a, button, div").forEach((el) => {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === "back to sidebar" || text === "← back to sidebar") {
          const bar = el.closest("header, nav, div");
          if (
            bar &&
            !bar.closest(".zsf-shell") &&
            (bar.textContent?.trim().length ?? 0) < 60
          ) {
            (bar as HTMLElement).style.display = "none";
          } else {
            (el as HTMLElement).style.display = "none";
          }
        }
      });
    };

    removeBackToSidebar();
    const observer = new MutationObserver(removeBackToSidebar);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, []);

  async function loadFees() {
    if (!supabase) {
      router.replace("/login");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile) {
        throw new Error("Your account profile could not be found.");
      }

      if (profile.role !== "student") {
        if (profile.role === "admin" || profile.role === "platform_owner") {
          router.replace("/");
        } else if (profile.role === "teacher") {
          router.replace("/teacher-dashboard");
        } else {
          await supabase.auth.signOut();
          router.replace("/login");
        }
        return;
      }

      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (studentError || !student) {
        throw new Error("Your student record could not be found.");
      }

      const [
        { data: feeData, error: feeError },
        { data: paymentData, error: paymentError },
        { data: adjustmentData, error: adjustmentError },
      ] = await Promise.all([
        supabase
          .from("fee_records")
          .select(
            "id, amount, due_date, paid_at, status, receipt_no, fee_month, academic_year"
          )
          .eq("student_id", student.id)
          .order("due_date", { ascending: false }),

        supabase
          .from("fee_payments")
          .select(
            "id, fee_record_id, amount, payment_method, receipt_no, payment_date"
          )
          .eq("student_id", student.id)
          .order("payment_date", { ascending: false }),

        supabase
          .from("fee_adjustments")
          .select("id, fee_record_id, adjustment_type, amount, reason")
          .eq("student_id", student.id),
      ]);

      if (feeError) throw feeError;
      if (paymentError) throw paymentError;
      if (adjustmentError) throw adjustmentError;

      setRecords(feeData || []);
      setPayments(paymentData || []);
      setAdjustments(adjustmentData || []);
    } catch (err) {
      console.error("Student fees error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your fee information."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summaries = useMemo<FeeSummary[]>(() => {
    return records.map((fee) => {
      const original = Number(fee.amount) || 0;

      const relatedAdjustments = adjustments.filter(
        (item) => item.fee_record_id === fee.id
      );

      const fines = relatedAdjustments
        .filter((item) =>
          item.adjustment_type.toLowerCase().includes("fine")
        )
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

      const discounts = relatedAdjustments
        .filter((item) =>
          item.adjustment_type.toLowerCase().includes("discount")
        )
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

      const paid = payments
        .filter((item) => item.fee_record_id === fee.id)
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

      const total = Math.max(0, original + fines - discounts);

      return {
        fee,
        original,
        fines,
        discounts,
        paid,
        total,
        balance: Math.max(0, total - paid),
      };
    });
  }, [records, payments, adjustments]);

  const totals = useMemo(() => {
    return {
      total: summaries.reduce((sum, item) => sum + item.total, 0),
      paid: summaries.reduce((sum, item) => sum + item.paid, 0),
      balance: summaries.reduce((sum, item) => sum + item.balance, 0),
    };
  }, [summaries]);

  if (loading) {
    return (
      <main className="zsf-state-screen">
        <style
          dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_FEES_CSS }}
        />
        <Loader2 className="zsf-spin" size={34} color="#b99250" />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Loading your fee information...
        </p>
      </main>
    );
  }

  return (
    <main className="zsf-shell">
      <style
        dangerouslySetInnerHTML={{ __html: ZAMORA_STUDENT_FEES_CSS }}
      />

      <div className="zsf-container">
        {/* TOP NAVIGATION */}
        <nav className="zsf-nav">
          <Link href="/student-dashboard" className="zsf-back-link">
            <ArrowLeft size={15} />
            <span>Back to Student Portal</span>
          </Link>

          <div className="zsf-nav-brand">
            <Wallet size={16} />
            <span>ZAMORA</span>
          </div>
        </nav>

        {/* HERO HEADER */}
        <section className="zsf-hero">
          <div>
            <span className="zsf-pill">
              <Sparkles size={12} />
              STUDENT FINANCE
            </span>
            <h1 className="zsf-hero-title">My Fees</h1>
            <p className="zsf-hero-subtitle">
              View your fee bills, recorded payments, and remaining balance.
            </p>
          </div>
        </section>

        {error && (
          <div className="zsf-error-box">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>

            <button
              type="button"
              onClick={loadFees}
              className="zsf-retry-btn"
            >
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!error && (
          <>
            {/* 3-CARD KPI SUMMARY */}
            <section className="zsf-stats-grid">
              <div className="zsf-stat-card azure">
                <div className="zsf-stat-icon azure">
                  <Wallet size={21} />
                </div>
                <span className="zsf-stat-label">Total Fees</span>
                <h2 className="zsf-stat-val">{money(totals.total)}</h2>
              </div>

              <div className="zsf-stat-card sage">
                <div className="zsf-stat-icon sage">
                  <CheckCircle2 size={21} />
                </div>
                <span className="zsf-stat-label">Amount Paid</span>
                <h2 className="zsf-stat-val" style={{ color: "#236b4c" }}>
                  {money(totals.paid)}
                </h2>
              </div>

              <div className="zsf-stat-card gold">
                <div className="zsf-stat-icon gold">
                  <Clock size={21} />
                </div>
                <span className="zsf-stat-label">Outstanding</span>
                <h2 className="zsf-stat-val" style={{ color: "#9b7435" }}>
                  {money(totals.balance)}
                </h2>
              </div>
            </section>

            {/* MY FEE BILLS */}
            <section className="zsf-section">
              <div className="zsf-section-head">
                <div className="zsf-title-group">
                  <div className="zsf-badge-icon">
                    <Receipt size={20} />
                  </div>
                  <div>
                    <h2>My Fee Bills</h2>
                    <p>Your issued fee records and payment status</p>
                  </div>
                </div>

                <span className="zsf-count-chip">
                  {summaries.length} Bills
                </span>
              </div>

              {summaries.length === 0 ? (
                <div className="zsf-empty">
                  <Receipt size={36} style={{ margin: "0 auto" }} />
                  <h3>No fee records found</h3>
                  <p>Your fee bills will appear here when issued.</p>
                </div>
              ) : (
                <div className="zsf-bill-list">
                  {summaries.map((item) => {
                    const status =
                      item.balance <= 0
                        ? "paid"
                        : item.paid > 0
                          ? "partial"
                          : "unpaid";

                    return (
                      <article key={item.fee.id} className="zsf-bill-card">
                        <div className="zsf-bill-top">
                          <div className="zsf-bill-icon">
                            <Receipt size={20} />
                          </div>

                          <div className="zsf-bill-title-wrap">
                            <h3>
                              {item.fee.fee_month
                                ? new Date(
                                    `${item.fee.fee_month.slice(0, 10)}T00:00:00`
                                  ).toLocaleDateString("en-PK", {
                                    month: "long",
                                    year: "numeric",
                                  })
                                : "Fee Bill"}
                            </h3>

                            <small>
                              {item.fee.academic_year ||
                                "Academic year not specified"}
                            </small>
                          </div>

                          <span className={`zsf-status-pill ${status}`}>
                            {status.toUpperCase()}
                          </span>
                        </div>

                        <div className="zsf-bill-grid">
                          <div className="zsf-metric-box">
                            <small>Bill Amount</small>
                            <strong>{money(item.original)}</strong>
                          </div>

                          <div className="zsf-metric-box">
                            <small>Fine</small>
                            <strong>{money(item.fines)}</strong>
                          </div>

                          <div className="zsf-metric-box">
                            <small>Discount</small>
                            <strong>{money(item.discounts)}</strong>
                          </div>

                          <div className="zsf-metric-box">
                            <small>Paid</small>
                            <strong style={{ color: "#236b4c" }}>
                              {money(item.paid)}
                            </strong>
                          </div>

                          <div className="zsf-metric-box">
                            <small>Remaining</small>
                            <strong style={{ color: "#9b7435" }}>
                              {money(item.balance)}
                            </strong>
                          </div>

                          <div className="zsf-metric-box">
                            <small>Due Date</small>
                            <strong>{formatDate(item.fee.due_date)}</strong>
                          </div>
                        </div>

                        <div className="zsf-bill-footer">
                          <span>
                            Bill Receipt:{" "}
                            {item.fee.receipt_no || "Not assigned"}
                          </span>

                          <strong>Total: {money(item.total)}</strong>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* PAYMENT HISTORY */}
            <section className="zsf-section">
              <div className="zsf-section-head">
                <div className="zsf-title-group">
                  <div className="zsf-badge-icon">
                    <Wallet size={20} />
                  </div>
                  <div>
                    <h2>Payment History</h2>
                    <p>Your recorded fee payments and receipts</p>
                  </div>
                </div>
              </div>

              {payments.length === 0 ? (
                <div className="zsf-empty">
                  <Wallet size={34} style={{ margin: "0 auto" }} />
                  <h3>No payments recorded</h3>
                  <p>Your payment history will appear here.</p>
                </div>
              ) : (
                <div className="zsf-payment-list">
                  {payments.map((payment) => (
                    <div key={payment.id} className="zsf-payment-card">
                      <div className="zsf-payment-icon">
                        <CheckCircle2 size={20} />
                      </div>

                      <div className="zsf-payment-info">
                        <strong>{money(Number(payment.amount))}</strong>
                        <small>
                          {payment.payment_method || "Payment"} ·{" "}
                          {new Date(payment.payment_date).toLocaleDateString(
                            "en-PK",
                            {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            }
                          )}
                        </small>
                      </div>

                      <div className="zsf-receipt-box">
                        <small>Receipt</small>
                        <strong>{payment.receipt_no || "—"}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <footer className="zsf-footer">
          <strong>LEARN • GROW • SUCCEED</strong>
          <p>© 2026 ZAMORA · School &amp; College Management</p>
        </footer>
      </div>
    </main>
  );
}
