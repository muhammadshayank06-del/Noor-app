"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Wallet,
  Receipt,
  CalendarDays,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  RefreshCw,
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

export default function StudentFeesPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [records, setRecords] = useState<FeeRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);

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
      <main style={styles.loading}>
        <Loader2 size={36} />
        <p>Loading your fee information...</p>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <button
          style={styles.backButton}
          onClick={() => router.push("/student-dashboard")}
        >
          <ArrowLeft size={18} />
          Dashboard
        </button>

        <div style={styles.brand}>
          <Wallet size={23} />
          <strong>ZAMORA</strong>
        </div>
      </header>

      <section style={styles.heading}>
        <span style={styles.eyebrow}>STUDENT FINANCE</span>
        <h1>My Fees</h1>
        <p>View your fee bills, payments and outstanding balance.</p>
      </section>

      {error && (
        <div style={styles.errorBox}>
          <AlertCircle size={20} />
          <span>{error}</span>

          <button onClick={loadFees} style={styles.retryButton}>
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      {!error && (
        <>
          <section style={styles.summaryGrid}>
            <SummaryCard
              title="Total Fees"
              amount={money(totals.total)}
              icon={<Wallet size={23} />}
              color="#e4f2ff"
            />

            <SummaryCard
              title="Amount Paid"
              amount={money(totals.paid)}
              icon={<CheckCircle2 size={23} />}
              color="#e2f6eb"
            />

            <SummaryCard
              title="Outstanding"
              amount={money(totals.balance)}
              icon={<Clock size={23} />}
              color="#fff0d8"
            />
          </section>

          <section style={styles.section}>
            <div style={styles.sectionHeading}>
              <div>
                <h2>My Fee Bills</h2>
                <p>Your fee records and payment status.</p>
              </div>

              <span style={styles.count}>
                {summaries.length} Bills
              </span>
            </div>

            {summaries.length === 0 ? (
              <div style={styles.empty}>
                <Receipt size={40} />
                <h3>No fee records found</h3>
                <p>Your fee bills will appear here when issued.</p>
              </div>
            ) : (
              <div style={styles.billList}>
                {summaries.map((item) => {
                  const status =
                    item.balance <= 0
                      ? "paid"
                      : item.paid > 0
                        ? "partial"
                        : "unpaid";

                  return (
                    <article key={item.fee.id} style={styles.billCard}>
                      <div style={styles.billTop}>
                        <div style={styles.billIcon}>
                          <Receipt size={22} />
                        </div>

                        <div style={{ flex: 1 }}>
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
                            {item.fee.academic_year || "Academic year not specified"}
                          </small>
                        </div>

                        <span
                          style={{
                            ...styles.badge,
                            ...(status === "paid"
                              ? styles.paidBadge
                              : status === "partial"
                                ? styles.partialBadge
                                : styles.unpaidBadge),
                          }}
                        >
                          {status.toUpperCase()}
                        </span>
                      </div>

                      <div style={styles.billDetails}>
                        <div>
                          <small>Bill Amount</small>
                          <strong>{money(item.original)}</strong>
                        </div>

                        <div>
                          <small>Fine</small>
                          <strong>{money(item.fines)}</strong>
                        </div>

                        <div>
                          <small>Discount</small>
                          <strong>{money(item.discounts)}</strong>
                        </div>

                        <div>
                          <small>Paid</small>
                          <strong style={{ color: "#168052" }}>
                            {money(item.paid)}
                          </strong>
                        </div>

                        <div>
                          <small>Remaining</small>
                          <strong style={{ color: "#bd7621" }}>
                            {money(item.balance)}
                          </strong>
                        </div>

                        <div>
                          <small>Due Date</small>
                          <strong>{formatDate(item.fee.due_date)}</strong>
                        </div>
                      </div>

                      <div style={styles.billFooter}>
                        <span>
                          Bill Receipt: {item.fee.receipt_no || "Not assigned"}
                        </span>

                        <strong>Total: {money(item.total)}</strong>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section style={styles.section}>
            <div style={styles.sectionHeading}>
              <div>
                <h2>Payment History</h2>
                <p>Your recorded fee payments.</p>
              </div>
            </div>

            {payments.length === 0 ? (
              <div style={styles.empty}>
                <Wallet size={35} />
                <h3>No payments recorded</h3>
                <p>Your payment history will appear here.</p>
              </div>
            ) : (
              <div style={styles.paymentList}>
                {payments.map((payment) => (
                  <div key={payment.id} style={styles.paymentCard}>
                    <div style={styles.paymentIcon}>
                      <CheckCircle2 size={21} />
                    </div>

                    <div style={{ flex: 1 }}>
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

                    <div style={styles.receiptNumber}>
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

      <footer style={styles.footer}>
        <strong>LEARN • GROW • SUCCEED</strong>
        <p>© 2026 ZAMORA · School & College Management</p>
      </footer>
    </main>
  );
}

function SummaryCard({
  title,
  amount,
  icon,
  color,
}: {
  title: string;
  amount: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div style={styles.summaryCard}>
      <div style={{ ...styles.summaryIcon, background: color }}>
        {icon}
      </div>
      <small>{title}</small>
      <h2>{amount}</h2>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f4f8f6",
    padding: "24px",
    color: "#173c34",
    fontFamily: "Arial, sans-serif",
    boxSizing: "border-box",
  },
  loading: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "15px",
    background: "#f4f8f6",
    color: "#123c35",
  },
  header: {
    maxWidth: "1100px",
    margin: "0 auto 35px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  backButton: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    border: "1px solid #dce9e1",
    background: "#fff",
    padding: "11px 15px",
    borderRadius: "11px",
    color: "#123c35",
    fontWeight: 700,
    cursor: "pointer",
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    color: "#123c35",
    letterSpacing: "2px",
  },
  heading: {
    maxWidth: "1100px",
    margin: "0 auto 25px",
  },
  eyebrow: {
    fontSize: "11px",
    letterSpacing: "2px",
    color: "#168052",
    fontWeight: 700,
  },
  summaryGrid: {
    maxWidth: "1100px",
    margin: "0 auto 35px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "16px",
  },
  summaryCard: {
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "17px",
    padding: "22px",
    minWidth: 0,
  },
  summaryIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "13px",
    display: "grid",
    placeItems: "center",
    marginBottom: "15px",
  },
  section: {
    maxWidth: "1100px",
    margin: "0 auto 35px",
  },
  sectionHeading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "17px",
  },
  count: {
    background: "#e4f3eb",
    color: "#168052",
    borderRadius: "20px",
    padding: "7px 12px",
    fontSize: "12px",
    fontWeight: 700,
  },
  billList: {
    display: "grid",
    gap: "15px",
  },
  billCard: {
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "17px",
    padding: "20px",
  },
  billTop: {
    display: "flex",
    alignItems: "center",
    gap: "13px",
    marginBottom: "22px",
  },
  billIcon: {
    width: "45px",
    height: "45px",
    borderRadius: "13px",
    background: "#e4f2ff",
    display: "grid",
    placeItems: "center",
  },
  badge: {
    borderRadius: "20px",
    padding: "7px 10px",
    fontSize: "10px",
    fontWeight: 700,
  },
  paidBadge: {
    background: "#e2f6eb",
    color: "#168052",
  },
  partialBadge: {
    background: "#fff0d8",
    color: "#a96712",
  },
  unpaidBadge: {
    background: "#fde8e8",
    color: "#bd3535",
  },
  billDetails: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))",
    gap: "18px",
    paddingBottom: "20px",
  },
  billFooter: {
    borderTop: "1px solid #edf1ee",
    paddingTop: "15px",
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: "10px",
    fontSize: "12px",
  },
  paymentList: {
    display: "grid",
    gap: "11px",
  },
  paymentCard: {
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "14px",
    padding: "16px",
    display: "flex",
    alignItems: "center",
    gap: "13px",
    minWidth: 0,
  },
  paymentIcon: {
    width: "42px",
    height: "42px",
    borderRadius: "12px",
    background: "#e2f6eb",
    color: "#168052",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
  },
  receiptNumber: {
    textAlign: "right",
    overflowWrap: "anywhere",
  },
  empty: {
    background: "#fff",
    border: "1px solid #e7eee9",
    borderRadius: "17px",
    padding: "35px 20px",
    textAlign: "center",
    color: "#78918a",
  },
  errorBox: {
    maxWidth: "1100px",
    margin: "0 auto 25px",
    padding: "18px",
    borderRadius: "13px",
    background: "#fff0f0",
    color: "#a52d2d",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
  },
  retryButton: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    background: "#fff",
    border: "1px solid #e9baba",
    borderRadius: "8px",
    padding: "9px 12px",
    cursor: "pointer",
  },
  footer: {
    maxWidth: "1100px",
    margin: "50px auto 0",
    textAlign: "center",
    color: "#78918a",
    fontSize: "12px",
  },
};
