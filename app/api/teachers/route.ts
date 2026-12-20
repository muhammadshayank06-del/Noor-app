import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "../../../lib/supabase/server";

type CreateTeacherBody = {
  employee_no?: string;
  full_name?: string;
  username?: string;
  password?: string;
  email?: string;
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

function normalizeString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim();
  return result || null;
}

function normalizeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function POST(request: NextRequest) {
  let adminClient: ReturnType<typeof getServiceRoleClient> = null;
  let newUserId: string | null = null;

  try {
    const supabaseServer = await createServerSupabase();

    const {
      data: { user: caller },
      error: authError,
    } = await supabaseServer.auth.getUser();

    if (authError || !caller) {
      return NextResponse.json(
        { error: "Please sign in again." },
        { status: 401 }
      );
    }

    const { data: callerProfile, error: profileCheckError } =
      await supabaseServer
        .from("profiles")
        .select("role, institution_id")
        .eq("id", caller.id)
        .maybeSingle();

    if (profileCheckError || !callerProfile) {
      return NextResponse.json(
        { error: "Unable to verify admin profile." },
        { status: 403 }
      );
    }

    const role = String(callerProfile.role ?? "").toLowerCase();

    if (!ADMIN_ROLES.has(role)) {
      return NextResponse.json(
        { error: "Admin privileges are required." },
        { status: 403 }
      );
    }

    adminClient = getServiceRoleClient();

    if (!adminClient) {
      return NextResponse.json(
        {
          error:
            "Server configuration is missing. Check SUPABASE_SERVICE_ROLE_KEY in Vercel.",
        },
        { status: 500 }
      );
    }

    let body: CreateTeacherBody;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request data." },
        { status: 400 }
      );
    }

    // Resolve target institution:
    // - Institution Admin is strictly locked to their own profile institution_id.
    // - Platform Owner uses the institution_id selected in the UI.
    const callerInstitutionId = callerProfile.institution_id
      ? String(callerProfile.institution_id)
      : null;
    const requestedInstitutionId = normalizeString(body.institution_id);

    const institutionId =
      role === "admin" ? callerInstitutionId : requestedInstitutionId;

    if (!institutionId) {
      return NextResponse.json(
        {
          error:
            role === "admin"
              ? "Your admin account is not linked to an institution."
              : "Please select an institution before creating a teacher.",
        },
        { status: 400 }
      );
    }

    const employeeNo = normalizeString(body.employee_no);
    const fullName = normalizeString(body.full_name);
    const username = normalizeString(body.username)?.toLowerCase() ?? "";
    const password = body.password ?? "";

    if (!employeeNo || !fullName || !username || !password) {
      return NextResponse.json(
        {
          error:
            "Employee number, full name, username, and password are required.",
        },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–30 characters and contain only letters, numbers, dots, underscores, or hyphens.",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must contain at least 8 characters." },
        { status: 400 }
      );
    }

    // Check duplicate employee number within the same institution.
    const { data: existingTeacher, error: duplicateError } = await adminClient
      .from("teachers")
      .select("id")
      .eq("employee_no", employeeNo)
      .eq("institution_id", institutionId)
      .maybeSingle();

    if (duplicateError) {
      return NextResponse.json(
        { error: duplicateError.message },
        { status: 500 }
      );
    }

    if (existingTeacher) {
      return NextResponse.json(
        { error: "This employee number is already in use in this institution." },
        { status: 409 }
      );
    }

    // Check global username availability.
    const { data: existingUsername, error: usernameError } =
      await adminClient
        .from("user_login_accounts")
        .select("id")
        .ilike("username", username)
        .maybeSingle();

    if (usernameError) {
      return NextResponse.json(
        { error: `Username check failed: ${usernameError.message}` },
        { status: 500 }
      );
    }

    if (existingUsername) {
      return NextResponse.json(
        { error: "This username is already taken." },
        { status: 409 }
      );
    }

    // Internal email used by Supabase Auth.
    // Teachers will use their username, not this email, to log in.
    const internalEmail = `${username}@zamora-login.example.com`;

    // Create Auth account.
    const { data: authData, error: authCreateError } =
      await adminClient.auth.admin.createUser({
        email: internalEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          username,
          role: "teacher",
          institution_id: institutionId,
        },
      });

    if (authCreateError || !authData.user) {
      return NextResponse.json(
        {
          error:
            authCreateError?.message ??
            "Could not create teacher login account.",
        },
        { status: 400 }
      );
    }

    newUserId = authData.user.id;

    // Create profile linked to the institution.
    const { error: profileError } = await adminClient
      .from("profiles")
      .upsert(
        {
          id: newUserId,
          email: internalEmail,
          full_name: fullName,
          role: "teacher",
          institution_id: institutionId,
        },
        { onConflict: "id" }
      );

    if (profileError) {
      throw new Error(`Profile creation failed: ${profileError.message}`);
    }

    // Save username and account link scoped to the institution.
    const { error: loginError } = await adminClient
      .from("user_login_accounts")
      .insert({
        user_id: newUserId,
        username,
        role: "teacher",
        institution_id: institutionId,
      });

    if (loginError) {
      throw new Error(`Username setup failed: ${loginError.message}`);
    }

    // Create teacher record scoped to the institution.
    const { data: teacherRow, error: teacherError } = await adminClient
      .from("teachers")
      .insert({
        profile_id: newUserId,
        employee_no: employeeNo,
        full_name: fullName,
        email: normalizeString(body.email),
        phone: normalizeString(body.phone),
        gender: normalizeString(body.gender),
        designation: normalizeString(body.designation),
        qualification: normalizeString(body.qualification),
        address: normalizeString(body.address),
        joining_date: normalizeString(body.joining_date),
        salary: normalizeNumber(body.salary),
        status: normalizeString(body.status) ?? "active",
        institution_id: institutionId,
      })
      .select("*")
      .single();

    if (teacherError) {
      throw new Error(`Teacher record creation failed: ${teacherError.message}`);
    }

    return NextResponse.json(
      {
        message: "Teacher and login account created successfully.",
        teacher: teacherRow,
        user_id: newUserId,
        username,
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";

    // Clean up partially created accounts.
    if (adminClient && newUserId) {
      await adminClient
        .from("user_login_accounts")
        .delete()
        .eq("user_id", newUserId);

      await adminClient
        .from("teachers")
        .delete()
        .eq("profile_id", newUserId);

      await adminClient
        .from("profiles")
        .delete()
        .eq("id", newUserId);

      await adminClient.auth.admin.deleteUser(newUserId);
    }

    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
