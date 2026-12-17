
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

        setSelectedInstitutionId(profile.institution_id);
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
    setNotice("");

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
          <div className="stat-value">
            {records.length}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">Total collected</div>
          <div className="stat-value">
            {money(totalCollected)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">Outstanding balance</div>
          <div className="stat-value">
            {money(totalOutstanding)}
          </div>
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
                </tr>
              </thead>

              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>{studentName(payment.student_id)}</td>
                    <td>{money(payment.amount)}</td>
                    <td>{payment.payment_method.toUpperCase()}</td>
                    <td>{payment.receipt_no}</td>
                    <td>
                      {new Date(
                        payment.payment_date
                      ).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ManagementLayout>
  );
}
