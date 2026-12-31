import { NextResponse, type NextRequest } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "../../../lib/supabase/server";

type CreateTeacherBody = {
  employee_no?: string;
  full_name?: string;
  username?: string;
  password?: string;
  email?: string | null;
  phone?: string | null;
  gender?: string | null;
  designation?: string | null;
  qualification?: string | null;
  address?: string | null;
  joining_date?: string | null;
  salary?: number | string | null;
  status?: string | null;
  photo_url?: string | null;
  institution_id?: string | null;
};

type UpdateTeacherBody = CreateTeacherBody & {
  id?: string;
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

// "_" is a wildcard in ilike, so escape it
function escapeLike(value: string): string {
  return value.replace(/_/g, "\\_");
}

// Teacher password, readable by their institution admin and the owner
async function savePortalPassword(
  client: SupabaseClient,
  userId: string,
  institutionId: string,
  password: string
) {
  const { error } = await client.from("portal_passwords").upsert({
    user_id: userId,
    institution_id: institutionId,
    password,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("Failed to save teacher password:", error.message);
  }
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

async function authorizeAdmin() {
  const supabaseServer = await createServerSupabase();

  const {
    data: { user: caller },
    error: authError,
  } = await supabaseServer.auth.getUser();

  if (authError || !caller) {
    return {
      errorResponse: NextResponse.json(
        { error: "Please sign in again." },
        { status: 401 }
      ),
    };
  }

  const { data: callerProfile, error: profileCheckError } =
    await supabaseServer
      .from("profiles")
      .select("role, institution_id")
      .eq("id", caller.id)
      .maybeSingle();

  if (profileCheckError || !callerProfile) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unable to verify admin profile." },
        { status: 403 }
      ),
    };
  }

  const role = String(callerProfile.role ?? "").toLowerCase();

  if (!ADMIN_ROLES.has(role)) {
    return {
      errorResponse: NextResponse.json(
        { error: "Admin privileges are required." },
        { status: 403 }
      ),
    };
  }

  const adminClient = getServiceRoleClient();

  if (!adminClient) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Server configuration is missing. Check SUPABASE_SERVICE_ROLE_KEY in Vercel.",
        },
        { status: 500 }
      ),
    };
  }

  return {
    role,
    callerInstitutionId: callerProfile.institution_id
      ? String(callerProfile.institution_id)
      : null,
    adminClient,
  };
}

