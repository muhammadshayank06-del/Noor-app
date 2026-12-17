
"use client";

import { useEffect, useState } from "react";
import type { FormEvent, CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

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

const fieldStyle: CSSProperties = {
  display: "block",
  width: "100%",
  padding: 11,
  marginTop: 6,
  border: "1px solid #e8eeeb",
  borderRadius: 8,
  font: "inherit",
  background: "#fff",
};

const tableStyle: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  textAlign: "left",
  fontSize: 12,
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

export default function FeesPage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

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
      ? `${student.full_name || "Unnamed"} (${student.admission_no || "No admission number"})`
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
    setNotice("");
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

    const { data, error } = await client
      .from("fee_payments")
      .insert({
        institution_id: selectedRecord.institution_id,
        fee_record_id: selectedRecord.id,
        student_id: selectedRecord.student_id,
        amount: amountToPay,
        payment_method: paymentMethod,
        payment_date: new Date(
          `${paymentDate}T12:00:00`
        ).toISOString(),
        received_by: userId,
        notes: paymentNotes.trim() || null,
      })
      .select("receipt_no")
      .single();

    if (error) {
      setNotice(error.message);
    } else {
      setPaymentAmount("");
      setPaymentNotes("");
      setSelectedFeeId("");

      setNotice(
        `Payment recorded successfully. Receipt: ${
          data?.receipt_no || "Generated"
        }`
      );

      await loadData(selectedInstitutionId, client);
    }

    setSaving(false);
  }

  function printReceipt() {
    if (!receiptPayment) {
      setNotice("Please select a payment receipt first.");
      return;
    }

    window.print();
  }

  const totalCollected = records.reduce(
    (sum, record) =>
      sum + getBalance(record.id).total_payments,
    0
  );

  const totalOutstanding = records.reduce(
    (sum, record) =>
      sum + getBalance(record.id).balance,
    0
  );

  const selectedFee = records.find(
    (record) => record.id === selectedFeeId
  );

  const selectedBalance = selectedFee
    ? getBalance(selectedFee.id).balance
    : 0;

  const receiptFee = receiptPayment
    ? records.find(
        (record) => record.id === receiptPayment.fee_record_id
      )
    : undefined;

  const receiptStudent = receiptPayment
    ? students.find(
        (student) => student.id === receiptPayment.student_id
      )
    : undefined;

  const receiptBalance = receiptFee
    ? getBalance(receiptFee.id)
    : emptyBalance;

  if (!authorized) {
    return (
      <div style={{ padding: 30 }}>
        {notice || "Verifying administrator access..."}
      </div>
    );
  }

  return (
    <ManagementLayout
      title="Fee Management"
      description="Manage fee records, outstanding balances and student payments."
    >
      <style jsx global>{`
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
      `}</style>

      {notice && (
        <div className="notice">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {userRole === "platform_owner" && (
        <section className="panel" style={{ marginBottom: 18 }}>
          <h2>Select institution</h2>
          <select
            value={selectedInstitutionId}
            onChange={(event) =>
              void changeInstitution(event.target.value)
            }
            style={fieldStyle}
          >
            <option value="">Select institution</option>
            {institutions.map((institution) => (
              <option key={institution.id} value={institution.id}>
                {institution.name}
              </option>
            ))}
          </select>
        </section>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">Total fee records</div>
          <div className="stat-value">{records.length}</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">Total collected</div>
          <div className="stat-value">{money(totalCollected)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">Outstanding balance</div>
          <div className="stat-value">{money(totalOutstanding)}</div>
        </div>
      </div>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-head">
          <div>
            <h2>Add fee record</h2>
            <p>Create a fee bill for a student.</p>
          </div>
        </div>

        <form
          onSubmit={addFee}
          style={{
            display: "grid",
            gap: 12,
            marginTop: 18,
          }}
        >
          <label>
            Student
            <select
              required
              value={studentId}
              onChange={(event) =>
                setStudentId(event.target.value)
              }
              style={fieldStyle}
            >
              <option value="">Select student</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.full_name || "Unnamed"} —{" "}
                  {student.admission_no || "No admission number"}
                </option>
              ))}
            </select>
          </label>

          <label>
            Amount (Rs.)
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) =>
                setAmount(event.target.value)
              }
              placeholder="Enter amount"
              style={fieldStyle}
            />
          </label>

          <label>
            Due date
            <input
              type="date"
              value={dueDate}
              onChange={(event) =>
                setDueDate(event.target.value)
              }
              style={fieldStyle}
            />
          </label>

          <button
            className="primary-btn"
            type="submit"
            disabled={saving || !selectedInstitutionId}
          >
            {saving ? "Saving..." : "Add fee record"}
          </button>
        </form>
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-head">
          <div>
            <h2>Receive payment</h2>
            <p>
              Accept full or partial payments. Each payment gets a
              separate receipt.
            </p>
          </div>
        </div>

        <form
          onSubmit={recordPayment}
          style={{
            display: "grid",
            gap: 12,
            marginTop: 18,
          }}
        >
          <label>
            Fee record
            <select
              required
              value={selectedFeeId}
              onChange={(event) => {
                setSelectedFeeId(event.target.value);
                setPaymentAmount("");
              }}
              style={fieldStyle}
            >
              <option value="">Select fee record</option>
              {records
                .filter(
                  (record) => getBalance(record.id).balance > 0
                )
                .map((record) => (
                  <option key={record.id} value={record.id}>
                    {studentName(record.student_id)} —{" "}
                    {money(getBalance(record.id).balance)} due
                  </option>
                ))}
            </select>
          </label>

          {selectedFee && (
            <div
              style={{
                padding: 12,
                background: "#f5f7f6",
                borderRadius: 8,
              }}
            >
              <strong>
                {studentName(selectedFee.student_id)}
              </strong>
              <p style={{ margin: "8px 0 0" }}>
                Outstanding:{" "}
                <strong>{money(selectedBalance)}</strong>
              </p>
            </div>
          )}

          <label>
            Payment amount (Rs.)
            <input
              required
              type="number"
              min="0.01"
              max={selectedBalance || undefined}
              step="0.01"
              value={paymentAmount}
              onChange={(event) =>
                setPaymentAmount(event.target.value)
              }
              placeholder="Enter amount received"
              style={fieldStyle}
            />
          </label>

          <label>
            Payment method
            <select
              value={paymentMethod}
              onChange={(event) =>
                setPaymentMethod(event.target.value)
              }
              style={fieldStyle}
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="online">Online</option>
              <option value="card">Card</option>
              <option value="cheque">Cheque</option>
              <option value="other">Other</option>
            </select>
          </label>

          <label>
            Payment date
            <input
              required
              type="date"
              value={paymentDate}
              onChange={(event) =>
                setPaymentDate(event.target.value)
              }
              style={fieldStyle}
            />
          </label>

          <label>
            Notes (optional)
            <input
              value={paymentNotes}
              onChange={(event) =>
                setPaymentNotes(event.target.value)
              }
              placeholder="Payment notes"
              style={fieldStyle}
            />
          </label>

          <button
            className="primary-btn"
            type="submit"
            disabled={saving || !selectedFeeId}
          >
            {saving ? "Recording..." : "Record payment"}
          </button>
        </form>
      </section>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-head">
          <div>
            <h2>Fee records</h2>
            <p>Current fees and outstanding balances.</p>
          </div>

          <button
            className="outline-btn"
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
          <p>Loading fee records...</p>
        ) : records.length === 0 ? (
          <p>No fee records found for this institution.</p>
        ) : (
          <div style={{ overflowX: "auto", marginTop: 15 }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Fee</th>
                  <th>Paid</th>
                  <th>Balance</th>
                  <th>Due date</th>
                  <th>Receipt</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {records.map((record) => {
                  const balance = getBalance(record.id);

                  return (
                    <tr key={record.id}>
                      <td>{studentName(record.student_id)}</td>
                      <td>{money(record.amount)}</td>
                      <td>{money(balance.total_payments)}</td>
                      <td>{money(balance.balance)}</td>
                      <td>{record.due_date || "—"}</td>
                      <td>{record.receipt_no || "—"}</td>
                      <td>{record.status.toUpperCase()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Payment history</h2>
            <p>
              Separate receipts for every payment and installment.
            </p>
          </div>
        </div>

        {loading ? (
          <p>Loading payment history...</p>
        ) : payments.length === 0 ? (
          <p>No payments recorded yet.</p>
        ) : (
          <div style={{ overflowX: "auto", marginTop: 15 }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Receipt</th>
                  <th>Payment date</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>{studentName(payment.student_id)}</td>
                    <td>{money(payment.amount)}</td>
                    <td>{payment.payment_method.toUpperCase()}</td>
                    <td>{payment.receipt_no}</td>
                    <td>{formatDate(payment.payment_date)}</td>
                    <td>
                      <button
                        type="button"
                        className="outline-btn"
                        onClick={() => {
                          setReceiptPayment(payment);
                          setReceiptFormat("a5");
                        }}
                      >
                        View receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {receiptPayment && (
        <section
          className="panel no-print"
          style={{ marginTop: 18 }}
        >
          <div className="panel-head">
            <div>
              <h2>Print payment receipt</h2>
              <p>
                Receipt number: {receiptPayment.receipt_no}
              </p>
            </div>

            <button
              type="button"
              className="outline-btn"
              onClick={() => setReceiptPayment(null)}
            >
              Close
            </button>
          </div>

          <label style={{ display: "block", marginTop: 15 }}>
            Receipt paper size
            <select
              value={receiptFormat}
              onChange={(event) =>
                setReceiptFormat(event.target.value)
              }
              style={fieldStyle}
            >
              <option value="a5">A5 paper</option>
              <option value="a6">A6 paper</option>
              <option value="80mm">80mm thermal printer</option>
              <option value="58mm">58mm thermal printer</option>
            </select>
          </label>

          <button
            type="button"
            className="primary-btn"
            style={{ marginTop: 14, width: "100%" }}
            onClick={printReceipt}
          >
            Print receipt
          </button>
        </section>
      )}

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

            <h3 style={{ margin: "14px 0 4px" }}>
              {institutionName}
            </h3>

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
              <strong>Receipt No:</strong>{" "}
              {receiptPayment.receipt_no}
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
              <strong>Fee Bill No:</strong>{" "}
              {receiptFee.receipt_no || "—"}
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
    </ManagementLayout>
  );
}
