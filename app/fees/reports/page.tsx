
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import ManagementLayout from "../../components/ManagementLayout";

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

const reportOptions: { type: ReportType; name: string }[] = [
  { type: "daily", name: "Daily Collection" },
  { type: "monthly", name: "Monthly Collection" },
  { type: "outstanding", name: "Outstanding Balances" },
  { type: "overdue", name: "Unpaid & Overdue Students" },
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
      <div style={{ padding: 30 }}>
        {notice || "Verifying administrator access..."}
      </div>
    );
  }

  return (
    <ManagementLayout
      title="Fee Reports"
      description="View institution fee collections, outstanding balances and overdue payments."
    >
      <style jsx>{`
        .report-panel {
          background: #fff;
          border: 1px solid #e8e3d7;
          border-radius: 12px;
          padding: 18px;
          margin-bottom: 18px;
        }

        .report-field {
          display: block;
          width: 100%;
          padding: 11px;
          margin-top: 6px;
          border: 1px solid #dedbd2;
          border-radius: 8px;
          background: white;
          font: inherit;
        }

        .report-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          text-align: left;
        }

        .report-table th,
        .report-table td {
          padding: 11px 9px;
          border-bottom: 1px solid #eeeae1;
          white-space: nowrap;
        }

        .report-table th {
          background: #f6f3eb;
          color: #263c38;
        }

        .report-button {
          padding: 10px 15px;
          border-radius: 8px;
          border: 1px solid #c7a45e;
          background: #123c35;
          color: white;
          cursor: pointer;
          font-weight: 600;
        }

        .report-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .report-button.selected {
          background: #c7a45e;
          color: #172b27;
        }

        .report-stat {
          background: #fff;
          border: 1px solid #e8e3d7;
          border-radius: 12px;
          padding: 17px;
          min-width: 0;
        }

        .report-stat-label {
          color: #71807a;
          font-size: 12px;
        }

        .report-stat-value {
          margin-top: 8px;
          font-size: 20px;
          font-weight: 700;
          color: #123c35;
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
            padding: 10px;
            background: white;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {notice && (
        <div
          style={{
            background: "#fff4df",
            padding: 12,
            borderRadius: 8,
            marginBottom: 15,
            color: "#674a17",
          }}
        >
          {notice}
          <button
            onClick={() => setNotice("")}
            style={{
              float: "right",
              border: 0,
              background: "transparent",
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
      )}

      {userRole === "platform_owner" && (
        <section className="report-panel no-print">
          <h3 style={{ marginTop: 0 }}>Select institution</h3>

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

      <div
        className="no-print"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div className="report-stat">
          <div className="report-stat-label">Total fee records</div>
          <div className="report-stat-value">{records.length}</div>
        </div>

        <div className="report-stat">
          <div className="report-stat-label">Total collected</div>
          <div className="report-stat-value">{money(totalCollected)}</div>
        </div>

        <div className="report-stat">
          <div className="report-stat-label">Outstanding balance</div>
          <div className="report-stat-value">{money(totalOutstanding)}</div>
        </div>

        <div className="report-stat">
          <div className="report-stat-label">Overdue fee records</div>
          <div className="report-stat-value">{overdueRecords.length}</div>
        </div>
      </div>

      {/* Separate report rows */}

      <section className="report-panel no-print">
        <h2 style={{ marginTop: 0 }}>Fee Reports</h2>

        <div style={{ overflowX: "auto" }}>
          <table className="report-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Report Name</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {reportOptions.map((option, index) => (
                <tr key={option.type}>
                  <td>{index + 1}</td>

                  <td>
                    <strong>{option.name}</strong>

                    {reportType === option.type && (
                      <span
                        style={{
                          color: "#16734b",
                          marginLeft: 8,
                          fontWeight: 600,
                        }}
                      >
                        Selected
                      </span>
                    )}
                  </td>

                  <td>
                    <button
                      className={`report-button ${
                        reportType === option.type ? "selected" : ""
                      }`}
                      disabled={loading || !institutionId}
                      onClick={() => setReportType(option.type)}
                    >
                      View Report
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {reportType === "daily" && (
          <label style={{ display: "block", marginTop: 18 }}>
            Collection Date

            <input
              className="report-field"
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
            />
          </label>
        )}

        {reportType === "monthly" && (
          <label style={{ display: "block", marginTop: 18 }}>
            Collection Month

            <input
              className="report-field"
              type="month"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
            />
          </label>
        )}

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            marginTop: 18,
          }}
        >
          <button
            className="report-button"
            disabled={loading || !institutionId}
            onClick={exportCSV}
          >
            Export CSV
          </button>

          <button
            className="report-button"
            disabled={loading || !institutionId}
            onClick={() => window.print()}
          >
            Print Report
          </button>

          <button
            className="report-button"
            disabled={loading || !institutionId}
            onClick={() => {
              if (supabase && institutionId) {
                void loadData(institutionId, supabase);
              }
            }}
          >
            Refresh
          </button>
        </div>
      </section>

      {/* Selected report display */}

      <section className="report-panel print-report">
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <h2 style={{ margin: 0, color: "#123c35" }}>ZAMORA</h2>

          <p style={{ margin: "5px 0", fontSize: 11 }}>
            LEARN • GROW • SUCCEED
          </p>

          <h3 style={{ margin: "12px 0 4px" }}>
            {institutionName || "Institution"}
          </h3>

          <h2 style={{ margin: "8px 0" }}>
            {reportType === "daily" && "Daily Collection Report"}
            {reportType === "monthly" && "Monthly Collection Report"}
            {reportType === "outstanding" && "Outstanding Fee Report"}
            {reportType === "overdue" && "Unpaid and Overdue Report"}
          </h2>

          <p style={{ fontSize: 12 }}>
            {reportType === "daily" && `Date: ${selectedDate}`}
            {reportType === "monthly" && `Month: ${selectedMonth}`}
            {(reportType === "outstanding" ||
              reportType === "overdue") &&
              `Generated: ${today()}`}
          </p>
        </div>

        {loading ? (
          <p>Loading report...</p>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 25,
                marginBottom: 18,
                padding: 12,
                background: "#f6f3eb",
                borderRadius: 8,
              }}
            >
              <div>
                <small>Collected</small>
                <div>
                  <strong>{money(displayedCollected)}</strong>
                </div>
              </div>

              <div>
                <small>Outstanding</small>
                <div>
                  <strong>{money(displayedOutstanding)}</strong>
                </div>
              </div>

              <div>
                <small>Payments / Records</small>
                <div>
                  <strong>
                    {reportType === "daily" || reportType === "monthly"
                      ? filteredPayments.length
                      : displayedRecords.length}
                  </strong>
                </div>
              </div>
            </div>

            {(reportType === "daily" || reportType === "monthly") && (
              <div style={{ overflowX: "auto" }}>
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Payment date</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Receipt number</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPayments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{studentName(payment.student_id)}</td>
                        <td>{dateLabel(payment.payment_date)}</td>
                        <td>{money(payment.amount)}</td>
                        <td>{payment.payment_method.toUpperCase()}</td>
                        <td>{payment.receipt_no}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {filteredPayments.length === 0 && (
                  <p>No payments found for this period.</p>
                )}
              </div>
            )}

            {(reportType === "outstanding" ||
              reportType === "overdue") && (
              <div style={{ overflowX: "auto" }}>
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Fee bill</th>
                      <th>Total due</th>
                      <th>Paid</th>
                      <th>Balance</th>
                      <th>Due date</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {displayedRecords.map((record) => {
                      const balance = getBalance(record.id);

                      return (
                        <tr key={record.id}>
                          <td>{studentName(record.student_id)}</td>
                          <td>{record.receipt_no || "—"}</td>
                          <td>{money(balance.total_due)}</td>
                          <td>{money(balance.total_payments)}</td>
                          <td>
                            <strong>{money(balance.balance)}</strong>
                          </td>
                          <td>{dateLabel(record.due_date)}</td>
                          <td>{record.status.toUpperCase()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {displayedRecords.length === 0 && (
                  <p>No outstanding records found.</p>
                )}
              </div>
            )}
          </>
        )}

        <p
          style={{
            textAlign: "center",
            fontSize: 10,
            marginTop: 25,
            color: "#666",
          }}
        >
          Computer-generated report · ZAMORA School Management System
        </p>
      </section>
    </ManagementLayout>
  );
}