export async function POST(request: NextRequest) {
  let adminClient: ReturnType<typeof getServiceRoleClient> = null;
  let newUserId: string | null = null;

  try {
    const auth = await authorizeAdmin();
    if ("errorResponse" in auth) return auth.errorResponse;

    adminClient = auth.adminClient;
    const { role, callerInstitutionId } = auth;

    let body: CreateTeacherBody;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request data." },
        { status: 400 }
      );
    }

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
    const password = typeof body.password === "string" ? body.password : "";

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
        .ilike("username", escapeLike(username))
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

    const internalEmail = `${username}@zamora-login.example.com`;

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
        photo_url: normalizeString(body.photo_url),
        institution_id: institutionId,
      })
      .select("*")
      .single();

    if (teacherError) {
      throw new Error(`Teacher record creation failed: ${teacherError.message}`);
    }

    await savePortalPassword(adminClient, newUserId, institutionId, password);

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

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorizeAdmin();
    if ("errorResponse" in auth) return auth.errorResponse;

    const { role, callerInstitutionId, adminClient } = auth;

    let body: UpdateTeacherBody;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request data." },
        { status: 400 }
      );
    }

    const teacherId = normalizeString(body.id);
    if (!teacherId) {
      return NextResponse.json(
        { error: "Teacher ID is required." },
        { status: 400 }
      );
    }

    const requestedInstitutionId = normalizeString(body.institution_id);
    const institutionId =
      role === "admin" ? callerInstitutionId : requestedInstitutionId;

    if (!institutionId) {
      return NextResponse.json(
        { error: "Institution context is missing." },
        { status: 400 }
      );
    }

    const { data: existingTeacher, error: findError } = await adminClient
      .from("teachers")
      .select("id, profile_id, institution_id")
      .eq("id", teacherId)
      .eq("institution_id", institutionId)
      .maybeSingle();

    if (findError) {
      return NextResponse.json({ error: findError.message }, { status: 500 });
    }

    if (!existingTeacher) {
      return NextResponse.json(
        { error: "Teacher not found in this institution." },
        { status: 404 }
      );
    }

    const employeeNo = normalizeString(body.employee_no);
    const fullName = normalizeString(body.full_name);

    if (!employeeNo || !fullName) {
      return NextResponse.json(
        { error: "Employee number and full name are required." },
        { status: 400 }
      );
    }

    const { data: duplicateTeacher, error: dupError } = await adminClient
      .from("teachers")
      .select("id")
      .eq("employee_no", employeeNo)
      .eq("institution_id", institutionId)
      .neq("id", teacherId)
      .maybeSingle();

    if (dupError) {
      return NextResponse.json({ error: dupError.message }, { status: 500 });
    }

    if (duplicateTeacher) {
      return NextResponse.json(
        { error: "Another teacher already uses this employee number." },
        { status: 409 }
      );
    }

    // Only trust the account linked in the database, never one sent by the browser
    const profileId = existingTeacher.profile_id
      ? String(existingTeacher.profile_id)
      : null;

    if (profileId) {
      const { data: target } = await adminClient
        .from("profiles")
        .select("role, institution_id")
        .eq("id", profileId)
        .maybeSingle();

      if (
        !target ||
        target.role !== "teacher" ||
        String(target.institution_id) !== institutionId
      ) {
        return NextResponse.json(
          { error: "This teacher is linked to an account you cannot change." },
          { status: 403 }
        );
      }
    }

    const newUsername = normalizeString(body.username)?.toLowerCase() ?? null;
    const newPassword = typeof body.password === "string" ? body.password : "";

    if (newUsername && !/^[a-z0-9._-]{3,30}$/.test(newUsername)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3–30 characters and contain only letters, numbers, dots, underscores, or hyphens.",
        },
        { status: 400 }
      );
    }

    if (newPassword && newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must contain at least 8 characters." },
        { status: 400 }
      );
    }

    // Update teacher record (including optional photo_url)
    const updatePayload: Record<string, unknown> = {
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
    };

    if ("photo_url" in body) {
      updatePayload.photo_url = normalizeString(body.photo_url);
    }

    const { data: updatedTeacher, error: updateError } = await adminClient
      .from("teachers")
      .update(updatePayload)
      .eq("id", teacherId)
      .eq("institution_id", institutionId)
      .select("*")
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // Optionally update linked auth & profile records
    if (profileId) {
      const profileUpdate: Record<string, unknown> = {
        full_name: fullName,
      };

      if (newUsername) {
        const { data: takenUsername, error: checkError } = await adminClient
          .from("user_login_accounts")
          .select("id, user_id")
          .ilike("username", escapeLike(newUsername))
          .neq("user_id", profileId)
          .maybeSingle();

        if (checkError) {
          return NextResponse.json(
            { error: `Username check failed: ${checkError.message}` },
            { status: 500 }
          );
        }

        if (takenUsername) {
          return NextResponse.json(
            { error: "This username is already taken." },
            { status: 409 }
          );
        }

        const internalEmail = `${newUsername}@zamora-login.example.com`;
        profileUpdate.email = internalEmail;

        const { error: loginUpdateError } = await adminClient
          .from("user_login_accounts")
          .update({ username: newUsername })
          .eq("user_id", profileId);

        if (loginUpdateError) {
          return NextResponse.json(
            { error: `Username update failed: ${loginUpdateError.message}` },
            { status: 500 }
          );
        }

        const authUpdates: {
          email?: string;
          email_confirm?: boolean;
          password?: string;
          user_metadata?: Record<string, unknown>;
        } = {
          email: internalEmail,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            username: newUsername,
            role: "teacher",
            institution_id: institutionId,
          },
        };

        if (newPassword) {
          authUpdates.password = newPassword;
        }

        const { error: authUpdateError } =
          await adminClient.auth.admin.updateUserById(profileId, authUpdates);

        if (authUpdateError) {
          return NextResponse.json(
            { error: `Auth update failed: ${authUpdateError.message}` },
            { status: 500 }
          );
        }
      } else if (newPassword) {
        const { error: pwUpdateError } =
          await adminClient.auth.admin.updateUserById(profileId, {
            password: newPassword,
          });

        if (pwUpdateError) {
          return NextResponse.json(
            { error: `Password update failed: ${pwUpdateError.message}` },
            { status: 500 }
          );
        }
      }

      if (newPassword) {
        await savePortalPassword(
          adminClient,
          profileId,
          institutionId,
          newPassword
        );
      }

      await adminClient
        .from("profiles")
        .update(profileUpdate)
        .eq("id", profileId);
    }

    return NextResponse.json(
      {
        message: "Teacher updated successfully.",
        teacher: updatedTeacher,
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
