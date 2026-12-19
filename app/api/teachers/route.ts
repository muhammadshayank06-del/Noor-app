import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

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
  institution_id?: string | null;
};

const ADMIN_ROLES = new Set(["admin", "platform_owner"]);

function normalizeNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(String(value).trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const supabaseServer = await createServerSupabase();
    const {
      data: { user: caller },
      error: authError,
    } = await supabaseServer.auth.getUser();

    if (authError || !caller) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: callerProfile, error: callerProfileError } = await supabaseServer
      .from("profiles")
      .select("role, institution_id")
      .eq("id", caller.id)
      .maybeSingle();

    if (callerProfileError || !callerProfile) {
      return NextResponse.json(
        { error: "Unable to verify caller profile." },
        { status: 403 }
      );
    }

    if (!ADMIN_ROLES.has(String(callerProfile.role ?? "").toLowerCase())) {
      return NextResponse.json(
        { error: "Forbidden: admin privileges are required." },
        { status: 403 }
      );
    }

    const adminClient = getServiceRoleClient();
    if (!adminClient) {
      return NextResponse.json(
        { error: "Server Supabase service role configuration is missing." },
        { status: 500 }
      );
    }

    let body: CreateTeacherBody;
    try {
      body = (await request.json()) as CreateTeacherBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const employeeNo = body.employee_no?.trim() ?? "";
    const fullName = body.full_name?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    if (!employeeNo || !fullName || !email || !password) {
      return NextResponse.json(
        { error: "employee_no, full_name, email, and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const institutionId =
      normalizeNullableString(body.institution_id) ??
      (callerProfile.institution_id ? String(callerProfile.institution_id) : null);

    // 1. Create Supabase Auth account
    const { data: createdAuth, error: createUserError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role: "teacher",
        },
      });

    if (createUserError || !createdAuth.user) {
      return NextResponse.json(
        { error: createUserError?.message ?? "Failed to create auth account." },
        { status: 400 }
      );
    }

    const newUserId = createdAuth.user.id;

    // 2. Link / upsert profile row with role "teacher"
    const profilePayload: Record<string, unknown> = {
      id: newUserId,
      email,
      full_name: fullName,
      role: "teacher",
    };
    if (institutionId) {
      profilePayload.institution_id = institutionId;
    }

    const { error: profileError } = await adminClient
      .from("profiles")
      .upsert(profilePayload, { onConflict: "id" });

    if (profileError) {
      await adminClient.auth.admin.deleteUser(newUserId);
      return NextResponse.json(
        { error: `Profile setup failed: ${profileError.message}` },
        { status: 500 }
      );
    }

    // 3. Insert teacher record linked to profile_id
    const teacherPayload: Record<string, unknown> = {
      profile_id: newUserId,
      employee_no: employeeNo,
      full_name: fullName,
      email,
      phone: normalizeNullableString(body.phone),
      gender: normalizeNullableString(body.gender),
      designation: normalizeNullableString(body.designation),
      qualification: normalizeNullableString(body.qualification),
      address: normalizeNullableString(body.address),
      joining_date: normalizeNullableString(body.joining_date),
      salary: normalizeNullableNumber(body.salary),
      status: normalizeNullableString(body.status) ?? "active",
    };
    if (institutionId) {
      teacherPayload.institution_id = institutionId;
    }

    const { data: teacherRow, error: teacherError } = await adminClient
      .from("teachers")
      .insert(teacherPayload)
      .select("*")
      .single();

    if (teacherError) {
      await adminClient.from("profiles").delete().eq("id", newUserId);
      await adminClient.auth.admin.deleteUser(newUserId);
      return NextResponse.json(
        { error: `Teacher record failed: ${teacherError.message}` },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        teacher: teacherRow,
        user_id: newUserId,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
