"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Teacher = {
  id: string;
  profile_id?: string | null;
  employee_no: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  gender?: string | null;
  qualification?: string | null;
  joining_date?: string | null;
  salary?: number | null;
  status?: string | null;
  address?: string | null;
};

type TeacherForm = {
  employee_no: string;
  full_name: string;
  email: string;
  password: string;
  phone: string;
  designation: string;
  gender: string;
  qualification: string;
  joining_date: string;
  salary: string;
  status: string;
  address: string;
};
