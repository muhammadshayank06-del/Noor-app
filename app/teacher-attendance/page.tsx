
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
};

type AttendanceStatus = "present" | "absent" | "late" | "leave";

type AttendanceRecord = {
  id: string;
  student_id: string;
  status: AttendanceStatus;
};

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export default function TeacherAttendancePage() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState(false);
  const [teacherId, setTeacherId] = useState("");
  const [teacherName, setTeacherName] = useState("");

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(today());

  const [students, setStudents] = useState<Student[]>([]);
  const [statuses, setStatuses] = useState<
    Record<string, AttendanceStatus>
  >({});
  const [records, setRecords] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  // Verify teacher and load assigned classes.
  useEffect(() => {
    let active = true;

    async function initialize() {
      const client = supabase;

      if (!client) {
        setNotice("Supabase is not configured.");
        return;
      }

      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        await client.auth.signOut();

        if (active) router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        profile.role !== "teacher"
      ) {
        if (active) router.replace("/login");
        return;
      }

      const { data: teacher, error: teacherError } = await client
        .from("teachers")
        .select("id, full_name")
        .eq("profile_id", user.id)
        .maybeSingle();

      if (teacherError || !teacher) {
        if (active) {
          setNotice(
            "Your teacher profile could not be found. Please contact your ZAMORA administrator."
          );
        }
        return;
      }

      if (!active) return;

      setTeacherId(teacher.id);
      setTeacherName(teacher.full_name || "Teacher");

      const { data: timetable, error: timetableError } = await client
        .from("timetable")
        .select("class_id")
        .eq("teacher_id", teacher.id);

      if (!active) return;

      if (timetableError) {
        setNotice(timetableError.message);
        return;
      }

      const classIds = Array.from(
        new Set((timetable || []).map((item) => item.class_id))
      );

      if (classIds.length === 0) {
        setClasses([]);
        setAuthorized(true);
        setNotice(
          "No classes are assigned to your timetable yet. Please contact your administrator."
        );
        return;
      }

      const { data: classData, error: classError } = await client
        .from("classes")
        .select("id, name, section")
        .in("id", classIds)
        .order("name");

      if (!active) return;

      if (classError) {
        setNotice(classError.message);
        return;
      }

      setClasses((classData || []) as SchoolClass[]);
      setAuthorized(true);
      setNotice("");
    }

    initialize();

    return () => {
      active = false;
    };
  }, [router]);

  // Load students and existing attendance.
  useEffect(() => {
    let active = true;

    async function loadAttendance() {
      const client = supabase;

      if (!client || !authorized || !classId || !date) {
        setStudents([]);
        setStatuses({});
        setRecords({});
        return;
      }

      setLoading(true);
      setNotice("");

      const { data: studentData, error: studentError } = await client
        .from("students")
        .select("id, full_name, admission_no")
        .eq("class_id", classId)
        .order("full_name");

      if (!active) return;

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
            .in(
              "student_id",
              studentList.map((student) => student.id)
            );

        if (!active) return;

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

      if (!active) return;

      setStatuses(initialStatuses);
      setRecords(initialRecords);
      setLoading(false);
    }

    loadAttendance();

    return () => {
      active = false;
    };
  }, [authorized, classId, date]);

  function changeStatus(
    studentId: string,
    status: AttendanceStatus
  ) {
    setStatuses((previous) => ({
      ...previous,
      [studentId]: status,
    }));
  }

  // Save attendance with a fresh teacher authorization check.
  async function saveAttendance() {
    const client = supabase;

    if (!client || !teacherId || !classId) {
      setNotice("Please select a class first.");
      return;
    }

    if (students.length === 0) {
      setNotice("There are no students in this class.");
      return;
    }

    setSaving(true);
    setNotice("");

    try {
      const {
        data: { user },
        error: authError,
      } = await client.auth.getUser();

      if (authError || !user) {
        setSaving(false);
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        profile.role !== "teacher"
      ) {
        setNotice("You are not authorized to save attendance.");
        setSaving(false);
        return;
      }

      const { data: currentTeacher, error: currentTeacherError } =
        await client
          .from("teachers")
          .select("id")
          .eq("profile_id", user.id)
          .maybeSingle();

      if (
        currentTeacherError ||
        !currentTeacher ||
        currentTeacher.id !== teacherId
      ) {
        setNotice("Your teacher authorization could not be verified.");
        setSaving(false);
        return;
      }

      // Confirm that the selected class is still assigned to this teacher.
      const { data: assignment, error: assignmentError } = await client
        .from("timetable")
        .select("id")
        .eq("teacher_id", currentTeacher.id)
        .eq("class_id", classId)
        .limit(1);

      if (
        assignmentError ||
        !assignment ||
        assignment.length === 0
      ) {
        setNotice("This class is not assigned to your timetable.");
        setSaving(false);
        return;
      }

      const results = await Promise.all(
        students.map((student) => {
          const attendanceData = {
            student_id: student.id,
            attendance_date: date,
            status: statuses[student.id] || "present",
          };

          const recordId = records[student.id];

          return recordId
            ? client
                .from("attendance")
                .update(attendanceData)
                .eq("id", recordId)
            : client
                .from("attendance")
                .insert(attendanceData);
        })
      );

      const failed = results.find((result) => result.error);

      if (failed?.error) {
        setNotice(failed.error.message);
        setSaving(false);
        return;
      }

      const { data, error } = await client
        .from("attendance")
        .select("id, student_id")
        .eq("attendance_date", date)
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
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while saving attendance."
      );
    } finally {
      setSaving(false);
    }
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

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "12px",
    border: "1px solid #dbe4e2",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#183b36",
    boxSizing: "border-box",
    fontSize: "14px",
  };

  const cardStyle: React.CSSProperties = {
    background: "#ffffff",
    border: "1px solid #e5eeeb",
    borderRadius: "13px",
    padding: "17px",
    boxShadow: "0 3px 12px rgba(15, 60, 53, 0.04)",
  };

  const statusColors: Record<AttendanceStatus, string> = {
    present: "#dcfce7",
    absent: "#fee2e2",
    late: "#fef3c7",
    leave: "#dbeafe",
  };

  if (!authorized) {
    return (
      <main
        style={{
          padding: "25px",
          maxWidth: "900px",
          margin: "auto",
          color: "#183b36",
        }}
      >
        <h2>Teacher Attendance</h2>
        <p>{notice || "Verifying teacher access..."}</p>
      </main>
    );
  }

  return (
    <main
      style={{
        width: "100%",
        maxWidth: "1100px",
        margin: "0 auto",
        padding: "clamp(14px, 3vw, 28px)",
        boxSizing: "border-box",
        color: "#183b36",
      }}
    >
      <div style={{ marginBottom: "24px" }}>
        <p
          style={{
            color: "#0f766e",
            fontSize: "12px",
            fontWeight: 700,
            letterSpacing: "1.5px",
            marginBottom: "7px",
          }}
        >
          ZAMORA TEACHER PORTAL
        </p>

        <h1
          style={{
            fontSize: "clamp(24px, 4vw, 30px)",
            fontWeight: 800,
            margin: "0 0 8px",
          }}
        >
          Student Attendance
        </h1>

        <p style={{ color: "#64748b", margin: 0 }}>
          Welcome, {teacherName}. Manage attendance for your assigned classes.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          style={{
            padding: "13px 15px",
            background: notice.includes("successfully")
              ? "#dcfce7"
              : "#eff6ff",
            color: notice.includes("successfully")
              ? "#166534"
              : "#1e40af",
            borderRadius: "10px",
            marginBottom: "18px",
            fontSize: "14px",
          }}
        >
          {notice}
        </div>
      )}

      {classes.length === 0 ? (
        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>No assigned classes</h2>
          <p style={{ color: "#64748b" }}>
            Your administrator must assign a class to your timetable before
            you can mark attendance.
          </p>
        </section>
      ) : (
        <>
          <section
            style={{
              ...cardStyle,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "16px",
              marginBottom: "20px",
            }}
          >
            <label>
              <strong
                style={{
                  display: "block",
                  marginBottom: "8px",
                  fontSize: "14px",
                }}
              >
                Select Assigned Class
              </strong>

              <select
                style={inputStyle}
                value={classId}
                onChange={(event) => setClassId(event.target.value)}
              >
                <option value="">Choose a class</option>

                {classes.map((schoolClass) => (
                  <option key={schoolClass.id} value={schoolClass.id}>
                    {schoolClass.name}
                    {schoolClass.section
                      ? ` - ${schoolClass.section}`
                      : ""}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <strong
                style={{
                  display: "block",
                  marginBottom: "8px",
                  fontSize: "14px",
                }}
              >
                Attendance Date
              </strong>

              <input
                type="date"
                style={inputStyle}
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>
          </section>

          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "12px",
              marginBottom: "20px",
            }}
          >
            {[
              ["Present", presentCount, "#15803d", "#dcfce7"],
              ["Absent", absentCount, "#b91c1c", "#fee2e2"],
              ["Late", lateCount, "#a16207", "#fef3c7"],
              ["Leave", leaveCount, "#1d4ed8", "#dbeafe"],
            ].map(([label, count, color, background]) => (
              <div
                key={String(label)}
                style={{
                  ...cardStyle,
                  padding: "15px",
                  background: String(background),
                  border: "none",
                }}
              >
                <p
                  style={{
                    color: String(color),
                    margin: "0 0 7px",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  {label}
                </p>

                <strong
                  style={{
                    fontSize: "26px",
                    color: String(color),
                  }}
                >
                  {count}
                </strong>
              </div>
            ))}
          </section>

          <section style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
                marginBottom: "18px",
              }}
            >
              <div>
                <h2 style={{ fontSize: "19px", margin: "0 0 5px" }}>
                  Attendance Register
                </h2>

                <p
                  style={{
                    color: "#64748b",
                    fontSize: "13px",
                    margin: 0,
                  }}
                >
                  {students.length} students
                </p>
              </div>
            </div>

            {!classId ? (
              <p style={{ color: "#64748b" }}>
                Please select an assigned class.
              </p>
            ) : loading ? (
              <p>Loading students and attendance...</p>
            ) : students.length === 0 ? (
              <p style={{ color: "#64748b" }}>
                No students found in this class.
              </p>
            ) : (
              <>
                <div style={{ overflowX: "auto", width: "100%" }}>
                  <table
                    style={{
                      width: "100%",
                      minWidth: "480px",
                      borderCollapse: "collapse",
                      textAlign: "left",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f0f7f5" }}>
                        <th style={{ padding: "12px 10px" }}>Student</th>
                        <th style={{ padding: "12px 10px" }}>
                          Admission No.
                        </th>
                        <th style={{ padding: "12px 10px" }}>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {students.map((student) => {
                        const status = statuses[student.id] || "present";

                        return (
                          <tr
                            key={student.id}
                            style={{
                              borderBottom: "1px solid #e5eeeb",
                            }}
                          >
                            <td style={{ padding: "12px 10px" }}>
                              <strong>
                                {student.full_name || "Unnamed"}
                              </strong>
                            </td>

                            <td style={{ padding: "12px 10px" }}>
                              {student.admission_no}
                            </td>

                            <td style={{ padding: "12px 10px" }}>
                              <select
                                value={status}
                                onChange={(event) =>
                                  changeStatus(
                                    student.id,
                                    event.target.value as AttendanceStatus
                                  )
                                }
                                style={{
                                  ...inputStyle,
                                  minWidth: "125px",
                                  background: statusColors[status],
                                  fontWeight: 600,
                                  padding: "9px",
                                }}
                              >
                                <option value="present">Present</option>
                                <option value="absent">Absent</option>
                                <option value="late">Late</option>
                                <option value="leave">Leave</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <button
                  type="button"
                  onClick={saveAttendance}
                  disabled={saving || loading}
                  style={{
                    width: "100%",
                    maxWidth: "260px",
                    marginTop: "22px",
                    padding: "13px 20px",
                    background: saving ? "#64748b" : "#123c35",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "9px",
                    fontSize: "14px",
                    fontWeight: 700,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  {saving ? "Saving Attendance..." : "Save Attendance"}
                </button>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
