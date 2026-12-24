"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  ArrowRight,
  CheckSquare,
  Square,
  X,
  GraduationCap,
} from "lucide-react";

type ClassOption = {
  id: string;
  name: string;
  section?: string | null;
};

type StudentItem = {
  id: string;
  full_name: string | null;
  admission_no: string;
  roll_no: string | null;
  father_name: string | null;
  class_id: string | null;
};

type PromotionDecision = "pass" | "fail" | "graduate";

interface PromoteStudentsModalProps {
  institutionId: string;
  onClose: () => void;
  onPromoted: () => void;
}

export default function PromoteStudentsModal({
  institutionId,
  onClose,
  onPromoted,
}: PromoteStudentsModalProps) {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [fromClassId, setFromClassId] = useState("");
  const [toClassId, setToClassId] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [decisions, setDecisions] = useState<Record<string, PromotionDecision>>({});
  const [loading, setLoading] = useState(true);
  const [promoting, setPromoting] = useState(false);
  const [message, setMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Load classes and active students once
  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) return;
      const [clsRes, stuRes] = await Promise.all([
        supabase
          .from("classes")
          .select("id, name, section")
          .eq("institution_id", institutionId)
          .order("name", { ascending: true }),
        supabase
          .from("students")
          .select("id, full_name, admission_no, roll_no, father_name, class_id")
          .eq("institution_id", institutionId)
          .eq("status", "active")
          .order("roll_no", { ascending: true }),
      ]);

      if (!active) return;
      if (clsRes.data) setClasses(clsRes.data);
      if (stuRes.data) setStudents(stuRes.data);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [institutionId]);

  const classStudents = fromClassId
    ? students.filter((s) => s.class_id === fromClassId)
    : [];

  // Auto-select all students & default them to "pass" when From Class changes
  useEffect(() => {
    const nextSelected = new Set<string>();
    const nextDecisions: Record<string, PromotionDecision> = {};
    for (const s of classStudents) {
      nextSelected.add(s.id);
      nextDecisions[s.id] = "pass";
    }
    setSelectedIds(nextSelected);
    setDecisions(nextDecisions);
    setMessage(null);
  }, [fromClassId]);

  function toggleStudent(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selectedIds.size === classStudents.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(classStudents.map((s) => s.id)));
    }
  }

  function setStudentDecision(id: string, decision: PromotionDecision) {
    setDecisions((prev) => ({ ...prev, [id]: decision }));
    // Automatically select the row when user changes its Pass/Fail status
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  function markAllAs(decision: PromotionDecision) {
    const next: Record<string, PromotionDecision> = {};
    for (const s of classStudents) {
      next[s.id] = decision;
    }
    setDecisions(next);
  }

  const selectedArray = Array.from(selectedIds);
  const passIds = selectedArray.filter((id) => (decisions[id] || "pass") === "pass");
  const failIds = selectedArray.filter((id) => decisions[id] === "fail");
  const gradIds = selectedArray.filter((id) => decisions[id] === "graduate");

  async function handleApplyPromotion() {
    setMessage(null);

    if (!fromClassId) {
      setMessage({ type: "err", text: "Please select the current class (From Class)." });
      return;
    }
    if (selectedArray.length === 0) {
      setMessage({ type: "err", text: "Please select at least one student." });
      return;
    }
    if (passIds.length > 0 && !toClassId) {
      setMessage({
        type: "err",
        text: "Please select a Target Class (To Class) for students marked as Pass.",
      });
      return;
    }
    if (passIds.length > 0 && fromClassId === toClassId) {
      setMessage({
        type: "err",
        text: "Target class cannot be the same as the current class for Pass students.",
      });
      return;
    }

    const toClass = classes.find((c) => c.id === toClassId);
    const toLabel = toClass
      ? `${toClass.name}${toClass.section ? ` - ${toClass.section}` : ""}`
      : "next class";

    const summary = [
      passIds.length > 0 ? `• ${passIds.length} Pass → Promote to ${toLabel}` : null,
      failIds.length > 0 ? `• ${failIds.length} Fail → Stay in current class` : null,
      gradIds.length > 0 ? `• ${gradIds.length} Graduate → Mark as Graduated` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const confirmed = window.confirm(
      `Confirm Year-End Action for ${selectedArray.length} student(s)?\n\n${summary}`
    );
    if (!confirmed) return;

    setPromoting(true);
    try {
      const updates: PromiseLike<{ error: { message: string } | null }>[] = [];

      if (passIds.length > 0) {
        updates.push(
          supabase!
            .from("students")
            .update({ class_id: toClassId })
            .in("id", passIds)
            .eq("institution_id", institutionId)
        );
      }

      if (gradIds.length > 0) {
        updates.push(
          supabase!
            .from("students")
            .update({ status: "graduated" })
            .in("id", gradIds)
            .eq("institution_id", institutionId)
        );
      }

      const results = await Promise.all(updates);
      const firstErr = results.find((r) => r.error)?.error;

      if (firstErr) {
        setMessage({ type: "err", text: firstErr.message });
        return;
      }

      // Update local state immediately
      setStudents((prev) =>
        prev
          .filter((s) => !gradIds.includes(s.id))
          .map((s) => (passIds.includes(s.id) ? { ...s, class_id: toClassId } : s))
      );
      setSelectedIds(new Set());
      setMessage({
        type: "ok",
        text: `Done! ${passIds.length} promoted, ${failIds.length} retained, ${gradIds.length} graduated.`,
      });
      onPromoted();
    } finally {
      setPromoting(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        background: "rgba(34, 30, 46, 0.55)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 740,
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          background: "#fffdf9",
          border: "1px solid #dfc99f",
          borderRadius: 20,
          boxShadow: "0 20px 50px rgba(45, 34, 16, 0.22)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 20px",
            borderBottom: "1px solid #ebe2d2",
            background: "linear-gradient(135deg, #fffdf8, #f7eed9)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                background: "#f1dfbb",
                color: "#8f6922",
                display: "grid",
                placeItems: "center",
              }}
            >
              <GraduationCap size={20} />
            </div>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 17,
                  fontWeight: 800,
                  color: "#3d3a4f",
                }}
              >
                Class-Wise Promotion (Pass / Fail / Graduate)
              </h2>
              <p style={{ margin: 0, fontSize: 12, color: "#7d798a" }}>
                Select students and choose Pass, Fail, or Graduated for each student
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              border: "1px solid #e6dccb",
              background: "#fff",
              color: "#5c576b",
              cursor: "pointer",
              display: "grid",
              placeItems: "center",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: 20, overflowY: "auto", flex: 1 }}>
          {loading ? (
            <p style={{ textAlign: "center", color: "#7d798a", padding: 24 }}>
              Loading classes and students...
            </p>
          ) : (
            <>
              {/* Class Selectors */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto 1fr",
                  gap: 10,
                  alignItems: "end",
                  marginBottom: 16,
                }}
              >
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11.5,
                      fontWeight: 800,
                      color: "#6b4f26",
                      marginBottom: 5,
                    }}
                  >
                    FROM CLASS (Current)
                  </label>
                  <select
                    value={fromClassId}
                    onChange={(e) => setFromClassId(e.target.value)}
                    style={{
                      width: "100%",
                      height: 42,
                      padding: "0 12px",
                      borderRadius: 11,
                      border: "1px solid #d5be90",
                      background: "#fff",
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: "#30344b",
                    }}
                  >
                    <option value="">Select current class...</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.section ? ` - ${c.section}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ paddingBottom: 10, color: "#9e7b3f" }}>
                  <ArrowRight size={20} />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11.5,
                      fontWeight: 800,
                      color: "#1f6b4e",
                      marginBottom: 5,
                    }}
                  >
                    TO CLASS (For Pass Students)
                  </label>
                  <select
                    value={toClassId}
                    onChange={(e) => setToClassId(e.target.value)}
                    style={{
                      width: "100%",
                      height: 42,
                      padding: "0 12px",
                      borderRadius: 11,
                      border: "1px solid #9fd0b9",
                      background: "#f5fbf8",
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: "#1b3d2f",
                    }}
                  >
                    <option value="">Select target class...</option>
                    {classes
                      .filter((c) => c.id !== fromClassId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.section ? ` - ${c.section}` : ""}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {message && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 11,
                    marginBottom: 14,
                    fontSize: 13,
                    fontWeight: 700,
                    background: message.type === "ok" ? "#dff0e7" : "#f8e4ea",
                    color: message.type === "ok" ? "#1f6b4e" : "#9c2b48",
                    border: `1px solid ${
                      message.type === "ok" ? "#b7dec8" : "#eab8c7"
                    }`,
                  }}
                >
                  {message.text}
                </div>
              )}

              {/* Student Checklist + Pass/Fail/Graduate Options */}
              {fromClassId && (
                <div
                  style={{
                    border: "1px solid #e6dccb",
                    borderRadius: 14,
                    overflow: "hidden",
                    background: "#fff",
                  }}
                >
                  {/* Toolbar */}
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "10px 14px",
                      background: "#f8f4ec",
                      borderBottom: "1px solid #e6dccb",
                    }}
                  >
                    <button
                      type="button"
                      onClick={toggleAll}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 7,
                        border: 0,
                        background: "transparent",
                        color: "#3d3a4f",
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {selectedIds.size === classStudents.length &&
                      classStudents.length > 0 ? (
                        <CheckSquare size={17} color="#2d7c61" />
                      ) : (
                        <Square size={17} color="#85899b" />
                      )}
                      Select All ({selectedIds.size}/{classStudents.length})
                    </button>

                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => markAllAs("pass")}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 8,
                          border: "1px solid #9fd0b9",
                          background: "#dff0e7",
                          color: "#1f6b4e",
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        All Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => markAllAs("fail")}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 8,
                          border: "1px solid #eab8c7",
                          background: "#f8e4ea",
                          color: "#9c2b48",
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        All Fail
                      </button>
                      <button
                        type="button"
                        onClick={() => markAllAs("graduate")}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 8,
                          border: "1px solid #d5be90",
                          background: "#f8ecd1",
                          color: "#7c5e2c",
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        All Graduate
                      </button>
                    </div>
                  </div>

                  {classStudents.length === 0 ? (
                    <p
                      style={{
                        padding: 20,
                        textAlign: "center",
                        color: "#85899b",
                        fontSize: 13,
                      }}
                    >
                      No active students found in this class.
                    </p>
                  ) : (
                    <div style={{ maxHeight: 300, overflowY: "auto" }}>
                      {classStudents.map((stu) => {
                        const checked = selectedIds.has(stu.id);
                        const dec = decisions[stu.id] || "pass";
                        return (
                          <div
                            key={stu.id}
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              gap: 10,
                              padding: "10px 14px",
                              borderBottom: "1px solid #f2ece0",
                              background: !checked
                                ? "#fff"
                                : dec === "pass"
                                ? "#f5fbf8"
                                : dec === "fail"
                                ? "#fdf5f7"
                                : "#fcf8ee",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => toggleStudent(stu.id)}
                              style={{
                                border: 0,
                                background: "transparent",
                                cursor: "pointer",
                                display: "grid",
                                placeItems: "center",
                                padding: 0,
                              }}
                              aria-label={`Select ${stu.full_name || "student"}`}
                            >
                              {checked ? (
                                <CheckSquare size={18} color="#2d7c61" />
                              ) : (
                                <Square size={18} color="#b0abb8" />
                              )}
                            </button>

                            <div
                              style={{ flex: 1, minWidth: 160, cursor: "pointer" }}
                              onClick={() => toggleStudent(stu.id)}
                            >
                              <div
                                style={{
                                  fontSize: 13.5,
                                  fontWeight: 700,
                                  color: "#30344b",
                                }}
                              >
                                {stu.full_name || "Unnamed"}{" "}
                                <span
                                  style={{ fontSize: 11.5, color: "#8f6922" }}
                                >
                                  ({stu.admission_no})
                                </span>
                              </div>
                              <div style={{ fontSize: 11.5, color: "#7d798a" }}>
                                Father: {stu.father_name || "—"} • Roll No:{" "}
                                {stu.roll_no || "—"}
                              </div>
                            </div>

                            {/* Pass / Fail / Graduated Selector */}
                            <select
                              value={dec}
                              onChange={(e) =>
                                setStudentDecision(
                                  stu.id,
                                  e.target.value as PromotionDecision
                                )
                              }
                              style={{
                                height: 34,
                                padding: "0 10px",
                                borderRadius: 9,
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                                border:
                                  dec === "pass"
                                    ? "1px solid #86c7a8"
                                    : dec === "fail"
                                    ? "1px solid #e3a2b4"
                                    : "1px solid #d5be90",
                                background:
                                  dec === "pass"
                                    ? "#dff0e7"
                                    : dec === "fail"
                                    ? "#f8e4ea"
                                    : "#f8ecd1",
                                color:
                                  dec === "pass"
                                    ? "#1f6b4e"
                                    : dec === "fail"
                                    ? "#9c2b48"
                                    : "#7c5e2c",
                              }}
                            >
                              <option value="pass">Pass (Promote)</option>
                              <option value="fail">Fail (Retain)</option>
                              <option value="graduate">Graduated</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "14px 20px",
            borderTop: "1px solid #ebe2d2",
            background: "#fffdf9",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: "#5c576b" }}>
            Selected: <span style={{ color: "#1f6b4e" }}>{passIds.length} Pass</span>{" "}
            • <span style={{ color: "#9c2b48" }}>{failIds.length} Fail</span> •{" "}
            <span style={{ color: "#7c5e2c" }}>{gradIds.length} Graduated</span>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                height: 40,
                padding: "0 16px",
                borderRadius: 11,
                border: "1px solid #dfc99f",
                background: "#fff",
                color: "#454258",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleApplyPromotion}
              disabled={promoting || selectedIds.size === 0}
              style={{
                height: 40,
                padding: "0 18px",
                borderRadius: 11,
                border: "1px solid #276e56",
                background:
                  promoting || selectedIds.size === 0
                    ? "#a8c7ba"
                    : "linear-gradient(135deg, #439c7d, #2d7c61)",
                color: "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor:
                  promoting || selectedIds.size === 0
                    ? "not-allowed"
                    : "pointer",
              }}
            >
              {promoting
                ? "Applying..."
                : `Apply Results (${selectedIds.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
