useEffect(() => {
  const q = searchQuery.trim(); // match your search input state variable name
  if (!q || !activeInstitutionId || !supabase) {
    setMatchingStudents([]);
    setMatchingTeachers([]);
    return;
  }

  let isCancelled = false;

  const timer = setTimeout(async () => {
    try {
      // 1. Keep student search as-is, and run a schema-safe teacher lookup in parallel
      const [studentRes, teachersRes, teacherProfilesRes] = await Promise.all([
        supabase
          .from("students")
          .select("*")
          .eq("institution_id", activeInstitutionId)
          .or(
            `full_name.ilike.%${q}%,father_name.ilike.%${q}%,admission_no.ilike.%${q}%,roll_no.ilike.%${q}%,username.ilike.%${q}%,phone.ilike.%${q}%`
          )
          .limit(8),

        // Fetch teachers without fragile .or() column assumptions
        supabase
          .from("teachers")
          .select("*")
          .eq("institution_id", activeInstitutionId)
          .limit(200),

        // Also check profiles table in case teacher names/usernames live on profiles
        supabase
          .from("profiles")
          .select("*")
          .eq("institution_id", activeInstitutionId)
          .in("role", ["teacher", "Teacher", "staff", "Staff"])
          .limit(200),
      ]);

      if (isCancelled) return;

      setMatchingStudents((studentRes.data as MasterStudentProfile[]) || []);

      // 2. Merge & filter teachers safely in memory across all possible fields
      const term = q.toLowerCase();
      const profileMap = new Map<string, Record<string, unknown>>();
      (teacherProfilesRes.data || []).forEach((p: Record<string, unknown>) => {
        if (p.id) profileMap.set(String(p.id), p);
      });

      const rawTeachers = (teachersRes.data || []) as Array<Record<string, unknown>>;

      // Fallback: if teachers table is empty, use teacher rows from profiles directly
      const combinedSource =
        rawTeachers.length > 0
          ? rawTeachers.map((t) => {
              const linked = t.profile_id
                ? profileMap.get(String(t.profile_id))
                : undefined;
              return {
                ...linked,
                ...t,
                id: String(t.id),
                full_name: String(
                  t.full_name ||
                    t.name ||
                    linked?.full_name ||
                    linked?.name ||
                    "Teacher"
                ),
                father_name: (t.father_name || linked?.father_name || null) as string | null,
                employee_id: (t.employee_id || t.staff_id || null) as string | null,
                designation: (t.designation || t.role_title || null) as string | null,
                subject: (t.subject || t.department || null) as string | null,
                monthly_salary: Number(t.monthly_salary ?? t.salary ?? 0),
                phone: (t.phone || linked?.phone || null) as string | null,
                username: (t.username || linked?.username || null) as string | null,
              } as MasterTeacherProfile;
            })
          : ((teacherProfilesRes.data || []) as Array<Record<string, unknown>>).map(
              (p) =>
                ({
                  id: String(p.id),
                  profile_id: String(p.id),
                  full_name: String(p.full_name || p.name || "Teacher"),
                  father_name: (p.father_name || null) as string | null,
                  designation: (p.designation || "Faculty") as string | null,
                  subject: (p.subject || null) as string | null,
                  monthly_salary: Number(p.monthly_salary ?? p.salary ?? 0),
                  phone: (p.phone || null) as string | null,
                  username: (p.username || null) as string | null,
                } as MasterTeacherProfile)
            );

      const filteredTeachers = combinedSource
        .filter((t) => {
          const searchableText = [
            t.full_name,
            t.father_name,
            t.employee_id,
            t.designation,
            t.subject,
            t.username,
            t.phone,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          return searchableText.includes(term);
        })
        .slice(0, 8);

      setMatchingTeachers(filteredTeachers);
    } catch (err) {
      console.error("Search error:", err);
    }
  }, 200);

  return () => {
    isCancelled = true;
    clearTimeout(timer);
  };
}, [searchQuery, activeInstitutionId]);
