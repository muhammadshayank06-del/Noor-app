
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGIN = "https://noor-app-rho.vercel.app";

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const WINDOW_SECONDS = 15 * 60;
const IP_LIMIT = 300;
const USER_IP_LIMIT = 5;

async function createHmacTag(
  key: CryptoKey,
  value: string
): Promise<string> {
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value)
  );

  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req: Request) => {
  const respond = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  const requestOrigin = req.headers.get("origin");

  if (requestOrigin && requestOrigin !== ALLOWED_ORIGIN) {
    return respond({ error: "Origin not allowed." }, 403);
  }

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!url || !serviceKey || !anonKey) {
      return respond({
        error: "Server configuration is incomplete.",
      }, 500);
    }

    const body = await req.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return respond({
        error: "Invalid username or login code.",
      }, 400);
    }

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
      return respond({
        error: "Invalid username or login code.",
      }, 400);
    }

    const clientIp = req.headers
      .get("cf-connecting-ip")
      ?.trim();

    if (
      !clientIp ||
      clientIp.length > 64 ||
      !/^[0-9a-fA-F:.]+$/.test(clientIp)
    ) {
      return respond({
        error: "Unable to verify the network address. Please try again.",
      }, 503);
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

    const hmacKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(serviceKey),
      {
        name: "HMAC",
        hash: "SHA-256",
      },
      false,
      ["sign"]
    );

    const ipTag = await createHmacTag(hmacKey, clientIp);

    const userIpTag = await createHmacTag(
      hmacKey,
      `${username}:${clientIp}`
    );

    const ipBucket = `zamora:login:ip:${ipTag}`;
    const userIpBucket = `zamora:login:user-ip:${userIpTag}`;

    // First: limit total attempts from this IP.
    const { data: ipLimitData, error: ipLimitError } =
      await adminClient.rpc("check_login_rate_limit", {
        p_bucket_key: ipBucket,
        p_max_attempts: IP_LIMIT,
        p_window_seconds: WINDOW_SECONDS,
      });

    if (ipLimitError || !ipLimitData?.[0]) {
      throw new Error("IP rate-limit check failed.");
    }

    if (ipLimitData[0].allowed !== true) {
      return respond({
        error: "Too many login attempts. Please try again later.",
      }, 429);
    }

    // Second: limit attempts for this username from this IP.
    const { data: userLimitData, error: userLimitError } =
      await adminClient.rpc("check_login_rate_limit", {
        p_bucket_key: userIpBucket,
        p_max_attempts: USER_IP_LIMIT,
        p_window_seconds: WINDOW_SECONDS,
      });

    if (userLimitError || !userLimitData?.[0]) {
      throw new Error("Account rate-limit check failed.");
    }

    if (userLimitData[0].allowed !== true) {
      return respond({
        error: "Too many login attempts. Please try again later.",
      }, 429);
    }

    // Find the login credential.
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
      return respond({
        error: "Invalid username or login code.",
      }, 401);
    }

    // Verify the personal login code.
    const { data: validCode, error: verifyError } =
      await adminClient.rpc("verify_login_code", {
        p_code: code,
        p_code_hash: credential.code_hash,
      });

    if (verifyError) {
      throw new Error("Unable to verify login code.");
    }

    if (validCode !== true) {
      return respond({
        error: "Invalid username or login code.",
      }, 401);
    }

    // Confirm the profile and role.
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

    // Create a real Supabase Auth session.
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

    // Clear this account/IP counter after successful login.
    const { error: clearError } = await adminClient.rpc(
      "clear_login_rate_limit",
      {
        p_bucket_key: userIpBucket,
      }
    );

    if (clearError) {
      throw new Error("Unable to reset login protection.");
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
