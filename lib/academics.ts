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
