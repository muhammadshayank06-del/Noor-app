import { NextResponse } from "next/server";
import { createClient as createUserClient } from "../../../lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  let authUserId: string | null = null;
  let profileCreated = false;

  try {
    // Verify the currently logged-in user.
    const userClient = await createUserClient();

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to create a teacher." },
        { status: 401 }
      );
    }

    // Check the logged-in user's profile and institution.
    const { data: adminProfile, error: profileError } =
      await userClient
        .from("profiles")
        .select("role, institution_id")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError || !adminProfile) {
      return NextResponse.json(
        { error: "Your admin profile could not be verified." },
        { status: 403 }
      );
    }

    if (!["admin", "platform_owner"].includes(adminProfile.role)) {
      return NextResponse.json(
        { error: "You are not authorized to create teacher accounts." },
        { status: 403 }
      );
    }

    if (!adminProfile.institution_id) {
      return NextResponse.json(
        { error: "Your admin account is not linked to an institution." },
        { status: 400 }
      );
    }

    // Check the server-only service role key.
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
      );
    }

    // Create a privileged Supabase client on the server only.
    const supabaseAdmin = createSupabaseClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const body = await request.json();

    const employee_no = String(body.employee_no || "").trim();
    const full_name = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = String(body.phone || "").trim();
    const designation = String(body.designation || "").trim();
    const gender = String(body.gender || "").trim();
    const address = String(body.address || "").trim();
    const qualification = String(body.qualification || "").trim();
    const joining_date = body.joining_date || null;
    const status = body.status || "active";

    const salary =
      body.salary === "" || body.salary === null || body.salary === undefined
        ? null
        : Number(body.salary);

    // Validate required information.
    if (!employee_no || !full_name || !email || !password) {
      return NextResponse.json(
        {
          error:
            "Employee number, full name, email and login password are required.",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "The login password must contain at least 8 characters." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (salary !== null && (!Number.isFinite(salary) || salary < 0)) {
      return NextResponse.json(
        { error: "Please enter a valid salary." },
        { status: 400 }
      );
    }

    // Prevent duplicate employee numbers in this institution.
    const { data: existingTeacher, error: duplicateError } =
      await supabaseAdmin
        .from("teachers")
        .select("id")
        .eq("employee_no", employee_no)
        .eq("institution_id", adminProfile.institution_id)
        .maybeSingle();

    if (duplicateError) {
      return NextResponse.json(
        { error: "Could not check the employee number." },
        { status: 500 }
      );
    }

    if (existingTeacher) {
      return NextResponse.json(
        { error: "This employee number is already in use." },
        { status: 409 }
      );
    }

    // Create the teacher's Supabase Auth login.
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name,
        },
      });

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: authError?.message || "Could not create the login account." },
        { status: 400 }
      );
    }

    authUserId = authData.user.id;

    // Create the teacher's profile with the teacher role.
    const { error: newProfileError } = await supabaseAdmin
      .from("profiles")
      .insert({
        id: authUserId,
        full_name,
        email,
        role: "teacher",
        phone: phone || null,
        institution_id: adminProfile.institution_id,
        created_at: new Date().toISOString(),
      });

    if (newProfileError) {
      await supabaseAdmin.auth.admin.deleteUser(authUserId);
      authUserId = null;

      return NextResponse.json(
        { error: "Login was created, but the teacher profile could not be saved: " + newProfileError.message },
        { status: 500 }
      );
    }

    profileCreated = true;

    // Create the teacher's staff record and link it to the login.
    const { data: teacher, error: teacherError } =
      await supabaseAdmin
        .from("teachers")
        .insert({
          profile_id: authUserId,
          employee_no,
          full_name,
          designation: designation || null,
          gender: gender || null,
          phone: phone || null,
          email,
          address: address || null,
          qualification: qualification || null,
          joining_date,
          salary,
          status,
          institution_id: adminProfile.institution_id,
        })
        .select("*")
        .single();

    if (teacherError) {
      // Roll back the profile and login if the staff record fails.
      await supabaseAdmin
        .from("profiles")
        .delete()
        .eq("id", authUserId);

      profileCreated = false;

      await supabaseAdmin.auth.admin.deleteUser(authUserId);
      authUserId = null;

      return NextResponse.json(
        { error: "The teacher record could not be saved: " + teacherError.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message: "Teacher and login account created successfully.",
        teacher,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Teacher creation error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred while creating the teacher." },
      { status: 500 }
    );
  }
}
