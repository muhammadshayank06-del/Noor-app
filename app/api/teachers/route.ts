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
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed =
    typeof value === "number" ? value : Number(String(value).trim());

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
    // Verify the signed-in user.
    const supabaseServer = await createServerSupabase();

    const {
      data: { user: caller },
      error: authError,
    } = await supabaseServer.auth.getUser();

    if (authError || !caller) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    // Verify the admin profile.
    const { data: callerProfile, error: callerProfileError } =
      await supabaseServer
        .from("profiles")
        .select("role, institution_id")
        .eq("id", caller.id)
        .maybeSingle();

    if (callerProfileError || !callerProfile) {
      return NextResponse.json(
        { error: "Unable to verify the signed-in user's profile." },
        { status: 403 }
      );
    }

    const callerRole = String(callerProfile.role ?? "").toLowerCase();

    if (!ADMIN_ROLES.has(callerRole)) {
      return NextResponse.json(
        { error: "Forbidden: admin privileges are required." },
        { status: 403 }
      );
    }

    // Use the institution belonging to the signed-in admin.
    const institutionId = callerProfile.institution_id
      ? String(callerProfile.institution_id)
      : null;

    // Create secure server-side Supabase admin client.
    const adminClient = getServiceRoleClient();

    if (!adminClient) {
      return NextResponse.json(
        {
          error:
            "Server Supabase configuration is missing. Check Vercel environment variables.",
        },
        { status: 500 }
      );
    }

    // Read request data.
    let body: CreateTeacherBody;

    try {
      body = (await request.json()) as CreateTeacherBody;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const employeeNo = body.employee_no?.trim() ?? "";
    const fullName = body.full_name?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    // Validate required fields.
    if (!employeeNo || !fullName || !email || !password) {
      return NextResponse.json(
        {
          error:
            "Employee number, full name, email, and password are required.",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    // Check for duplicate employee number.
    let duplicateQuery = adminClient
      .from("teachers")
      .select("id")
      .eq("employee_no", employeeNo);

    duplicateQuery = institutionId
      ? duplicateQuery.eq("institution_id", institutionId)
      : duplicateQuery.is("institution_id", null);

    const { data: existingTeacher, error: duplicateError } =
      await duplicateQuery.maybeSingle();

    if (duplicateError) {
      return NextResponse.json(
        {
          error: `Could not check employee number: ${duplicateError.message}`,
        },
        { status: 500 }
      );
    }

    if (existingTeacher) {
      return NextResponse.json(
        { error: "This employee number is already in use." },
        { status: 409 }
      );
    }

    // STEP 1: Create Supabase Authentication account.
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
        {
          error:
            createUserError?.message ??
            "Failed to create the teacher's login account.",
        },
        { status: 400 }
      );
    }

    const newUserId = createdAuth.user.id;

    // STEP 2: Create teacher profile.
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
        {
          error: `Teacher profile setup failed: ${profileError.message}`,
        },
        { status: 500 }
      );
    }

    // STEP 3: Create teacher record.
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
      // Roll back profile and Auth account if teacher creation fails.
      await adminClient
        .from("profiles")
        .delete()
        .eq("id", newUserId);

      await adminClient.auth.admin.deleteUser(newUserId);

      return NextResponse.json(
        {
          error: `Teacher record creation failed: ${teacherError.message}`,
        },
        { status: 400 }
      );
    }

    // SUCCESS.
    return NextResponse.json(
      {
        message: "Teacher account and record created successfully.",
        teacher: teacherRow,
        user_id: newUserId,
      },
      { status: 201 }
    );

  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unexpected server error.";

    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
