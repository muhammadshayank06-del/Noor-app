import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "../../../lib/supabase/server";

type CreateUserBody = {
  full_name?: string;
  username?: string;
  password?: string;
  role?: string;
  institution_id?: string | null;
};

const ALLOWED_CALLER_ROLES = new Set(["admin", "platform_owner"]);
const ALLOWED_TARGET_ROLES = new Set(["admin", "teacher", "student", "parent"]);

function normalizeString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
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
      return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    }

    const { data: callerProfile, error: profileError } = await supabaseServer
      .from("profiles")
      .select("role, institution_id")
      .eq("id", caller.id)
      .maybeSingle();

    if (profileError || !callerProfile) {
      return NextResponse.json({ error: "Unable to verify admin profile." }, { status: 403 });
    }

    const callerRole = String(callerProfile.role ?? "").toLowerCase();
    if (!ALLOWED_CALLER_ROLES.has(callerRole)) {
      return NextResponse.json({ error: "Admin privileges are required." }, { status: 403 });
    }

    adminClient = getServiceRoleClient();
    if (!adminClient) {
      return NextResponse.json(
        { error: "Server configuration missing SUPABASE_SERVICE_ROLE_KEY." },
        { status: 500 }
      );
    }

    const body = (await request.json()) as CreateUserBody;
    const fullName = normalizeString(body.full_name);
    const username = normalizeString(body.username)?.toLowerCase() ?? "";
    const password = body.password ?? "";
    const targetRole = normalizeString(body.role)?.toLowerCase() ?? "teacher";

    // Strict multi-tenant scoping: campus admins are locked to their own institution_id
    const callerInstId = callerProfile.institution_id ? String(callerProfile.institution_id) : null;
    const requestedInstId = normalizeString(body.institution_id);
    const institutionId = callerRole === "admin" ? callerInstId : requestedInstId;

    if (!institutionId) {
      return NextResponse.json(
        {
          error:
            callerRole === "admin"
              ? "Your admin account is not linked to an institution."
              : "Please select an institution.",
        },
        { status: 400 }
      );
    }

    if (!fullName || !username || !password) {
      return NextResponse.json(
        { error: "Full name, username, and password are required." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TARGET_ROLES.has(targetRole)) {
      return NextResponse.json({ error: "Invalid user role selected." }, { status: 400 });
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–30 characters (letters, numbers, dots, underscores, or hyphens).",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    // Check global username uniqueness
    const { data: existingUsername, error: userCheckError } = await adminClient
      .from("user_login_accounts")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

    if (userCheckError) {
      return NextResponse.json({ error: userCheckError.message }, { status: 500 });
    }
    if (existingUsername) {
      return NextResponse.json({ error: "This username is already taken." }, { status: 409 });
    }

    const internalEmail = `${username}@zamora-login.example.com`;

    // 1. Create confirmed Auth account
    const { data: authData, error: authCreateError } =
      await adminClient.auth.admin.createUser({
        email: internalEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          username,
          role: targetRole,
          institution_id: institutionId,
        },
      });

    if (authCreateError || !authData.user) {
      return NextResponse.json(
        { error: authCreateError?.message ?? "Failed to create login account." },
        { status: 400 }
      );
    }

    newUserId = authData.user.id;

    // 2. Upsert profile scoped to institution
    const { error: upsertProfileError } = await adminClient.from("profiles").upsert(
      {
        id: newUserId,
        email: internalEmail,
        full_name: fullName,
        role: targetRole,
        institution_id: institutionId,
      },
      { onConflict: "id" }
    );

    if (upsertProfileError) {
      throw new Error(`Profile creation failed: ${upsertProfileError.message}`);
    }

    // 3. Insert login username mapping scoped to institution
    const { error: loginAccountError } = await adminClient
      .from("user_login_accounts")
      .insert({
        user_id: newUserId,
        username,
        role: targetRole,
        institution_id: institutionId,
      });

    if (loginAccountError) {
      throw new Error(`Username setup failed: ${loginAccountError.message}`);
    }

    return NextResponse.json(
      {
        success: true,
        message: `Account created for ${fullName} (@${username}). Ready to sign in immediately.`,
        user: {
          id: newUserId,
          full_name: fullName,
          username,
          role: targetRole,
          institution_id: institutionId,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error.";

    if (adminClient && newUserId) {
      await adminClient.from("user_login_accounts").delete().eq("user_id", newUserId);
      await adminClient.from("profiles").delete().eq("id", newUserId);
      await adminClient.auth.admin.deleteUser(newUserId);
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
