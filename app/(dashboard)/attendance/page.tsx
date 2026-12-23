"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
};

type AuthContext = {
  role: "platform_owner" | "admin";
  institutionId: string | null;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type AttendanceStatus = "present" | "absent" | "late" | "leave";
type AttendanceFilter = "all" | "present" | "absent" | "leave";

type ReportRow = {
  studentId: string;
  name: string;
  admissionNo: string;
  present: number;
  absent: number;
  late: number;
  leave: number;
  total: number;
};

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const monthStart = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
};

export default function AttendancePage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [userRole, setUserRole] = useState<"platform_owner" | "admin" | null>(
    null
  );
  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] =
    useState<string>("");

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(today());
  const [students, setStudents] = useState<Student[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(
    {}
  );
  const [records, setRecords] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const [attendanceFilter, setAttendanceFilter] =
    useState<AttendanceFilter>("all");

  const [reportFrom, setReportFrom] = useState(monthStart());
  const [reportTo, setReportTo] = useState(today());
  const [reportRows, setReportRows] = useState<ReportRow[]>([]);
  const [reportFilter, setReportFilter] =
    useState<AttendanceFilter>("all");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportNotice, setReportNotice] = useState("");

  async function verifyAdmin(): Promise<AuthContext | null> {
    if (!supabase) {
      setNotice("Supabase is not configured.");
      return null;
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, institution_id")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const role = profile.role as "platform_owner" | "admin";
    setUserRole(role);

    return {
      role,
      institutionId: profile.institution_id ?? null,
    };
  }

  async function loadClassesForInstitution(targetInstitutionId: string) {
    if (!supabase || !targetInstitutionId) {
      setClasses([]);
      return;
    }

    const { data, error } = await supabase
      .from("classes")
      .select("id, name, section")
      .eq("institution_id", targetInstitutionId)
      .order("name");

    if (error) {
      setNotice(error.message);
      setClasses([]);
      return;
    }

    setClasses((data || []) as SchoolClass[]);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      const auth = await verifyAdmin();

      if (!active || !auth || !supabase) return;

      setAuthorized(true);

      if (auth.role === "admin") {
        if (!auth.institutionId) {
          setNotice(
            "Your admin account is not linked to an institution. Please contact the Platform Owner."
          );
          return;
        }

        setSelectedInstitutionId(auth.institutionId);
        await loadClassesForInstitution(auth.institutionId);
        return;
      }

      // Platform Owner: load all institutions for campus switcher
      const { data: instList, error: instError } = await supabase
        .from("institutions")
        .select("id, name, code")
        .order("name", { ascending: true });

      if (!active) return;

      if (instError) {
        setNotice(instError.message);
        return;
      }

      const available = (instList as InstitutionOption[]) || [];
      setInstitutions(available);

      const defaultInstId = available[0]?.id || "";
      setSelectedInstitutionId(defaultInstId);

      if (defaultInstId) {
        await loadClassesForInstitution(defaultInstId);
      } else {
        setNotice(
          "No institutions found yet. Create an institution in the Platform Owner Console first."
        );
      }
    }

    void initialize();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    setClassId("");
    setStudents([]);
    setStatuses({});
    setRecords({});
    setReportRows([]);
    setReportNotice("");
    setNotice("");
    await loadClassesForInstitution(newInstitutionId);
  }

  useEffect(() => {
    if (!authorized) return;

    async function loadStudents() {
      if (!supabase || !classId || !date || !selectedInstitutionId) {
        setStudents([]);
        setStatuses({});
        setRecords({});
        setReportRows([]);
        return;
      }

      setLoading(true);
      setNotice("");
      setAttendanceFilter("all");
      setReportRows([]);
      setReportFilter("all");
      setReportNotice("");

      const client = supabase;

      const { data: studentData, error: studentError } = await client
        .from("students")
        .select("id, full_name, admission_no")
        .eq("class_id", classId)
        .eq("institution_id", selectedInstitutionId)
        .order("full_name");

      if (studentError) {
        setNotice(studentError.message);
        setLoading(false);
        return;
      }

      const studentList = (studentData || []) as Student[];
      setStudents(studentList);

      const initialStatuses: Record<string, AttendanceStatus> = {};
      const initialRecords: Record<string, string> = {};

      studentList.forEach((student) => {
        initialStatuses[student.id] = "present";
      });

      if (studentList.length > 0) {
        const { data: attendanceData, error: attendanceError } =
          await client
            .from("attendance")
            .select("id, student_id, status")
            .eq("attendance_date", date)
            .eq("institution_id", selectedInstitutionId)
            .in(
              "student_id",
              studentList.map((student) => student.id)
            );

        if (attendanceError) {
          setNotice(attendanceError.message);
          setLoading(false);
          return;
        }

        (attendanceData || []).forEach((record) => {
          initialStatuses[record.student_id] =
            record.status as AttendanceStatus;
          initialRecords[record.student_id] = record.id;
        });
      }

      setStatuses(initialStatuses);
      setRecords(initialRecords);
      setLoading(false);
    }

    void loadStudents();
  }, [authorized, classId, date, selectedInstitutionId]);

  function changeStatus(studentId: string, status: AttendanceStatus) {
    setStatuses((previous) => ({
      ...previous,
      [studentId]: status,
    }));
  }

  async function saveAttendance() {
    if (!supabase || !classId || students.length === 0) {
      setNotice("Please select a class with students.");
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) return;

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice("Please select an institution before saving attendance.");
      return;
    }

    const client = supabase;

    setSaving(true);
    setNotice("");

    const results = await Promise.all(
      students.map((student) => {
        const recordId = records[student.id];

        const attendanceData = {
          student_id: student.id,
          attendance_date: date,
          status: statuses[student.id] || "present",
          institution_id: activeInstitutionId,
        };

        return recordId
          ? client
              .from("attendance")
              .update(attendanceData)
              .eq("id", recordId)
              .eq("institution_id", activeInstitutionId)
          : client.from("attendance").insert(attendanceData);
      })
    );

    const failed = results.find((result) => result.error);

    if (failed?.error) {
      setNotice(failed.error.message);
    } else {
      const { data, error } = await client
        .from("attendance")
        .select("id, student_id")
        .eq("attendance_date", date)
        .eq("institution_id", activeInstitutionId)
        .in(
          "student_id",
          students.map((student) => student.id)
        );

      if (error) {
        setNotice(
          "Attendance saved, but records could not be refreshed: " +
            error.message
        );
      } else {
        const updatedRecords: Record<string, string> = {};

        (data || []).forEach((record) => {
          updatedRecords[record.student_id] = record.id;
        });

        setRecords(updatedRecords);
        setNotice("Attendance saved successfully!");
      }
    }

    setSaving(false);
  }

  async function generateReport() {
    if (!supabase || !classId) {
      setReportNotice("Please select a class first.");
      return;
    }

    const auth = await verifyAdmin();
    if (!auth) return;

    const activeInstitutionId =
      auth.role === "admin" ? auth.institutionId : selectedInstitutionId;

    if (!activeInstitutionId) {
      setReportNotice("Please select an institution first.");
      return;
    }

    if (!reportFrom || !reportTo || reportFrom > reportTo) {
      setReportNotice("Please select a valid date range.");
      return;
    }

    if (students.length === 0) {
      setReportNotice("No students found in this class.");
      setReportRows([]);
      return;
    }

    setReportLoading(true);
    setReportNotice("");
    setReportRows([]);
    setReportFilter("all");

    const client = supabase;

    const { data, error } = await client
      .from("attendance")
      .select("student_id, status, attendance_date")
      .eq("institution_id", activeInstitutionId)
      .in(
        "student_id",
        students.map((student) => student.id)
      )
      .gte("attendance_date", reportFrom)
      .lte("attendance_date", reportTo);

    if (error) {
      setReportNotice(error.message);
      setReportLoading(false);
      return;
    }

    const rows: ReportRow[] = students.map((student) => ({
      studentId: student.id,
      name: student.full_name || "Unnamed",
      admissionNo: student.admission_no,
      present: 0,
      absent: 0,
      late: 0,
      leave: 0,
      total: 0,
    }));

    const rowMap = new Map(rows.map((row) => [row.studentId, row]));

    (data || []).forEach((record) => {
      const row = rowMap.get(record.student_id);
      if (!row) return;

      const status = record.status as AttendanceStatus;

      if (
        status === "present" ||
        status === "absent" ||
        status === "late" ||
        status === "leave"
      ) {
        row[status] += 1;
        row.total += 1;
      }
    });

    setReportRows(rows);
    setReportNotice("Attendance report generated successfully.");
    setReportLoading(false);
  }

  const presentCount = students.filter(
    (student) => statuses[student.id] === "present"
  ).length;

  const absentCount = students.filter(
    (student) => statuses[student.id] === "absent"
  ).length;

  const lateCount = students.filter(
    (student) => statuses[student.id] === "late"
  ).length;

  const leaveCount = students.filter(
    (student) => statuses[student.id] === "leave"
  ).length;

  const filteredStudents = students.filter((student) => {
    if (attendanceFilter === "all") return true;
    return statuses[student.id] === attendanceFilter;
  });

  const filteredReportRows = reportRows.filter((row) => {
    if (reportFilter === "all") return true;
    return row[reportFilter] > 0;
  });

  const reportPresentCount = reportRows.filter(
    (row) => row.present > 0
  ).length;

  const reportAbsentCount = reportRows.filter(
    (row) => row.absent > 0
  ).length;

  const reportLeaveCount = reportRows.filter(
    (row) => row.leave > 0
  ).length;

  const inputStyle = {
    padding: "11px",
    border: "1px solid #d1d5db",
    borderRadius: "7px",
    width: "100%",
    boxSizing: "border-box" as const,
  };

  const filterButtonStyle = (
    filter: AttendanceFilter,
    selectedFilter: AttendanceFilter
  ) => ({
    padding: "10px 16px",
    borderRadius: "7px",
    border: "1px solid",
    borderColor: selectedFilter === filter ? "#1d4ed8" : "#d1d5db",
    background: selectedFilter === filter ? "#1d4ed8" : "white",
    color: selectedFilter === filter ? "white" : "#334155",
    fontWeight: 600,
    cursor: "pointer",
  });

  if (!authorized) {
    return (
      <main style={{ padding: "24px" }}>
        <p>Verifying administrator access...</p>
      </main>
    );
  }

  return (
    <main style={{ padding: "24px", maxWidth: "1100px", margin: "auto" }}>
      <h1 style={{ fontSize: "28px", fontWeight: 700 }}>
        Student Attendance
      </h1>

      <p style={{ color: "#64748b", marginBottom: "24px" }}>
        Mark and manage daily student attendance.
      </p>

      {/* PLATFORM OWNER INSTITUTION CAMPUS SELECTOR */}
      {userRole === "platform_owner" && institutions.length > 0 && (
        <section
          style={{
            background: "#fffdf7",
            border: "1px solid #e3d5ba",
            borderRadius: "12px",
            padding: "14px 18px",
            marginBottom: "18px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <strong style={{ fontSize: "13px", color: "#6b4f26" }}>
            VIEWING INSTITUTION CAMPUS
          </strong>
          <select
            style={{ ...inputStyle, width: "auto", minWidth: "240px", fontWeight: 700 }}
            value={selectedInstitutionId}
            onChange={(e) => void handleInstitutionSwitch(e.target.value)}
          >
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
                {inst.code ? ` (${inst.code})` : ""}
              </option>
            ))}
          </select>
        </section>
      )}

      {notice && (
        <div
          style={{
            background: "#eff6ff",
            color: "#1e40af",
            padding: "12px",
            borderRadius: "8px",
            marginBottom: "18px",
          }}
        >
          {notice}
        </div>
      )}

      <section
        style={{
          background: "white",
          padding: "20px",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          marginBottom: "20px",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "16px",
          }}
        >
          <label>
            <strong>Select Class</strong>
            <select
              style={inputStyle}
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setReportRows([]);
                setReportNotice("");
                setAttendanceFilter("all");
                setReportFilter("all");
              }}
            >
              <option value="">Choose a class</option>
              {classes.map((schoolClass) => (
                <option key={schoolClass.id} value={schoolClass.id}>
                  {schoolClass.name}
                  {schoolClass.section ? ` - ${schoolClass.section}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label>
            <strong>Attendance Date</strong>
            <input
              style={inputStyle}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
          gap: "12px",
          marginBottom: "20px",
        }}
      >
        {[
          ["Present", presentCount],
          ["Absent", absentCount],
          ["Late", lateCount],
          ["Leave", leaveCount],
        ].map(([label, count]) => (
          <div
            key={label}
            style={{
              background: "white",
              border: "1px solid #e5e7eb",
              borderRadius: "10px",
              padding: "16px",
            }}
          >
            <div style={{ color: "#64748b" }}>{label}</div>
            <strong style={{ fontSize: "25px" }}>{count}</strong>
          </div>
        ))}
      </section>

      <section
        style={{
          background: "white",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          padding: "20px",
          marginBottom: "24px",
        }}
      >
        <h2 style={{ fontSize: "20px", fontWeight: 700 }}>
          Student Attendance List
        </h2>

        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            marginTop: "16px",
            marginBottom: "18px",
          }}
        >
          <button
            type="button"
            onClick={() => setAttendanceFilter("all")}
            style={filterButtonStyle("all", attendanceFilter)}
          >
            All ({students.length})
          </button>

          <button
            type="button"
            onClick={() => setAttendanceFilter("present")}
            style={filterButtonStyle("present", attendanceFilter)}
          >
            Present ({presentCount})
          </button>

          <button
            type="button"
            onClick={() => setAttendanceFilter("absent")}
            style={filterButtonStyle("absent", attendanceFilter)}
          >
            Absent ({absentCount})
          </button>

          <button
            type="button"
            onClick={() => setAttendanceFilter("leave")}
            style={filterButtonStyle("leave", attendanceFilter)}
          >
            Leave ({leaveCount})
          </button>
        </div>

        {loading ? (
          <p>Loading students...</p>
        ) : !classId ? (
          <p>Please select a class first.</p>
        ) : students.length === 0 ? (
          <p>No students found in this class.</p>
        ) : filteredStudents.length === 0 ? (
          <p>No students found for this filter.</p>
        ) : (
          <>
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: "550px",
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr style={{ background: "#f1f5f9" }}>
                    <th style={{ padding: "12px" }}>Student Name</th>
                    <th style={{ padding: "12px" }}>Admission No.</th>
                    <th style={{ padding: "12px" }}>Attendance</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      style={{ borderTop: "1px solid #e5e7eb" }}
                    >
                      <td style={{ padding: "12px" }}>
                        {student.full_name || "Unnamed"}
                      </td>

                      <td style={{ padding: "12px" }}>
                        {student.admission_no}
                      </td>

                      <td style={{ padding: "12px" }}>
                        <select
                          style={inputStyle}
                          value={statuses[student.id] || "present"}
                          onChange={(e) =>
                            changeStatus(
                              student.id,
                              e.target.value as AttendanceStatus
                            )
                          }
                        >
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                          <option value="late">Late</option>
                          <option value="leave">Leave</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              onClick={saveAttendance}
              disabled={saving}
              style={{
                marginTop: "20px",
                padding: "12px 22px",
                background: saving ? "#64748b" : "#1d4ed8",
                color: "white",
                border: 0,
                borderRadius: "7px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {saving ? "Saving..." : "Save Attendance"}
            </button>
          </>
        )}
      </section>

      <section
        style={{
          background: "white",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          padding: "20px",
        }}
      >
        <h2 style={{ fontSize: "22px", fontWeight: 700 }}>
          Attendance Report
        </h2>

        <p style={{ color: "#64748b" }}>
          View each student&apos;s attendance summary for a selected period.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "16px",
            marginTop: "18px",
          }}
        >
          <label>
            <strong>From Date</strong>
            <input
              type="date"
              style={inputStyle}
              value={reportFrom}
              onChange={(e) => setReportFrom(e.target.value)}
            />
          </label>

          <label>
            <strong>To Date</strong>
            <input
              type="date"
              style={inputStyle}
              value={reportTo}
              onChange={(e) => setReportTo(e.target.value)}
            />
          </label>
        </div>

        <button
          onClick={generateReport}
          disabled={reportLoading || loading || !classId}
          style={{
            marginTop: "18px",
            padding: "12px 22px",
            background: "#0f766e",
            color: "white",
            border: 0,
            borderRadius: "7px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {reportLoading ? "Generating..." : "Generate Report"}
        </button>

        {reportNotice && (
          <p style={{ color: "#1e40af", marginTop: "14px" }}>
            {reportNotice}
          </p>
        )}

        {reportRows.length > 0 && (
          <>
            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
                marginTop: "20px",
                marginBottom: "18px",
              }}
            >
              <button
                type="button"
                onClick={() => setReportFilter("all")}
                style={filterButtonStyle("all", reportFilter)}
              >
                All ({reportRows.length})
              </button>

              <button
                type="button"
                onClick={() => setReportFilter("present")}
                style={filterButtonStyle("present", reportFilter)}
              >
                Present ({reportPresentCount})
              </button>

              <button
                type="button"
                onClick={() => setReportFilter("absent")}
                style={filterButtonStyle("absent", reportFilter)}
              >
                Absent ({reportAbsentCount})
              </button>

              <button
                type="button"
                onClick={() => setReportFilter("leave")}
                style={filterButtonStyle("leave", reportFilter)}
              >
                Leave ({reportLeaveCount})
              </button>
            </div>

            {filteredReportRows.length === 0 ? (
              <p>No students found for this report filter.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: "750px",
                    textAlign: "left",
                  }}
                >
                  <thead>
                    <tr style={{ background: "#f1f5f9" }}>
                      <th style={{ padding: "12px" }}>Student</th>
                      <th style={{ padding: "12px" }}>Admission No.</th>
                      <th style={{ padding: "12px" }}>Present</th>
                      <th style={{ padding: "12px" }}>Absent</th>
                      <th style={{ padding: "12px" }}>Late</th>
                      <th style={{ padding: "12px" }}>Leave</th>
                      <th style={{ padding: "12px" }}>Total</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredReportRows.map((row) => (
                      <tr
                        key={row.studentId}
                        style={{ borderTop: "1px solid #e5e7eb" }}
                      >
                        <td style={{ padding: "12px" }}>{row.name}</td>
                        <td style={{ padding: "12px" }}>{row.admissionNo}</td>
                        <td style={{ padding: "12px" }}>{row.present}</td>
                        <td style={{ padding: "12px" }}>{row.absent}</td>
                        <td style={{ padding: "12px" }}>{row.late}</td>
                        <td style={{ padding: "12px" }}>{row.leave}</td>
                        <td style={{ padding: "12px", fontWeight: 700 }}>
                          {row.total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
