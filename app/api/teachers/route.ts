import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "../../../lib/supabase/server";

type CreateTeacherBody = {
  employee_no?: string;
  full_name?: string;
  email?: string;
  password?: string;
  phone?: string | null;
  gender?: string | null;
  designation?: string | null;
  qualification?: string | null;
  address?: string | null;
  joining_date?: string | null;
  salary?: number | string | null;
  status?: string | null;
};

const ADMIN_ROLES = new Set(["admin", "platform_owner"]);

function normalizeNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed =
    typeof value === "number" ? value : Number(String(value).trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
