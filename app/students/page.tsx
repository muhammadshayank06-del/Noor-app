"use client";

import { useEffect, useState } from "react";
import AddStudentForm, { Student } from "../components/AddStudentForm";
import StudentList from "../components/StudentList";

const STORAGE_KEY = "zamora_students";

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Load saved students when the page opens
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setStudents(JSON.parse(saved));
      }
    } catch (err) {
      console.error("Failed to load students:", err);
    } finally {
      setLoaded(true);
    }
  }, []);

  // Save students whenever the list changes
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    } catch (err) {
      console.error("Failed to save students:", err);
    }
  }, [students, loaded]);

  const handleAddStudent = (newStudent: Student) => {
    setStudents((prev) => [newStudent, ...prev]);
  };

  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-gray-900">
            Zamora Management — Students
          </h1>
          <p className="text-sm text-gray-600">
            Add students and filter them by Class and Department.
          </p>
        </header>

        <AddStudentForm onAddStudent={handleAddStudent} />

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-gray-900">
            Student List ({students.length})
          </h2>
          <StudentList students={students} />
        </section>
      </div>
    </main>
  );
}
