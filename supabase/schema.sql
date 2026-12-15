-- Noor App starter database schema (Supabase / PostgreSQL)
-- Run this in Supabase SQL Editor after creating your project.

create type public.app_role as enum ('admin', 'teacher', 'student', 'parent');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique,
  role public.app_role not null default 'student',
  phone text,
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  section text,
  academic_year text not null default '2026-2027',
  created_at timestamptz not null default now()
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  admission_no text unique not null,
  class_id uuid references public.classes(id) on delete set null,
  guardian_name text,
  guardian_phone text,
  date_of_birth date,
  status text not null default 'active' check (status in ('active','inactive','graduated')),
  created_at timestamptz not null default now()
);

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  employee_no text unique not null,
  designation text,
  created_at timestamptz not null default now()
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  attendance_date date not null default current_date,
  status text not null check (status in ('present','absent','late','leave')),
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(student_id, attendance_date)
);

create table public.fee_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  paid_at timestamptz,
  status text not null default 'unpaid' check (status in ('unpaid','partial','paid')),
  receipt_no text unique,
  created_at timestamptz not null default now()
);

create table public.examinations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  class_id uuid references public.classes(id) on delete set null,
  exam_date date,
  academic_year text not null default '2026-2027',
  created_at timestamptz not null default now()
);

create table public.exam_results (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null references public.examinations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject text not null,
  total_marks numeric(7,2) not null,
  obtained_marks numeric(7,2) not null,
  created_at timestamptz not null default now(),
  unique(examination_id, student_id, subject),
  check (obtained_marks >= 0 and total_marks > 0 and obtained_marks <= total_marks)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  audience text not null default 'all',
  published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Enable row-level security. Production policies should be tightened to your
-- exact admission, class, teacher-assignment and parent-child relationships.
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.teachers enable row level security;
alter table public.attendance enable row level security;
alter table public.fee_records enable row level security;
alter table public.examinations enable row level security;
alter table public.exam_results enable row level security;
alter table public.announcements enable row level security;

-- Basic signed-in policies for initial development. Replace with role-aware
-- policies before real student or financial data is entered.
create policy "signed in users can read profiles" on public.profiles for select to authenticated using (true);
create policy "users can update own profile" on public.profiles for update to authenticated using (auth.uid() = id);
create policy "signed in users can read classes" on public.classes for select to authenticated using (true);
create policy "signed in users can read students" on public.students for select to authenticated using (true);
create policy "signed in users can read teachers" on public.teachers for select to authenticated using (true);
create policy "signed in users can read attendance" on public.attendance for select to authenticated using (true);
create policy "signed in users can read fee records" on public.fee_records for select to authenticated using (true);
create policy "signed in users can read exams" on public.examinations for select to authenticated using (true);
create policy "signed in users can read results" on public.exam_results for select to authenticated using (true);
create policy "signed in users can read announcements" on public.announcements for select to authenticated using (true);

-- NOTE: These starter read policies are intentionally limited. Add admin/teacher
-- write policies and student/parent row-level restrictions before production.
