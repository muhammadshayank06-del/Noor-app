
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://noor-app-rho.vercel.app",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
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
    // 1. Verify the authorization header
    const authorization = req.headers.get("Authorization");

    if (!authorization) {
      return jsonResponse(
        { success: false, error: "Authorization required." },
        401
      );
    }

    // 2. Verify the currently logged-in user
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
      console.error("Authentication failed:", authError);

      return jsonResponse(
        {
          success: false,
          error: "Invalid login session. Please log in again.",
        },
        401
      );
    }

    // 3. Verify the caller's admin profile
    const { data: callerProfile, error: profileError } =
      await adminClient
        .from("profiles")
        .select("id, role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError) {
      console.error(
        "Admin profile lookup failed:",
        profileError
      );

      return jsonResponse(
        {
          success: false,
          error: "Could not verify your admin profile.",
          details: profileError.message,
        },
        500
      );
    }

    if (!callerProfile) {
      console.error(
        "No profile found for authenticated user:",
        user.id
      );

      return jsonResponse(
        {
          success: false,
          error: "No profile found for your authenticated account.",
          authenticated_user_id: user.id,
        },
        403
      );
    }

    const callerRole = String(
      callerProfile.role || ""
    ).trim().toLowerCase();

    console.log("Admin verification:", {
      authenticated_user_id: user.id,
      profile_id: callerProfile.id,
      role: callerRole,
    });

    if (
      callerProfile.id !== user.id ||
      !["admin", "platform_owner"].includes(callerRole)
    ) {
      console.error(
        "Admin permission denied:",
        callerRole
      );

      return jsonResponse(
        {
          success: false,
          error: "Admin access required.",
          detected_role: callerRole,
        },
        403
      );
    }

    // 4. Read and validate the request
    const body = await req.json();

    const recordId = body.record_id;

    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";

    const code =
      typeof body.code === "string"
        ? body.code
        : "";

    const accountType = body.account_type;

    if (!["student", "teacher"].includes(accountType)) {
      return jsonResponse(
        { success: false, error: "Invalid account type." },
        400
      );
    }

    if (
      typeof recordId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        recordId
      )
    ) {
      return jsonResponse(
        { success: false, error: "Invalid record ID." },
        400
      );
    }

    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) {
      return jsonResponse(
        { success: false, error: "Invalid username." },
        400
      );
    }

    if (code.length < 6 || code.length > 100) {
      return jsonResponse(
        {
          success: false,
          error: "Login code must be 6–100 characters.",
        },
        400
      );
    }

    // 5. Select the correct student or teacher table
    accountTable =
      accountType === "student"
        ? "students"
        : "teachers";

    const { data: record, error: recordError } =
      await adminClient
        .from(accountTable)
        .select(
          "id, full_name, phone, profile_id, institution_id"
        )
        .eq("id", recordId)
        .maybeSingle();

    if (recordError) {
      console.error("Record lookup failed:", recordError);
      throw recordError;
    }

    if (!record) {
      return jsonResponse(
        {
          success: false,
          error: "Student or teacher record not found.",
        },
        404
      );
    }

    if (record.profile_id) {
      return jsonResponse(
        {
          success: false,
          error: "This person already has a login account.",
        },
        409
      );
    }

    if (!record.institution_id) {
      return jsonResponse(
        {
          success: false,
          error: "Assign this person to an institution first.",
        },
        400
      );
    }

    if (!record.full_name) {
      return jsonResponse(
        {
          success: false,
          error: "The person's name is missing.",
        },
        400
      );
    }

    // 6. Check username availability
    const { data: existingUsername, error: usernameError } =
      await adminClient
        .from("login_credentials")
        .select("id")
        .ilike("username", username)
        .maybeSingle();

    if (usernameError) {
      throw usernameError;
    }

    if (existingUsername) {
      return jsonResponse(
        {
          success: false,
          error: "This username is already in use.",
        },
        409
      );
    }

    // 7. Securely hash the login code
    const { data: codeHash, error: hashError } =
      await adminClient.rpc(
        "hash_login_code",
        { p_code: code }
      );

    if (hashError || !codeHash) {
      console.error("Login code hashing failed:", hashError);

      throw new Error(
        "Could not securely process the login code."
      );
    }

    // 8. Create the authentication user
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
      throw (
        createAuthError ||
        new Error("Could not create authentication user.")
      );
    }

    createdAuthId = authData.user.id;

    // 9. Create the student's or teacher's profile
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

    if (newProfileError) {
      throw newProfileError;
    }

    // 10. Link the account to the original record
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

    if (linkError) {
      throw linkError;
    }

    if (!linkedRecord) {
      throw new Error(
        "This record was linked to another account. Please refresh and try again."
      );
    }

    linkedRecordId = recordId;

    // 11. Save the login credentials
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

    if (credentialError) {
      throw credentialError;
    }

    // 12. Return successful account creation
    return jsonResponse({
      success: true,
      message: "Login account created successfully.",
      full_name: record.full_name,
      username,
      account_type: accountType,
    });

  } catch (error) {
    console.error("Account creation error:", error);

    // 13. Roll back partially created account data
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

      await adminClient.auth.admin.deleteUser(
        createdAuthId
      );
    }

    return jsonResponse(
      {
        success: false,
        error: "Account creation failed. Check the Edge Function logs.",
      },
      500
    );
  }
});
