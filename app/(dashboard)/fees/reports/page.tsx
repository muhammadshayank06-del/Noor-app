"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../../../lib/supabase";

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
  amount: number;
  due_date: string | null;
  status: string;
  receipt_no: string | null;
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

type Balance = {
  original_fee: number;
  total_fines: number;
  total_discounts: number;
  total_payments: number;
  total_due: number;
  balance: number;
};

type ReportType = "daily" | "monthly" | "outstanding" | "overdue";

const money = (value: number) =>
  `Rs. ${Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  })}`;

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const dateLabel = (value: string | null) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const emptyBalance: Balance = {
  original_fee: 0,
  total_fines: 0,
  total_discounts: 0,
  total_payments: 0,
  total_due: 0,
  balance: 0,
};

const reportOptions: { type: ReportType; name: string; subtitle: string }[] = [
  {
    type: "daily",
    name: "Daily Collection",
    subtitle: "Payments collected on a specific date",
  },
  {
    type: "monthly",
    name: "Monthly Collection",
    subtitle: "Full month fee recovery summary",
  },
  {
    type: "outstanding",
    name: "Outstanding Balances",
    subtitle: "All active student accounts with remaining dues",
  },
  {
    type: "overdue",
    name: "Unpaid & Overdue Students",
    subtitle: "Accounts past due date with pending balance",
  },
];

