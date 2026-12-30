import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "../../../lib/supabase/server";

export const dynamic = "force-dynamic";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

type AccountType = "admin" | "teacher" | "student";

type PersonRecord = {
  id: string;
  full_name: string | null;
  profile_id: string | null;
  institution_id: string | null;
  class_id?: string | null;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function authorize() {
  const serverSupabase = await createServerSupabase();

  const {
    data: { user },
    error: authError,
  } = await serverSupabase.auth.getUser();

  if (authError || !user) {
    return {
      error: NextResponse.json(
        { error: "Please log in first." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("id, role, institution_id")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !["admin", "platform_owner"].includes(profile.role)
  ) {
    return {
      error: NextResponse.json(
        { error: "You are not authorized to manage login accounts." },
        { status: 403 }
      ),
    };
  }

  return { user, profile };
}

// Readable copy of an Institution Admin password, visible to the Platform Owner only
async function saveAdminPassword(institutionId: string, password: string) {
  const { error } = await adminClient
    .from("institution_admin_passwords")
    .upsert({
      institution_id: institutionId,
      password,
      updated_at: new Date().toISOString(),
    });

  if (error) {
    console.error("Failed to save admin password for owner:", error.message);
  }
}

// Teacher / student password, readable by their institution admin and the owner
async function savePortalPassword(
  userId: string,
  institutionId: string | null,
  password: string
) {
  if (!institutionId) return;
  const { error } = await adminClient.from("portal_passwords").upsert({
    user_id: userId,
    institution_id: institutionId,
    password,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("Failed to save portal password:", error.message);
  }
}

function validAccountType(value: unknown): value is AccountType {
  return value === "admin" || value === "teacher" || value === "student";
}

export async function GET(request: NextRequest) {
  try {
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Login Accounts service is not configured." },
        { status: 500 }
      );
    }

    const auth = await authorize();

    if ("error" in auth) return auth.error;

    const type = request.nextUrl.searchParams.get("type");
    const requestedInstitutionId =
      request.nextUrl.searchParams.get("institution_id");

    if (type !== "teacher" && type !== "student") {
      return NextResponse.json(
        { error: "Invalid account type." },
        { status: 400 }
      );
    }

    const targetInstitutionId =
      auth.profile.role === "admin"
        ? auth.profile.institution_id
        : requestedInstitutionId || null;

    if (auth.profile.role === "admin" && !targetInstitutionId) {
      return NextResponse.json({ people: [] });
    }

    let query = adminClient
      .from(type === "teacher" ? "teachers" : "students")
      .select("id, full_name, profile_id, institution_id")
      .order("full_name");

    if (targetInstitutionId) {
      query = query.eq("institution_id", targetInstitutionId);
    }

    const { data: records, error: recordsError } = await query;

    if (recordsError) {
      return NextResponse.json(
        { error: recordsError.message },
        { status: 500 }
      );
    }

    const filteredRecords = records || [];

    const profileIds = filteredRecords
      .map((record) => record.profile_id)
      .filter((id): id is string => Boolean(id));

    let accounts: {
      user_id: string;
      username: string;
      role: string;
      login_password: string | null;
    }[] = [];

    if (profileIds.length > 0) {
      const { data, error } = await adminClient
        .from("user_login_accounts")
        .select("user_id, username, role")
        .in("user_id", profileIds)
        .eq("role", type);

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      const { data: saved, error: savedError } = await adminClient
        .from("portal_passwords")
        .select("user_id, password")
        .in("user_id", profileIds);

      if (savedError) {
        return NextResponse.json(
          { error: savedError.message },
          { status: 500 }
        );
      }

      const passwords = new Map(
        (saved || []).map((row) => [row.user_id, row.password])
      );

      accounts = (data || []).map((item) => ({
        ...item,
        login_password: passwords.get(item.user_id) || null,
      }));
    }

    const people = filteredRecords.map((record) => {
      const account = accounts.find(
        (item) => item.user_id === record.profile_id
      );

      return {
        ...record,
        has_login: Boolean(account),
        username: account?.username || null,
        login_password: account?.login_password || null,
      };
    });

    return NextResponse.json({ people });
  } catch {
    return NextResponse.json(
      { error: "Unable to load login accounts." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let createdUserId: string | null = null;
  let createdProfile = false;
  let createdAccount = false;
  let linkedRecord = false;

  let table: "teachers" | "students" | null = null;
  let recordId = "";
  let originalProfileId: string | null = null;

  try {
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Login Accounts service is not configured." },
        { status: 500 }
      );
    }

    const auth = await authorize();

    if ("error" in auth) return auth.error;

    const body = await request.json();

    recordId = typeof body.record_id === "string" ? body.record_id : "";

    const rawInstitutionRef =
      typeof body.institution_id === "string" && body.institution_id.trim()
        ? body.institution_id.trim()
        : typeof body.institutionId === "string" && body.institutionId.trim()
        ? body.institutionId.trim()
        : typeof body.institution_code === "string" &&
          body.institution_code.trim()
        ? body.institution_code.trim()
        : typeof body.code === "string" && body.code.trim()
        ? body.code.trim()
        : "";

    const fullNameInput =
      typeof body.full_name === "string" ? body.full_name.trim() : "";

    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";

    const password = typeof body.password === "string" ? body.password : "";

    const accountType = body.account_type;

    if (!validAccountType(accountType)) {
      return NextResponse.json(
        { error: "Invalid account type." },
        { status: 400 }
      );
    }

    if (!username || !password) {
      return NextResponse.json(
        { error: "Please provide username and password." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–30 characters and use only letters, numbers, dots, underscores or hyphens.",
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

    // --- BRANCH A: PLATFORM OWNER PROVISIONING AN INSTITUTION ADMIN ---
    if (accountType === "admin") {
      if (auth.profile.role !== "platform_owner") {
        return NextResponse.json(
          {
            error:
              "Only the Platform Owner can create Institution Admin accounts.",
          },
          { status: 403 }
        );
      }

      if (!rawInstitutionRef) {
        return NextResponse.json(
          {
            error:
              "Institution ID or code is required to create an Institution Admin.",
          },
          { status: 400 }
        );
      }

      let inst: { id: string; name: string } | null = null;
      let instErr: { message: string } | null = null;

      if (UUID_REGEX.test(rawInstitutionRef)) {
        const res = await adminClient
          .from("institutions")
          .select("id, name")
          .eq("id", rawInstitutionRef)
          .maybeSingle();
        inst = res.data;
        instErr = res.error;
      } else {
        const res = await adminClient
          .from("institutions")
          .select("id, name")
          .or(
            `code.ilike.${rawInstitutionRef},institution_code.ilike.${rawInstitutionRef}`
          )
          .limit(1)
          .maybeSingle();
        inst = res.data;
        instErr = res.error;
      }

      if (instErr) {
        return NextResponse.json(
          { error: `Institution lookup failed: ${instErr.message}` },
          { status: 500 }
        );
      }

      if (!inst) {
        return NextResponse.json(
          {
            error: `Target institution (${rawInstitutionRef}) was not found in the database.`,
          },
          { status: 404 }
        );
      }

      const { data: duplicateUsername, error: duplicateError } =
        await adminClient
          .from("user_login_accounts")
          .select("id")
          .ilike("username", username)
          .maybeSingle();

      if (duplicateError) {
        return NextResponse.json(
          { error: duplicateError.message },
          { status: 500 }
        );
      }

      if (duplicateUsername) {
        return NextResponse.json(
          { error: "This admin username is already in use." },
          { status: 409 }
        );
      }

      const internalEmail = `${username}@zamora-login.example.com`;
      const adminDisplayName = fullNameInput || `${inst.name} Admin`;

      const { data: userData, error: userError } =
        await adminClient.auth.admin.createUser({
          email: internalEmail,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: adminDisplayName,
            username,
            role: "admin",
            institution_id: inst.id,
          },
        });

      if (userError || !userData.user) {
        return NextResponse.json(
          {
            error:
              userError?.message ||
              "Unable to create Institution Admin account.",
          },
          { status: 400 }
        );
      }

      createdUserId = userData.user.id;

      const { error: profileError } = await adminClient
        .from("profiles")
        .upsert(
          {
            id: createdUserId,
            email: internalEmail,
            full_name: adminDisplayName,
            role: "admin",
            institution_id: inst.id,
          },
          { onConflict: "id" }
        );

      if (profileError) {
        throw new Error(profileError.message);
      }

      createdProfile = true;

      const { error: accountError } = await adminClient
        .from("user_login_accounts")
        .insert({
          user_id: createdUserId,
          username,
          role: "admin",
          institution_id: inst.id,
        });

      if (accountError) {
        throw new Error(accountError.message);
      }

      createdAccount = true;

      await saveAdminPassword(inst.id, password);

      // Sync admin username & password to institutions table for Owner Dashboard
      const { error: instSyncError } = await adminClient
        .from("institutions")
        .update({
          admin_username: username,
        })
        .eq("id", inst.id);

      if (instSyncError) {
        console.error(
          "Failed to sync admin credentials to institutions:",
          instSyncError.message
        );
      }

      return NextResponse.json({
        success: true,
        message: "Institution Admin account created successfully.",
        username,
        user_id: createdUserId,
        institution_id: inst.id,
      });
    }

    // --- BRANCH B: ADMIN / PLATFORM OWNER CREATING TEACHER OR STUDENT LOGIN ---
    if (!recordId) {
      return NextResponse.json(
        { error: "Please provide the required account details." },
        { status: 400 }
      );
    }

    table = accountType === "teacher" ? "teachers" : "students";

    let person: PersonRecord | null = null;
    let personError: { message: string } | null = null;

    if (accountType === "student") {
      const result = await adminClient
        .from("students")
        .select("*")
        .eq("id", recordId)
        .maybeSingle();

      personError = result.error;
      person = result.data as unknown as PersonRecord | null;
    } else {
      const result = await adminClient
        .from("teachers")
        .select("id, full_name, profile_id, institution_id")
        .eq("id", recordId)
        .maybeSingle();

      personError = result.error;
      person = result.data as PersonRecord | null;
    }

    if (personError || !person) {
      return NextResponse.json(
        { error: "Teacher or student record was not found." },
        { status: 404 }
      );
    }

    if (
      auth.profile.role === "admin" &&
      auth.profile.institution_id &&
      person.institution_id !== auth.profile.institution_id
    ) {
      return NextResponse.json(
        { error: "You cannot manage this institution's account." },
        { status: 403 }
      );
    }

    if (accountType === "student") {
      if (!person.class_id) {
        return NextResponse.json(
          {
            error:
              "A class must be assigned before creating a student login.",
          },
          { status: 400 }
        );
      }

      const { data: studentClass, error: classError } = await adminClient
        .from("classes")
        .select("id, institution_id")
        .eq("id", person.class_id)
        .maybeSingle();

      if (classError || !studentClass || !studentClass.institution_id) {
        return NextResponse.json(
          {
            error: "The selected class has no valid institution.",
          },
          { status: 400 }
        );
      }

      if (person.institution_id !== studentClass.institution_id) {
        return NextResponse.json(
          {
            error: "Student and class must belong to the same institution.",
          },
          { status: 409 }
        );
      }

      if (
        auth.profile.role === "admin" &&
        auth.profile.institution_id &&
        studentClass.institution_id !== auth.profile.institution_id
      ) {
        return NextResponse.json(
          {
            error: "You cannot create accounts for another institution.",
          },
          { status: 403 }
        );
      }
    }

    originalProfileId = person.profile_id || null;

    if (originalProfileId) {
      const { data: existingAccount } = await adminClient
        .from("user_login_accounts")
        .select("id")
        .eq("user_id", originalProfileId)
        .maybeSingle();

      if (existingAccount) {
        return NextResponse.json(
          { error: "This person already has a login account." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          error:
            "This record is already linked to a profile but has no login account. It needs account recovery before new credentials can be assigned.",
        },
        { status: 409 }
      );
    }

    const { data: duplicateUsername, error: duplicateError } =
      await adminClient
        .from("user_login_accounts")
        .select("id")
        .ilike("username", username)
        .maybeSingle();

    if (duplicateError) {
      return NextResponse.json(
        { error: duplicateError.message },
        { status: 500 }
      );
    }

    if (duplicateUsername) {
      return NextResponse.json(
        { error: "This username is already in use." },
        { status: 409 }
      );
    }

    const internalEmail = `${username}@zamora-login.example.com`;

    const { data: userData, error: userError } =
      await adminClient.auth.admin.createUser({
        email: internalEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: person.full_name,
          username,
          role: accountType,
          institution_id: person.institution_id,
        },
      });

    if (userError || !userData.user) {
      return NextResponse.json(
        {
          error: userError?.message || "Unable to create login account.",
        },
        { status: 400 }
      );
    }

    createdUserId = userData.user.id;

    const profileData: {
      id: string;
      email: string;
      full_name: string;
      role: AccountType;
      institution_id?: string;
    } = {
      id: createdUserId,
      email: internalEmail,
      full_name: person.full_name || "",
      role: accountType,
    };

    if (person.institution_id) {
      profileData.institution_id = person.institution_id;
    }

    const { error: profileError } = await adminClient
      .from("profiles")
      .upsert(profileData, { onConflict: "id" });

    if (profileError) {
      throw new Error(profileError.message);
    }

    createdProfile = true;

    const { error: accountError } = await adminClient
      .from("user_login_accounts")
      .insert({
        user_id: createdUserId,
        username,
        role: accountType,
        institution_id: person.institution_id || null,
      });

    if (accountError) {
      throw new Error(accountError.message);
    }

    createdAccount = true;

    const { error: linkError } = await adminClient
      .from(table)
      .update({ profile_id: createdUserId })
      .eq("id", recordId)
      .is("profile_id", null);

    if (linkError) {
      throw new Error(linkError.message);
    }

    linkedRecord = true;

    await savePortalPassword(createdUserId, person.institution_id, password);

    return NextResponse.json({
      success: true,
      message: "Login account created successfully.",
      username,
      user_id: createdUserId,
    });
  } catch (error) {
    if (createdUserId) {
      if (linkedRecord && table) {
        await adminClient
          .from(table)
          .update({ profile_id: originalProfileId })
          .eq("id", recordId);
      }

      if (createdAccount) {
        await adminClient
          .from("user_login_accounts")
          .delete()
          .eq("user_id", createdUserId);
      }

      if (createdProfile) {
        await adminClient
          .from("profiles")
          .delete()
          .eq("id", createdUserId);
      }

      await adminClient.auth.admin.deleteUser(createdUserId);
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create login account.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Login Accounts service is not configured." },
        { status: 500 }
      );
    }

    const auth = await authorize();

    if ("error" in auth) return auth.error;

    const body = await request.json();

    const targetUserId =
      typeof body.user_id === "string" ? body.user_id.trim() : "";

    const newPassword =
      typeof body.password === "string" ? body.password : "";

    const newUsername =
      typeof body.username === "string" && body.username.trim()
        ? body.username.trim().toLowerCase()
        : null;

    if (!targetUserId || !UUID_REGEX.test(targetUserId)) {
      return NextResponse.json(
        { error: "Valid user_id is required." },
        { status: 400 }
      );
    }

    if (!newPassword && !newUsername) {
      return NextResponse.json(
        { error: "Provide a new password or username to update." },
        { status: 400 }
      );
    }

    if (newPassword && newPassword.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    if (newUsername && !/^[a-z0-9._-]{3,30}$/.test(newUsername)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–30 characters and use only letters, numbers, dots, underscores or hyphens.",
        },
        { status: 400 }
      );
    }

    const { data: targetProfile, error: targetProfileErr } = await adminClient
      .from("profiles")
      .select("id, role, institution_id, email")
      .eq("id", targetUserId)
      .maybeSingle();

    if (targetProfileErr || !targetProfile) {
      return NextResponse.json(
        { error: "Target user profile was not found." },
        { status: 404 }
      );
    }

    // Security check: Institution Admin can only manage teachers/students in their own institution
    if (auth.profile.role === "admin") {
      if (
        !["teacher", "student"].includes(targetProfile.role) ||
        targetProfile.institution_id !== auth.profile.institution_id
      ) {
        return NextResponse.json(
          { error: "You are not authorized to update this account." },
          { status: 403 }
        );
      }
    }

    // 1. Update Supabase Auth credentials
    const authUpdates: {
      password?: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    } = {};

    if (newPassword) {
      authUpdates.password = newPassword;
    }

    if (newUsername) {
      const nextEmail = `${newUsername}@zamora-login.example.com`;
      authUpdates.email = nextEmail;
      authUpdates.user_metadata = { username: newUsername };
    }

    const { error: authUpdateErr } =
      await adminClient.auth.admin.updateUserById(targetUserId, authUpdates);

    if (authUpdateErr) {
      return NextResponse.json(
        { error: authUpdateErr.message },
        { status: 400 }
      );
    }

    // 2. Keep the username in sync (passwords are never stored by the app)
    if (newUsername) {
      const { error: accountUpdateErr } = await adminClient
        .from("user_login_accounts")
        .update({ username: newUsername })
        .eq("user_id", targetUserId);

      if (accountUpdateErr) {
        return NextResponse.json(
          { error: accountUpdateErr.message },
          { status: 500 }
        );
      }
    }

    if (
      newPassword &&
      targetProfile.role === "admin" &&
      targetProfile.institution_id
    ) {
      await saveAdminPassword(targetProfile.institution_id, newPassword);
    }

    if (newPassword && ["teacher", "student"].includes(targetProfile.role)) {
      await savePortalPassword(
        targetUserId,
        targetProfile.institution_id,
        newPassword
      );
    }

    // 3. If username changed, keep profiles.email in sync
    if (newUsername) {
      await adminClient
        .from("profiles")
        .update({ email: `${newUsername}@zamora-login.example.com` })
        .eq("id", targetUserId);
    }

    // 4. Keep an Institution Admin's username in sync for the Owner Dashboard
    if (
      newUsername &&
      targetProfile.role === "admin" &&
      targetProfile.institution_id
    ) {
      const { error: instUpdateErr } = await adminClient
        .from("institutions")
        .update({ admin_username: newUsername })
        .eq("id", targetProfile.institution_id);

      if (instUpdateErr) {
        return NextResponse.json(
          {
            error: `Updated Auth, but failed to sync to Owner Dashboard: ${instUpdateErr.message}`,
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Account credentials updated and synced successfully.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to update login account.",
      },
      { status: 500 }
    );
  }
}
