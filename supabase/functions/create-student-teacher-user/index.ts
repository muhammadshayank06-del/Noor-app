
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  const respond = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  let createdAuthId: string | null = null;
  let createdProfileId: string | null = null;
  let linkedRecordId: string | null = null;
  let accountType: string | null = null;

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!url || !serviceKey || !anonKey) {
      return respond({ error: "Server configuration is incomplete." }, 500);
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization) {
      return respond({ error: "Authentication required." }, 401);
    }

    const adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false },
    });

    const userClient = createClient(url, anonKey, {
      auth: { persistSession: false },
      global: {
        headers: { Authorization: authorization },
      },
    });

    const { data: authData, error: authError } =
      await userClient.auth.getUser();

    if (authError || !authData.user) {
      return respond({ error: "Invalid login session." }, 401);
    }

    const { data: caller, error: callerError } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .single();

    if (
      callerError ||
      !["admin", "platform_owner"].includes(caller?.role || "")
    ) {
      return respond({
        error: "Only Admin can create student and teacher accounts.",
      }, 403);
    }

    const body = await req.json();

    const recordId = String(body.record_id || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const code = String(body.code || "");
    accountType = String(body.account_type || "").trim().toLowerCase();

    if (!["student", "teacher"].includes(accountType)) {
      return respond({ error: "Invalid account type." }, 400);
    }

    if (!/^[0-9a-f-]{36}$/i.test(recordId)) {
      return respond({ error: "Invalid student or teacher record." }, 400);
    }

    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) {
      return respond({
        error: "Username must be 3–30 characters using letters, numbers, dots, underscores or hyphens.",
      }, 400);
    }

    if (code.length < 6 || code.length > 100) {
      return respond({
        error: "Login code must contain 6–100 characters.",
      }, 400);
    }

    const table = accountType === "student" ? "students" : "teachers";

    const { data: record, error: recordError } = await adminClient
      .from(table)
      .select("id, full_name, profile_id")
      .eq("id", recordId)
      .maybeSingle();

    if (recordError || !record) {
      return respond({
        error: `${accountType} record not found.`,
      }, 404);
    }

    if (record.profile_id) {
      return respond({
        error: "This record already has a login account.",
      }, 409);
    }

    const { data: existingUsername, error: usernameError } =
      await adminClient
        .from("login_credentials")
        .select("id")
        .eq("username", username)
        .maybeSingle();

    if (usernameError) {
      throw new Error("Unable to check username availability.");
    }

    if (existingUsername) {
      return respond({ error: "This username is already in use." }, 409);
    }

    const { data: codeHash, error: hashError } = await adminClient.rpc(
      "hash_login_code",
      { p_code: code }
    );

    if (hashError || !codeHash) {
      throw new Error("Unable to secure the login code.");
    }

    const authEmail = `${crypto.randomUUID()}@zamora.invalid`;
    const internalPassword = `${crypto.randomUUID()}-${crypto.randomUUID()}`;

    const { data: newAuth, error: createAuthError } =
      await adminClient.auth.admin.createUser({
        email: authEmail,
        password: internalPassword,
        email_confirm: true,
        user_metadata: {
          full_name: record.full_name,
          account_type: accountType,
        },
      });

    if (createAuthError || !newAuth.user) {
      throw new Error(
        createAuthError?.message || "Unable to create the login account."
      );
    }

    createdAuthId = newAuth.user.id;
    createdProfileId = newAuth.user.id;

    const { error: profileError } = await adminClient
      .from("profiles")
      .insert({
        id: newAuth.user.id,
        full_name: record.full_name,
        email: authEmail,
        role: accountType,
      });

    if (profileError) {
      throw new Error("Unable to create the user profile.");
    }

    const { data: linkedRecord, error: linkError } = await adminClient
      .from(table)
      .update({ profile_id: newAuth.user.id })
      .eq("id", recordId)
      .is("profile_id", null)
      .select("id")
      .maybeSingle();

    if (linkError || !linkedRecord) {
      throw new Error("Unable to link the login account to the record.");
    }

    linkedRecordId = recordId;

    const { error: credentialError } = await adminClient
      .from("login_credentials")
      .insert({
        profile_id: newAuth.user.id,
        username,
        code_hash: codeHash,
        account_type: accountType,
        auth_email: authEmail,
        created_by: authData.user.id,
      });

    if (credentialError) {
      throw new Error("Unable to save the login credentials.");
    }

    return respond({
      success: true,
      message: `${accountType} login account created successfully.`,
      account: {
        full_name: record.full_name,
        username,
        account_type: accountType,
      },
    }, 201);

  } catch (error) {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (url && serviceKey) {
      const cleanup = createClient(url, serviceKey, {
        auth: { persistSession: false },
      });

      if (linkedRecordId && accountType) {
        const table =
          accountType === "student" ? "students" : "teachers";

        await cleanup
          .from(table)
          .update({ profile_id: null })
          .eq("id", linkedRecordId);
      }

      if (createdProfileId) {
        await cleanup
          .from("profiles")
          .delete()
          .eq("id", createdProfileId);
      }

      if (createdAuthId) {
        await cleanup.auth.admin.deleteUser(createdAuthId);
      }
    }

    console.error("Account creation error:", error);

    return respond({
      error: error instanceof Error
        ? error.message
        : "Unexpected server error.",
    }, 500);
  }
});
