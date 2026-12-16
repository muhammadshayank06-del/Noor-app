
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import ManagementLayout from "../components/ManagementLayout";

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type FeeRecord = {
  id: string;
  student_id: string;
  amount: number;
  due_date: string | null;
  paid_at: string | null;
  status: "unpaid" | "partial" | "paid";
  receipt_no: string | null;
};

export default function FeesPage() {
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<FeeRecord[]>([]);
  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [receiptNo, setReceiptNo] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  async function verifyAdmin() {
    const client = supabase;

    if (!client) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return false;
    }

    const { data: authData, error: authError } =
      await client.auth.getUser();

    if (authError || !authData.user) {
      await client.auth.signOut();
      router.replace("/login");
      return false;
    }

    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await client.auth.signOut();
      router.replace("/login");
      return false;
    }

    return true;
  }

  const loadData = async () => {
    const client = supabase;

    if (!client) {
      setNotice("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    const [studentResult, feeResult] = await Promise.all([
      client
        .from("students")
        .select("id, full_name, admission_no")
        .order("full_name"),

      client
        .from("fee_records")
        .select("id, student_id, amount, due_date, paid_at, status, receipt_no")
        .order("created_at", { ascending: false }),
    ]);

    if (studentResult.error || feeResult.error) {
      setNotice(
        studentResult.error?.message ||
        feeResult.error?.message ||
        "Could not load records."
      );
    } else {
      setStudents((studentResult.data ?? []) as Student[]);
      setRecords((feeResult.data ?? []) as FeeRecord[]);
    }

    setLoading(false);
  };

  useEffect(() => {
    let active = true;

    async function initialize() {
      const isAdmin = await verifyAdmin();

      if (!active) return;

      if (isAdmin) {
        setAuthorized(true);
        await loadData();
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [router]);

  async function addFee(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const client = supabase;

    if (!client) {
      setNotice("Supabase is not configured.");
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    const feeAmount = Number(amount);

    if (!studentId || !Number.isFinite(feeAmount) || feeAmount <= 0) {
      setNotice("Select a student and enter a valid amount.");
      return;
    }

    setSaving(true);
    setNotice("");

    const { error } = await client.from("fee_records").insert({
      student_id: studentId,
      amount: feeAmount,
      due_date: dueDate || null,
      receipt_no: receiptNo.trim() || null,
      status: "unpaid",
    });

    if (error) {
      setNotice(error.message);
    } else {
      setAmount("");
      setDueDate("");
      setReceiptNo("");
      setNotice("Fee record added successfully.");
      await loadData();
    }

    setSaving(false);
  }

  async function markPaid(id: string) {
    const client = supabase;

    if (!client) {
      setNotice("Supabase is not configured.");
      return;
    }

    const isAdmin = await verifyAdmin();

    if (!isAdmin) return;

    const { error } = await client
      .from("fee_records")
      .update({
        status: "paid",
        paid_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      setNotice(error.message);
    } else {
      setNotice("Payment marked as paid.");
      await loadData();
    }
  }

  const studentName = (id: string) => {
    const student = students.find((item) => item.id === id);
    return student
      ? `${student.full_name || "Unnamed"} (${student.admission_no})`
      : "Student not found";
  };

  const totalCollected = records
    .filter((record) => record.status === "paid")
    .reduce((sum, record) => sum + Number(record.amount), 0);

  if (!authorized) {
    return (
      <div style={{ padding: 30 }}>
        Verifying administrator access...
      </div>
    );
  }

  return (
    <ManagementLayout
      title="Fee Management"
      description="Record student fees and track payments."
    >
      {notice && (
        <div className="notice">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">Total fee records</div>
          <div className="stat-value">{records.length}</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">Collected fees</div>
          <div className="stat-value">
            Rs. {totalCollected.toLocaleString()}
          </div>
        </div>
      </div>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-head">
          <div>
            <h2>Add fee record</h2>
            <p>Enter the student's payment details.</p>
          </div>
        </div>

        <form
          onSubmit={addFee}
          style={{ display: "grid", gap: 12, marginTop: 18 }}
        >
          <label>
            Student
            <select
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              style={fieldStyle}
            >
              <option value="">Select student</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.full_name || "Unnamed"} — {student.admission_no}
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
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter amount"
              style={fieldStyle}
            />
          </label>

          <label>
            Due date
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              style={fieldStyle}
            />
          </label>

          <label>
            Receipt number (optional)
            <input
              value={receiptNo}
              onChange={(e) => setReceiptNo(e.target.value)}
              placeholder="Enter receipt number"
              style={fieldStyle}
            />
          </label>

          <button className="primary-btn" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Add fee record"}
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Fee records</h2>
            <p>Student payment history</p>
          </div>
          <button className="outline-btn" onClick={() => void loadData()}>
            Refresh
          </button>
        </div>

        {loading ? (
          <p>Loading fee records...</p>
        ) : records.length === 0 ? (
          <p>No fee records found.</p>
        ) : (
          <div style={{ overflowX: "auto", marginTop: 15 }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Amount</th>
                  <th>Due date</th>
                  <th>Receipt</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td>{studentName(record.student_id)}</td>
                    <td>Rs. {Number(record.amount).toLocaleString()}</td>
                    <td>{record.due_date || "—"}</td>
                    <td>{record.receipt_no || "—"}</td>
                    <td>{record.status.toUpperCase()}</td>
                    <td>
                      {record.status !== "paid" && (
                        <button
                          className="primary-btn"
                          onClick={() => void markPaid(record.id)}
                        >
                          Mark paid
                        </button>
                      )}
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

const fieldStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: 11,
  marginTop: 6,
  border: "1px solid #e8eeeb",
  borderRadius: 8,
  font: "inherit",
  background: "#fff",
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  textAlign: "left",
  fontSize: 12,
};
