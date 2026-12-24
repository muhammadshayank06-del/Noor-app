"use client";

import { useState } from "react";

export const CLASSES = [
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
] as const;

export const DEPARTMENTS_BY_CLASS: Record<string, string[]> = {
  "Class 9": ["Science", "Arts"],
  "Class 10": ["Science", "Arts"],
  "Class 11": [
    "Pre-Medical",
    "Pre-Engineering",
    "Computer Science",
    "Arts / Humanities",
  ],
  "Class 12": [
    "Pre-Medical",
    "Pre-Engineering",
    "Computer Science",
    "Arts / Humanities",
  ],
};

export interface Student {
  id: string;
  name: string;
  rollNo: string;
  className: string;
  department: string;
}

export default function AddStudentForm({
  onAddStudent,
}: {
  onAddStudent: (student: Student) => void;
}) {
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [className, setClassName] = useState<string>("Class 12");
  const [department, setDepartment] = useState<string>(
    DEPARTMENTS_BY_CLASS["Class 12"][0]
  );

  const handleClassChange = (newClass: string) => {
    setClassName(newClass);
    const availableDepts = DEPARTMENTS_BY_CLASS[newClass] || [];
    setDepartment(availableDepts[0] || "General");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !rollNo.trim()) return;

    onAddStudent({
      id: crypto.randomUUID(),
      name: name.trim(),
      rollNo: rollNo.trim(),
      className,
      department,
    });

    setName("");
    setRollNo("");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border p-4 bg-white"
    >
      <h2 className="text-lg font-semibold">Add Student</h2>

      <div>
        <label className="block text-sm font-medium mb-1">Student Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Ali Khan"
          className="w-full rounded-lg border px-3 py-2"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Roll Number</label>
        <input
          type="text"
          value={rollNo}
          onChange={(e) => setRollNo(e.target.value)}
          placeholder="e.g., 12-MED-01"
          className="w-full rounded-lg border px-3 py-2"
          required
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Class</label>
          <select
            value={className}
            onChange={(e) => handleClassChange(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 bg-white"
          >
            {CLASSES.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Department</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 bg-white"
          >
            {(DEPARTMENTS_BY_CLASS[className] || ["General"]).map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="submit"
        className="w-full rounded-lg bg-black text-white py-2 font-medium hover:opacity-90"
      >
        Save Student
      </button>
    </form>
  );
}
