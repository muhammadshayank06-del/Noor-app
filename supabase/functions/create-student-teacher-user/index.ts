
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get(
  "SUPABASE_SERVICE_ROLE_KEY"
)!;

const allowedOrigins = new Set([
  "https://app-rho.vercel.app",
  "https://noor-app-rho.vercel.app",
]);

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";

  return {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin)
      ? origin
      : "https://app-rho.vercel.app",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(
  req: Request,
  data: unknown,
  status = 200
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: getCorsHeaders(req),
    });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      req,
      { success: false, error: "Method not allowed." },
      405
    );
  }

  let createdAuthId: string | null = null;
  let linkedRecordId: string | null = null;
  let accountTable: "students" | "teachers" | null = null;

  const adminClient = createClient(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  try {
    const authorization = req.headers.get("Authorization");

    if (!authorization) {
      return jsonResponse(
        req,
        { success: false, error: "Authorization required." },
        401
      );
    }

    const userClient = createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY,
      {
        global: {
          headers: { Authorization: authorization },
        },
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      console.error("Authentication verification failed:", {
        message: authError?.message,
      });

      return jsonResponse(
        req,
        { success: false, error: "Invalid login session. Please sign in again." },
        401
      );
    }

    console.log("Authenticated user:", user.id);

    // Look up the authenticated user's profile.
    const { data: callerProfile, error: profileError } =
      await adminClient
        .from("profiles")
        .select("id, role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

    console.log("Caller profile check:", {
      authenticated_user_id: user.id,
      profile_found: !!callerProfile,
      profile_id: callerProfile?.id ?? null,
      detected_role: callerProfile?.role ?? null,
      institution_id: callerProfile?.institution_id ?? null,
      lookup_error: profileError?.message ?? null,
      lookup_error_code: profileError?.code ?? null,
    });

    if (profileError) {
      return jsonResponse(
        req,
        {
          success: false,
          error: "Could not verify your admin profile.",
          details: profileError.message,
          code: profileError.code,
        },
        500
      );
    }

    if (!callerProfile) {
      return jsonResponse(
        req,
        {
          success: false,
          error: "Admin profile not found for this authenticated account.",
          authenticated_user_id: user.id,
        },
        403
      );
    }

    const callerRole = String(callerProfile.role || "")
      .trim()
      .toLowerCase();

    if (!["admin", "platform_owner"].includes(callerRole)) {
      return jsonResponse(
        req,
        {
          success: false,
          error: "Admin access required.",
          authenticated_user_id: user.id,
          detected_role: callerRole || "empty",
        },
        403
      );
    }

    console.log("Admin access verified:", {
      user_id: user.id,
      role: callerRole,
    });

    const body = await req.json();

    const recordId = body.record_id;

    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";

    const code =
      typeof body.code === "string" ? body.code : "";

    const accountType = body.account_type;

    if (!["student", "teacher"].includes(accountType)) {
      return jsonResponse(
        req,
        { success: false, error: "Invalid account type." },
        400
      );
    }

    if (
      typeof recordId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(recordId)
    ) {
      return jsonResponse(
        req,
        { success: false, error: "Invalid record ID." },
        400
      );
    }

    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) {
      return jsonResponse(
        req,
        { success: false, error: "Invalid username." },
        400
      );
    }

    if (code.length < 6 || code.length > 100) {
      return jsonResponse(
        req,
        { success: false, error: "Login code must be 6–100 characters." },
        400
      );
    }

    accountTable =
      accountType === "student" ? "students" : "teachers";

    const { data: record, error: recordError } =
      await adminClient
        .from(accountTable)
        .select(
          "id, full_name, phone, profile_id, institution_id"
        )
        .eq("id", recordId)
        .maybeSingle();

    if (recordError) {
      console.error("Record lookup error:", recordError);

      return jsonResponse(
        req,
        { success: false, error: "Could not load the selected record." },
        500
      );
    }

    if (!record) {
      return jsonResponse(
        req,
        { success: false, error: "Student or teacher record not found." },
        404
      );
    }

    if (record.profile_id) {
      return jsonResponse(
        req,
        { success: false, error: "This person already has a login account." },
        409
      );
    }

    if (!record.institution_id) {
      return jsonResponse(
        req,
        { success: false, error: "Assign this person to an institution first." },
        400
      );
    }

    if (!record.full_name) {
      return jsonResponse(
        req,
        { success: false, error: "The person's name is missing." },
        400
      );
    }

    const {
      data: existingUsername,
      error: usernameError,
    } = await adminClient
      .from("login_credentials")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

    if (usernameError) throw usernameError;

    if (existingUsername) {
      return jsonResponse(
        req,
        { success: false, error: "This username is already in use." },
        409
      );
    }

    const { data: codeHash, error: hashError } =
      await adminClient.rpc("hash_login_code", {
        p_code: code,
      });

    if (hashError || !codeHash) {
      throw new Error(
        "Could not securely process the login code."
      );
    }

    const authEmail =
      `${crypto.randomUUID()}@zamora.invalid`;

    const temporaryPassword =
      `${crypto.randomUUID()}Aa1!`;

    const {
      data: authData,
      error: createAuthError,
    } = await adminClient.auth.admin.createUser({
      email: authEmail,
      password: temporaryPassword,
      email_confirm: true,
    });

    if (createAuthError || !authData.user) {
      throw createAuthError ||
        new Error("Could not create authentication user.");
    }

    createdAuthId = authData.user.id;

    const { error: newProfileError } =
      await adminClient
        .from("profiles")
        .insert({
          id: createdAuthId,
          full_name: record.full_name,
          email: authEmail,
          phone: record.phone || null,
          role: accountType,
          institution_id: record.institution_id,
        });

    if (newProfileError) throw newProfileError;

    const {
      data: linkedRecord,
      error: linkError,
    } = await adminClient
      .from(accountTable)
      .update({ profile_id: createdAuthId })
      .eq("id", recordId)
      .is("profile_id", null)
      .select("id")
      .maybeSingle();

    if (linkError) throw linkError;

    if (!linkedRecord) {
      throw new Error(
        "This record was linked to another account. Please refresh and try again."
      );
    }

    linkedRecordId = recordId;

    const { error: credentialError } =
      await adminClient
        .from("login_credentials")
        .insert({
          profile_id: createdAuthId,
          username,
          code_hash: codeHash,
          account_type: accountType,
          auth_email: authEmail,
          created_by: user.id,
        });

    if (credentialError) throw credentialError;

    console.log("Login account created successfully:", {
      profile_id: createdAuthId,
      account_type: accountType,
      username,
    });

    return jsonResponse(req, {
      success: true,
      message: "Login account created successfully.",
      full_name: record.full_name,
      username,
      account_type: accountType,
    });
  } catch (error) {
    console.error("Account creation error:", error);

    if (createdAuthId) {
      if (linkedRecordId && accountTable) {
        await adminClient
          .from(accountTable)
          .update({ profile_id: null })
          .eq("id", linkedRecordId)
          .eq("profile_id", createdAuthId);
      }

      await adminClient
        .from("login_credentials")
        .delete()
        .eq("profile_id", createdAuthId);

      await adminClient
        .from("profiles")
        .delete()
        .eq("id", createdAuthId);

      await adminClient.auth.admin.deleteUser(createdAuthId);
    }

    return jsonResponse(
      req,
      {
        success: false,
        error: error instanceof Error
          ? error.message
          : "Account creation failed.",
      },
      500
    );
  }
});
