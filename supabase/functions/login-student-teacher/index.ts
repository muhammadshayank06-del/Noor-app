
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

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!url || !serviceKey || !anonKey) {
      return respond({ error: "Server configuration is incomplete." }, 500);
    }

    const adminClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const authClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const body = await req.json();

    const username = String(body.username || "")
      .trim()
      .toLowerCase();

    const code = String(body.code || "");
    const accountType = String(body.account_type || "")
      .trim()
      .toLowerCase();

    if (
      !["student", "teacher"].includes(accountType) ||
      !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username) ||
      code.length < 6 ||
      code.length > 100
    ) {
      return respond({ error: "Invalid username or login code." }, 400);
    }

    const recordFailure = async () => {
      const { data, error } = await adminClient.rpc(
        "record_login_failure",
        { p_username: username }
      );

      if (error) {
        throw new Error("Unable to record login attempt.");
      }

      return data;
    };

    const { data: lockUntil, error: lockError } =
      await adminClient.rpc("get_login_lock_status", {
        p_username: username,
      });

    if (lockError) {
      throw new Error("Unable to check login protection.");
    }

    if (lockUntil && new Date(lockUntil).getTime() > Date.now()) {
      return respond({
        error: "Too many failed attempts. Try again after 15 minutes.",
      }, 429);
    }

    const { data: credential, error: credentialError } =
      await adminClient
        .from("login_credentials")
        .select(
          "profile_id, username, code_hash, account_type, auth_email"
        )
        .eq("username", username)
        .maybeSingle();

    if (credentialError) {
      throw new Error("Unable to verify login details.");
    }

    if (
      !credential ||
      credential.account_type !== accountType ||
      !credential.auth_email
    ) {
      const newLock = await recordFailure();

      if (newLock && new Date(newLock).getTime() > Date.now()) {
        return respond({
          error: "Too many failed attempts. Try again after 15 minutes.",
        }, 429);
      }

      return respond({ error: "Invalid username or login code." }, 401);
    }

    const { data: validCode, error: verifyError } =
      await adminClient.rpc("verify_login_code", {
        p_code: code,
        p_code_hash: credential.code_hash,
      });

    if (verifyError) {
      throw new Error("Unable to verify login code.");
    }

    if (validCode !== true) {
      const newLock = await recordFailure();

      if (newLock && new Date(newLock).getTime() > Date.now()) {
        return respond({
          error: "Too many failed attempts. Try again after 15 minutes.",
        }, 429);
      }

      return respond({ error: "Invalid username or login code." }, 401);
    }

    const { data: profile, error: profileError } =
      await adminClient
        .from("profiles")
        .select("id, role")
        .eq("id", credential.profile_id)
        .maybeSingle();

    if (
      profileError ||
      !profile ||
      profile.role !== accountType
    ) {
      return respond({
        error: "This login account is not available.",
      }, 403);
    }

    const { data: linkData, error: linkError } =
      await adminClient.auth.admin.generateLink({
        type: "magiclink",
        email: credential.auth_email,
      });

    const tokenHash = linkData?.properties?.hashed_token;

    if (linkError || !tokenHash) {
      throw new Error("Unable to create a secure login session.");
    }

    const { data: sessionData, error: sessionError } =
      await authClient.auth.verifyOtp({
        token_hash: tokenHash,
        type: "magiclink",
      });

    if (sessionError || !sessionData.session) {
      throw new Error("Unable to complete login.");
    }

    const { error: resetError } = await adminClient.rpc(
      "reset_login_attempts",
      { p_username: username }
    );

    if (resetError) {
      await authClient.auth.signOut();
      throw new Error("Unable to complete login securely.");
    }

    return respond({
      success: true,
      message: "Login successful.",
      session: sessionData.session,
      user: {
        id: profile.id,
        role: profile.role,
      },
    });

  } catch (error) {
    console.error("Student/teacher login error:", error);

    return respond({
      error: "Login could not be completed. Please try again.",
    }, 500);
  }
});
