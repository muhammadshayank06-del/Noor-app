"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  Building2,
  GraduationCap,
  BookOpen,
  Search,
  RefreshCw,
  Filter,
  Loader2,
  BarChart3,
} from "lucide-react";

type InstitutionStatRow = {
  id: string;
  name: string;
  code: string;
  status: string;
  student_count: number;
  teacher_count: number;
};

type PlatformStatsPayload = {
  total_institutions: number;
  total_students: number;
  total_teachers: number;
  institutions: InstitutionStatRow[];
};

export default function OwnerInstitutionStatsCard() {
  const [stats, setStats] = useState<PlatformStatsPayload>({
    total_institutions: 0,
    total_students: 0,
    total_teachers: 0,
    institutions: [],
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedInstitutionId, setSelectedInstitutionId] =
    useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadStats = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase.rpc("get_owner_platform_stats");

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    if (data) {
      const payload = data as PlatformStatsPayload;
      setStats({
        total_institutions: Number(payload.total_institutions || 0),
        total_students: Number(payload.total_students || 0),
        total_teachers: Number(payload.total_teachers || 0),
        institutions: Array.isArray(payload.institutions)
          ? payload.institutions
          : [],
      });
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const filteredInstitutions = useMemo(() => {
    return stats.institutions.filter((inst) => {
      const matchesDropdown =
        selectedInstitutionId === "all" || inst.id === selectedInstitutionId;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        inst.name.toLowerCase().includes(q) ||
        inst.code.toLowerCase().includes(q);
      return matchesDropdown && matchesSearch;
    });
  }, [stats.institutions, selectedInstitutionId, searchQuery]);

  const selectedInstitution = useMemo(() => {
    if (selectedInstitutionId === "all") return null;
    return (
      stats.institutions.find((i) => i.id === selectedInstitutionId) || null
    );
  }, [stats.institutions, selectedInstitutionId]);

  const displayedStudents = selectedInstitution
    ? selectedInstitution.student_count
    : stats.total_students;

  const displayedTeachers = selectedInstitution
    ? selectedInstitution.teacher_count
    : stats.total_teachers;

  const displayedInstitutions = selectedInstitution
    ? 1
    : stats.total_institutions;

  return (
    <section
      style={{
        padding: "22px",
        marginBottom: "22px",
        borderRadius: "18px",
        border: "1px solid #d7e0f5",
        background: "linear-gradient(145deg, #ffffff 0%, #f6f8fe 100%)",
        boxShadow: "0 8px 24px rgba(19, 32, 71, 0.06)",
        fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
      }}
    >
      {/* HEADER */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "13px",
              background: "linear-gradient(135deg, #132047 0%, #243b7d 100%)",
              color: "#ffffff",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <BarChart3 size={20} />
          </div>
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: "17px",
                fontWeight: 800,
                color: "#141f3d",
              }}
            >
              Platform Institutions, Students &amp; Teachers Overview
            </h2>
            <p
              style={{
                margin: "3px 0 0",
                fontSize: "12.5px",
                color: "#69738c",
              }}
            >
              {selectedInstitution
                ? `Viewing exact counts for: ${selectedInstitution.name}`
                : "Live totals across all registered institutions. Filter below to inspect a specific institution."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadStats()}
          disabled={loading}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "8px 13px",
            borderRadius: "10px",
            border: "1px solid #d5dceb",
            background: "#ffffff",
            color: "#1b2d63",
            fontSize: "12px",
            fontWeight: 700,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          <span>Refresh Counts</span>
        </button>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: "11px 14px",
            marginBottom: "16px",
            borderRadius: "12px",
            background: "#fff1f3",
            border: "1px solid #fecdd6",
            color: "#be123c",
            fontSize: "13px",
            fontWeight: 700,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* 3 SUMMARY KPI CARDS */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        {/* TOTAL INSTITUTIONS */}
        <div
          style={{
            padding: "15px 16px",
            borderRadius: "15px",
            background: "linear-gradient(135deg, #132047 0%, #243b7d 100%)",
            color: "#ffffff",
            boxShadow: "0 8px 18px rgba(19, 32, 71, 0.18)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "6px",
            }}
          >
            <span
              style={{
                fontSize: "11px",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "#c9d6ff",
              }}
            >
              {selectedInstitution ? "Selected Institution" : "Total Institutions"}
            </span>
            <Building2 size={17} color="#e3c88d" />
          </div>
          <div style={{ fontSize: "26px", fontWeight: 900, lineHeight: 1.15 }}>
            {loading ? "..." : displayedInstitutions.toLocaleString()}
          </div>
          <div style={{ fontSize: "11.5px", color: "#d5e0ff", marginTop: "4px" }}>
            {selectedInstitution
              ? selectedInstitution.name
              : "All active & registered campuses"}
          </div>
        </div>

        {/* TOTAL STUDENTS */}
        <div
          style={{
            padding: "15px 16px",
            borderRadius: "15px",
            background: "linear-gradient(135deg, #0d947b 0%, #076e5b 100%)",
            color: "#ffffff",
            boxShadow: "0 8px 18px rgba(13, 148, 123, 0.18)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "6px",
            }}
          >
            <span
              style={{
                fontSize: "11px",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "#ccfbee",
              }}
            >
              {selectedInstitution ? "Institution Students" : "Total Students (All)"}
            </span>
            <GraduationCap size={18} color="#ffffff" />
          </div>
          <div style={{ fontSize: "26px", fontWeight: 900, lineHeight: 1.15 }}>
            {loading ? "..." : displayedStudents.toLocaleString()}
          </div>
          <div style={{ fontSize: "11.5px", color: "#d8fff5", marginTop: "4px" }}>
            {selectedInstitution
              ? `Out of ${stats.total_students.toLocaleString()} platform-wide`
              : "Combined across all institutions"}
          </div>
        </div>

        {/* TOTAL TEACHERS */}
        <div
          style={{
            padding: "15px 16px",
            borderRadius: "15px",
            background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
            color: "#ffffff",
            boxShadow: "0 8px 18px rgba(37, 99, 235, 0.18)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "6px",
            }}
          >
            <span
              style={{
                fontSize: "11px",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "#dbeafe",
              }}
            >
              {selectedInstitution ? "Institution Teachers" : "Total Teachers (All)"}
            </span>
            <BookOpen size={17} color="#ffffff" />
          </div>
          <div style={{ fontSize: "26px", fontWeight: 900, lineHeight: 1.15 }}>
            {loading ? "..." : displayedTeachers.toLocaleString()}
          </div>
          <div style={{ fontSize: "11.5px", color: "#e0ecff", marginTop: "4px" }}>
            {selectedInstitution
              ? `Out of ${stats.total_teachers.toLocaleString()} platform-wide`
              : "Combined faculty across all campuses"}
          </div>
        </div>
      </div>

      {/* FILTER BAR: SELECT SPECIFIC INSTITUTION OR SEARCH */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "10px",
          marginBottom: "14px",
        }}
      >
        <div style={{ position: "relative" }}>
          <Filter
            size={15}
            color="#6b7794"
            style={{ position: "absolute", left: 12, top: 12 }}
          />
          <select
            value={selectedInstitutionId}
            onChange={(e) => setSelectedInstitutionId(e.target.value)}
            style={{
              width: "100%",
              padding: "10px 12px 10px 35px",
              borderRadius: "11px",
              border: "1px solid #d5dceb",
              background: "#ffffff",
              fontSize: "13px",
              fontWeight: 700,
              color: "#141f3d",
              cursor: "pointer",
            }}
          >
            <option value="all">
              All Institutions ({stats.total_institutions})
            </option>
            {stats.institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name} {inst.code ? `(${inst.code})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div style={{ position: "relative" }}>
          <Search
            size={15}
            color="#6b7794"
            style={{ position: "absolute", left: 12, top: 12 }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search institution name or code..."
            style={{
              width: "100%",
              padding: "10px 12px 10px 35px",
              borderRadius: "11px",
              border: "1px solid #d5dceb",
              background: "#ffffff",
              fontSize: "13px",
              color: "#141f3d",
            }}
          />
        </div>
      </div>

      {/* PER-INSTITUTION BREAKDOWN TABLE */}
      {loading ? (
        <div style={{ padding: "22px", textAlign: "center", color: "#69738c" }}>
          <Loader2 size={22} className="animate-spin" />
        </div>
      ) : filteredInstitutions.length === 0 ? (
        <div
          style={{
            padding: "18px",
            textAlign: "center",
            borderRadius: "12px",
            background: "#ffffff",
            border: "1px dashed #d5dceb",
            fontSize: "13px",
            color: "#69738c",
          }}
        >
          No institutions match your filter.
        </div>
      ) : (
        <div
          style={{
            overflowX: "auto",
            borderRadius: "13px",
            border: "1px solid #dce3f5",
            background: "#ffffff",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "13px",
              textAlign: "left",
            }}
          >
            <thead>
              <tr
                style={{
                  background: "#f1f4fc",
                  color: "#2b3654",
                  fontSize: "11.5px",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                <th style={{ padding: "11px 14px", fontWeight: 800 }}>#</th>
                <th style={{ padding: "11px 14px", fontWeight: 800 }}>
                  Institution
                </th>
                <th style={{ padding: "11px 14px", fontWeight: 800 }}>
                  Students
                </th>
                <th style={{ padding: "11px 14px", fontWeight: 800 }}>
                  Teachers
                </th>
                <th style={{ padding: "11px 14px", fontWeight: 800 }}>
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredInstitutions.map((inst, index) => (
                <tr
                  key={inst.id}
                  onClick={() =>
                    setSelectedInstitutionId((prev) =>
                      prev === inst.id ? "all" : inst.id
                    )
                  }
                  style={{
                    borderTop: "1px solid #edf1fa",
                    background:
                      selectedInstitutionId === inst.id ? "#eef4ff" : "#ffffff",
                    cursor: "pointer",
                  }}
                >
                  <td
                    style={{
                      padding: "11px 14px",
                      fontWeight: 700,
                      color: "#69738c",
                    }}
                  >
                    {index + 1}
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <div style={{ fontWeight: 800, color: "#141f3d" }}>
                      {inst.name}
                    </div>
                    {inst.code && (
                      <div style={{ fontSize: "11px", color: "#69738c" }}>
                        Code: {inst.code}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        background: "#e6f8f4",
                        color: "#0b5e4f",
                        fontWeight: 800,
                        fontSize: "12px",
                      }}
                    >
                      <GraduationCap size={13} />
                      {inst.student_count.toLocaleString()}
                    </span>
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        background: "#eef2fb",
                        color: "#1b2d63",
                        fontWeight: 800,
                        fontSize: "12px",
                      }}
                    >
                      <BookOpen size={13} />
                      {inst.teacher_count.toLocaleString()}
                    </span>
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span
                      style={{
                        padding: "3px 9px",
                        borderRadius: "999px",
                        fontSize: "11px",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        background:
                          inst.status === "suspended" ? "#fff1f3" : "#ecfdf5",
                        color:
                          inst.status === "suspended" ? "#be123c" : "#047857",
                      }}
                    >
                      {inst.status || "active"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