export default function FeeReportsPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const [userRole, setUserRole] = useState("");
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institutionId, setInstitutionId] = useState("");
  const [institutionName, setInstitutionName] = useState("");

  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<FeeRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [balances, setBalances] = useState<Record<string, Balance>>({});

  const [reportType, setReportType] = useState<ReportType>("daily");
  const [selectedDate, setSelectedDate] = useState(today());
  const [selectedMonth, setSelectedMonth] = useState(today().slice(0, 7));

  const studentName = (id: string) => {
    const student = students.find((item) => item.id === id);

    return student
      ? `${student.full_name || "Unnamed"} (${student.admission_no || "No admission number"})`
      : "Student not found";
  };

  const getBalance = (id: string) => balances[id] || emptyBalance;

  async function loadData(
    id: string,
    client: NonNullable<typeof supabase>
  ) {
    if (!id) {
      setStudents([]);
      setRecords([]);
      setPayments([]);
      setBalances({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotice("");

    const [studentResult, feeResult, paymentResult] =
      await Promise.all([
        client
          .from("students")
          .select("id, full_name, admission_no")
          .eq("institution_id", id)
          .order("full_name"),

        client
          .from("fee_records")
          .select("id, student_id, amount, due_date, status, receipt_no")
          .eq("institution_id", id)
          .order("due_date"),

        client
          .from("fee_payments")
          .select(
            "id, fee_record_id, student_id, amount, payment_method, receipt_no, payment_date"
          )
          .eq("institution_id", id)
          .order("payment_date", { ascending: false }),
      ]);

    if (
      studentResult.error ||
      feeResult.error ||
      paymentResult.error
    ) {
      setNotice(
        studentResult.error?.message ||
          feeResult.error?.message ||
          paymentResult.error?.message ||
          "Could not load fee reports."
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

    const entries = await Promise.all(
      loadedRecords.map(async (record) => {
        const { data, error } = await client.rpc("get_fee_balance", {
          p_fee_record_id: record.id,
        });

        if (error) {
          return {
            id: record.id,
            balance: null,
            error: error.message,
          };
        }

        const raw = Array.isArray(data) ? data[0] : data;

        if (!raw) {
          return {
            id: record.id,
            balance: null,
            error: "Balance function returned no data.",
          };
        }

        const result = raw as Balance;

        return {
          id: record.id,
          balance: {
            original_fee: Number(result.original_fee || 0),
            total_fines: Number(result.total_fines || 0),
            total_discounts: Number(result.total_discounts || 0),
            total_payments: Number(result.total_payments || 0),
            total_due: Number(result.total_due || 0),
            balance: Number(result.balance || 0),
          },
          error: "",
        };
      })
    );

    const map: Record<string, Balance> = {};
    const errors = entries.filter((entry) => entry.error);

    entries.forEach((entry) => {
      if (entry.balance) {
        map[entry.id] = entry.balance;
      }
    });

    setBalances(map);

    if (errors.length > 0) {
      setNotice(`Some balances could not load: ${errors[0].error}`);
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

      const { data: authData, error: authError } =
        await client.auth.getUser();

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

        const list = (data ?? []) as Institution[];
        setInstitutions(list);

        if (list.length > 0) {
          setInstitutionId(list[0].id);
          setInstitutionName(list[0].name);
          await loadData(list[0].id, client);
        } else {
          setLoading(false);
        }
      } else {
        if (!profile.institution_id) {
          setNotice(
            "Your administrator account has no institution assigned."
          );
          setLoading(false);
          return;
        }

        const { data: institution } = await client
          .from("institutions")
          .select("id, name")
          .eq("id", profile.institution_id)
          .maybeSingle();

        if (!active) return;

        setInstitutionId(profile.institution_id);
        setInstitutionName(institution?.name || "Institution");
        await loadData(profile.institution_id, client);
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function changeInstitution(id: string) {
    setInstitutionId(id);

    const institution = institutions.find((item) => item.id === id);
    setInstitutionName(institution?.name || "");

    const client = supabase;

    if (client) {
      await loadData(id, client);
    }
  }

  const totalCollected = payments.reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0
  );

  const totalOutstanding = records.reduce(
    (sum, record) => sum + getBalance(record.id).balance,
    0
  );

  const overdueRecords = useMemo(
    () =>
      records.filter(
        (record) =>
          record.due_date &&
          record.due_date < today() &&
          getBalance(record.id).balance > 0
      ),
    [records, balances]
  );

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const paymentDay = payment.payment_date.slice(0, 10);

      if (reportType === "daily") {
        return paymentDay === selectedDate;
      }

      if (reportType === "monthly") {
        return paymentDay.slice(0, 7) === selectedMonth;
      }

      return true;
    });
  }, [payments, reportType, selectedDate, selectedMonth]);

  const displayedRecords = useMemo(() => {
    if (reportType === "outstanding") {
      return records.filter(
        (record) => getBalance(record.id).balance > 0
      );
    }

    if (reportType === "overdue") {
      return overdueRecords;
    }

    return [];
  }, [records, balances, reportType, overdueRecords]);

  const displayedCollected =
    reportType === "daily" || reportType === "monthly"
      ? filteredPayments.reduce(
          (sum, payment) => sum + Number(payment.amount || 0),
          0
        )
      : totalCollected;

  const displayedOutstanding =
    reportType === "outstanding" || reportType === "overdue"
      ? displayedRecords.reduce(
          (sum, record) => sum + getBalance(record.id).balance,
          0
        )
      : totalOutstanding;

  function exportCSV() {
    let rows: string[][] = [];

    if (reportType === "daily" || reportType === "monthly") {
      rows = [
        [
          "Student",
          "Payment Date",
          "Amount",
          "Payment Method",
          "Receipt Number",
        ],
        ...filteredPayments.map((payment) => [
          studentName(payment.student_id),
          dateLabel(payment.payment_date),
          String(payment.amount),
          payment.payment_method,
          payment.receipt_no,
        ]),
      ];
    } else {
      rows = [
        [
          "Student",
          "Fee Bill",
          "Original Amount",
          "Paid",
          "Outstanding",
          "Due Date",
          "Status",
        ],
        ...displayedRecords.map((record) => {
          const balance = getBalance(record.id);

          return [
            studentName(record.student_id),
            record.receipt_no || "",
            String(balance.total_due),
            String(balance.total_payments),
            String(balance.balance),
            record.due_date || "",
            record.status,
          ];
        }),
      ];
    }

    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `ZAMORA-${reportType}-fee-report.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!authorized) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#F6F2E9",
          padding: 24,
          color: "#5C471C",
          fontWeight: 600,
        }}
      >
        {notice || "Verifying administrator access..."}
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#F6F2E9",
        padding: "16px",
        boxSizing: "border-box",
      }}
    >
      <style jsx>{`
        .report-panel {
          background: #fcfbf7;
          border: 1px solid #e6dec8;
          border-radius: 20px;
          padding: 22px;
          margin-bottom: 20px;
          box-shadow: 0 4px 18px rgba(24, 34, 29, 0.04);
        }

        .report-label {
          display: block;
          margin-bottom: 7px;
          color: #3f4a44;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .report-field {
          display: block;
          width: 100%;
          padding: 12px 14px;
          border: 1px solid #ddd4be;
          border-radius: 10px;
          background: #ffffff;
          color: #1c2520;
          font-size: 14px;
          font-family: inherit;
          box-sizing: border-box;
        }

        .report-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          text-align: left;
          background: #ffffff;
        }

        .report-table th,
        .report-table td {
          padding: 13px 12px;
          border-bottom: 1px solid #f1ece0;
          white-space: nowrap;
        }

        .report-table th {
          background: #f5f1e6;
          border-bottom: 1px solid #e6dec8;
          color: #4a4438;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.03em;
        }

        .report-gold-btn {
          padding: 11px 18px;
          border-radius: 12px;
          border: 1px solid #b68a35;
          background: linear-gradient(135deg, #c89e47 0%, #a97d2b 100%);
          color: #ffffff;
          cursor: pointer;
          font-weight: 700;
          font-size: 13px;
          letter-spacing: 0.02em;
          box-shadow: 0 6px 16px rgba(169, 125, 43, 0.22);
        }

        .report-gold-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
          box-shadow: none;
        }

        .report-secondary-btn {
          padding: 10px 16px;
          border-radius: 11px;
          border: 1px solid #d9ceb4;
          background: #faf7f0;
          color: #5c471c;
          cursor: pointer;
          font-weight: 700;
          font-size: 13px;
        }

        .report-secondary-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .report-stat {
          background: #faf7f0;
          border: 1px solid #eae2ce;
          border-radius: 14px;
          padding: 14px 16px;
          min-width: 0;
        }

        .report-stat-label {
          color: #6b665b;
          font-size: 12px;
          font-weight: 600;
        }

        .report-stat-value {
          margin-top: 6px;
          font-size: 21px;
          font-weight: 800;
          color: #18332b;
          overflow-wrap: anywhere;
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          .print-report,
          .print-report * {
            visibility: visible !important;
          }

          .print-report {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 16px;
            background: white !important;
            border: none !important;
            box-shadow: none !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div style={{ maxWidth: "1040px", margin: "0 auto" }}>
        {/* Clean Top Navigation Bar (without 13-button grid) */}
        <header
          className="no-print"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "18px",
            padding: "4px 2px",
          }}
        >
          <Link
            href="/dashboard"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 16px",
              borderRadius: "999px",
              background: "#FAF7F0",
              border: "1px solid #DFD5BC",
              color: "#2C3530",
              fontSize: "13px",
              fontWeight: 600,
              textDecoration: "none",
              boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
            }}
          >
            <span>←</span>
            <span>Back to Sidebar</span>
          </Link>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              color: "#5C471C",
              fontSize: "12px",
              fontWeight: 800,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            <span>⊞</span>
            <span>ZAMORA</span>
          </div>
        </header>

        {/* Hero Console Header & Financial Summary */}
        <section className="report-panel no-print">
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "5px 12px",
              borderRadius: "999px",
              background: "#F5EFE0",
              border: "1px solid #E3D6B6",
              color: "#7C5A18",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "12px",
            }}
          >
            ZAMORA TREASURY &amp; FEE ANALYTICS
          </div>

          <h1
            style={{
              margin: 0,
              fontSize: "26px",
              fontWeight: 800,
              color: "#18332B",
              lineHeight: 1.25,
            }}
          >
            Fee Reports &amp; Collections
          </h1>

          <p
            style={{
              margin: "8px 0 18px",
              color: "#5A554A",
              fontSize: "14px",
              lineHeight: 1.55,
            }}
          >
            View institution fee collections, outstanding student balances, and overdue payment statements.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
              gap: "12px",
            }}
          >
            <div className="report-stat">
              <div className="report-stat-label">Total Fee Records</div>
              <div className="report-stat-value">{records.length}</div>
            </div>

            <div className="report-stat">
              <div className="report-stat-label">Total Collected</div>
              <div className="report-stat-value" style={{ color: "#166534" }}>
                {money(totalCollected)}
              </div>
            </div>

            <div className="report-stat">
              <div className="report-stat-label">Outstanding Balance</div>
              <div className="report-stat-value" style={{ color: "#8C6214" }}>
                {money(totalOutstanding)}
              </div>
            </div>

            <div className="report-stat">
              <div className="report-stat-label">Overdue Records</div>
              <div className="report-stat-value" style={{ color: "#991B1B" }}>
                {overdueRecords.length}
              </div>
            </div>
          </div>
        </section>

        {notice && (
          <div
            className="no-print"
            style={{
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              padding: "14px 16px",
              borderRadius: "14px",
              marginBottom: "18px",
              color: "#991B1B",
              fontSize: "13px",
              fontWeight: 600,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              style={{
                border: 0,
                background: "transparent",
                color: "#991B1B",
                fontSize: "16px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ×
            </button>
          </div>
        )}

        {userRole === "platform_owner" && (
          <section className="report-panel no-print">
            <label className="report-label">Select Institution / Campus</label>

            <select
              className="report-field"
              value={institutionId}
              onChange={(event) =>
                void changeInstitution(event.target.value)
              }
            >
              <option value="">Select institution</option>

              {institutions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </section>
        )}

        {/* Report Selector & Export Controls */}
        <section className="report-panel no-print">
          <div style={{ marginBottom: "16px" }}>
            <h2
              style={{
                margin: 0,
                fontSize: "20px",
                color: "#18332B",
                fontWeight: 800,
              }}
            >
              Select Report Statement
            </h2>
            <p
              style={{
                margin: "4px 0 0",
                color: "#6B665B",
                fontSize: "13px",
              }}
            >
              Choose a ledger view below to filter collections, export CSV spreadsheets, or print an official statement.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "12px",
            }}
          >
            {reportOptions.map((option, index) => {
              const isSelected = reportType === option.type;

              return (
                <button
                  key={option.type}
                  type="button"
                  disabled={loading || !institutionId}
                  onClick={() => setReportType(option.type)}
                  style={{
                    textAlign: "left",
                    padding: "14px 16px",
                    borderRadius: "14px",
                    border: isSelected
                      ? "1.5px solid #B68A35"
                      : "1px solid #E6DEC8",
                    background: isSelected ? "#FAF4E4" : "#FFFFFF",
                    cursor: loading || !institutionId ? "not-allowed" : "pointer",
                    opacity: loading || !institutionId ? 0.6 : 1,
                    transition: "all 0.15s ease",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      marginBottom: "4px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        color: "#7C5A18",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                      }}
                    >
                      0{index + 1}
                    </span>

                    {isSelected && (
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: "999px",
                          background: "#C89E47",
                          color: "#FFFFFF",
                          fontSize: "10px",
                          fontWeight: 700,
                          letterSpacing: "0.04em",
                          textTransform: "uppercase",
                        }}
                      >
                        Active
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 800,
                      color: "#18332B",
                    }}
                  >
                    {option.name}
                  </div>

                  <div
                    style={{
                      marginTop: "4px",
                      fontSize: "12px",
                      color: "#6B665B",
                      lineHeight: 1.4,
                    }}
                  >
                    {option.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {reportType === "daily" && (
            <div style={{ marginTop: "18px" }}>
              <label className="report-label">Collection Date</label>
              <input
                className="report-field"
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
              />
            </div>
          )}

          {reportType === "monthly" && (
            <div style={{ marginTop: "18px" }}>
              <label className="report-label">Collection Month</label>
              <input
                className="report-field"
                type="month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
              />
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              marginTop: "18px",
            }}
          >
            <button
              type="button"
              className="report-gold-btn"
              disabled={loading || !institutionId}
              onClick={exportCSV}
            >
              Export CSV
            </button>

            <button
              type="button"
              className="report-secondary-btn"
              disabled={loading || !institutionId}
              onClick={() => window.print()}
            >
              Print Report
            </button>

            <button
              type="button"
              className="report-secondary-btn"
              disabled={loading || !institutionId}
              onClick={() => {
                if (supabase && institutionId) {
                  void loadData(institutionId, supabase);
                }
              }}
            >
              Refresh Data
            </button>
          </div>
        </section>

        {/* Printable Official Statement Card */}
        <section className="report-panel print-report">
          <div
            style={{
              textAlign: "center",
              paddingBottom: "18px",
              marginBottom: "18px",
              borderBottom: "1px solid #EAE2CE",
            }}
          >
            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                borderRadius: "999px",
                background: "#F5EFE0",
                border: "1px solid #E3D6B6",
                color: "#7C5A18",
                fontSize: "11px",
                fontWeight: 800,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              ZAMORA
            </div>

            <p
              style={{
                margin: "6px 0 0",
                fontSize: "10px",
                letterSpacing: "0.16em",
                color: "#7A7467",
                fontWeight: 700,
              }}
            >
              LEARN • GROW • SUCCEED
            </p>

            <h3
              style={{
                margin: "12px 0 4px",
                fontSize: "19px",
                fontWeight: 800,
                color: "#18332B",
              }}
            >
              {institutionName || "Institution"}
            </h3>

            <h2
              style={{
                margin: "4px 0",
                fontSize: "16px",
                fontWeight: 700,
                color: "#5C471C",
              }}
            >
              {reportType === "daily" && "Daily Collection Report"}
              {reportType === "monthly" && "Monthly Collection Report"}
              {reportType === "outstanding" && "Outstanding Fee Report"}
              {reportType === "overdue" && "Unpaid and Overdue Report"}
            </h2>

            <p
              style={{
                margin: "6px 0 0",
                fontSize: "12px",
                color: "#6B665B",
                fontWeight: 600,
              }}
            >
              {reportType === "daily" && `Date: ${selectedDate}`}
              {reportType === "monthly" && `Month: ${selectedMonth}`}
              {(reportType === "outstanding" ||
                reportType === "overdue") &&
                `Generated: ${today()}`}
            </p>
          </div>

          {loading ? (
            <p style={{ color: "#5C471C", fontWeight: 600 }}>
              Loading report statement...
            </p>
          ) : (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
                  gap: "12px",
                  marginBottom: "18px",
                  padding: "14px",
                  background: "#FAF7F0",
                  border: "1px solid #EAE2CE",
                  borderRadius: "14px",
                }}
              >
                <div>
                  <small
                    style={{
                      color: "#6B665B",
                      fontSize: "11px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    Collected
                  </small>
                  <div
                    style={{
                      fontSize: "17px",
                      fontWeight: 800,
                      color: "#166534",
                      marginTop: "3px",
                    }}
                  >
                    {money(displayedCollected)}
                  </div>
                </div>

                <div>
                  <small
                    style={{
                      color: "#6B665B",
                      fontSize: "11px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    Outstanding
                  </small>
                  <div
                    style={{
                      fontSize: "17px",
                      fontWeight: 800,
                      color: "#8C6214",
                      marginTop: "3px",
                    }}
                  >
                    {money(displayedOutstanding)}
                  </div>
                </div>

                <div>
                  <small
                    style={{
                      color: "#6B665B",
                      fontSize: "11px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    Payments / Records
                  </small>
                  <div
                    style={{
                      fontSize: "17px",
                      fontWeight: 800,
                      color: "#18332B",
                      marginTop: "3px",
                    }}
                  >
                    {reportType === "daily" || reportType === "monthly"
                      ? filteredPayments.length
                      : displayedRecords.length}
                  </div>
                </div>
              </div>

              {(reportType === "daily" || reportType === "monthly") && (
                <div
                  style={{
                    overflowX: "auto",
                    border: "1px solid #EAE2CE",
                    borderRadius: "12px",
                  }}
                >
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Payment Date</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Receipt Number</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredPayments.map((payment) => (
                        <tr key={payment.id}>
                          <td style={{ fontWeight: 700, color: "#18332B" }}>
                            {studentName(payment.student_id)}
                          </td>
                          <td>{dateLabel(payment.payment_date)}</td>
                          <td style={{ fontWeight: 700, color: "#166534" }}>
                            {money(payment.amount)}
                          </td>
                          <td>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 9px",
                                borderRadius: "999px",
                                background: "#FAF7F0",
                                border: "1px solid #E3D6B6",
                                fontSize: "11px",
                                fontWeight: 700,
                                color: "#5C471C",
                              }}
                            >
                              {payment.payment_method.toUpperCase()}
                            </span>
                          </td>
                          <td style={{ fontFamily: "monospace" }}>
                            {payment.receipt_no}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {filteredPayments.length === 0 && (
                    <p
                      style={{
                        padding: "16px",
                        margin: 0,
                        color: "#6B665B",
                        fontSize: "13px",
                      }}
                    >
                      No payments found for this period.
                    </p>
                  )}
                </div>
              )}

              {(reportType === "outstanding" ||
                reportType === "overdue") && (
                <div
                  style={{
                    overflowX: "auto",
                    border: "1px solid #EAE2CE",
                    borderRadius: "12px",
                  }}
                >
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Fee Bill</th>
                        <th>Total Due</th>
                        <th>Paid</th>
                        <th>Balance</th>
                        <th>Due Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {displayedRecords.map((record) => {
                        const balance = getBalance(record.id);

                        return (
                          <tr key={record.id}>
                            <td style={{ fontWeight: 700, color: "#18332B" }}>
                              {studentName(record.student_id)}
                            </td>
                            <td style={{ fontFamily: "monospace" }}>
                              {record.receipt_no || "—"}
                            </td>
                            <td>{money(balance.total_due)}</td>
                            <td style={{ color: "#166534" }}>
                              {money(balance.total_payments)}
                            </td>
                            <td>
                              <strong style={{ color: "#991B1B" }}>
                                {money(balance.balance)}
                              </strong>
                            </td>
                            <td>{dateLabel(record.due_date)}</td>
                            <td>
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "3px 9px",
                                  borderRadius: "999px",
                                  background: "#FEF2F2",
                                  border: "1px solid #FECACA",
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  color: "#991B1B",
                                }}
                              >
                                {record.status.toUpperCase()}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {displayedRecords.length === 0 && (
                    <p
                      style={{
                        padding: "16px",
                        margin: 0,
                        color: "#6B665B",
                        fontSize: "13px",
                      }}
                    >
                      No outstanding records found.
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          <p
            style={{
              textAlign: "center",
              fontSize: "11px",
              marginTop: "22px",
              marginBottom: 0,
              color: "#7A7467",
            }}
          >
            Computer-generated report · ZAMORA School Management System
          </p>
        </section>
      </div>
    </div>
  );
}
