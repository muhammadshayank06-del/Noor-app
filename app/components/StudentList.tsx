"use client";

import { useState } from "react";
import { CLASSES, DEPARTMENTS_BY_CLASS, Student } from "./AddStudentForm";

export default function StudentList({ students }: { students: Student[] }) {
  const [selectedClass, setSelectedClass] = useState("All");
  const [selectedDept, setSelectedDept] = useState("All");

  const departmentOptions =
    selectedClass === "All"
      ? Array.from(new Set(Object.values(DEPARTMENTS_BY_CLASS).flat()))
      : DEPARTMENTS_BY_CLASS[selectedClass] || [];

  const filteredStudents = students.filter((student) => {
    const matchesClass =
      selectedClass === "All" || student.className === selectedClass;
    const matchesDept =
      selectedDept === "All" || student.department === selectedDept;
    return matchesClass && matchesDept;
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          value={selectedClass}
          onChange={(e) => {
            setSelectedClass(e.target.value);
            setSelectedDept("All");
          }}
          className="rounded-lg border px-3 py-2 bg-white"
        >
          <option value="All">All Classes</option>
          {CLASSES.map((cls) => (
            <option key={cls} value={cls}>
              {cls}
            </option>
          ))}
        </select>

        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          className="rounded-lg border px-3 py-2 bg-white"
        >
          <option value="All">All Departments</option>
          {departmentOptions.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      {/* Results Table */}
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 font-medium">Roll No</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Class</th>
              <th className="px-4 py-3 font-medium">Department</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-gray-500">
                  No students found for this class/department.
                </td>
              </tr>
            ) : (
              filteredStudents.map((student) => (
                <tr key={student.id}>
                  <td className="px-4 py-3">{student.rollNo}</td>
                  <td className="px-4 py-3 font-medium">{student.name}</td>
                  <td className="px-4 py-3">{student.className}</td>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-xs font-medium">
                      {student.department}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
