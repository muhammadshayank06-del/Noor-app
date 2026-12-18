
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Student = {
  id: string;
  full_name: string | null;
  admission_no: string;
  class_id: string | null;
  gender: string | null;
  date_of_birth: string | null;
  admission_date: string | null;
  phone: string | null;
  email: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  address: string | null;
  status: string;
};

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
};

export default function StudentDashboard() {
  const router = useRouter();

  const [student, setStudent] = useState<Student | null>(null);
  const [schoolClass, setSchoolClass] = useState<SchoolClass | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      if (!supabase) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .maybeSingle();

        if (
          profileError ||
          !profile ||
          profile.role !== "student"
        ) {
          await supabase.auth.signOut();
          router.replace("/login");
          return;
        }

        if (!user.email) {
          setError("Your account does not have an email address.");
          setLoading(false);
          return;
        }

        const { data: studentData, error: studentError } =
          await supabase
            .from("students")
            .select(
              "id, full_name, admission_no, class_id, gender, date_of_birth, admission_date, phone, email, guardian_name, guardian_phone, address, status"
            )
            .eq("email", user.email)
            .maybeSingle();

        if (studentError) {
          setError(studentError.message);
          setLoading(false);
          return;
        }

        if (!studentData) {
          setError(
            "No student record is linked to this account yet. Please contact your administrator."
          );
          setLoading(false);
          return;
        }

        const studentRecord = studentData as Student;
        setStudent(studentRecord);

        if (studentRecord.class_id) {
          const { data: classData, error: classError } =
            await supabase
              .from("classes")
              .select("id, name, section")
              .eq("id", studentRecord.class_id)
              .maybeSingle();

          if (!classError && classData) {
            setSchoolClass(classData as SchoolClass);
          }
        }
      } catch (err) {
        console.error("Student dashboard error:", err);
        setError("Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, [router]);

  async function handleLogout() {
    if (!supabase) return;

    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
      return;
    }

    router.replace("/login");
  }

  const classLabel = schoolClass
    ? `${schoolClass.name}${schoolClass.section ? " - " + schoolClass.section : ""}`
    : "Not assigned";

  const detailItems = [
    { label: "Admission Number", value: student?.admission_no },
    { label: "Class", value: classLabel },
    { label: "Gender", value: student?.gender },
    { label: "Date of Birth", value: student?.date_of_birth },
    { label: "Admission Date", value: student?.admission_date },
    { label: "Phone", value: student?.phone },
    { label: "Email", value: student?.email },
    { label: "Guardian Name", value: student?.guardian_name },
    { label: "Guardian Phone", value: student?.guardian_phone },
    { label: "Address", value: student?.address },
  ];

  if (loading) {
    return (
      <main className="page">
        <div className="loading-card">Loading your student dashboard...</div>
        <style jsx>{`
          .page {
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 20px;
            background: #f5f1e9;
            color: #31443d;
            font-family: Arial, sans-serif;
          }
          .loading-card {
            padding: 30px;
            background: white;
            border-radius: 16px;
            box-shadow: 0 8px 30px rgba(30, 45, 38, 0.08);
          }
        `}</style>
      </main>
    );
  }

  if (error || !student) {
    return (
      <main className="page">
        <div className="message-card">
          <div className="brand">ZAMORA</div>
          <h2>Student Portal</h2>
          <p>{error || "Student record not found."}</p>
          <button onClick={() => router.replace("/login")}>
            Back to Login
          </button>
        </div>
        <style jsx>{`
          .page {
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 20px;
            background: #f5f1e9;
            font-family: Arial, sans-serif;
          }
          .message-card {
            width: 100%;
            max-width: 440px;
            padding: 30px;
            background: white;
            border-radius: 18px;
            text-align: center;
            box-shadow: 0 10px 35px rgba(30, 45, 38, 0.08);
          }
          .brand {
            color: #123c35;
            font-size: 25px;
            font-weight: 800;
            letter-spacing: 4px;
          }
          h2 {
            color: #253b33;
          }
          p {
            color: #64746c;
            line-height: 1.6;
          }
          button {
            padding: 12px 22px;
            border: 0;
            border-radius: 9px;
            background: #123c35;
            color: white;
            font-weight: 700;
            cursor: pointer;
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="topbar">
        <div className="brand-area">
          <div className="logo">Z</div>
          <div>
            <h1>ZAMORA</h1>
            <p>STUDENT PORTAL</p>
          </div>
        </div>

        <button className="logout" onClick={handleLogout}>
          Log Out
        </button>
      </header>

      <div className="content">
        <section className="welcome-card">
          <div>
            <span className="eyebrow">STUDENT DASHBOARD</span>
            <h2>Welcome, {student.full_name || "Student"}!</h2>
            <p>
              Your personal academic information at one place.
            </p>
          </div>

          <div className="student-icon">🎓</div>
        </section>

        <section className="summary-grid">
          <div className="summary-card">
            <span>Admission Number</span>
            <strong>{student.admission_no}</strong>
          </div>

          <div className="summary-card">
            <span>My Class</span>
            <strong>{classLabel}</strong>
          </div>

          <div className="summary-card">
            <span>Student Status</span>
            <strong className="status">{student.status}</strong>
          </div>
        </section>

        <section className="panel">
          <div className="section-heading">
            <div>
              <span className="eyebrow">PERSONAL INFORMATION</span>
              <h2>My Profile</h2>
            </div>
            <div className="profile-icon">👤</div>
          </div>

          <div className="details-grid">
            {detailItems.map((item) => (
              <div className="detail" key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value || "Not provided"}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="panel notice-panel">
          <div className="notice-icon">✦</div>
          <div>
            <h3>Welcome to your student portal</h3>
            <p>
              Your attendance, fee details, examination results,
              timetable and homework will be made available here
              as we complete each student module.
            </p>
          </div>
        </section>

        <footer>
          © {new Date().getFullYear()} ZAMORA · LEARN • GROW • SUCCEED
        </footer>
      </div>

      <style jsx>{`
        .page {
          min-height: 100vh;
          background: #f5f1e9;
          color: #263c34;
          font-family: Arial, Helvetica, sans-serif;
        }

        .topbar {
          min-height: 76px;
          padding: 12px 5%;
          background: #fff;
          border-bottom: 1px solid #e9e3d8;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
        }

        .brand-area {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .logo {
          width: 45px;
          height: 45px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          background: linear-gradient(135deg, #123c35, #397667);
          color: #f4d99e;
          font-size: 25px;
          font-weight: 800;
        }

        .brand-area h1 {
          margin: 0;
          font-size: 21px;
          letter-spacing: 3px;
          color: #123c35;
        }

        .brand-area p {
          margin: 4px 0 0;
          font-size: 9px;
          letter-spacing: 2px;
          color: #a1844c;
          font-weight: 700;
        }

        .logout {
          border: 1px solid #e8dfcf;
          border-radius: 9px;
          padding: 10px 16px;
          background: #fff;
          color: #123c35;
          font-weight: 700;
          cursor: pointer;
        }

        .content {
          width: 100%;
          max-width: 1120px;
          padding: 30px 20px;
          margin: auto;
          box-sizing: border-box;
        }

        .welcome-card {
          padding: 30px;
          border-radius: 20px;
          background: linear-gradient(115deg, #fff, #eee7d9);
          border: 1px solid #e9dfcc;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          box-shadow: 0 8px 28px rgba(42, 54, 44, 0.04);
        }

        .eyebrow {
          color: #a1844c;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .welcome-card h2 {
          margin: 12px 0 8px;
          font-size: 27px;
          color: #123c35;
          overflow-wrap: anywhere;
        }

        .welcome-card p {
          margin: 0;
          color: #738078;
          font-size: 14px;
        }

        .student-icon {
          width: 70px;
          height: 70px;
          flex-shrink: 0;
          border-radius: 20px;
          display: grid;
          place-items: center;
          background: rgba(255, 255, 255, 0.8);
          font-size: 35px;
        }

        .summary-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin: 22px 0;
        }

        .summary-card {
          background: #fff;
          border: 1px solid #ece6db;
          border-radius: 15px;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 11px;
          min-width: 0;
        }

        .summary-card span {
          color: #7b8981;
          font-size: 12px;
        }

        .summary-card strong {
          color: #123c35;
          font-size: 17px;
          overflow-wrap: anywhere;
        }

        .summary-card .status {
          color: #47815c;
          text-transform: capitalize;
        }

        .panel {
          padding: 25px;
          background: #fff;
          border: 1px solid #ece6db;
          border-radius: 17px;
          margin-bottom: 20px;
        }

        .section-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 22px;
        }

        .section-heading h2 {
          margin: 7px 0 0;
          color: #123c35;
          font-size: 21px;
        }

        .profile-icon {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          border-radius: 13px;
          background: #f3eee4;
          font-size: 21px;
        }

        .details-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0 25px;
        }

        .detail {
          padding: 15px 0;
          border-top: 1px solid #f0ece4;
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 0;
        }

        .detail span {
          color: #8a968e;
          font-size: 12px;
        }

        .detail strong {
          color: #34483e;
          font-size: 14px;
          overflow-wrap: anywhere;
          font-weight: 600;
        }

        .notice-panel {
          display: flex;
          align-items: flex-start;
          gap: 15px;
          background: #faf7f0;
        }

        .notice-icon {
          width: 40px;
          height: 40px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: #efe4c9;
          color: #a1844c;
          font-size: 20px;
        }

        .notice-panel h3 {
          margin: 2px 0 8px;
          color: #123c35;
          font-size: 15px;
        }

        .notice-panel p {
          margin: 0;
          color: #77847c;
          font-size: 13px;
          line-height: 1.7;
        }

        footer {
          padding: 20px 5px;
          text-align: center;
          color: #929a91;
          font-size: 11px;
          letter-spacing: 1px;
        }

        @media (max-width: 650px) {
          .content {
            padding: 20px 13px;
          }

          .welcome-card {
            padding: 23px 18px;
          }

          .welcome-card h2 {
            font-size: 22px;
          }

          .student-icon {
            width: 53px;
            height: 53px;
            font-size: 27px;
          }

          .summary-grid {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .summary-card {
            padding: 16px;
          }

          .panel {
            padding: 19px 16px;
          }

          .details-grid {
            grid-template-columns: 1fr;
          }

          .brand-area h1 {
            font-size: 18px;
          }

          .logout {
            padding: 9px 12px;
            font-size: 12px;
          }
        }
      `}</style>
    </main>
  );
}
