"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRightLeft,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  KeyRound,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { supabase } from "../../../lib/supabase";
import ClassAwardList from "../../components/ClassAwardList";

type SchoolClass = {
  id: string;
  name: string;
  section: string | null;
  institution_id: string | null;
  default_monthly_fee?: number | null;
};

type InstitutionOption = {
  id: string;
  name: string;
  code: string | null;
  logo_url?: string | null;
};

type AuthContext = {
  role: "platform_owner" | "admin";
  institutionId: string | null;
};

type Student = {
  id: string;
  profile_id: string | null;
  admission_no: string;
  full_name: string | null;
  father_name: string | null;
  guardian_name: string | null;
  date_of_birth: string | null;
  admission_date: string | null;
  gender: string | null;
  class_id: string | null;
  department: string | null;
  institution_id: string | null;
  roll_no: string | null;
  phone: string | null;
  guardian_phone: string | null;
  email: string | null;
  username: string | null;
  portal_password: string | null;
  cnic_bform: string | null;
  blood_group: string | null;
  address: string | null;
  monthly_fee: number;
  status: string;
  photo_url?: string | null;
  created_at?: string | null;
};

type UnpaidFeeRow = {
  id: string;
  student_id: string;
  amount: number;
  billing_month: string | null;
  due_date: string | null;
  status: string;
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

const DEPARTMENTS = [
  "Pre-Medical",
  "Pre-Engineering",
  "Computer Science",
  "ICS",
  "Science",
  "Arts / Humanities",
  "Commerce",
  "General",
];

const CLASS_ORDER = [
  "Nursery",
  "Prep",
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
];

const PHOTO_BUCKET = "student-photos";

function getCurrentAcademicSession(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 7 = Aug
  return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

function getAcademicSessionOptions(): string[] {
  const baseYear = new Date().getFullYear();
  const options: string[] = [];
  for (let y = baseYear - 2; y <= baseYear + 2; y++) {
    options.push(`${y}-${y + 1}`);
  }
  return options;
}

function normalizeWhatsappPhone(raw?: string | null): string {
  if (!raw) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("03") && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith("3") && digits.length === 10) {
    digits = `92${digits}`;
  }
  return digits;
}

async function compressImageToWebp(
  file: File,
  maxSize = 480,
  quality = 0.82
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        if (width >= height) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not initialize image canvas."));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to compress image to WebP."));
          }
        },
        "image/webp",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read the selected image file."));
    };
    img.src = objectUrl;
  });
}

function getHdPhotoUrl(url: string): string {
  if (url.includes("-thumb.webp")) {
    return url.replace("-thumb.webp", "-hd.webp");
  }
  return url;
}

function getBillingMonthLabel(dateStr?: string | null): string {
  const base = dateStr ? new Date(dateStr) : new Date();
  const valid = Number.isNaN(base.getTime()) ? new Date() : base;
  return valid.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function getDefaultDueDateForMonth(dateStr?: string | null): string {
  const base = dateStr ? new Date(dateStr) : new Date();
  const valid = Number.isNaN(base.getTime()) ? new Date() : base;
  const yyyy = valid.getFullYear();
  const mm = String(valid.getMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}-10`;
}

function loadImageForCanvas(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src || !src.trim()) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src.trim();
  });
}

function drawWatermarkLogo(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
  maxDimension = 480,
  alpha = 0.16
) {
  if (!logoImg || !logoImg.width || !logoImg.height) return;
  const ratio = Math.min(maxDimension / logoImg.width, maxDimension / logoImg.height);
  const drawW = logoImg.width * ratio;
  const drawH = logoImg.height * ratio;
  const cx = x + (boxW - drawW) / 2;
  const cy = y + (boxH - drawH) / 2;

  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = alpha;
  ctx.drawImage(logoImg, cx, cy, drawW, drawH);
  ctx.restore();
}

function drawHeaderLogo(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  x: number,
  y: number,
  boxSize = 82
) {
  if (!logoImg || !logoImg.width || !logoImg.height) return;
  const ratio = Math.min(boxSize / logoImg.width, boxSize / logoImg.height);
  const drawW = logoImg.width * ratio;
  const drawH = logoImg.height * ratio;
  const offsetX = x + (boxSize - drawW) / 2;
  const offsetY = y + (boxSize - drawH) / 2;
  ctx.drawImage(logoImg, offsetX, offsetY, drawW, drawH);
}

/**
 * Fetches TRUE remaining balances for BOTH "unpaid" and "partial" fee records
 * using the `get_fee_balance` RPC so slips match the Fees page to the exact rupee.
 */
async function fetchUnpaidBalancesMap(
  institutionId: string,
  studentIds: string[],
  currentBillingMonth: string
) {
  const map = new Map<string, UnpaidFeeRow[]>();
  const client = supabase;
  if (!client || studentIds.length === 0) return map;

  const { data, error } = await client
    .from("fee_records")
    .select("id, student_id, amount, billing_month, due_date, status")
    .eq("institution_id", institutionId)
    .in("student_id", studentIds)
    .in("status", ["unpaid", "partial"]);

  if (error || !Array.isArray(data)) return map;

  const currMonth = currentBillingMonth.trim().toLowerCase();
  const candidates = (data as UnpaidFeeRow[]).filter((row) => {
    const rowMonth = (row.billing_month || "").trim().toLowerCase();
    return !(rowMonth && rowMonth === currMonth);
  });

  const CHUNK_SIZE = 40;
  for (let i = 0; i < candidates.length; i += CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + CHUNK_SIZE);
    const resolved = await Promise.all(
      chunk.map(async (row) => {
        try {
          const { data: rpcData, error: rpcErr } = await client.rpc(
            "get_fee_balance",
            { p_fee_record_id: row.id }
          );
          if (!rpcErr && rpcData) {
            const first = Array.isArray(rpcData) ? rpcData[0] : rpcData;
            if (first && typeof first === "object" && "balance" in first) {
              const realBal = Math.max(
                0,
                Number((first as { balance: unknown }).balance) || 0
              );
              return { ...row, amount: realBal };
            }
          }
        } catch {
          // fallback below
        }
        return { ...row, amount: Math.max(0, Number(row.amount) || 0) };
      })
    );

    for (const item of resolved) {
      if (item.amount <= 0) continue;
      const list = map.get(item.student_id) || [];
      list.push(item);
      map.set(item.student_id, list);
    }
  }

  return map;
}

async function removeStudentPhotos(
  rows: Array<{ admission_no: string | null; photo_url: string | null }>,
  institutionId: string
): Promise<boolean> {
  if (!supabase) return false;
  const bucket = supabase.storage.from(PHOTO_BUCKET);
  const paths = new Set<string>();
  let ok = true;

  for (const row of rows) {
    // Current photo (thumbnail + HD)
    const raw = row.photo_url?.split(`/${PHOTO_BUCKET}/`)[1]?.split("?")[0];
    if (raw) {
      const path = decodeURIComponent(raw);
      if (path.startsWith(`${institutionId}/`)) {
        paths.add(path);
        paths.add(getHdPhotoUrl(path));
      }
    }

    // Older photos of the same student
    const adm = (row.admission_no || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-");
    if (!adm) continue;
    const { data, error } = await bucket.list(institutionId, { search: adm });
    if (error) ok = false;
    const exact = new RegExp(`^${adm}-\\d+-(thumb|hd)\\.webp$`);
    data?.forEach((f) => {
      if (exact.test(f.name)) paths.add(`${institutionId}/${f.name}`);
    });
  }

  if (paths.size > 0) {
    const { error } = await bucket.remove(Array.from(paths));
    if (error) ok = false;
  }
  return ok;
}

export default function StudentsManagementPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoUploadRef = useRef<HTMLInputElement | null>(null);
  const photoCameraRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [availableCols, setAvailableCols] = useState<Set<string>>(new Set());

  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");
  const [authContext, setAuthContext] = useState<AuthContext | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const userRole = authContext?.role ?? null;

  // Dynamic Academic Session
  const [academicSession, setAcademicSession] = useState<string>(
    getCurrentAcademicSession()
  );

  // Grouped Export Dropdown Menu
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Bulk Class Promotion / Transfer
  const [promoteTargetClassId, setPromoteTargetClassId] = useState("");
  const [bulkPromoting, setBulkPromoting] = useState(false);

  // Filters & Award List Toggle
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedGender, setSelectedGender] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [showAwardList, setShowAwardList] = useState(false);

  // Add / Edit Student Form State
  const [showForm, setShowForm] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [admissionNo, setAdmissionNo] = useState("");
  const [fullName, setFullName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [admissionDate, setAdmissionDate] = useState("");
  const [gender, setGender] = useState("Male");
  const [classId, setClassId] = useState("");
  const [department, setDepartment] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [portalPassword, setPortalPassword] = useState("");
  const [cnicBform, setCnicBform] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [address, setAddress] = useState("");
  const [monthlyFee, setMonthlyFee] = useState("");
  const [autoCreateFirstBill, setAutoCreateFirstBill] = useState(true);
  const [status, setStatus] = useState("active");
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [downloadingPhotoId, setDownloadingPhotoId] = useState<string | null>(null);

  // Password is kept only in this screen's memory, for one-time sharing
  const [newLogin, setNewLogin] = useState<{ student: Student; password: string } | null>(null);

  // Student Quick-View Modal
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);

  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  // Close export dropdown on outside click
  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setShowExportMenu(false);
      }
    }
    if (showExportMenu) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [showExportMenu]);

  // Close Student Quick-View Modal on Escape key
  useEffect(() => {
    if (!viewingStudent) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setViewingStudent(null);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewingStudent]);

  async function verifyAdmin(): Promise<AuthContext | null> {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return null;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, institution_id")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !["admin", "platform_owner"].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      router.replace("/login");
      return null;
    }

    const ctx: AuthContext = {
      role: profile.role as "platform_owner" | "admin",
      institutionId: profile.institution_id ?? null,
    };

    setAuthContext(ctx);
    setAuthorized(true);
    return ctx;
  }

  async function loadData(targetInstitutionId: string) {
    if (!supabase) {
      setNotice({ type: "err", text: "Supabase is not configured." });
      setLoading(false);
      return;
    }

    if (!targetInstitutionId) {
      setClasses([]);
      setStudents([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const [classRes, studentRes, profilesRes, passwordRes, loginRes] = await Promise.all([
      supabase
        .from("classes")
        .select("*")
        .eq("institution_id", targetInstitutionId)
        .order("name"),
      supabase
        .from("students")
        .select("*")
        .eq("institution_id", targetInstitutionId)
        .order("full_name", { ascending: true }),
      supabase
        .from("profiles")
        .select("id, username, email")
        .eq("role", "student")
        .eq("institution_id", targetInstitutionId),
      supabase
        .from("portal_passwords")
        .select("user_id, password")
        .eq("institution_id", targetInstitutionId),
      supabase
        .from("user_login_accounts")
        .select("user_id, username")
        .eq("role", "student")
        .eq("institution_id", targetInstitutionId)
        .range(0, 4999),
    ]);

    // The username that really signs in
    const loginMap = new Map<string, string>(
      ((loginRes.data || []) as Array<{ user_id: string; username: string }>).map(
        (a) => [a.user_id, a.username]
      )
    );

    const passwordMap = new Map<string, string>(
      ((passwordRes.data || []) as Array<{ user_id: string; password: string }>).map(
        (p) => [p.user_id, p.password]
      )
    );

    if (classRes.error || studentRes.error) {
      setNotice({
        type: "err",
        text:
          classRes.error?.message ||
          studentRes.error?.message ||
          "Could not load student records.",
      });
    } else {
      const loadedClasses = ((classRes.data || []) as Array<Record<string, unknown>>)
        .map((c) => ({
          id: String(c.id ?? ""),
          name: String(c.name ?? ""),
          section: c.section != null ? String(c.section) : null,
          institution_id: c.institution_id != null ? String(c.institution_id) : null,
          default_monthly_fee:
            c.default_monthly_fee != null ? Number(c.default_monthly_fee) : 0,
        }))
        .sort((a, b) => {
          const idxA = CLASS_ORDER.indexOf(a.name);
          const idxB = CLASS_ORDER.indexOf(b.name);
          return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
        });

      const profileMap = new Map<string, { username?: string | null; email?: string | null }>();
      if (!profilesRes.error && Array.isArray(profilesRes.data)) {
        for (const p of profilesRes.data as Array<{
          id: string;
          username?: string | null;
          email?: string | null;
        }>) {
          profileMap.set(p.id, p);
        }
      }

      const rawStudents = (studentRes.data || []) as Record<string, unknown>[];

      const detectedCols = new Set<string>();
      rawStudents.forEach((row) => {
        Object.keys(row).forEach((k) => detectedCols.add(k));
      });
      setAvailableCols(detectedCols);

      const normalizedStudents: Student[] = rawStudents.map((row) => {
        const profId = row.profile_id != null ? String(row.profile_id) : null;
        const linkedProf = profId ? profileMap.get(profId) : undefined;
        const profUsername =
          linkedProf?.username ||
          (linkedProf?.email ? linkedProf.email.split("@")[0] : null);

        return {
          id: String(row.id ?? ""),
          profile_id: profId,
          admission_no: String(row.admission_no ?? ""),
          full_name: row.full_name != null ? String(row.full_name) : null,
          father_name:
            row.father_name != null
              ? String(row.father_name)
              : row.guardian_name != null
              ? String(row.guardian_name)
              : null,
          guardian_name:
            row.guardian_name != null
              ? String(row.guardian_name)
              : row.father_name != null
              ? String(row.father_name)
              : null,
          date_of_birth:
            row.date_of_birth != null
              ? String(row.date_of_birth)
              : row.dob != null
              ? String(row.dob)
              : null,
          admission_date:
            row.admission_date != null ? String(row.admission_date) : null,
          gender: row.gender != null ? String(row.gender) : null,
          class_id: row.class_id != null ? String(row.class_id) : null,
          department: row.department != null ? String(row.department) : null,
          institution_id:
            row.institution_id != null ? String(row.institution_id) : null,
          roll_no: row.roll_no != null ? String(row.roll_no) : null,
          phone: row.phone != null ? String(row.phone) : null,
          guardian_phone:
            row.guardian_phone != null
              ? String(row.guardian_phone)
              : row.phone != null
              ? String(row.phone)
              : null,
          email:
            row.email != null
              ? String(row.email)
              : linkedProf?.email != null
              ? String(linkedProf.email)
              : null,
          username:
            profId && loginMap.get(profId)
              ? String(loginMap.get(profId))
              : row.username != null && String(row.username).trim()
              ? String(row.username).trim()
              : row.login_username != null && String(row.login_username).trim()
              ? String(row.login_username).trim()
              : profUsername || null,
          portal_password: (profId && passwordMap.get(profId)) || null,
          cnic_bform:
            row.cnic_bform != null
              ? String(row.cnic_bform)
              : row.b_form != null
              ? String(row.b_form)
              : null,
          blood_group: row.blood_group != null ? String(row.blood_group) : null,
          address: row.address != null ? String(row.address) : null,
          monthly_fee: Number(row.monthly_fee || 0),
          status: row.status != null ? String(row.status).toLowerCase() : "active",
          photo_url:
            row.photo_url != null && String(row.photo_url).trim()
              ? String(row.photo_url).trim()
              : null,
          created_at: row.created_at != null ? String(row.created_at) : null,
        };
      });

      setClasses(loadedClasses);
      setStudents(normalizedStudents);
    }

    setLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      if (!supabase) {
        setNotice({ type: "err", text: "Supabase is not configured." });
        setLoading(false);
        return;
      }

      const auth = await verifyAdmin();
      if (!active || !auth) return;

      if (auth.role === "admin") {
        if (!auth.institutionId) {
          setNotice({
            type: "err",
            text: "Your admin account is not linked to an institution. Please contact the Platform Owner.",
          });
          setLoading(false);
          return;
        }

        const { data: myInst } = await supabase
          .from("institutions")
          .select("id, name, code, logo_url")
          .eq("id", auth.institutionId)
          .maybeSingle();

        if (!active) return;

        if (myInst) {
          setInstitutions([myInst as InstitutionOption]);
        }

        setSelectedInstitutionId(auth.institutionId);
        await loadData(auth.institutionId);
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const urlClassId = params.get("class_id");
          if (urlClassId) setSelectedClassId(urlClassId);
        }
        return;
      }

      const { data: instList, error: instError } = await supabase
        .from("institutions")
        .select("id, name, code, logo_url")
        .order("name", { ascending: true });

      if (!active) return;

      if (instError) {
        setNotice({ type: "err", text: instError.message });
        setLoading(false);
        return;
      }

      const available = (instList as InstitutionOption[]) || [];
      setInstitutions(available);

      const defaultInstId = available[0]?.id || "";
      setSelectedInstitutionId(defaultInstId);

      if (defaultInstId) {
        await loadData(defaultInstId);
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const urlClassId = params.get("class_id");
          if (urlClassId) setSelectedClassId(urlClassId);
        }
      } else {
        setNotice({
          type: "err",
          text: "No institutions found yet. Create an institution in the Platform Owner Console first.",
        });
        setLoading(false);
      }
    }

    void initialize();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function handleInstitutionSwitch(newInstitutionId: string) {
    setSelectedInstitutionId(newInstitutionId);
    setSelectedClassId("");
    setSelectedDepartment("");
    setSelectedIds([]);
    setPromoteTargetClassId("");
    setShowForm(false);
    setEditingStudentId(null);
    setViewingStudent(null);
    setNotice(null);
    setNewLogin(null);
    await loadData(newInstitutionId);
  }

  async function handleRefresh() {
    if (!selectedInstitutionId || refreshing) return;
    setRefreshing(true);
    setNotice(null);
    await loadData(selectedInstitutionId);
    setRefreshing(false);
  }

  function activeInstitution(): InstitutionOption | undefined {
    return institutions.find((i) => i.id === selectedInstitutionId);
  }

  function activeInstitutionName(): string {
    const found = activeInstitution();
    return found && found.name.trim()
      ? found.name.trim().toUpperCase()
      : "OFFICIAL INSTITUTION";
  }

  function activeInstitutionLogoUrl(): string | null {
    const found = activeInstitution();
    return found?.logo_url?.trim() || null;
  }

  function generateNextAdmissionNo(offset = 1) {
    const year = new Date().getFullYear();
    const prefix = `ADM-${year}-`;
    let maxSeq = 0;

    for (const s of students) {
      const adm = (s.admission_no || "").trim().toUpperCase();
      if (adm.startsWith(prefix)) {
        const tail = adm.slice(prefix.length);
        const match = tail.match(/^(\d+)/);
        if (match) {
          const num = Number(match[1]);
          if (Number.isFinite(num) && num > maxSeq) {
            maxSeq = num;
          }
        }
      }
    }

    const nextNum = maxSeq + offset;
    return `${prefix}${String(nextNum).padStart(3, "0")}`;
  }

  function resolveStudentLoginUsername(st: Student): string {
    if (st.username && st.username.trim()) return st.username.trim();
    if (st.email && st.email.trim()) return st.email.trim().split("@")[0];
    const cleanAdm = (st.admission_no || "student")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "");
    return cleanAdm || "student";
  }

  function resolveStudentLoginPassword(st: Student): string {
    if (st.portal_password && st.portal_password.trim()) {
      return st.portal_password.trim();
    }
    return "Not saved (reset in Edit)";
  }

  function handleSendWelcomeWhatsApp(st: Student, newPassword?: string) {
    const phone = normalizeWhatsappPhone(st.guardian_phone || st.phone);
    const instName = activeInstitutionName();
    const uName = resolveStudentLoginUsername(st);
    const uPass = newPassword || st.portal_password || "(Contact the school office to reset)";
    const clsName = classLabel(st.class_id);
    const feeLine =
      st.monthly_fee > 0
        ? `• *Monthly Fee:* Rs. ${st.monthly_fee.toLocaleString("en-PK")}\n`
        : "";

    const message =
      `*WELCOME TO ${instName}*\n` +
      `Academic Session: ${academicSession}\n\n` +
      `Assalam-o-Alaikum,\n` +
      `Here are the student admission & portal login details:\n\n` +
      `• *Student Name:* ${st.full_name || "Student"}\n` +
      `• *Admission No:* ${st.admission_no || "—"}\n` +
      `• *Class:* ${clsName}${st.department ? ` (${st.department})` : ""}\n` +
      feeLine +
      `\n*Student Portal Login Credentials:*\n` +
      `• *Username:* ${uName}\n` +
      `• *Initial Password:* ${uPass}\n\n` +
      `_(Please change your password after your first login for security.)_`;

    const waUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  function suggestMonthlyFeeForClass(targetClassId: string): string {
    if (!targetClassId) return "";
    const cls = classes.find((c) => c.id === targetClassId);
    if (cls && cls.default_monthly_fee && cls.default_monthly_fee > 0) {
      return String(cls.default_monthly_fee);
    }
    const peerWithFee = students.find(
      (s) => s.class_id === targetClassId && Number(s.monthly_fee || 0) > 0
    );
    return peerWithFee ? String(peerWithFee.monthly_fee) : "";
  }

  function handleFormClassChange(newClassId: string) {
    setClassId(newClassId);
    if (!editingStudentId && (!monthlyFee || Number(monthlyFee) === 0)) {
      const suggested = suggestMonthlyFeeForClass(newClassId);
      if (suggested) setMonthlyFee(suggested);
    }
  }

  async function handlePhotoSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !supabase) return;

    if (!file.type.startsWith("image/")) {
      setNotice({ type: "err", text: "Please select a valid image file." });
      return;
    }

    const activeInstitutionId = selectedInstitutionId;
    if (!activeInstitutionId) {
      setNotice({ type: "err", text: "Please select an institution first." });
      return;
    }

    setUploadingPhoto(true);
    setNotice(null);

    try {
      const [thumbBlob, hdBlob] = await Promise.all([
        compressImageToWebp(file, 220, 0.62),
        compressImageToWebp(file, 1600, 0.92),
      ]);

      const safeAdm = (admissionNo || "student")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-");
      const timestamp = Date.now();
      const thumbPath = `${activeInstitutionId}/${safeAdm}-${timestamp}-thumb.webp`;
      const hdPath = `${activeInstitutionId}/${safeAdm}-${timestamp}-hd.webp`;

      const [thumbRes, hdRes] = await Promise.all([
        supabase.storage.from(PHOTO_BUCKET).upload(thumbPath, thumbBlob, {
          contentType: "image/webp",
          upsert: true,
        }),
        supabase.storage.from(PHOTO_BUCKET).upload(hdPath, hdBlob, {
          contentType: "image/webp",
          upsert: true,
        }),
      ]);

      if (thumbRes.error) throw thumbRes.error;
      if (hdRes.error) throw hdRes.error;

      const { data: pubData } = supabase.storage
        .from(PHOTO_BUCKET)
        .getPublicUrl(thumbPath);

      if (!pubData?.publicUrl) {
        throw new Error("Could not get public URL for uploaded photo.");
      }

      setPhotoUrl(pubData.publicUrl);
      setNotice({
        type: "ok",
        text: "Saved fast low-res preview for the app AND crisp HD version for downloads! Save the form to apply.",
      });
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text:
          err instanceof Error
            ? `Photo upload failed: ${err.message}`
            : "Photo upload failed. Make sure the 'student-photos' bucket exists in Supabase Storage.",
      });
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleDownloadStudentPhoto(st: Student) {
    if (!st.photo_url || downloadingPhotoId === st.id) return;
    setDownloadingPhotoId(st.id);
    try {
      const hdUrl = getHdPhotoUrl(st.photo_url);
      let response = await fetch(hdUrl);
      if (!response.ok && hdUrl !== st.photo_url) {
        response = await fetch(st.photo_url);
      }
      if (!response.ok) throw new Error("Failed to download photo.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const safeName = (st.full_name || st.admission_no || "student-photo")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");

      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeName}-HD.webp`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Student photo download error:", err);
      setNotice({ type: "err", text: "Could not download student photo." });
    } finally {
      setDownloadingPhotoId(null);
    }
  }

  function openNewAdmissionForm() {
    const nextAdm = generateNextAdmissionNo(1);
    const cleanDefaultUser = nextAdm.toLowerCase().replace(/[^a-z0-9._-]+/g, "");
    const initialCls = selectedClassId || (classes[0]?.id ?? "");
    setEditingStudentId(null);
    setAdmissionNo(nextAdm);
    setFullName("");
    setFatherName("");
    setDateOfBirth("");
    setAdmissionDate(new Date().toISOString().slice(0, 10));
    setGender("Male");
    setClassId(initialCls);
    setDepartment(selectedDepartment || "");
    setRollNo("");
    setGuardianPhone("");
    setEmail("");
    setUsername(cleanDefaultUser);
    setPortalPassword("");
    setCnicBform("");
    setBloodGroup("");
    setAddress("");
    setMonthlyFee(suggestMonthlyFeeForClass(initialCls));
    setAutoCreateFirstBill(true);
    setStatus("active");
    setPhotoUrl("");
    setShowForm(true);
    setTimeout(() => {
      document
        .getElementById("student-admission-form-section")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function startEditStudent(st: Student) {
    setEditingStudentId(st.id);
    setAdmissionNo(st.admission_no || "");
    setFullName(st.full_name || "");
    setFatherName(st.father_name || st.guardian_name || "");
    setDateOfBirth(st.date_of_birth ? st.date_of_birth.slice(0, 10) : "");
    setAdmissionDate(st.admission_date ? st.admission_date.slice(0, 10) : "");
    setGender(st.gender || "Male");
    setClassId(st.class_id || "");
    setDepartment(st.department || "");
    setRollNo(st.roll_no || "");
    setGuardianPhone(st.guardian_phone || st.phone || "");
    setEmail(st.email || "");
    setUsername(st.profile_id ? resolveStudentLoginUsername(st) : "");
    setPortalPassword(st.portal_password || "");
    setCnicBform(st.cnic_bform || "");
    setBloodGroup(st.blood_group || "");
    setAddress(st.address || "");
    setMonthlyFee(st.monthly_fee > 0 ? String(st.monthly_fee) : "");
    setAutoCreateFirstBill(false);
    setStatus(st.status || "active");
    setPhotoUrl(st.photo_url || "");
    setShowForm(true);
    setTimeout(() => {
      document
        .getElementById("student-admission-form-section")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function resetForm() {
    setEditingStudentId(null);
    setPhotoUrl("");
    setShowForm(false);
  }

  async function createInitialMonthlyFeeBill(params: {
    institutionId: string;
    studentId: string;
    monthlyFeeAmount: number;
    admissionDateStr: string;
  }): Promise<string | null> {
    if (!supabase || params.monthlyFeeAmount <= 0) return null;

    const billMonth = getBillingMonthLabel(params.admissionDateStr);
    const dueDate = getDefaultDueDateForMonth(params.admissionDateStr);

    const { data, error } = await supabase
      .from("fee_records")
      .insert({
        institution_id: params.institutionId,
        student_id: params.studentId,
        amount: params.monthlyFeeAmount,
        due_date: dueDate,
        status: "unpaid",
        billing_month: billMonth,
      })
      .select("receipt_no")
      .maybeSingle();

    if (error && error.message.includes("billing_month")) {
      const { data: fallbackData } = await supabase
        .from("fee_records")
        .insert({
          institution_id: params.institutionId,
          student_id: params.studentId,
          amount: params.monthlyFeeAmount,
          due_date: dueDate,
          status: "unpaid",
        })
        .select("receipt_no")
        .maybeSingle();
      return fallbackData?.receipt_no || null;
    }

    return data?.receipt_no || null;
  }

  function buildSafeStudentPayload(targetInstitutionId: string) {
    const parsedFee = Math.max(0, Number(monthlyFee) || 0);

    const basePayload: Record<string, unknown> = {
      admission_no: admissionNo.trim(),
      full_name: fullName.trim(),
      class_id: classId || null,
      institution_id: targetInstitutionId,
      guardian_name: fatherName.trim() || null,
      guardian_phone: guardianPhone.trim() || null,
      date_of_birth: dateOfBirth || null,
      admission_date: admissionDate || null,
      gender: gender || null,
      email: email.trim() || null,
      address: address.trim() || null,
      status: status || "active",
    };

    const optionalFields: Array<[string, unknown]> = [
      ["father_name", fatherName.trim() || null],
      ["department", department.trim() || null],
      ["roll_no", rollNo.trim() || null],
      ["username", editingStudentId || portalPassword.trim() ? username.trim().toLowerCase() || null : null],
      ["cnic_bform", cnicBform.trim() || null],
      ["blood_group", bloodGroup || null],
      ["monthly_fee", parsedFee],
      ["photo_url", photoUrl.trim() || null],
    ];

    for (const [col, val] of optionalFields) {
      if (availableCols.size === 0 || availableCols.has(col)) {
        basePayload[col] = val;
      }
    }

    return basePayload;
  }

  async function handleSaveStudent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || saving) return;

    if (!fullName.trim() || !admissionNo.trim()) {
      setNotice({
        type: "err",
        text: "Student Full Name and Admission Number are required.",
      });
      return;
    }

    const normalizedAdm = admissionNo.trim().toLowerCase();
    const duplicateAdm = students.find(
      (s) =>
        s.id !== editingStudentId &&
        (s.admission_no || "").trim().toLowerCase() === normalizedAdm
    );
    if (duplicateAdm) {
      setNotice({
        type: "err",
        text: `Admission Number "${admissionNo.trim()}" is already assigned to ${duplicateAdm.full_name || "another student"}.`,
      });
      return;
    }

    if (!classId) {
      setNotice({
        type: "err",
        text: "Please select a class for this student.",
      });
      return;
    }

    const parsedFee = Math.max(0, Number(monthlyFee) || 0);
    const cleanUsername = username.trim().toLowerCase();
    if (!editingStudentId && portalPassword.trim()) {
      if (!/^[a-z0-9._-]{3,30}$/.test(cleanUsername)) {
        setNotice({
          type: "err",
          text: "To create a login, the username must be 3–30 characters (letters, numbers, dots, underscores, or hyphens).",
        });
        return;
      }
      if (portalPassword.trim().length < 8) {
        setNotice({
          type: "err",
          text: "To create a login, the password must contain at least 8 characters. Leave it blank to add the student without a login.",
        });
        return;
      }
    }

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice({
        type: "err",
        text: "Please select an institution before saving a student.",
      });
      return;
    }

    const newPass = portalPassword.trim();
    const existingStudent = students.find((s) => s.id === editingStudentId);
    if (existingStudent?.profile_id && newPass && newPass !== existingStudent.portal_password && newPass.length < 8) {
      setNotice({ type: "err", text: "The new password must contain at least 8 characters." });
      return;
    }

    setSaving(true);
    setNotice(null);
    setNewLogin(null);
    let shareLogin: { student: Student; password: string } | null = null;

    try {
      const payload = buildSafeStudentPayload(activeInstitutionId);

      if (editingStudentId) {
        const { error } = await supabase
          .from("students")
          .update(payload)
          .eq("id", editingStudentId)
          .eq("institution_id", activeInstitutionId);

        if (error) {
          if (error.message.includes("column")) {
            const { error: retryErr } = await supabase
              .from("students")
              .update({
                admission_no: admissionNo.trim(),
                full_name: fullName.trim(),
                class_id: classId || null,
                institution_id: activeInstitutionId,
                guardian_name: fatherName.trim() || null,
                guardian_phone: guardianPhone.trim() || null,
                date_of_birth: dateOfBirth || null,
                admission_date: admissionDate || null,
                gender: gender || null,
                email: email.trim() || null,
                address: address.trim() || null,
                status: status || "active",
              })
              .eq("id", editingStudentId)
              .eq("institution_id", activeInstitutionId);
            if (retryErr) throw retryErr;
          } else {
            throw error;
          }
        }

        const editedStudentObj = students.find((s) => s.id === editingStudentId);
        if (
          editedStudentObj &&
          !editedStudentObj.profile_id &&
          /^[a-z0-9._-]{3,30}$/.test(cleanUsername) &&
          portalPassword.trim().length >= 8
        ) {
          const created = await fetch("/api/login-accounts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              record_id: editingStudentId,
              username: cleanUsername,
              password: portalPassword.trim(),
              account_type: "student",
              institution_id: activeInstitutionId,
            }),
          });
          const createdResult = await created.json();
          if (!created.ok) {
            throw new Error(createdResult.error || "Login account creation failed.");
          }
          shareLogin = {
            student: { ...editedStudentObj, username: cleanUsername },
            password: newPass,
          };
        } else if (editedStudentObj?.profile_id) {
          const passwordChanged =
            !!newPass && newPass !== editedStudentObj.portal_password;
          const usernameChanged =
            !!cleanUsername &&
            cleanUsername !==
            resolveStudentLoginUsername(editedStudentObj).toLowerCase();

          if (passwordChanged || usernameChanged) {
            const update = await fetch("/api/login-accounts", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                user_id: editedStudentObj.profile_id,
                ...(passwordChanged ? { password: newPass } : {}),
                ...(usernameChanged ? { username: cleanUsername } : {}),
              }),
            });
            const updateResult = await update.json();
            if (!update.ok) {
              throw new Error(updateResult.error || "Login update failed.");
            }
            const sharePassword = passwordChanged
              ? newPass
              : editedStudentObj.portal_password;
            if (sharePassword) {
              shareLogin = {
                student: { ...editedStudentObj, username: cleanUsername },
                password: sharePassword,
              };
            }
          }
        }

        setNotice({
          type: "ok",
          text: `Updated profile & monthly fee (Rs. ${parsedFee.toLocaleString(
            "en-PK"
          )}/mo) for ${fullName.trim()} (${admissionNo.trim()})!`,
        });
      } else {
        let insertedStudentId: string | null = null;

        const { data: insertedRow, error } = await supabase
          .from("students")
          .insert(payload)
          .select("id")
          .single();

        if (error) {
          if (error.message.includes("column")) {
            const { data: retryRow, error: retryErr } = await supabase
              .from("students")
              .insert({
                admission_no: admissionNo.trim(),
                full_name: fullName.trim(),
                class_id: classId || null,
                institution_id: activeInstitutionId,
                guardian_name: fatherName.trim() || null,
                guardian_phone: guardianPhone.trim() || null,
                date_of_birth: dateOfBirth || null,
                admission_date: admissionDate || null,
                gender: gender || null,
                email: email.trim() || null,
                address: address.trim() || null,
                status: status || "active",
              })
              .select("id")
              .single();
            if (retryErr || !retryRow)
              throw retryErr || new Error("Unable to create student.");
            insertedStudentId = retryRow.id;
          } else {
            throw error;
          }
        } else if (insertedRow) {
          insertedStudentId = insertedRow.id;
        }

        if (insertedStudentId && cleanUsername && portalPassword.trim().length >= 8) {
          const response = await fetch("/api/login-accounts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              record_id: insertedStudentId,
              username: cleanUsername,
              password: portalPassword.trim(),
              account_type: "student",
              institution_id: activeInstitutionId,
            }),
          });

          const result = await response.json();
          if (!response.ok) {
            await supabase
              .from("students")
              .delete()
              .eq("id", insertedStudentId)
              .eq("institution_id", activeInstitutionId);
            throw new Error(
              result.error ||
                "Login account creation failed. Student admission was cancelled."
            );
          }
        }

        if (insertedStudentId && cleanUsername && newPass.length >= 8) {
          shareLogin = {
            student: {
              id: insertedStudentId,
              full_name: fullName.trim(),
              admission_no: admissionNo.trim(),
              class_id: classId || null,
              department: department || null,
              guardian_phone: guardianPhone.trim() || null,
              phone: null,
              monthly_fee: parsedFee,
              username: cleanUsername,
              email: null,
            } as Student,
            password: newPass,
          };
        }

        let firstBillReceipt: string | null = null;
        if (
          insertedStudentId &&
          autoCreateFirstBill &&
          parsedFee > 0 &&
          (status || "active") === "active"
        ) {
          firstBillReceipt = await createInitialMonthlyFeeBill({
            institutionId: activeInstitutionId,
            studentId: insertedStudentId,
            monthlyFeeAmount: parsedFee,
            admissionDateStr: admissionDate,
          });
        }

        setNotice({
          type: "ok",
          text:
            parsedFee > 0 && autoCreateFirstBill
              ? `Admitted ${fullName.trim()} (${admissionNo.trim()})! Monthly Fee Rs. ${parsedFee.toLocaleString(
                  "en-PK"
                )} saved & first fee bill (${
                  firstBillReceipt || getBillingMonthLabel(admissionDate)
                }) added to Student Portal.`
              : `Admitted ${fullName.trim()} (${admissionNo.trim()})! ${
                  newPass ? `Login username: ${cleanUsername}` : "No login created."
                }`,
        });
      }

      resetForm();
      setNewLogin(shareLogin);
      await loadData(activeInstitutionId);
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save student record.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteStudent(st: Student) {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Remove student "${st.full_name || st.admission_no}" (${st.admission_no})? This will also remove linked records.`
    );
    if (!confirmed) return;

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice({ type: "err", text: "Institution context missing." });
      return;
    }

    setDeletingId(st.id);
    setNotice(null);

    const { data: deleted, error } = await supabase
      .from("students")
      .delete()
      .eq("id", st.id)
      .eq("institution_id", activeInstitutionId)
      .select("admission_no, photo_url");

    if (error || !deleted?.length) {
      setNotice({
        type: "err",
        text: error?.message || "Student was not deleted.",
      });
    } else {
      const photosOk = await removeStudentPhotos(deleted, activeInstitutionId);
      setSelectedIds((prev) => prev.filter((id) => id !== st.id));
      if (viewingStudent?.id === st.id) setViewingStudent(null);
      if (editingStudentId === st.id) resetForm();
      setNotice({
        type: photosOk ? "ok" : "err",
        text: `Removed student ${st.full_name || st.admission_no}.${
          photosOk ? "" : " The photo could not be removed."
        }`,
      });
      await loadData(activeInstitutionId);
    }
    setDeletingId(null);
  }

  function toggleSelectStudent(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAllFiltered() {
    const filteredIds = filteredStudents.map((s) => s.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  }

  async function handleBulkPromoteStudents() {
    if (!supabase || selectedIds.length === 0 || !promoteTargetClassId || bulkPromoting) {
      return;
    }
    const sb = supabase;
    const targetCls = classes.find((c) => c.id === promoteTargetClassId);
    const targetName = targetCls
      ? `${targetCls.name}${targetCls.section ? ` - ${targetCls.section}` : ""}`
      : "selected class";

    const confirmed = window.confirm(
      `Promote / Transfer ${selectedIds.length} selected student(s) to "${targetName}"?`
    );
    if (!confirmed) return;

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice({ type: "err", text: "Institution context missing." });
      return;
    }

    setBulkPromoting(true);
    setNotice(null);

    try {
      const CHUNK_SIZE = 100;
      for (let i = 0; i < selectedIds.length; i += CHUNK_SIZE) {
        const chunk = selectedIds.slice(i, i + CHUNK_SIZE);
        const { error } = await sb
          .from("students")
          .update({ class_id: promoteTargetClassId })
          .in("id", chunk)
          .eq("institution_id", activeInstitutionId);

        if (error) throw error;
      }

      const promotedCount = selectedIds.length;
      setSelectedIds([]);
      setPromoteTargetClassId("");
      setNotice({
        type: "ok",
        text: `Successfully promoted/transferred ${promotedCount} student(s) to "${targetName}"!`,
      });
      await loadData(activeInstitutionId);
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Bulk promotion failed.",
      });
    } finally {
      setBulkPromoting(false);
    }
  }

  async function handleBulkDeleteStudents() {
    if (!supabase || selectedIds.length === 0 || bulkDeleting) return;
    const sb = supabase;

    const confirmed = window.confirm(
      `Permanently delete ${selectedIds.length} selected student(s)? This will also remove their linked records.`
    );
    if (!confirmed) return;

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice({ type: "err", text: "Institution context missing." });
      return;
    }

    setBulkDeleting(true);
    setNotice(null);

    try {
      const CHUNK_SIZE = 100;
      let deletedCount = 0;
      let photosOk = true;

      for (let i = 0; i < selectedIds.length; i += CHUNK_SIZE) {
        const chunk = selectedIds.slice(i, i + CHUNK_SIZE);
        const { data: deleted, error } = await sb
          .from("students")
          .delete()
          .in("id", chunk)
          .eq("institution_id", activeInstitutionId)
          .select("admission_no, photo_url");

        if (error) throw error;
        deletedCount += deleted?.length ?? 0;
        if (!(await removeStudentPhotos(deleted ?? [], activeInstitutionId))) {
          photosOk = false;
        }
      }

      if (editingStudentId && selectedIds.includes(editingStudentId)) {
        resetForm();
      }
      if (viewingStudent && selectedIds.includes(viewingStudent.id)) {
        setViewingStudent(null);
      }
      setSelectedIds([]);
      setNotice({
        type: photosOk ? "ok" : "err",
        text: `Deleted ${deletedCount} student(s).${
          photosOk ? "" : " Some photos could not be removed."
        }`,
      });
      await loadData(activeInstitutionId);
    } catch (err: unknown) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Bulk delete failed.",
      });
    } finally {
      setBulkDeleting(false);
    }
  }

  function classLabel(id: string | null) {
    if (!id) return "Unassigned";
    const cls = classes.find((c) => c.id === id);
    if (!cls) return "Unassigned";
    return `${cls.name}${cls.section ? ` - ${cls.section}` : ""}`;
  }

  function formatDateDisplay(dateStr: string | null) {
    if (!dateStr) return "—";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function calculateAge(dob: string | null): string {
    if (!dob) return "—";
    const birth = new Date(dob);
    if (Number.isNaN(birth.getTime())) return "—";
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age >= 0 ? `${age} yrs` : "—";
  }

  function normalizeExcelDate(raw: string): string | null {
    const val = raw.trim();
    if (!val) return null;

    const ymd = val.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (ymd) {
      const yyyy = ymd[1];
      let p1 = Number(ymd[2]);
      let p2 = Number(ymd[3]);
      if (p1 > 12 && p2 >= 1 && p2 <= 12) {
        [p1, p2] = [p2, p1];
      }
      if (p1 >= 1 && p1 <= 12 && p2 >= 1 && p2 <= 31) {
        return `${yyyy}-${String(p1).padStart(2, "0")}-${String(p2).padStart(2, "0")}`;
      }
      return null;
    }

    const dmy = val.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
      let dd = Number(dmy[1]);
      let mm = Number(dmy[2]);
      const yyyy = dmy[3];
      if (mm > 12 && dd >= 1 && dd <= 12) {
        [dd, mm] = [mm, dd];
      }
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        return `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
      }
      return null;
    }

    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) {
      const yyyy = parsed.getFullYear();
      const mm = String(parsed.getMonth() + 1).padStart(2, "0");
      const dd = String(parsed.getDate()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}`;
    }

    return null;
  }

  function normalizeClassToken(val: string): string {
    return val
      .toLowerCase()
      .replace(/[-_,|/()]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function resolveClassFromExcel(
    rawClass: string,
    rawSection?: string
  ): SchoolClass | null {
    const combined = rawSection ? `${rawClass} ${rawSection}` : rawClass;
    const target = normalizeClassToken(combined);
    const classOnlyTarget = normalizeClassToken(rawClass);
    if (!target) return null;

    const exact = classes.find((c) => {
      const full = normalizeClassToken(`${c.name} ${c.section || ""}`);
      const nameOnly = normalizeClassToken(c.name);
      return target === full || (!c.section && classOnlyTarget === nameOnly);
    });
    if (exact) return exact;

    const compactTarget = target.replace(/\s+/g, "");
    const compactClassOnly = classOnlyTarget.replace(/\s+/g, "");
    const compact = classes.find((c) => {
      const full = normalizeClassToken(`${c.name} ${c.section || ""}`).replace(/\s+/g, "");
      const nameOnly = normalizeClassToken(c.name).replace(/\s+/g, "");
      return compactTarget === full || compactClassOnly === nameOnly;
    });
    if (compact) return compact;

    if (!rawSection) {
      const byName = classes.find(
        (c) => normalizeClassToken(c.name) === classOnlyTarget
      );
      if (byName) return byName;
    }

    return null;
  }

  const selectedClassObj = classes.find((c) => c.id === selectedClassId) || null;

  const filteredStudents = students.filter((st) => {
    if (selectedClassId && st.class_id !== selectedClassId) return false;
    if (
      selectedDepartment &&
      (st.department || "").toLowerCase() !== selectedDepartment.toLowerCase()
    ) {
      return false;
    }
    if (
      selectedGender &&
      (st.gender || "").toLowerCase() !== selectedGender.toLowerCase()
    ) {
      return false;
    }
    if (
      selectedStatus !== "all" &&
      (st.status || "active").toLowerCase() !== selectedStatus.toLowerCase()
    ) {
      return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      const hay = [
        st.full_name,
        st.father_name,
        st.guardian_name,
        st.admission_no,
        st.roll_no,
        st.guardian_phone,
        st.phone,
        st.cnic_bform,
        st.email,
        st.username,
        st.department,
        classLabel(st.class_id),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  function handleDownloadClassExcel() {
    const clsName = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `-${selectedClassObj.section}` : ""}`
      : "All_Classes";

    const headers = [
      "Student_ID",
      "Admission_No",
      "Roll_No",
      "Student_Name",
      "Father_Name",
      "Date_of_Birth",
      "Age",
      "Gender",
      "Class_Section",
      "Department",
      "Monthly_Fee",
      "Guardian_Phone",
      "B_Form_CNIC",
      "Blood_Group",
      "Email",
      "Login_Username",
      "Initial_Login_Password",
      "Residential_Address",
      "Enrollment_Status",
    ];

    const rowsToExport = filteredStudents.length > 0 ? filteredStudents : [];
    const csvRows: string[][] = rowsToExport.map((st) => [
      `"${(st.id || "").replace(/"/g, '""')}"`,
      `"${(st.admission_no || "").replace(/"/g, '""')}"`,
      `"${(st.roll_no || "").replace(/"/g, '""')}"`,
      `"${(st.full_name || "").replace(/"/g, '""')}"`,
      `"${(st.father_name || st.guardian_name || "").replace(/"/g, '""')}"`,
      `"${st.date_of_birth ? st.date_of_birth.slice(0, 10) : ""}"`,
      `"${calculateAge(st.date_of_birth)}"`,
      `"${(st.gender || "").replace(/"/g, '""')}"`,
      `"${classLabel(st.class_id).replace(/"/g, '""')}"`,
      `"${(st.department || "").replace(/"/g, '""')}"`,
      `"${String(st.monthly_fee || 0)}"`,
      `"${(st.guardian_phone || st.phone || "").replace(/"/g, '""')}"`,
      `"${(st.cnic_bform || "").replace(/"/g, '""')}"`,
      `"${(st.blood_group || "").replace(/"/g, '""')}"`,
      `"${(st.email || "").replace(/"/g, '""')}"`,
      `"${resolveStudentLoginUsername(st).replace(/"/g, '""')}"`,
      `"${(st.portal_password || "").replace(/"/g, '""')}"`,
      `"${(st.address || "").replace(/"/g, '""')}"`,
      `"${(st.status || "active").toUpperCase()}"`,
    ]);

    if (csvRows.length === 0) {
      const sampleAdm = generateNextAdmissionNo(1);
      csvRows.push([
        '""',
        `"${sampleAdm}"`,
        '"01"',
        '"Student Name"',
        '"Father Name"',
        '"2012-05-14"',
        '"14 yrs"',
        '"Male"',
        `"${clsName}"`,
        '"Pre-Medical"',
        '"4500"',
        '"0300-1234567"',
        '"15302-1234567-1"',
        '"O+"',
        '"student@example.com"',
        `"${sampleAdm.toLowerCase().replace(/[^a-z0-9]/g, "")}"`,
        '"ChangeMe123"',
        '"Campus Address"',
        '"ACTIVE"',
      ]);
    }

    const csvContent =
      "\uFEFF" + [headers.join(","), ...csvRows.map((r) => r.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeInstitutionName().replace(/[^a-zA-Z0-9_-]+/g, "_")}_${clsName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_Student_Directory.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice({
      type: "ok",
      text: `Downloaded Excel template for "${clsName}" (${rowsToExport.length} student(s)). Fill in your students, save as CSV, and click "Import Class from Excel" above!`,
    });
  }

  function parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  async function handleDirectExcelUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    const sb = supabase;

    const activeInstitutionId =
      authContext?.role === "admin"
        ? authContext.institutionId
        : selectedInstitutionId;

    if (!activeInstitutionId) {
      setNotice({
        type: "err",
        text: "Please select an institution before uploading students.",
      });
      e.target.value = "";
      return;
    }

    setUploadingExcel(true);
    setNotice(null);

    try {
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error("The uploaded file is empty or contains no student rows.");
      }

      const headerCols = parseCsvLine(lines[0]).map((h) =>
        h.toLowerCase().replace(/\s+/g, "_").trim()
      );
      const colIndex = (...names: string[]) => {
        for (const n of names) {
          const idx = headerCols.indexOf(n);
          if (idx >= 0) return idx;
        }
        return -1;
      };

      const idxId = colIndex("student_id", "id");
      const idxAdm = colIndex("admission_no", "adm_no", "admission_number");
      const idxRoll = colIndex("roll_no", "roll_number", "roll");
      const idxName = colIndex("student_name", "full_name", "name", "student");
      const idxFather = colIndex("father_name", "guardian_name", "father");
      const idxDob = colIndex("date_of_birth", "dob");
      const idxGender = colIndex("gender", "sex");
      const idxClass = colIndex(
        "class_section",
        "class_name",
        "class",
        "grade",
        "classname"
      );
      const idxSection = colIndex("section", "sec");
      const idxDept = colIndex("department", "dept", "group");
      const idxFee = colIndex("monthly_fee", "fee", "tuition_fee");
      const idxPhone = colIndex("guardian_phone", "phone", "mobile", "contact");
      const idxCnic = colIndex("b_form_cnic", "cnic_bform", "b_form", "cnic");
      const idxBlood = colIndex("blood_group", "blood");
      const idxEmail = colIndex("email");
      const idxUser = colIndex("login_username", "username");
      const idxPass = colIndex(
        "initial_login_password",
        "login_password",
        "password",
        "portal_password"
      );
      const idxAddr = colIndex("residential_address", "address");
      const idxStatus = colIndex("enrollment_status", "status");

      const dataLines = lines.slice(1);
      const existingById = new Map(students.map((s) => [s.id, s]));
      const existingByAdm = new Map(
        students.map((s) => [s.admission_no.trim().toLowerCase(), s])
      );

      type PendingNew = {
        payload: Record<string, unknown>;
        loginUserVal: string;
        loginPassVal: string;
        feeVal: number;
        resolvedStatus: string;
      };

      type PendingUpdate = {
        id: string;
        payload: Record<string, unknown>;
        profileId: string | null;
        loginUserVal: string;
        loginPassVal: string;
      };

      const toInsert: PendingNew[] = [];
      const toUpdate: PendingUpdate[] = [];
      const seenInsertAdmNos = new Set<string>();
      const duplicateAdmSkipped: string[] = [];
      const unmatchedClasses = new Set<string>();
      let skippedNoClass = 0;
      let autoAdmOffset = 1;

      for (let idx = 0; idx < dataLines.length; idx++) {
        const cols = parseCsvLine(dataLines[idx]);
        const getVal = (i: number) => (i >= 0 ? (cols[i] || "").trim() : "");

        const rowStudentId = getVal(idxId);
        const adm = getVal(idxAdm) || generateNextAdmissionNo(autoAdmOffset++);
        const rNo = getVal(idxRoll);
        const sName = getVal(idxName);
        const fName = getVal(idxFather);
        const dobVal = normalizeExcelDate(getVal(idxDob));
        const genVal = getVal(idxGender);
        const clsText = getVal(idxClass);
        const secText = getVal(idxSection);
        const deptVal = getVal(idxDept);
        const rawFeeStr = getVal(idxFee);
        const hasFeeCell = rawFeeStr !== "";
        const feeVal = hasFeeCell ? Math.max(0, Number(rawFeeStr) || 0) : 0;
        const phoneVal = getVal(idxPhone);
        const cnicVal = getVal(idxCnic);
        const bloodVal = getVal(idxBlood);
        const emailVal = getVal(idxEmail);
        const loginUserVal = getVal(idxUser).toLowerCase();
        const loginPassVal = getVal(idxPass);
        const addrVal = getVal(idxAddr);
        const statusRaw = getVal(idxStatus).toLowerCase();

        if (!sName) continue;

        const existing =
          (rowStudentId ? existingById.get(rowStudentId) : undefined) ||
          existingByAdm.get(adm.toLowerCase());

        if (!existing) {
          const admLower = adm.toLowerCase();
          if (seenInsertAdmNos.has(admLower)) {
            duplicateAdmSkipped.push(adm);
            continue;
          }
          seenInsertAdmNos.add(admLower);
        }

        let matchedClass: SchoolClass | null = null;
        if (clsText) {
          matchedClass = resolveClassFromExcel(clsText, secText);
          if (!matchedClass) {
            unmatchedClasses.add(secText ? `${clsText} - ${secText}` : clsText);
            skippedNoClass++;
            continue;
          }
        } else if (existing?.class_id) {
          matchedClass = classes.find((c) => c.id === existing.class_id) || null;
        } else if (selectedClassObj) {
          matchedClass = selectedClassObj;
        } else {
          skippedNoClass++;
          unmatchedClasses.add("(blank class)");
          continue;
        }

        const resolvedStatus = ["active", "inactive", "graduated"].includes(statusRaw)
          ? statusRaw
          : existing?.status || "active";

        const resolvedMonthlyFee = hasFeeCell
          ? feeVal
          : existing?.monthly_fee ?? 0;

        const recordPayload: Record<string, unknown> = {
          admission_no: adm,
          full_name: sName,
          class_id: matchedClass ? matchedClass.id : existing?.class_id || null,
          institution_id: activeInstitutionId,
          guardian_name: fName || null,
          date_of_birth: dobVal,
          gender: genVal || null,
          guardian_phone: phoneVal || null,
          email: emailVal || null,
          address: addrVal || null,
          status: resolvedStatus,
        };

        const extras: Array<[string, unknown]> = [
          ["father_name", fName || null],
          ["department", deptVal || existing?.department || null],
          ["roll_no", rNo || null],
          ["cnic_bform", cnicVal || null],
          ["blood_group", bloodVal || null],
          ["monthly_fee", resolvedMonthlyFee],
          ["username", loginUserVal || existing?.username || null],
        ];

        for (const [k, v] of extras) {
          if (availableCols.size === 0 || availableCols.has(k)) {
            recordPayload[k] = v;
          }
        }

        if (existing) {
          toUpdate.push({
            id: existing.id,
            payload: recordPayload,
            profileId: existing.profile_id,
            loginUserVal,
            loginPassVal,
          });
        } else {
          toInsert.push({
            payload: recordPayload,
            loginUserVal,
            loginPassVal,
            feeVal: resolvedMonthlyFee,
            resolvedStatus,
          });
        }
      }

      if (toInsert.length === 0 && toUpdate.length === 0) {
        const missingList =
          unmatchedClasses.size > 0
            ? ` Unmatched class name(s): ${Array.from(unmatchedClasses).join(", ")}.`
            : "";
        const dupList =
          duplicateAdmSkipped.length > 0
            ? ` Duplicate Admission No(s) skipped: ${duplicateAdmSkipped.join(", ")}.`
            : "";
        throw new Error(
          `No valid student rows were imported.${missingList}${dupList} Make sure the class names in your CSV match the Classes page.`
        );
      }

      const loginQueue: Array<{
        record_id: string;
        username: string;
        password: string;
      }> = [];

      const CHUNK_SIZE = 100;
      const insertedFeeBills: Array<Record<string, unknown>> = [];
      const todayIso = new Date().toISOString().slice(0, 10);
      const billMonth = getBillingMonthLabel(todayIso);
      const dueDate = getDefaultDueDateForMonth(todayIso);
      let feeBillWarning = "";

      for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
        const chunk = toInsert.slice(i, i + CHUNK_SIZE);
        const { data: insRows, error: insError } = await sb
          .from("students")
          .insert(chunk.map((item) => item.payload))
          .select("id, admission_no");

        if (insError) throw insError;

        const insertedIdByAdm = new Map(
          ((insRows || []) as Array<{ id: string; admission_no: string }>).map((r) => [
            r.admission_no.trim().toLowerCase(),
            r.id,
          ])
        );

        for (const item of chunk) {
          const admKey = String(item.payload.admission_no || "").trim().toLowerCase();
          const newId = insertedIdByAdm.get(admKey);
          if (!newId) continue;

          if (item.feeVal > 0 && item.resolvedStatus === "active") {
            insertedFeeBills.push({
              institution_id: activeInstitutionId,
              student_id: newId,
              amount: item.feeVal,
              due_date: dueDate,
              status: "unpaid",
              billing_month: billMonth,
            });
          }

          if (
            /^[a-z0-9._-]{3,30}$/.test(item.loginUserVal) &&
            item.loginPassVal.length >= 8
          ) {
            loginQueue.push({
              record_id: newId,
              username: item.loginUserVal,
              password: item.loginPassVal,
            });
          }
        }
      }

      if (insertedFeeBills.length > 0) {
        const { error: feeErr } = await sb
          .from("fee_records")
          .insert(insertedFeeBills);
        if (feeErr) {
          if (feeErr.message.includes("billing_month")) {
            const fallbackBills = insertedFeeBills.map(
              ({ billing_month: _bm, ...rest }) => rest
            );
            const { error: retryFeeErr } = await sb
              .from("fee_records")
              .insert(fallbackBills);
            if (retryFeeErr) {
              feeBillWarning = ` Note: Automatic fee bills could not be created (${retryFeeErr.message}). You can generate them from the Fees page.`;
            }
          } else {
            feeBillWarning = ` Note: Automatic fee bills could not be created (${feeErr.message}). You can generate them from the Fees page.`;
          }
        }
      }

      const UPDATE_BATCH = 20;
      for (let i = 0; i < toUpdate.length; i += UPDATE_BATCH) {
        const batch = toUpdate.slice(i, i + UPDATE_BATCH);
        await Promise.all(
          batch.map(async (item) => {
            const { error } = await sb
              .from("students")
              .update(item.payload)
              .eq("id", item.id)
              .eq("institution_id", activeInstitutionId);
            if (error) throw error;

            if (
              !item.profileId &&
              /^[a-z0-9._-]{3,30}$/.test(item.loginUserVal) &&
              item.loginPassVal.length >= 8
            ) {
              loginQueue.push({
                record_id: item.id,
                username: item.loginUserVal,
                password: item.loginPassVal,
              });
            }
          })
        );
      }

      const LOGIN_BATCH = 10;
      for (let i = 0; i < loginQueue.length; i += LOGIN_BATCH) {
        const batch = loginQueue.slice(i, i + LOGIN_BATCH);
        await Promise.allSettled(
          batch.map((acc) =>
            fetch("/api/login-accounts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                record_id: acc.record_id,
                username: acc.username,
                password: acc.password,
                account_type: "student",
                institution_id: activeInstitutionId,
              }),
            })
          )
        );
      }

      const skippedMsg =
        skippedNoClass > 0
          ? ` (${skippedNoClass} row(s) skipped due to unmatched class name: ${Array.from(
              unmatchedClasses
            ).join(", ")})`
          : "";

      const dupMsg =
        duplicateAdmSkipped.length > 0
          ? ` (${duplicateAdmSkipped.length} duplicate Admission No(s) skipped in CSV: ${duplicateAdmSkipped.join(", ")})`
          : "";

      setNotice({
        type: feeBillWarning ? "err" : "ok",
        text: `Imported "${file.name}"! Added ${toInsert.length} new student(s) and updated ${toUpdate.length} existing student(s).${skippedMsg}${dupMsg}${feeBillWarning}`,
      });
      await loadData(activeInstitutionId);
    } catch (err: unknown) {
      const realMessage =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to upload student Excel file.";

      setNotice({
        type: "err",
        text: `Upload failed: ${realMessage}`,
      });
    } finally {
      setUploadingExcel(false);
      e.target.value = "";
    }
  }

  /**
   * Unified multi-page PDF exporter supporting both A4 Landscape and A4 Portrait.
   */
  function exportCanvasesAsPdf(
    canvases: HTMLCanvasElement[],
    filenameBase: string,
    orientation: "landscape" | "portrait" = "landscape"
  ) {
    if (canvases.length === 0) return;

    const encoder = new TextEncoder();
    const parts: Uint8Array[] = [];
    const offsets: number[] = [];
    let pos = 0;

    const pushBytes = (bytes: Uint8Array) => {
      parts.push(bytes);
      pos += bytes.length;
    };

    const pushText = (str: string) => pushBytes(encoder.encode(str));

    const pdfW = orientation === "landscape" ? 842 : 595;
    const pdfH = orientation === "landscape" ? 595 : 842;
    const jpegQuality = orientation === "landscape" ? 0.9 : 0.92;

    const startObj = (objNum: number) => {
      offsets[objNum] = pos;
      pushText(`${objNum} 0 obj\n`);
    };

    pushText("%PDF-1.4\n");

    const pageCount = canvases.length;
    const kidsRefs: string[] = [];
    for (let i = 0; i < pageCount; i++) {
      kidsRefs.push(`${3 + i * 3} 0 R`);
    }

    startObj(1);
    pushText(`<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);

    startObj(2);
    pushText(
      `<< /Type /Pages /Kids [${kidsRefs.join(" ")}] /Count ${pageCount} >>\nendobj\n`
    );

    for (let i = 0; i < pageCount; i++) {
      const canvas = canvases[i];
      const pageObjNum = 3 + i * 3;
      const imgObjNum = pageObjNum + 1;
      const contentObjNum = pageObjNum + 2;

      const jpegDataUrl = canvas.toDataURL("image/jpeg", jpegQuality);
      const base64 = jpegDataUrl.split(",")[1];
      if (!base64) continue;
      const binaryStr = atob(base64);
      const imgBytes = new Uint8Array(binaryStr.length);
      for (let j = 0; j < binaryStr.length; j++) {
        imgBytes[j] = binaryStr.charCodeAt(j);
      }

      startObj(pageObjNum);
      pushText(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfW} ${pdfH}] /Resources << /XObject << /Im${i} ${imgObjNum} 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
      );

      startObj(imgObjNum);
      pushText(
        `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
      );
      pushBytes(imgBytes);
      pushText("\nendstream\nendobj\n");

      const stream = `q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n/Im${i} Do\nQ\n`;
      startObj(contentObjNum);
      pushText(
        `<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`
      );
    }

    const totalObjs = 2 + pageCount * 3 + 1;
    const xrefStart = pos;
    const pad = (n: number) => String(n).padStart(10, "0");

    pushText(`xref\n0 ${totalObjs}\n`);
    pushText(`0000000000 65535 f \n`);
    for (let i = 1; i < totalObjs; i++) {
      pushText(`${pad(offsets[i] || 0)} 00000 n \n`);
    }
    pushText(
      `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
    );

    const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
    const pdfBytes = new Uint8Array(totalLen);
    let offset = 0;
    for (const part of parts) {
      pdfBytes.set(part, offset);
      offset += part.length;
    }

    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filenameBase}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // --- CLASS-WISE AWARD LIST (A4 PORTRAIT PDF + DIRECT PRINT) ---
  async function handleDownloadAwardListPortraitPdf(
    mode: "download" | "print" = "download",
    variant: "general" | "exam" = "general"
  ) {
    const instName = activeInstitutionName();
    const logoImg = await loadImageForCanvas(activeInstitutionLogoUrl());
    const rowsToRender = filteredStudents;

    if (rowsToRender.length === 0) {
      setNotice({
        type: "err",
        text: "No students match the current filter to generate the Award List.",
      });
      return;
    }

    const groupedMap = new Map<string, { label: string; students: Student[] }>();
    for (const cls of classes) {
      const label = `${cls.name}${cls.section ? ` - ${cls.section}` : ""}`;
      const list = rowsToRender
        .filter((s) => s.class_id === cls.id)
        .sort((a, b) =>
          (a.roll_no || "").localeCompare(b.roll_no || "", undefined, {
            numeric: true,
            sensitivity: "base",
          })
        );
      if (list.length > 0) {
        groupedMap.set(cls.id, { label, students: list });
      }
    }

    const unassigned = rowsToRender.filter(
      (s) => !s.class_id || !classes.some((c) => c.id === s.class_id)
    );
    if (unassigned.length > 0) {
      groupedMap.set("unassigned", { label: "Unassigned Class", students: unassigned });
    }

    const groups = Array.from(groupedMap.values());
    const ROWS_PER_PAGE = 29;
    const width = 1190; // A4 Portrait 2x resolution
    const height = 1684;
    const marginX = 48;
    const tableW = width - marginX * 2;
    const rowHeight = 43;
    const tableTop = variant === "exam" ? 248 : 232;
    const tableHeaderHeight = 52;
    const canvases: HTMLCanvasElement[] = [];

    const isExam = variant === "exam";

    const colWidths = isExam
      ? [
          Math.round(tableW * 0.095),
          Math.round(tableW * 0.245),
          Math.round(tableW * 0.215),
          Math.round(tableW * 0.09),
          Math.round(tableW * 0.09),
          Math.round(tableW * 0.09),
          Math.round(tableW * 0.075),
          tableW -
            (Math.round(tableW * 0.095) +
              Math.round(tableW * 0.245) +
              Math.round(tableW * 0.215) +
              Math.round(tableW * 0.09) +
              Math.round(tableW * 0.09) +
              Math.round(tableW * 0.09) +
              Math.round(tableW * 0.075)),
        ]
      : [
          Math.round(tableW * 0.11),
          Math.round(tableW * 0.27),
          Math.round(tableW * 0.24),
          Math.round(tableW * 0.095),
          Math.round(tableW * 0.095),
          Math.round(tableW * 0.095),
          tableW -
            (Math.round(tableW * 0.11) +
              Math.round(tableW * 0.27) +
              Math.round(tableW * 0.24) +
              Math.round(tableW * 0.095) * 3),
        ];

    const headers = isExam
      ? ["Roll No", "Student Name", "Father Name", "Total", "Obt.", "%", "Grade", "Remarks"]
      : ["Roll No", "Student Name", "Father Name", "", "", "", ""];

    const colXs: number[] = [];
    let runningX = marginX;
    for (const cw of colWidths) {
      colXs.push(runningX);
      runningX += cw;
    }

    const totalPdfPages = groups.reduce(
      (sum, g) => sum + Math.max(1, Math.ceil(g.students.length / ROWS_PER_PAGE)),
      0
    );
    let currentPdfPage = 0;

    for (const group of groups) {
      const classPages = Math.max(1, Math.ceil(group.students.length / ROWS_PER_PAGE));

      for (let cpIdx = 0; cpIdx < classPages; cpIdx++) {
        currentPdfPage++;
        const slice = group.students.slice(
          cpIdx * ROWS_PER_PAGE,
          (cpIdx + 1) * ROWS_PER_PAGE
        );

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = "#b68d40";
        ctx.lineWidth = 4;
        ctx.strokeRect(14, 14, width - 28, height - 28);
        ctx.strokeStyle = "#e6d7b8";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(22, 22, width - 44, height - 44);

        drawHeaderLogo(ctx, logoImg, marginX, 42, 96);

        ctx.textAlign = "center";
        ctx.fillStyle = "#2b2115";
        ctx.font = "900 38px Georgia, 'Times New Roman', serif";
        ctx.fillText(instName.toUpperCase(), width / 2 + 20, 82);

        const badgeW = isExam ? 300 : 240;
        const badgeH = 38;
        const badgeX = width / 2 + 20 - badgeW / 2;
        const badgeY = 102;
        ctx.fillStyle = isExam ? "#1e3a63" : "#2b2115";
        ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
        ctx.strokeStyle = "#b68d40";
        ctx.lineWidth = 2;
        ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);

        ctx.fillStyle = "#f4dfad";
        ctx.font = "800 19px system-ui, -apple-system, sans-serif";
        ctx.fillText(isExam ? "EXAM AWARD LIST" : "AWARD LIST", width / 2 + 20, badgeY + 26);

        ctx.fillStyle = "#7d5b1b";
        ctx.font = "800 22px system-ui, -apple-system, sans-serif";
        ctx.fillText(`CLASS: ${group.label.toUpperCase()}`, width / 2 + 20, 172);

        ctx.fillStyle = "#5c4d3c";
        ctx.font = "600 15px system-ui, -apple-system, sans-serif";
        if (isExam) {
          ctx.fillText(
            `Session: ${academicSession}   |   Exam: ___________________   |   Subject: ___________________`,
            width / 2 + 20,
            200
          );
          ctx.fillText(
            `Total Marks: ________   |   Passing Marks: ________   |   Date: ______________`,
            width / 2 + 20,
            224
          );
        } else {
          ctx.fillText(
            `Session: ${academicSession}   |   Total Students: ${group.students.length}   |   Date: _________________`,
            width / 2 + 20,
            202
          );
        }

        const dividerY = isExam ? 236 : 218;
        ctx.strokeStyle = "#b68d40";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(marginX, dividerY);
        ctx.lineTo(width - marginX, dividerY);
        ctx.stroke();

        drawWatermarkLogo(ctx, logoImg, 0, 0, width, height, 420, 0.07);

        ctx.fillStyle = isExam ? "#eef3fa" : "#f7f2e7";
        ctx.fillRect(marginX, tableTop, tableW, tableHeaderHeight);
        ctx.strokeStyle = "#b68d40";
        ctx.lineWidth = 1.8;
        ctx.strokeRect(marginX, tableTop, tableW, tableHeaderHeight);

        ctx.fillStyle = "#2b2115";
        ctx.font = "800 15px system-ui, -apple-system, sans-serif";
        for (let c = 0; c < headers.length; c++) {
          if (c > 0) {
            ctx.beginPath();
            ctx.moveTo(colXs[c], tableTop);
            ctx.lineTo(colXs[c], tableTop + tableHeaderHeight);
            ctx.stroke();
          }
          if (headers[c]) {
            const isCentered = c === 0 || (isExam && c >= 3 && c <= 6);
            ctx.textAlign = isCentered ? "center" : "left";
            const tx = isCentered ? colXs[c] + colWidths[c] / 2 : colXs[c] + 10;
            ctx.fillText(headers[c], tx, tableTop + 32);
          }
        }

        let y = tableTop + tableHeaderHeight;
        for (let r = 0; r < slice.length; r++) {
          const st = slice[r];

          if (r % 2 === 1) {
            ctx.fillStyle = "#fcfaf5";
            ctx.fillRect(marginX, y, tableW, rowHeight);
          }

          ctx.strokeStyle = "#d9ccb4";
          ctx.lineWidth = 1.2;
          ctx.strokeRect(marginX, y, tableW, rowHeight);

          for (let c = 1; c < colXs.length; c++) {
            ctx.beginPath();
            ctx.moveTo(colXs[c], y);
            ctx.lineTo(colXs[c], y + rowHeight);
            ctx.stroke();
          }

          ctx.fillStyle = "#7d5b1b";
          ctx.textAlign = "center";
          ctx.font = "800 15px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            (st.roll_no || "").slice(0, 12),
            colXs[0] + colWidths[0] / 2,
            y + 27
          );

          ctx.fillStyle = "#2b2115";
          ctx.textAlign = "left";
          ctx.font = "700 14.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            (st.full_name || "Unnamed").slice(0, isExam ? 23 : 26),
            colXs[1] + 10,
            y + 27
          );

          ctx.fillStyle = "#4a3b28";
          ctx.font = "500 14px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            (st.father_name || st.guardian_name || "").slice(0, isExam ? 20 : 23),
            colXs[2] + 10,
            y + 27
          );

          y += rowHeight;
        }

        const footerY = height - 86;
        ctx.strokeStyle = "#e6d7b8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(marginX, footerY);
        ctx.lineTo(width - marginX, footerY);
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = "#5c4d3c";
        ctx.font = "600 14px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          isExam
            ? `Examiner / Subject Teacher: ___________________     Controller of Exams: ___________________`
            : `Class Teacher Signature: ______________________`,
          marginX,
          footerY + 34
        );

        ctx.textAlign = "right";
        ctx.fillText(
          `Page ${currentPdfPage} of ${totalPdfPages}  •  ${group.label}`,
          width - marginX,
          footerY + 34
        );

        canvases.push(canvas);
      }
    }

    const clsFilePart = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `_${selectedClassObj.section}` : ""}`
      : "All_Classes";
    const typeLabel = isExam ? "Exam_Award_List" : "Award_List";
    const cleanFilename = `${instName}_${clsFilePart}_${typeLabel}_Portrait`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    if (mode === "print") {
      const printWin = window.open("", "_blank");
      if (!printWin) {
        setNotice({
          type: "err",
          text: "Popup was blocked by your browser. Please allow popups for this site or use the Download PDF option instead.",
        });
        return;
      }
      const pagesHtml = canvases
        .map(
          (c) =>
            `<div style="page-break-after: always; margin: 0; padding: 0;"><img src="${c.toDataURL(
              "image/png"
            )}" style="width: 100%; height: auto; display: block;" /></div>`
        )
        .join("");
      printWin.document.write(
        `<!doctype html><html><head><title>${cleanFilename}</title><style>@page{size:portrait;margin:0;}body{margin:0;padding:0;}</style></head><body>${pagesHtml}<script>window.onload=function(){window.print();}</script></body></html>`
      );
      printWin.document.close();
      return;
    }

    exportCanvasesAsPdf(canvases, cleanFilename, "portrait");

    setNotice({
      type: "ok",
      text: `Downloaded "${cleanFilename}.pdf" in A4 Portrait (${totalPdfPages} page${
        totalPdfPages > 1 ? "s" : ""
      }) for ${groups.length} class(es)!`,
    });
  }

  // --- CLASS-WISE AWARD LIST (PRINTABLE EXCEL / CSV) ---
  function handleDownloadAwardListExcel(variant: "general" | "exam" = "general") {
    const instName = activeInstitutionName();
    const isExam = variant === "exam";
    const rowsToExport = [...filteredStudents].sort((a, b) => {
      const clsCmp = classLabel(a.class_id).localeCompare(classLabel(b.class_id));
      if (clsCmp !== 0) return clsCmp;
      return (a.roll_no || "").localeCompare(b.roll_no || "", undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });

    if (rowsToExport.length === 0) {
      setNotice({
        type: "err",
        text: "No students match the current filter to export.",
      });
      return;
    }

    const groupedMap = new Map<string, { label: string; students: Student[] }>();
    for (const cls of classes) {
      const label = `${cls.name}${cls.section ? ` - ${cls.section}` : ""}`;
      const list = rowsToExport.filter((s) => s.class_id === cls.id);
      if (list.length > 0) {
        groupedMap.set(cls.id, { label, students: list });
      }
    }
    const unassigned = rowsToExport.filter(
      (s) => !s.class_id || !classes.some((c) => c.id === s.class_id)
    );
    if (unassigned.length > 0) {
      groupedMap.set("unassigned", { label: "Unassigned Class", students: unassigned });
    }

    const groups = Array.from(groupedMap.values());
    const csvLines: string[] = [];

    for (const group of groups) {
      csvLines.push(`"${instName.replace(/"/g, '""')}"`);
      csvLines.push(isExam ? `"EXAM AWARD LIST"` : `"AWARD LIST"`);
      csvLines.push(
        isExam
          ? `"CLASS: ${group.label.replace(/"/g, '""')}","Session: ${academicSession}","Exam:","Subject:","Total Marks:"`
          : `"CLASS: ${group.label.replace(/"/g, '""')}","Session: ${academicSession}","Total Students: ${group.students.length}"`
      );
      csvLines.push(
        isExam
          ? `"Roll No","Student Name","Father Name","Total Marks","Obtained Marks","Percentage","Grade","Remarks"`
          : `"Roll No","Student Name","Father Name","","","",""`
      );

      group.students.forEach((st) => {
        const baseCols = [
          `"${(st.roll_no || "").replace(/"/g, '""')}"`,
          `"${(st.full_name || "").replace(/"/g, '""')}"`,
          `"${(st.father_name || st.guardian_name || "").replace(/"/g, '""')}"`,
        ];
        const emptyCols = isExam
          ? ['""', '""', '""', '""', '""']
          : ['""', '""', '""', '""'];
        csvLines.push([...baseCols, ...emptyCols].join(","));
      });

      csvLines.push("");
    }

    const clsName = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `-${selectedClassObj.section}` : ""}`
      : "All_Classes";
    const fileTag = isExam ? "Exam_Award_List" : "Award_List";

    const csvContent = "\uFEFF" + csvLines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${instName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_${clsName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_${fileTag}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setNotice({
      type: "ok",
      text: `Downloaded printable ${isExam ? "Exam " : ""}Award List (Excel / CSV) for "${clsName}" (${rowsToExport.length} student(s))!`,
    });
  }

  async function handleDownloadClassLoginPdf() {
    const instName = activeInstitutionName();
    const logoImg = await loadImageForCanvas(activeInstitutionLogoUrl());
    const clsName = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
      : "All Enrolled Classes";
    const cleanFilename = `${instName}_${clsName}_Student_Usernames_Passwords`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const rowsToRender = filteredStudents;
    const ROWS_PER_PAGE = 22;
    const totalPages = Math.max(1, Math.ceil(rowsToRender.length / ROWS_PER_PAGE));

    const width = 1684;
    const height = 1190;
    const rowHeight = 40;
    const tableTop = 162;
    const tableHeaderHeight = 42;
    const innerWidth = width - 88;
    const canvases: HTMLCanvasElement[] = [];

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const slice = rowsToRender.slice(
        pageIdx * ROWS_PER_PAGE,
        (pageIdx + 1) * ROWS_PER_PAGE
      );

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "#b68d40";
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, width - 20, height - 20);

      drawHeaderLogo(ctx, logoImg, 54, 34, 86);

      ctx.textAlign = "center";
      ctx.fillStyle = "#9c752b";
      ctx.font = "700 15px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${instName}  •  STUDENT PORTAL ACCESS & LOGIN CREDENTIALS`,
        width / 2,
        52
      );

      ctx.fillStyle = "#2b2115";
      ctx.font = "800 30px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `STUDENT USERNAMES & PASSWORDS — ${clsName.toUpperCase()}`,
        width / 2,
        92
      );

      ctx.fillStyle = "#5c4d3c";
      ctx.font = "600 17px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Total Accounts: ${rowsToRender.length}   |   Session: ${academicSession}   |   Page ${pageIdx + 1} of ${totalPages}`,
        width / 2,
        126
      );

      ctx.strokeStyle = "#e6d7b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(44, 144);
      ctx.lineTo(width - 44, 144);
      ctx.stroke();

      ctx.fillStyle = "#f7f2e7";
      ctx.fillRect(44, tableTop, innerWidth, tableHeaderHeight);
      ctx.strokeStyle = "#e4d7be";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(44, tableTop, innerWidth, tableHeaderHeight);

      const cols = [
        { label: "Adm No", x: 58 },
        { label: "Student Name", x: 58 + Math.round(innerWidth * 0.12) },
        { label: "Father Name", x: 58 + Math.round(innerWidth * 0.30) },
        { label: "Class / Dept", x: 58 + Math.round(innerWidth * 0.47) },
        { label: "Portal Username", x: 58 + Math.round(innerWidth * 0.65) },
        { label: "Initial Password", x: 58 + Math.round(innerWidth * 0.82) },
      ];

      ctx.textAlign = "left";
      ctx.fillStyle = "#5c4d3c";
      ctx.font = "700 16px system-ui, -apple-system, sans-serif";
      cols.forEach((c) => ctx.fillText(c.label, c.x, tableTop + 27));

      let y = tableTop + tableHeaderHeight;
      if (slice.length === 0) {
        ctx.fillStyle = "#7c6b56";
        ctx.font = "500 17px system-ui, -apple-system, sans-serif";
        ctx.fillText("No students found for the selected class.", 58, y + 27);
      } else {
        slice.forEach((st) => {
          ctx.strokeStyle = "#f0e8d8";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(44, y + rowHeight);
          ctx.lineTo(width - 44, y + rowHeight);
          ctx.stroke();

          ctx.fillStyle = "#5c4d3c";
          ctx.font = "600 15px system-ui, -apple-system, sans-serif";
          ctx.fillText(st.admission_no || "—", cols[0].x, y + 26);

          ctx.fillStyle = "#2b2115";
          ctx.font = "700 16px system-ui, -apple-system, sans-serif";
          ctx.fillText((st.full_name || "Unnamed").slice(0, 26), cols[1].x, y + 26);

          ctx.fillStyle = "#4a3b28";
          ctx.font = "500 15.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            (st.father_name || st.guardian_name || "—").slice(0, 24),
            cols[2].x,
            y + 26
          );
          ctx.fillText(
            `${classLabel(st.class_id)}${st.department ? ` (${st.department})` : ""}`.slice(0, 25),
            cols[3].x,
            y + 26
          );

          ctx.fillStyle = "#1e5b3f";
          ctx.font = "700 15.5px system-ui, -apple-system, sans-serif";
          ctx.fillText((st.profile_id ? resolveStudentLoginUsername(st) : "No login").slice(0, 26), cols[4].x, y + 26);

          ctx.fillStyle = st.portal_password ? "#735318" : "#7c6b56";
          ctx.font = st.portal_password
            ? "800 15.5px monospace"
            : "italic 14px system-ui, -apple-system, sans-serif";
          ctx.fillText(resolveStudentLoginPassword(st).slice(0, 22), cols[5].x, y + 26);

          y += rowHeight;
        });
      }

      const footerY = height - 88;
      ctx.strokeStyle = "#ede2cc";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(44, footerY);
      ctx.lineTo(width - 44, footerY);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#5c4d3c";
      ctx.font = "600 14.5px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${instName} • Saved passwords are initial defaults and may differ if changed by the student.`,
        44,
        footerY + 34
      );

      ctx.textAlign = "right";
      ctx.fillText(
        `Page ${pageIdx + 1} of ${totalPages}  •  IT Administrator / Registrar`,
        width - 44,
        footerY + 34
      );

      drawWatermarkLogo(ctx, logoImg, 0, 0, width, height, 480, 0.16);

      canvases.push(canvas);
    }

    exportCanvasesAsPdf(canvases, cleanFilename, "landscape");

    setNotice({
      type: "ok",
      text: `Downloaded "${cleanFilename}.pdf" (${totalPages} A4 Landscape page${
        totalPages > 1 ? "s" : ""
      }) with ${rowsToRender.length} student(s)!`,
    });
  }

  async function handleDownloadClassLandscapePdf() {
    const instName = activeInstitutionName();
    const logoImg = await loadImageForCanvas(activeInstitutionLogoUrl());
    const clsName = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}`
      : "All Enrolled Classes";
    const cleanFilename = `${instName}_${clsName}_Nominal_Roll_Landscape`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const rowsToRender = filteredStudents;
    const ROWS_PER_PAGE = 22;
    const totalPages = Math.max(1, Math.ceil(rowsToRender.length / ROWS_PER_PAGE));

    const width = 1684;
    const height = 1190;
    const rowHeight = 40;
    const tableTop = 162;
    const tableHeaderHeight = 42;
    const innerWidth = width - 88;
    const canvases: HTMLCanvasElement[] = [];

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const slice = rowsToRender.slice(
        pageIdx * ROWS_PER_PAGE,
        (pageIdx + 1) * ROWS_PER_PAGE
      );

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "#b68d40";
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, width - 20, height - 20);

      drawHeaderLogo(ctx, logoImg, 54, 34, 86);

      ctx.textAlign = "center";
      ctx.fillStyle = "#9c752b";
      ctx.font = "700 15px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${instName}  •  REGISTRAR & ADMISSIONS OFFICE`,
        width / 2,
        52
      );

      ctx.fillStyle = "#2b2115";
      ctx.font = "800 30px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `OFFICIAL CLASS STUDENT DIRECTORY — ${clsName.toUpperCase()}`,
        width / 2,
        92
      );

      ctx.fillStyle = "#5c4d3c";
      ctx.font = "600 17px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Total Students: ${rowsToRender.length}   |   Session: ${academicSession}   |   Generated: ${new Date().toLocaleDateString(
          "en-GB"
        )}   |   Page ${pageIdx + 1} of ${totalPages}`,
        width / 2,
        126
      );

      ctx.strokeStyle = "#e6d7b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(44, 144);
      ctx.lineTo(width - 44, 144);
      ctx.stroke();

      ctx.fillStyle = "#f7f2e7";
      ctx.fillRect(44, tableTop, innerWidth, tableHeaderHeight);
      ctx.strokeStyle = "#e4d7be";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(44, tableTop, innerWidth, tableHeaderHeight);

      const cols = [
        { label: "Adm No", x: 56 },
        { label: "Student Name", x: 56 + Math.round(innerWidth * 0.11) },
        { label: "Father Name", x: 56 + Math.round(innerWidth * 0.27) },
        { label: "Class", x: 56 + Math.round(innerWidth * 0.42) },
        { label: "Department", x: 56 + Math.round(innerWidth * 0.53) },
        { label: "Gender", x: 56 + Math.round(innerWidth * 0.66) },
        { label: "Monthly Fee", x: 56 + Math.round(innerWidth * 0.74) },
        { label: "Guardian Phone", x: 56 + Math.round(innerWidth * 0.85) },
      ];

      ctx.textAlign = "left";
      ctx.fillStyle = "#5c4d3c";
      ctx.font = "700 15.5px system-ui, -apple-system, sans-serif";
      cols.forEach((c) => ctx.fillText(c.label, c.x, tableTop + 27));

      let y = tableTop + tableHeaderHeight;
      if (slice.length === 0) {
        ctx.fillStyle = "#7c6b56";
        ctx.font = "500 17px system-ui, -apple-system, sans-serif";
        ctx.fillText("No students found for the selected filter.", 56, y + 27);
      } else {
        slice.forEach((st) => {
          ctx.strokeStyle = "#f0e8d8";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(44, y + rowHeight);
          ctx.lineTo(width - 44, y + rowHeight);
          ctx.stroke();

          ctx.fillStyle = "#5c4d3c";
          ctx.font = "600 14.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(st.admission_no || "—", cols[0].x, y + 26);

          ctx.fillStyle = "#2b2115";
          ctx.font = "700 15.5px system-ui, -apple-system, sans-serif";
          ctx.fillText((st.full_name || "Unnamed").slice(0, 24), cols[1].x, y + 26);

          ctx.fillStyle = "#4a3b28";
          ctx.font = "500 15px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            (st.father_name || st.guardian_name || "—").slice(0, 22),
            cols[2].x,
            y + 26
          );
          ctx.fillText(classLabel(st.class_id).slice(0, 16), cols[3].x, y + 26);

          ctx.fillStyle = "#735318";
          ctx.font = "700 14.5px system-ui, -apple-system, sans-serif";
          ctx.fillText((st.department || "—").slice(0, 18), cols[4].x, y + 26);

          ctx.fillStyle = "#4a3b28";
          ctx.font = "500 14.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(st.gender || "—", cols[5].x, y + 26);

          ctx.fillStyle = "#1e5b3f";
          ctx.font = "700 15px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            st.monthly_fee > 0
              ? `Rs. ${st.monthly_fee.toLocaleString("en-PK")}`
              : "—",
            cols[6].x,
            y + 26
          );

          ctx.fillStyle = "#4a3b28";
          ctx.font = "600 14.5px system-ui, -apple-system, sans-serif";
          ctx.fillText(st.guardian_phone || st.phone || "—", cols[7].x, y + 26);

          y += rowHeight;
        });
      }

      const footerY = height - 88;
      ctx.strokeStyle = "#ede2cc";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(44, footerY);
      ctx.lineTo(width - 44, footerY);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#5c4d3c";
      ctx.font = "600 14.5px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Official ${instName} Student Nominal Roll • Verified by Admissions & Registrar Office`,
        44,
        footerY + 34
      );

      ctx.textAlign = "right";
      ctx.fillText(
        `Page ${pageIdx + 1} of ${totalPages}  •  Principal / Registrar Signature`,
        width - 44,
        footerY + 34
      );

      drawWatermarkLogo(ctx, logoImg, 0, 0, width, height, 480, 0.16);

      canvases.push(canvas);
    }

    exportCanvasesAsPdf(canvases, cleanFilename, "landscape");

    setNotice({
      type: "ok",
      text: `Downloaded "${cleanFilename}.pdf" (${totalPages} A4 Landscape page${
        totalPages > 1 ? "s" : ""
      }) with ${rowsToRender.length} student(s)!`,
    });
  }

  async function handleDownloadClassWiseFullDetailsPdf() {
    const instName = activeInstitutionName();
    const logoImg = await loadImageForCanvas(activeInstitutionLogoUrl());
    const clsNameForFile = selectedClassObj
      ? `${selectedClassObj.name}${selectedClassObj.section ? `_${selectedClassObj.section}` : ""}`
      : "All_Classes_Separate";
    const cleanFilename = `${instName}_${clsNameForFile}_Complete_Admission_Details`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const rowsToRender = filteredStudents;
    if (rowsToRender.length === 0) {
      setNotice({
        type: "err",
        text: "No students match the current filter to export.",
      });
      return;
    }

    const groupedMap = new Map<string, { label: string; students: Student[] }>();
    for (const cls of classes) {
      const label = `${cls.name}${cls.section ? ` - ${cls.section}` : ""}`;
      const list = rowsToRender.filter((s) => s.class_id === cls.id);
      if (list.length > 0) {
        groupedMap.set(cls.id, { label, students: list });
      }
    }
    const unassigned = rowsToRender.filter(
      (s) => !s.class_id || !classes.some((c) => c.id === s.class_id)
    );
    if (unassigned.length > 0) {
      groupedMap.set("unassigned", { label: "Unassigned Class", students: unassigned });
    }

    const groups = Array.from(groupedMap.values());
    const CARDS_PER_PAGE = 5;
    const width = 1684;
    const height = 1190;
    const canvases: HTMLCanvasElement[] = [];

    const totalPdfPages = groups.reduce(
      (sum, g) => sum + Math.max(1, Math.ceil(g.students.length / CARDS_PER_PAGE)),
      0
    );
    let currentPdfPage = 0;

    for (const group of groups) {
      const classPageCount = Math.max(1, Math.ceil(group.students.length / CARDS_PER_PAGE));

      for (let cpIdx = 0; cpIdx < classPageCount; cpIdx++) {
        currentPdfPage++;
        const slice = group.students.slice(
          cpIdx * CARDS_PER_PAGE,
          (cpIdx + 1) * CARDS_PER_PAGE
        );

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);

        ctx.strokeStyle = "#b68d40";
        ctx.lineWidth = 4;
        ctx.strokeRect(10, 10, width - 20, height - 20);

        drawHeaderLogo(ctx, logoImg, 54, 30, 84);

        ctx.textAlign = "center";
        ctx.fillStyle = "#9c752b";
        ctx.font = "700 15px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          `${instName}  •  COMPLETE STUDENT ADMISSION RECORDS (CLASS-WISE)`,
          width / 2,
          50
        );

        ctx.fillStyle = "#2b2115";
        ctx.font = "800 28px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          `CLASS: ${group.label.toUpperCase()} — FULL ADMISSION DETAILS`,
          width / 2,
          88
        );

        ctx.fillStyle = "#5c4d3c";
        ctx.font = "600 16px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          `Students in Class: ${group.students.length}   |   Class Page ${cpIdx + 1} of ${classPageCount}   |   Session: ${academicSession}   |   PDF Page ${currentPdfPage} of ${totalPdfPages}`,
          width / 2,
          120
        );

        ctx.strokeStyle = "#e6d7b8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(44, 138);
        ctx.lineTo(width - 44, 138);
        ctx.stroke();

        const cardX = 44;
        const cardW = width - 88;
        const cardH = 176;
        const cardGap = 14;
        let cardY = 154;

        slice.forEach((st, idxOnPage) => {
          const serial = cpIdx * CARDS_PER_PAGE + idxOnPage + 1;

          ctx.fillStyle = "#fffdf9";
          ctx.fillRect(cardX, cardY, cardW, cardH);
          ctx.strokeStyle = "#dccfb8";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cardX, cardY, cardW, cardH);

          ctx.fillStyle = "#f7f2e7";
          ctx.fillRect(cardX, cardY, cardW, 34);
          ctx.strokeStyle = "#e4d7be";
          ctx.beginPath();
          ctx.moveTo(cardX, cardY + 34);
          ctx.lineTo(cardX + cardW, cardY + 34);
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.fillStyle = "#2b2115";
          ctx.font = "800 16px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            `#${serial}  ${st.full_name || "Unnamed Student"}`,
            cardX + 16,
            cardY + 23
          );

          ctx.textAlign = "right";
          ctx.fillStyle = "#735318";
          ctx.font = "700 14px system-ui, -apple-system, sans-serif";
          ctx.fillText(
            `Adm No: ${st.admission_no || "—"}   |   Roll No: ${st.roll_no || "—"}   |   Status: ${(st.status || "active").toUpperCase()}`,
            cardX + cardW - 16,
            cardY + 22
          );

          const colX = [
            cardX + 16,
            cardX + 16 + Math.round((cardW - 32) * 0.25),
            cardX + 16 + Math.round((cardW - 32) * 0.50),
            cardX + 16 + Math.round((cardW - 32) * 0.75),
          ];

          const drawField = (
            colIdx: number,
            rowOffsetY: number,
            label: string,
            value: string,
            color = "#2b2115"
          ) => {
            const x = colX[colIdx];
            ctx.textAlign = "left";
            ctx.fillStyle = "#7a6850";
            ctx.font = "700 11.5px system-ui, -apple-system, sans-serif";
            ctx.fillText(label, x, cardY + rowOffsetY);
            ctx.fillStyle = color;
            ctx.font = "600 13.5px system-ui, -apple-system, sans-serif";
            ctx.fillText((value || "—").slice(0, 34), x, cardY + rowOffsetY + 17);
          };

          drawField(0, 56, "FATHER / GUARDIAN NAME", st.father_name || st.guardian_name || "—");
          drawField(1, 56, "CLASS & SECTION", classLabel(st.class_id));
          drawField(2, 56, "DEPARTMENT", st.department || "—", "#1e3a63");
          drawField(
            3,
            56,
            "MONTHLY / ANNUAL FEE",
            st.monthly_fee > 0
              ? `Rs. ${st.monthly_fee.toLocaleString("en-PK")}/mo (Rs. ${(st.monthly_fee * 12).toLocaleString("en-PK")}/yr)`
              : "Not set",
            "#1e5b3f"
          );

          drawField(
            0,
            100,
            "DATE OF BIRTH (AGE)",
            st.date_of_birth
              ? `${formatDateDisplay(st.date_of_birth)} (${calculateAge(st.date_of_birth)})`
              : "—"
          );
          drawField(1, 100, "ADMISSION DATE", formatDateDisplay(st.admission_date));
          drawField(2, 100, "GENDER  /  BLOOD GROUP", `${st.gender || "—"}  /  ${st.blood_group || "—"}`);
          drawField(3, 100, "B-FORM / CNIC NUMBER", st.cnic_bform || "—");

          drawField(0, 144, "GUARDIAN PHONE / WHATSAPP", st.guardian_phone || st.phone || "—");
          drawField(1, 144, "STUDENT / PARENT EMAIL", st.email || "—");
          drawField(
            2,
            144,
            "PORTAL USERNAME / INITIAL PASS",
            `${resolveStudentLoginUsername(st)}  /  ${st.portal_password || "Not saved"}`,
            "#1e5b3f"
          );
          drawField(3, 144, "RESIDENTIAL ADDRESS", st.address || "—");

          cardY += cardH + cardGap;
        });

        const footerY = height - 68;
        ctx.strokeStyle = "#ede2cc";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(44, footerY);
        ctx.lineTo(width - 44, footerY);
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.fillStyle = "#5c4d3c";
        ctx.font = "600 14px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          `${instName} • Complete Admission Details (Class-Wise) • Generated: ${new Date().toLocaleDateString("en-GB")}`,
          44,
          footerY + 28
        );

        ctx.textAlign = "right";
        ctx.fillText(
          `PDF Page ${currentPdfPage} of ${totalPdfPages}  •  Principal / Registrar Signature`,
          width - 44,
          footerY + 28
        );

        drawWatermarkLogo(ctx, logoImg, 0, 0, width, height, 480, 0.16);

        canvases.push(canvas);
      }
    }

    exportCanvasesAsPdf(canvases, cleanFilename, "landscape");

    setNotice({
      type: "ok",
      text: `Downloaded "${cleanFilename}.pdf" with complete admission details for ${groups.length} class(es) (${rowsToRender.length} students across ${totalPdfPages} A4 Landscape pages)!`,
    });
  }

  function drawSingleFeeSlipCard(
    ctx: CanvasRenderingContext2D,
    st: Student,
    logoImg: HTMLImageElement | null,
    instName: string,
    x: number,
    y: number,
    w: number,
    h: number,
    previousUnpaid: UnpaidFeeRow[] = []
  ) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const billMonth = getBillingMonthLabel(todayIso);
    const dueDate = getDefaultDueDateForMonth(todayIso);
    const receiptNo = `FEE-${new Date().getFullYear()}-${(st.admission_no || "000").replace(/[^a-zA-Z0-9]/g, "")}`;
    const feeAmt = Math.max(0, Number(st.monthly_fee) || 0);

    const prevBalanceTotal = previousUnpaid.reduce((sum, r) => sum + r.amount, 0);
    const grandTotal = feeAmt + prevBalanceTotal;

    const prevMonthsText =
      previousUnpaid.length > 0
        ? previousUnpaid
            .map(
              (r) =>
                `${r.billing_month || (r.due_date ? getBillingMonthLabel(r.due_date) : "Previous")}`
            )
            .join(", ")
        : "";

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#b68d40";
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = "#e6d7b8";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);

    drawHeaderLogo(ctx, logoImg, x + 22, y + 24, 72);
    ctx.textAlign = "center";
    ctx.fillStyle = "#9c752b";
    ctx.font = "700 13px system-ui, -apple-system, sans-serif";
    ctx.fillText("OFFICIAL STUDENT FEE SLIP / CHALLAN", x + w / 2 + 16, y + 46);

    ctx.fillStyle = "#2b2115";
    ctx.font = "800 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(instName.slice(0, 30), x + w / 2 + 16, y + 76);

    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `${billMonth}  |  Session: ${academicSession}  |  Slip: ${receiptNo}`,
      x + w / 2 + 16,
      y + 100
    );

    ctx.strokeStyle = "#b68d40";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 116);
    ctx.lineTo(x + w - 22, y + 116);
    ctx.stroke();

    const infoX = x + 22;
    const infoY = y + 132;
    const infoW = w - 44;
    const infoH = 166;
    ctx.fillStyle = "#faf6ed";
    ctx.fillRect(infoX, infoY, infoW, infoH);
    ctx.strokeStyle = "#dccfb8";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(infoX, infoY, infoW, infoH);

    const drawField = (fx: number, fy: number, label: string, val: string) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#7a6850";
      ctx.font = "700 11px system-ui, -apple-system, sans-serif";
      ctx.fillText(label, fx, fy);
      ctx.fillStyle = "#2b2115";
      ctx.font = "700 14.5px system-ui, -apple-system, sans-serif";
      ctx.fillText((val || "—").slice(0, 26), fx, fy + 20);
    };

    const c1 = infoX + 16;
    const c2 = infoX + Math.round(infoW * 0.52);

    drawField(c1, infoY + 26, "STUDENT NAME", st.full_name || "Unnamed Student");
    drawField(c2, infoY + 26, "FATHER / GUARDIAN", st.father_name || st.guardian_name || "—");
    drawField(c1, infoY + 78, "ADMISSION / ROLL NO", `${st.admission_no || "—"} ${st.roll_no ? `(#${st.roll_no})` : ""}`);
    drawField(c2, infoY + 78, "CLASS & SECTION", classLabel(st.class_id));
    drawField(c1, infoY + 130, "DEPARTMENT", st.department || "—");
    drawField(c2, infoY + 130, "GUARDIAN PHONE", st.guardian_phone || st.phone || "—");

    const tblY = infoY + infoH + 20;
    ctx.fillStyle = "#2b2115";
    ctx.fillRect(infoX, tblY, infoW, 38);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 13.5px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("FEE DESCRIPTION", infoX + 16, tblY + 24);
    ctx.textAlign = "right";
    ctx.fillText("AMOUNT (PKR)", infoX + infoW - 16, tblY + 24);

    let currRowY = tblY + 38;
    const drawFeeRow = (
      desc: string,
      amt: string,
      opts?: { bold?: boolean; highlight?: "total" | "due" }
    ) => {
      const rowH = 44;
      if (opts?.highlight === "total") {
        ctx.fillStyle = "#e7f6ee";
      } else if (opts?.highlight === "due") {
        ctx.fillStyle = "#fff5f5";
      } else {
        ctx.fillStyle = "#ffffff";
      }
      ctx.fillRect(infoX, currRowY, infoW, rowH);
      ctx.strokeStyle = "#e4d7be";
      ctx.lineWidth = 1;
      ctx.strokeRect(infoX, currRowY, infoW, rowH);

      ctx.textAlign = "left";
      ctx.fillStyle =
        opts?.highlight === "total"
          ? "#1e5b3f"
          : opts?.highlight === "due"
          ? "#992626"
          : "#2b2115";
      ctx.font = opts?.bold
        ? "800 14.5px system-ui, -apple-system, sans-serif"
        : "600 13.5px system-ui, -apple-system, sans-serif";
      ctx.fillText(desc.slice(0, 56), infoX + 16, currRowY + 27);

      ctx.textAlign = "right";
      ctx.fillText(amt, infoX + infoW - 16, currRowY + 27);
      currRowY += rowH;
    };

    drawFeeRow(
      `Monthly Tuition Fee — ${billMonth}`,
      `Rs. ${feeAmt.toLocaleString("en-PK")}`
    );

    if (previousUnpaid.length > 0) {
      drawFeeRow(
        `Previous Remaining Balance (${prevMonthsText})`,
        `Rs. ${prevBalanceTotal.toLocaleString("en-PK")}`,
        { bold: true, highlight: "due" }
      );
    }

    drawFeeRow(
      "Annual Fee Reference (12 Months)",
      `Rs. ${(feeAmt * 12).toLocaleString("en-PK")}`
    );

    drawFeeRow(
      `Due: ${formatDateDisplay(dueDate)}  |  ${previousUnpaid.length > 0 ? "TOTAL WITH ARREARS" : "PAYABLE"}`,
      `TOTAL: Rs. ${grandTotal.toLocaleString("en-PK")}`,
      { bold: true, highlight: "total" }
    );

    ctx.textAlign = "left";
    ctx.fillStyle = "#5c4d3c";
    ctx.font = "600 12.5px system-ui, -apple-system, sans-serif";
    const noteStartY = currRowY + 28;
    ctx.fillText(
      "Note: Please pay before the due date at the Accounts Office or Bank Counter.",
      infoX,
      noteStartY
    );
    ctx.fillText(
      `Portal Username: ${resolveStudentLoginUsername(st)}`,
      infoX,
      noteStartY + 22
    );

    if (previousUnpaid.length > 0) {
      const breakdownLine = previousUnpaid
        .map(
          (r) =>
            `${r.billing_month || (r.due_date ? getBillingMonthLabel(r.due_date) : "Prev")}: Rs. ${r.amount.toLocaleString("en-PK")}`
        )
        .join("  |  ");
      ctx.fillStyle = "#992626";
      ctx.font = "700 11.5px system-ui, -apple-system, sans-serif";
      ctx.fillText(`Arrears Details: ${breakdownLine}`.slice(0, 78), infoX, noteStartY + 46);
    }

    const footerBoxY = y + h - 92;
    ctx.fillStyle = "#faf6ed";
    ctx.fillRect(infoX, footerBoxY, infoW, 48);
    ctx.strokeStyle = "#e4d7be";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(infoX, footerBoxY, infoW, 48);

    ctx.textAlign = "center";
    ctx.fillStyle = "#7a6850";
    ctx.font = "700 12.5px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "This is a computer-generated fee slip. No signature is required.",
      x + w / 2,
      footerBoxY + 29
    );

    drawWatermarkLogo(ctx, logoImg, x, y, w, h, 340, 0.16);
  }

  async function handleDownloadAllFeeSlipsTwoColPdf() {
    const instName = activeInstitutionName();
    const logoImg = await loadImageForCanvas(activeInstitutionLogoUrl());
    const rows = filteredStudents;
    if (rows.length === 0) {
      setNotice({ type: "err", text: "No students match the current filter." });
      return;
    }

    const billMonth = getBillingMonthLabel(new Date().toISOString().slice(0, 10));
    const unpaidMap = await fetchUnpaidBalancesMap(
      selectedInstitutionId,
      rows.map((s) => s.id),
      billMonth
    );

    const width = 1684;
    const height = 1190;
    const padX = 28;
    const padY = 28;
    const gapX = 24;
    const slipW = (width - padX * 2 - gapX) / 2;
    const slipH = height - padY * 2;
    const canvases: HTMLCanvasElement[] = [];

    for (let i = 0; i < rows.length; i += 2) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      drawSingleFeeSlipCard(
        ctx,
        rows[i],
        logoImg,
        instName,
        padX,
        padY,
        slipW,
        slipH,
        unpaidMap.get(rows[i].id) || []
      );

      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = "#b8a88e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2, padY);
      ctx.lineTo(width / 2, height - padY);
      ctx.stroke();
      ctx.restore();

      if (rows[i + 1]) {
        drawSingleFeeSlipCard(
          ctx,
          rows[i + 1],
          logoImg,
          instName,
          padX + slipW + gapX,
          padY,
          slipW,
          slipH,
          unpaidMap.get(rows[i + 1].id) || []
        );
      }

      canvases.push(canvas);
    }

    const cleanName = `${instName}_Fee_Slips_2Col`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");
    exportCanvasesAsPdf(canvases, cleanName, "landscape");

    setNotice({
      type: "ok",
      text: `Downloaded "${cleanName}.pdf" — ${rows.length} fee slips arranged in 2 columns (${canvases.length} A4 Landscape pages) with real unpaid & partial arrears included!`,
    });
  }

  async function handleDownloadStudentFeeSlipPdf(st: Student) {
    const instName = activeInstitutionName();
    const logoImg = await loadImageForCanvas(activeInstitutionLogoUrl());
    const todayIso = new Date().toISOString().slice(0, 10);
    const billMonth = getBillingMonthLabel(todayIso);
    const receiptNo = `FEE-${new Date().getFullYear()}-${(st.admission_no || "000").replace(/[^a-zA-Z0-9]/g, "")}`;
    const cleanFilename = `${instName}_${st.full_name || st.admission_no}_Fee_Slip_${billMonth}`
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "");

    const unpaidMap = await fetchUnpaidBalancesMap(
      selectedInstitutionId,
      [st.id],
      billMonth
    );

    const width = 1684;
    const height = 1190;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    const slipW = 920;
    const slipH = height - 80;
    const startX = (width - slipW) / 2;
    const startY = 40;

    drawSingleFeeSlipCard(
      ctx,
      st,
      logoImg,
      instName,
      startX,
      startY,
      slipW,
      slipH,
      unpaidMap.get(st.id) || []
    );

    exportCanvasesAsPdf([canvas], cleanFilename, "landscape");

    setNotice({
      type: "ok",
      text: `Downloaded Fee Slip PDF for ${st.full_name || st.admission_no} (${receiptNo})!`,
    });
  }

  function handlePrintNominalRoll() {
    const originalTitle = document.title;
    document.title = `${activeInstitutionName().replace(/[^a-zA-Z0-9_-]+/g, "_")}_Class_Student_Directory`;
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = originalTitle;
      }, 600);
    }, 60);
  }

  function handleToggleAwardList() {
    setShowAwardList((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          document
            .getElementById("student-award-list-panel")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
      }
      return next;
    });
  }

  const activeCount = students.filter((s) => (s.status || "active") === "active").length;
  const maleCount = students.filter((s) => (s.gender || "").toLowerCase() === "male").length;
  const femaleCount = students.filter((s) => (s.gender || "").toLowerCase() === "female").length;

  const parsedFormMonthlyFee = Math.max(0, Number(monthlyFee) || 0);
  const annualFeePreview = parsedFormMonthlyFee * 12;
  const currentLogoUrl = activeInstitutionLogoUrl();

  if (!authorized) {
    return (
      <div style={{ padding: 40, background: "#faf8f3", minHeight: "100vh", color: "#5c4d3c" }}>
        Verifying administrator access...
      </div>
    );
  }

  return (
    <div style={pageShell} className="zst-shell">
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .zst-shell, .zst-shell * {
          box-sizing: border-box;
        }
        .zst-quick-actions {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 10px;
          margin-top: 16px;
        }
        @media (min-width: 640px) {
          .zst-quick-actions {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .zst-quick-actions {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }
        .zst-kpi-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-top: 16px;
        }
        @media (min-width: 768px) {
          .zst-kpi-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 14px;
          }
        }
        .zst-filter-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        @media (min-width: 640px) {
          .zst-filter-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .zst-filter-grid {
            grid-template-columns: repeat(6, minmax(0, 1fr));
          }
        }
        .zst-form-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        @media (min-width: 640px) {
          .zst-form-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .zst-form-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        .zst-desktop-table {
          display: none;
        }
        .zst-mobile-cards {
          display: grid;
          gap: 10px;
        }
        @media (min-width: 768px) {
          .zst-desktop-table {
            display: block;
            width: 100%;
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
          }
          .zst-mobile-cards {
            display: none;
          }
        }
        @media print {
          @page {
            size: landscape;
            margin: 0;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          .zamora-global-back-bar,
          .no-print {
            display: none !important;
          }
          .zst-shell {
            padding: 0 !important;
            background: #ffffff !important;
          }
          #printable-students-card {
            border: 2px solid #b68d40 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            padding: 16px !important;
          }
          .zst-desktop-table {
            display: block !important;
            overflow: visible !important;
          }
          .zst-mobile-cards {
            display: none !important;
          }
          #printable-students-card table {
            min-width: 0 !important;
            width: 100% !important;
          }
        }
      `}</style>

      {/* HIDDEN EXCEL / CSV FILE INPUT FOR DIRECT UPLOAD */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.txt"
        onChange={handleDirectExcelUpload}
        style={{ display: "none" }}
      />

      {/* HIDDEN STUDENT PHOTO INPUTS */}
      <input
        ref={photoUploadRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handlePhotoSelected(e)}
        style={{ display: "none" }}
      />
      <input
        ref={photoCameraRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={(e) => void handlePhotoSelected(e)}
        style={{ display: "none" }}
      />

      <div style={containerStyle}>
        {/* LUXURY HERO HEADER WITH 4 CLEAN PRIMARY ACTIONS */}
        <header style={headerCard} className="no-print">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0, flex: "1 1 260px" }}>
              {currentLogoUrl && (
                <img
                  src={currentLogoUrl}
                  alt={activeInstitutionName()}
                  style={{
                    width: 60,
                    height: 60,
                    objectFit: "contain",
                    borderRadius: 12,
                    border: "1px solid #e6dcc8",
                    background: "#ffffff",
                    padding: 4,
                    flexShrink: 0,
                  }}
                />
              )}
              <div style={{ minWidth: 0 }}>
                <div style={eyebrowBadge}>
                  <Sparkles size={13} /> {activeInstitutionName()} • SESSION {academicSession}
                </div>
                <h1 style={titleStyle}>Student Directory &amp; Class Rosters</h1>
                <p style={subtitleStyle}>
                  Admit students with safe auto-IDs, promote entire classes in one click, import from Excel, share credentials on WhatsApp, and export accurate PDFs, Award Lists &amp; fee slips.
                </p>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={loading || refreshing || !selectedInstitutionId}
                style={backBtn}
                title="Reload students and classes"
              >
                <RefreshCw
                  size={15}
                  style={refreshing ? { animation: "spin 0.8s linear infinite" } : undefined}
                />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
              <Link href="/" style={backBtn}>
                <ArrowLeft size={16} /> Admin Overview
              </Link>
            </div>
          </div>

          {/* 4 DEDICATED PRIMARY ACTION BUTTONS */}
          <div className="zst-quick-actions">
            <button
              type="button"
              onClick={openNewAdmissionForm}
              disabled={!selectedInstitutionId}
              style={actionCardPrimary}
            >
              <Plus size={18} />
              <span>Add New Student</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingExcel || !selectedInstitutionId}
              style={actionCardExcel}
            >
              <Upload size={18} />
              <span>
                {uploadingExcel ? "Importing Excel..." : "Import Class from Excel"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleAwardList}
              disabled={!selectedInstitutionId}
              style={actionCardGold}
            >
              <Trophy size={18} />
              <span>
                {showAwardList ? "Hide Student Award List" : "Student Award List"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadClassLoginPdf()}
              disabled={!selectedInstitutionId}
              style={actionCardCredential}
            >
              <KeyRound size={18} />
              <span>Export Login Credentials PDF</span>
            </button>
          </div>

          {/* HELPER BAR FOR BLANK EXCEL TEMPLATE */}
          <div
            style={{
              marginTop: 12,
              padding: "9px 12px",
              borderRadius: 10,
              background: "#faf6ed",
              border: "1px dashed #dccfb8",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              fontSize: 12.5,
              color: "#5c4d3c",
            }}
          >
            <span>
              <strong>Bulk Add Whole Class:</strong> 1) Download the Excel template → 2) Fill in your students &amp; save as CSV → 3) Click <strong>Import Class from Excel</strong> above.
            </span>
            <button
              type="button"
              onClick={handleDownloadClassExcel}
              disabled={!selectedInstitutionId}
              style={miniExcelBtn}
            >
              <Download size={14} /> Download Excel Template ({filteredStudents.length})
            </button>
          </div>

          <div className="zst-kpi-grid">
            <div style={kpiBox}>
              <span style={kpiLabel}>Total Enrolled</span>
              <strong style={kpiValue}>{loading ? "—" : students.length}</strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Active Students</span>
              <strong style={{ ...kpiValue, color: "#1e5b3f" }}>
                {loading ? "—" : activeCount}
              </strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Boys / Girls</span>
              <strong style={kpiValue}>
                {loading ? "—" : `${maleCount} / ${femaleCount}`}
              </strong>
            </div>
            <div style={kpiBox}>
              <span style={kpiLabel}>Filtered Roster</span>
              <strong style={kpiValue}>{loading ? "—" : filteredStudents.length}</strong>
            </div>
          </div>
        </header>

        {/* PLATFORM OWNER INSTITUTION CAMPUS SELECTOR */}
        {userRole === "platform_owner" && institutions.length > 0 && (
          <section style={tenantBarStyle} className="no-print">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Building2 size={16} color="#8f6922" />
              <span style={{ fontSize: 12, fontWeight: 800, color: "#6b4f26", letterSpacing: 0.4, textTransform: "uppercase" }}>
                Viewing Institution Campus
              </span>
            </div>
            <select
              value={selectedInstitutionId}
              onChange={(e) => void handleInstitutionSwitch(e.target.value)}
              style={{ ...inputStyle, marginTop: 0, width: "auto", minWidth: 240, fontWeight: 700 }}
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name} {inst.code ? `(${inst.code})` : ""}
                </option>
              ))}
            </select>
          </section>
        )}

        {notice && (
          <div
            className="no-print"
            role="status"
            style={{
              ...noticeBanner,
              background: notice.type === "ok" ? "#f4fbf7" : "#fff5f5",
              borderColor: notice.type === "ok" ? "#b7dec8" : "#f1c2c2",
              color: notice.type === "ok" ? "#1e5b3f" : "#992626",
            }}
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              style={{ border: 0, background: "transparent", color: "inherit", fontWeight: 700, fontSize: 18, cursor: "pointer" }}
              aria-label="Close notice"
            >
              ×
            </button>
          </div>
        )}

        {newLogin && (
          <div className="no-print" style={{ ...noticeBanner, background: "#faf6ed", borderColor: "#c59b43", flexWrap: "wrap" }}>
            <span style={{ flex: 1, minWidth: 200 }}>
              Send {newLogin.student.full_name}&apos;s login details.
            </span>
            <button type="button" style={whatsappPrimaryBtn} onClick={() => handleSendWelcomeWhatsApp(newLogin.student, newLogin.password)}>
              <MessageCircle size={15} /> Send on WhatsApp
            </button>
            <button type="button" style={backBtn} onClick={() => setNewLogin(null)}>
              Done
            </button>
          </div>
        )}

        {/* CLASS-WISE AWARD LIST PANEL */}
        {showAwardList && selectedInstitutionId && (
          <div id="student-award-list-panel">
            <ClassAwardList
              institutionId={selectedInstitutionId}
              institutionName={activeInstitutionName()}
              initialClassId={selectedClassId}
              onClose={() => setShowAwardList(false)}
            />
          </div>
        )}

        {/* ADD / EDIT STUDENT ADMISSION FORM */}
        {showForm && (
          <section id="student-admission-form-section" style={cardStyle} className="no-print">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <div>
                <h2 style={sectionHeading}>
                  <UserCheck size={20} color="#b68d40" />
                  <span>
                    {editingStudentId
                      ? `Edit Student Profile — ${fullName}`
                      : "Add New Student Admission"}
                  </span>
                </h2>
                <p style={mutedText}>
                  Set the student&apos;s photo, class, department, monthly fee, and login credentials. Their monthly fee is used automatically for monthly fee slip generation.
                </p>
              </div>
              <button type="button" onClick={resetForm} style={backBtn}>
                <X size={15} /> Close Form
              </button>
            </div>

            {/* STUDENT PHOTO UPLOAD & CAMERA CAPTURE */}
            <div style={photoUploadCard}>
              <div style={photoPreviewCircle}>
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={fullName || "Student preview"}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <User size={30} color="#9c8a70" />
                )}
              </div>

              <div style={{ flex: 1, minWidth: 200 }}>
                <strong style={{ display: "block", fontSize: 13.5, color: "#2b2115" }}>
                  Student Profile Picture (Fast Preview + HD Download)
                </strong>
                <span style={{ display: "block", fontSize: 12, color: "#6d5c46", marginTop: 2 }}>
                  Saves a lightweight 220px thumbnail for fast loading in the app, plus a crisp 1600px HD copy when downloaded to PC/device.
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                  <button
                    type="button"
                    onClick={() => photoUploadRef.current?.click()}
                    disabled={uploadingPhoto}
                    style={goldOutlineBtn}
                  >
                    <Upload size={14} />
                    <span>{uploadingPhoto ? "Uploading..." : "Upload Photo"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => photoCameraRef.current?.click()}
                    disabled={uploadingPhoto}
                    style={backBtn}
                  >
                    <Camera size={14} />
                    <span>Take Photo</span>
                  </button>
                  {photoUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void handleDownloadStudentPhoto({
                            id: editingStudentId || "preview",
                            profile_id: null,
                            admission_no: admissionNo || "student",
                            full_name: fullName || "student",
                            father_name: null,
                            guardian_name: null,
                            date_of_birth: null,
                            admission_date: null,
                            gender: null,
                            class_id: null,
                            department: null,
                            institution_id: selectedInstitutionId || null,
                            roll_no: null,
                            phone: null,
                            guardian_phone: null,
                            email: null,
                            username: null,
                            portal_password: null,
                            cnic_bform: null,
                            blood_group: null,
                            address: null,
                            monthly_fee: 0,
                            status: "active",
                            photo_url: photoUrl,
                          })
                        }
                        disabled={
                          uploadingPhoto ||
                          downloadingPhotoId === (editingStudentId || "preview")
                        }
                        style={goldOutlineBtn}
                        title="Download HD Photo"
                      >
                        <Download size={14} />
                        <span>
                          {downloadingPhotoId === (editingStudentId || "preview")
                            ? "Downloading HD..."
                            : "Download HD"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoUrl("")}
                        disabled={uploadingPhoto}
                        style={iconDeleteBtn}
                        title="Remove photo"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveStudent}>
              <div className="zst-form-grid">
                <label style={labelStyle}>
                  Admission Number *
                  <div style={{ display: "flex", gap: 6, marginTop: 5 }}>
                    <input
                      required
                      value={admissionNo}
                      onChange={(e) => setAdmissionNo(e.target.value)}
                      placeholder="ADM-2026-001"
                      style={{ ...inputStyle, marginTop: 0 }}
                    />
                    {!editingStudentId && (
                      <button
                        type="button"
                        onClick={() => setAdmissionNo(generateNextAdmissionNo(1))}
                        style={goldOutlineBtn}
                        title="Auto-generate next safe Admission Number"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </label>

                <label style={labelStyle}>
                  Student Full Name *
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Muhammad Ayaan Khan"
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Father / Guardian Name *
                  <input
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="e.g., Tariq Mahmood"
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Assigned Class / Section *
                  <select
                    required
                    value={classId}
                    onChange={(e) => handleFormClassChange(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Select Class</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} {cls.section ? `- ${cls.section}` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={labelStyle}>
                  Department
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Select Department (Optional)</option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={labelStyle}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "#1e5b3f", fontWeight: 800 }}>
                    <Wallet size={13} /> Monthly Tuition Fee (Rs.) *
                  </span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    placeholder="e.g., 4500"
                    style={{
                      ...inputStyle,
                      borderColor: "#2b6e49",
                      fontWeight: 800,
                      color: "#1e5b3f",
                    }}
                  />
                  <span style={{ display: "block", marginTop: 4, fontSize: 11.5, color: "#6d5c46" }}>
                    Annual Total (12 Months):{" "}
                    <strong style={{ color: "#1e5b3f" }}>
                      Rs. {annualFeePreview.toLocaleString("en-PK")} / year
                    </strong>
                  </span>
                </label>

                <label style={labelStyle}>
                  Class Roll Number
                  <input
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    placeholder="e.g., 01"
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Date of Birth
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Admission Date
                  <input
                    type="date"
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Gender
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label style={labelStyle}>
                  Guardian Phone / WhatsApp
                  <input
                    type="tel"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    placeholder="e.g., 0300-1234567"
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  B-Form / CNIC Number
                  <input
                    value={cnicBform}
                    onChange={(e) => setCnicBform(e.target.value)}
                    placeholder="e.g., 15302-1234567-1"
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Portal Login Username (optional)
                  <input
                    minLength={3}
                    maxLength={30}
                    pattern="[a-zA-Z0-9._-]+"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g., shayan123"
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Portal Password (optional)
                  <input
                    minLength={editingStudentId ? undefined : 8}
                    value={portalPassword}
                    onChange={(e) => setPortalPassword(e.target.value)}
                    placeholder={editingStudentId ? "Leave blank to keep current" : "Blank = no login"}
                    style={inputStyle}
                  />
                  <span style={{ display: "block", marginTop: 3, fontSize: 11, color: "#7a6850" }}>
                    Visible to your institution admin. Change it here to reset.
                  </span>
                </label>

                <label style={labelStyle}>
                  Student / Parent Email
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    style={inputStyle}
                  />
                </label>

                <label style={labelStyle}>
                  Blood Group
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Select Blood Group</option>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={labelStyle}>
                  Enrollment Status
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive / On Leave</option>
                    <option value="graduated">Graduated / Alumni</option>
                  </select>
                </label>

                <label style={{ ...labelStyle, gridColumn: "1 / -1" }}>
                  Residential Address
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Street / Village / City"
                    style={inputStyle}
                  />
                </label>
              </div>

              {!editingStudentId && parsedFormMonthlyFee > 0 && (
                <div
                  style={{
                    marginTop: 14,
                    padding: "11px 14px",
                    borderRadius: 12,
                    background: "#eef8f2",
                    border: "1px solid #b7dec8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 8,
                    fontSize: 13,
                    color: "#1e5b3f",
                  }}
                >
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={autoCreateFirstBill}
                      onChange={(e) => setAutoCreateFirstBill(e.target.checked)}
                    />
                    Automatically create first monthly fee bill (Rs.{" "}
                    {parsedFormMonthlyFee.toLocaleString("en-PK")} for{" "}
                    {getBillingMonthLabel(admissionDate)}) in Fee Records &amp; Student Portal
                  </label>
                </div>
              )}

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                <button type="submit" disabled={saving || uploadingPhoto} style={goldPrimaryBtn}>
                  <Plus size={16} />
                  {saving
                    ? "Saving Record..."
                    : editingStudentId
                    ? "Update Student Profile & Fee"
                    : "Save Student & Create Fee Record"}
                </button>
                <button type="button" onClick={resetForm} style={backBtn}>
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {/* FILTER & SEARCH TOOLBAR (WITH ACADEMIC SESSION SELECTOR) */}
        <section style={cardStyle} className="no-print">
          <div style={{ marginBottom: 14 }}>
            <h2 style={sectionHeading}>
              <Users size={20} color="#b68d40" />
              <span>Filter Class Roster &amp; Search Students</span>
            </h2>
            <p style={mutedText}>
              Filter by session, class, department, or status before exporting PDFs, Award Lists, credentials, or promoting students.
            </p>
          </div>

          <div className="zst-filter-grid">
            <label style={labelStyle}>
              Academic Session
              <select
                value={academicSession}
                onChange={(e) => setAcademicSession(e.target.value)}
                style={{ ...inputStyle, fontWeight: 700 }}
              >
                {getAcademicSessionOptions().map((sess) => (
                  <option key={sess} value={sess}>
                    {sess}
                  </option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              Class / Section
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                style={inputStyle}
              >
                <option value="">All Classes ({students.length})</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} {cls.section ? `- ${cls.section}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              Department
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                style={inputStyle}
              >
                <option value="">All Departments</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>

            <label style={labelStyle}>
              Gender
              <select
                value={selectedGender}
                onChange={(e) => setSelectedGender(e.target.value)}
                style={inputStyle}
              >
                <option value="">All Genders</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>

            <label style={labelStyle}>
              Status
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                style={inputStyle}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive</option>
                <option value="graduated">Graduated</option>
              </select>
            </label>

            <label style={labelStyle}>
              Search
              <div style={{ position: "relative", marginTop: 5 }}>
                <Search
                  size={15}
                  color="#8c7a64"
                  style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Name, Adm No..."
                  style={{ ...inputStyle, marginTop: 0, paddingLeft: 34 }}
                />
              </div>
            </label>
          </div>
        </section>

        {/* STUDENT DIRECTORY TABLE & GROUPED EXPORTS MENU */}
        <section style={cardStyle} id="printable-students-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {currentLogoUrl && (
                <img
                  src={currentLogoUrl}
                  alt={activeInstitutionName()}
                  style={{
                    width: 48,
                    height: 48,
                    objectFit: "contain",
                    borderRadius: 10,
                    border: "1px solid #e6dcc8",
                    background: "#ffffff",
                    padding: 3,
                    flexShrink: 0,
                  }}
                />
              )}
              <div>
                <h2 style={{ ...sectionHeading, margin: 0 }}>
                  {selectedClassObj
                    ? `${selectedClassObj.name}${selectedClassObj.section ? ` (${selectedClassObj.section})` : ""}${selectedDepartment ? ` — ${selectedDepartment}` : ""} — Student Directory (${filteredStudents.length})`
                    : `${selectedDepartment ? `${selectedDepartment} — ` : ""}All Enrolled Students (${filteredStudents.length})`}
                </h2>
                <p style={{ ...mutedText, marginTop: 4 }}>
                  Official {activeInstitutionName()} Student Nominal Roll • Session {academicSession}
                </p>
              </div>
            </div>

            {/* CLEAN GROUPED EXPORTS & PDFs DROPDOWN */}
            <div className="no-print" ref={exportMenuRef} style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => setShowExportMenu((prev) => !prev)}
                style={goldOutlineBtn}
              >
                <FileDown size={16} />
                <span>Exports &amp; PDFs</span>
                <ChevronDown size={15} />
              </button>

              {showExportMenu && (
                <div style={exportDropdownMenu}>
                  <div style={{ padding: "4px 12px 2px", fontSize: 10.5, fontWeight: 800, color: "#8f6922", letterSpacing: 0.6, textTransform: "uppercase" }}>
                    General Use (Blank Columns)
                  </div>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadAwardListPortraitPdf("download", "general");
                    }}
                  >
                    <Trophy size={15} color="#8f6922" />
                    <span>Award List — General (PDF)</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadAwardListPortraitPdf("print", "general");
                    }}
                  >
                    <Printer size={15} color="#2b2115" />
                    <span>Print Award List — General</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      handleDownloadAwardListExcel("general");
                    }}
                  >
                    <FileSpreadsheet size={15} color="#1f5939" />
                    <span>Award List — General (Excel)</span>
                  </button>

                  <div style={{ height: 1, background: "#efe7d8", margin: "4px 0" }} />

                  <div style={{ padding: "4px 12px 2px", fontSize: 10.5, fontWeight: 800, color: "#1e3a63", letterSpacing: 0.6, textTransform: "uppercase" }}>
                    Exam Based (Marks &amp; Grading)
                  </div>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadAwardListPortraitPdf("download", "exam");
                    }}
                  >
                    <Trophy size={15} color="#1e3a63" />
                    <span>Exam Award List (Portrait PDF)</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadAwardListPortraitPdf("print", "exam");
                    }}
                  >
                    <Printer size={15} color="#1e3a63" />
                    <span>Print Exam Award List</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      handleDownloadAwardListExcel("exam");
                    }}
                  >
                    <FileSpreadsheet size={15} color="#1e3a63" />
                    <span>Exam Award List (Excel / CSV)</span>
                  </button>

                  <div style={{ height: 1, background: "#efe7d8", margin: "4px 0" }} />

                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadClassLoginPdf();
                    }}
                  >
                    <KeyRound size={15} color="#1e5b3f" />
                    <span>Usernames &amp; Passwords PDF</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadClassLandscapePdf();
                    }}
                  >
                    <FileDown size={15} color="#7a2c1e" />
                    <span>Class Roster Nominal Roll PDF</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadClassWiseFullDetailsPdf();
                    }}
                  >
                    <FileText size={15} color="#1e3a63" />
                    <span>Class-Wise Full Details PDF</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      void handleDownloadAllFeeSlipsTwoColPdf();
                    }}
                  >
                    <Receipt size={15} color="#1e5b3f" />
                    <span>All Fee Slips (2-Column PDF)</span>
                  </button>
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      handleDownloadClassExcel();
                    }}
                  >
                    <FileSpreadsheet size={15} color="#1f5939" />
                    <span>Export Roster to Excel / CSV</span>
                  </button>
                  <div style={{ height: 1, background: "#efe7d8", margin: "4px 0" }} />
                  <button
                    type="button"
                    style={exportMenuItem}
                    onClick={() => {
                      setShowExportMenu(false);
                      handlePrintNominalRoll();
                    }}
                  >
                    <Printer size={15} color="#7d5b1b" />
                    <span>Print Nominal Roll</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* BULK ACTION BAR: PROMOTE / TRANSFER + DELETE */}
          {selectedIds.length > 0 && (
            <div
              className="no-print"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
                padding: "12px 14px",
                marginBottom: 14,
                borderRadius: 12,
                background: "#faf6ed",
                border: "1.5px solid #c59b43",
                color: "#2b2115",
                fontSize: 13.5,
                fontWeight: 700,
              }}
            >
              <span>{selectedIds.length} student(s) selected</span>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <select
                  value={promoteTargetClassId}
                  onChange={(e) => setPromoteTargetClassId(e.target.value)}
                  style={{
                    ...inputStyle,
                    marginTop: 0,
                    width: "auto",
                    minWidth: 180,
                    minHeight: 38,
                    padding: "6px 10px",
                  }}
                >
                  <option value="">Move to Class...</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} {cls.section ? `- ${cls.section}` : ""}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => void handleBulkPromoteStudents()}
                  disabled={!promoteTargetClassId || bulkPromoting}
                  style={{
                    ...loginPdfBtn,
                    minHeight: 38,
                    padding: "6px 12px",
                  }}
                >
                  <ArrowRightLeft size={15} />
                  {bulkPromoting ? "Promoting..." : "Promote / Transfer"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setPromoteTargetClassId("");
                  }}
                  style={{ ...backBtn, minHeight: 38, padding: "6px 12px" }}
                >
                  Clear
                </button>

                <button
                  type="button"
                  onClick={() => void handleBulkDeleteStudents()}
                  disabled={bulkDeleting}
                  style={{
                    ...iconDeleteBtn,
                    minHeight: 38,
                    padding: "6px 12px",
                    gap: 6,
                    fontWeight: 700,
                    background: "#a82828",
                    color: "#ffffff",
                    borderColor: "#8f1f1f",
                  }}
                >
                  <Trash2 size={15} />
                  {bulkDeleting ? "Deleting..." : `Delete (${selectedIds.length})`}
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <p style={mutedText}>Loading student records...</p>
          ) : filteredStudents.length === 0 ? (
            <div style={{ padding: "28px 12px", textAlign: "center", color: "#7c6b56" }}>
              <FileSpreadsheet size={28} color="#b68d40" style={{ marginBottom: 8 }} />
              <p style={{ margin: 0, fontWeight: 600 }}>No students match the current filter.</p>
              <p style={{ margin: "4px 0 0", fontSize: 13 }}>
                Click <strong>Add New Student</strong> or <strong>Import Class from Excel</strong> at the top of the page.
              </p>
            </div>
          ) : (
            <>
              {/* DESKTOP & PRINT TABLE */}
              <div className="zst-desktop-table">
                <table style={tableStyle}>
                  <thead>
                    <tr style={{ background: "#f7f2e7" }}>
                      <th style={thStyle} className="no-print">
                        <input
                          type="checkbox"
                          checked={
                            filteredStudents.length > 0 &&
                            filteredStudents.every((s) => selectedIds.includes(s.id))
                          }
                          onChange={toggleSelectAllFiltered}
                          aria-label="Select all filtered students"
                        />
                      </th>
                      <th style={thStyle}>Adm / Roll No</th>
                      <th style={thStyle}>Student Name</th>
                      <th style={thStyle}>Father Name</th>
                      <th style={thStyle}>Class &amp; Dept</th>
                      <th style={thStyle}>Monthly Fee</th>
                      <th style={thStyle}>Portal Login (Initial)</th>
                      <th style={thStyle}>Status</th>
                      <th style={thStyle} className="no-print">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((st) => {
                      const isActive = (st.status || "active") === "active";
                      return (
                        <tr key={st.id}>
                          <td style={tdStyle} className="no-print">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(st.id)}
                              onChange={() => toggleSelectStudent(st.id)}
                              aria-label={`Select ${st.full_name || st.admission_no}`}
                            />
                          </td>
                          <td style={tdStyle}>
                            <strong>{st.admission_no || "—"}</strong>
                            {st.roll_no && (
                              <div style={{ fontSize: 11.5, color: "#7a6850" }}>
                                Roll #{st.roll_no}
                              </div>
                            )}
                          </td>
                          <td style={tdStyle}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div style={tableAvatarCircle}>
                                {st.photo_url ? (
                                  <img
                                    src={st.photo_url}
                                    alt={st.full_name || "Student"}
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                  />
                                ) : (
                                  <User size={16} color="#9c8a70" />
                                )}
                              </div>
                              <div>
                                <strong>{st.full_name || "Unnamed Student"}</strong>
                                {st.gender && (
                                  <div style={{ fontSize: 11.5, color: "#7a6850" }}>
                                    {st.gender}
                                    {st.guardian_phone || st.phone
                                      ? ` • ${st.guardian_phone || st.phone}`
                                      : ""}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td style={tdStyle}>
                            {st.father_name || st.guardian_name || "—"}
                          </td>
                          <td style={tdStyle}>
                            <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                              <span style={classPill}>{classLabel(st.class_id)}</span>
                              {st.department && (
                                <span style={deptPill}>{st.department}</span>
                              )}
                            </div>
                          </td>
                          <td style={tdStyle}>
                            {st.monthly_fee > 0 ? (
                              <div>
                                <strong style={{ color: "#1e5b3f" }}>
                                  Rs. {st.monthly_fee.toLocaleString("en-PK")}/mo
                                </strong>
                                <div style={{ fontSize: 11, color: "#7a6850" }}>
                                  Rs. {(st.monthly_fee * 12).toLocaleString("en-PK")}/yr
                                </div>
                              </div>
                            ) : (
                              <span style={{ color: "#8c7a64", fontSize: 12 }}>Not set</span>
                            )}
                          </td>
                          <td style={tdStyle}>
                            <div style={{ fontSize: 12.5, fontWeight: 700, color: "#1e5b3f" }}>
                              {st.profile_id ? resolveStudentLoginUsername(st) : "No login"}
                            </div>
                            <div
                              style={{ fontSize: 11.5, color: "#735318", fontFamily: "monospace" }}
                              title="Initial saved password — may differ if student updated it."
                            >
                              Pass: {resolveStudentLoginPassword(st)}
                            </div>
                          </td>
                          <td style={tdStyle}>
                            <span style={isActive ? statusActiveBadge : statusInactiveBadge}>
                              {(st.status || "active").toUpperCase()}
                            </span>
                          </td>
                          <td style={tdStyle} className="no-print">
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => handleSendWelcomeWhatsApp(st)}
                                style={iconWhatsappBtn}
                                title="Send Welcome & Login Details via WhatsApp"
                              >
                                <MessageCircle size={14} />
                              </button>
                              {st.photo_url && (
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadStudentPhoto(st)}
                                  disabled={downloadingPhotoId === st.id}
                                  style={iconActionBtn}
                                  title="Download Student HD Photo"
                                >
                                  <Download size={14} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDownloadStudentFeeSlipPdf(st)}
                                style={iconFeeSlipBtn}
                                title="Download Student Fee Slip PDF"
                              >
                                <Receipt size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setViewingStudent(st)}
                                style={iconActionBtn}
                                title="View Complete Student Card"
                              >
                                <Eye size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditStudent(st)}
                                style={iconActionBtn}
                                title="Edit Student Profile & Fee"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteStudent(st)}
                                disabled={deletingId === st.id}
                                style={iconDeleteBtn}
                                title="Delete Student"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARDS */}
              <div className="zst-mobile-cards no-print">
                {filteredStudents.map((st) => {
                  const isActive = (st.status || "active") === "active";
                  return (
                    <div key={st.id} style={mobileStudentCard}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(st.id)}
                            onChange={() => toggleSelectStudent(st.id)}
                            aria-label={`Select ${st.full_name || st.admission_no}`}
                          />
                          <div style={tableAvatarCircle}>
                            {st.photo_url ? (
                              <img
                                src={st.photo_url}
                                alt={st.full_name || "Student"}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              <User size={16} color="#9c8a70" />
                            )}
                          </div>
                          <div>
                            <span style={{ fontSize: 11, fontWeight: 700, color: "#8f6922" }}>
                              {st.admission_no} {st.roll_no ? `• Roll #${st.roll_no}` : ""}
                            </span>
                            <strong style={{ display: "block", fontSize: 15.5, color: "#2b2115" }}>
                              {st.full_name || "Unnamed Student"}
                            </strong>
                            <span style={{ fontSize: 12.5, color: "#6d5c46" }}>
                              S/O, D/O: <strong>{st.father_name || st.guardian_name || "—"}</strong>
                            </span>
                          </div>
                        </div>
                        <span style={isActive ? statusActiveBadge : statusInactiveBadge}>
                          {(st.status || "active").toUpperCase()}
                        </span>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6, marginTop: 10, padding: "8px 10px", background: "#faf6ed", borderRadius: 10, border: "1px solid #eadec6", fontSize: 12 }}>
                        <div>
                          <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>
                            Class &amp; Department
                          </span>
                          <strong>
                            {classLabel(st.class_id)}
                            {st.department ? ` • ${st.department}` : ""}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>
                            Monthly / Annual Fee
                          </span>
                          <strong style={{ color: "#1e5b3f" }}>
                            {st.monthly_fee > 0
                              ? `Rs. ${st.monthly_fee.toLocaleString("en-PK")}/mo`
                              : "Not set"}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>
                            Login Username
                          </span>
                          <strong style={{ color: "#1e5b3f", wordBreak: "break-all" }}>
                            {st.profile_id ? resolveStudentLoginUsername(st) : "No login"}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: "#7a6850", display: "block", fontSize: 10.5 }}>
                            Initial Password
                          </span>
                          <strong style={{ color: "#735318" }}>
                            {resolveStudentLoginPassword(st)}
                          </strong>
                        </div>
                      </div>

                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginTop: 10, paddingTop: 8, borderTop: "1px solid #efe7d8" }}>
                        <button
                          type="button"
                          onClick={() => handleSendWelcomeWhatsApp(st)}
                          style={iconWhatsappBtn}
                          title="WhatsApp Credentials"
                        >
                          <MessageCircle size={14} />
                        </button>
                        {st.photo_url && (
                          <button
                            type="button"
                            onClick={() => void handleDownloadStudentPhoto(st)}
                            disabled={downloadingPhotoId === st.id}
                            style={iconActionBtn}
                            title="Download HD Photo"
                          >
                            <Download size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDownloadStudentFeeSlipPdf(st)}
                          style={iconFeeSlipBtn}
                          title="Download Fee Slip PDF"
                        >
                          <Receipt size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewingStudent(st)}
                          style={iconActionBtn}
                          title="View Details"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditStudent(st)}
                          style={iconActionBtn}
                          title="Edit"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStudent(st)}
                          disabled={deletingId === st.id}
                          style={iconDeleteBtn}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* STUDENT PROFILE QUICK-VIEW MODAL */}
        {viewingStudent && (
          <div
            className="no-print"
            style={modalOverlay}
            onClick={() => setViewingStudent(null)}
          >
            <div style={modalCard} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, borderBottom: "1px solid #eadec6", paddingBottom: 12, marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={modalAvatarCircle}>
                    {viewingStudent.photo_url ? (
                      <img
                        src={viewingStudent.photo_url}
                        alt={viewingStudent.full_name || "Student"}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <User size={28} color="#9c8a70" />
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#8f6922", letterSpacing: 0.8 }}>
                      {activeInstitutionName()} • SESSION {academicSession}
                    </div>
                    <h3 style={{ margin: "4px 0 2px", fontSize: 20, fontWeight: 800, color: "#2b2115" }}>
                      {viewingStudent.full_name || "Unnamed Student"}
                    </h3>
                    <span style={{ fontSize: 13, color: "#6d5c46" }}>
                      {viewingStudent.admission_no} • {classLabel(viewingStudent.class_id)}
                      {viewingStudent.department ? ` • ${viewingStudent.department}` : ""}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingStudent(null)}
                  style={iconActionBtn}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, fontSize: 13.5 }}>
                <div>
                  <span style={modalFieldLabel}>Father / Guardian Name</span>
                  <strong>{viewingStudent.father_name || viewingStudent.guardian_name || "—"}</strong>
                </div>
                <div>
                  <span style={modalFieldLabel}>Department</span>
                  <strong>{viewingStudent.department || "—"}</strong>
                </div>
                <div>
                  <span style={modalFieldLabel}>Monthly / Annual Fee</span>
                  <strong style={{ color: "#1e5b3f" }}>
                    {viewingStudent.monthly_fee > 0
                      ? `Rs. ${viewingStudent.monthly_fee.toLocaleString(
                          "en-PK"
                        )}/mo (Rs. ${(viewingStudent.monthly_fee * 12).toLocaleString(
                          "en-PK"
                        )}/yr)`
                      : "Not set"}
                  </strong>
                </div>
                <div>
                  <span style={modalFieldLabel}>Portal Login Username</span>
                  <strong style={{ color: "#1e5b3f" }}>
                    {viewingStudent.profile_id ? resolveStudentLoginUsername(viewingStudent) : "No login"}
                  </strong>
                </div>
                <div>
                  <span style={modalFieldLabel}>Initial Password (Admin-Saved)</span>
                  <strong style={{ color: "#735318", fontFamily: "monospace" }}>
                    {resolveStudentLoginPassword(viewingStudent)}
                  </strong>
                </div>
                <div>
                  <span style={modalFieldLabel}>Guardian Phone / WhatsApp</span>
                  <strong>{viewingStudent.guardian_phone || viewingStudent.phone || "—"}</strong>
                </div>
                <div>
                  <span style={modalFieldLabel}>Date of Birth &amp; Age</span>
                  <strong>
                    {formatDateDisplay(viewingStudent.date_of_birth)} (
                    {calculateAge(viewingStudent.date_of_birth)})
                  </strong>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <span style={modalFieldLabel}>Residential Address</span>
                  <strong>{viewingStudent.address || "—"}</strong>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18, paddingTop: 14, borderTop: "1px solid #eadec6" }}>
                <button
                  type="button"
                  onClick={() => handleSendWelcomeWhatsApp(viewingStudent)}
                  style={whatsappPrimaryBtn}
                >
                  <MessageCircle size={15} /> Send Welcome &amp; Login
                </button>
                {viewingStudent.photo_url && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadStudentPhoto(viewingStudent)}
                    disabled={downloadingPhotoId === viewingStudent.id}
                    style={goldOutlineBtn}
                  >
                    <Download size={15} />
                    <span>
                      {downloadingPhotoId === viewingStudent.id
                        ? "Downloading HD..."
                        : "Download HD Photo"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDownloadStudentFeeSlipPdf(viewingStudent)}
                  style={loginPdfBtn}
                >
                  <Receipt size={15} /> Fee Slip PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const st = viewingStudent;
                    setViewingStudent(null);
                    startEditStudent(st);
                  }}
                  style={goldPrimaryBtn}
                >
                  <Edit3 size={15} /> Edit Profile
                </button>
                <Link href="/results" style={goldOutlineBtn}>
                  <Calendar size={15} /> Exam Results
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- ZAMORA PEARL & GOLD LUXURY STYLES ---
const pageShell: React.CSSProperties = {
  minHeight: "100vh",
  width: "100%",
  maxWidth: "100vw",
  overflowX: "hidden",
  background: "linear-gradient(180deg, #faf8f3 0%, #f3ede0 100%)",
  color: "#2b2115",
  padding: "16px 12px 56px",
  fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

const containerStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 1240,
  minWidth: 0,
  margin: "0 auto",
  display: "grid",
  gap: 18,
};

const headerCard: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 16px",
  boxShadow: "0 10px 30px rgba(84, 63, 30, 0.06)",
};

const photoUploadCard: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 14,
  padding: "14px 16px",
  marginBottom: 16,
  borderRadius: 14,
  border: "1px solid #e6d7b8",
  background: "#faf6ed",
};

const photoPreviewCircle: React.CSSProperties = {
  width: 72,
  height: 72,
  borderRadius: "50%",
  overflow: "hidden",
  border: "2px solid #c59b43",
  background: "#ffffff",
  display: "grid",
  placeItems: "center",
  flexShrink: 0,
};

const tableAvatarCircle: React.CSSProperties = {
  width: 38,
  height: 38,
  borderRadius: "50%",
  overflow: "hidden",
  border: "1.5px solid #dccfb8",
  background: "#faf6ed",
  display: "grid",
  placeItems: "center",
  flexShrink: 0,
};

const modalAvatarCircle: React.CSSProperties = {
  width: 60,
  height: 60,
  borderRadius: "50%",
  overflow: "hidden",
  border: "2px solid #c59b43",
  background: "#faf6ed",
  display: "grid",
  placeItems: "center",
  flexShrink: 0,
};

const actionCardPrimary: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 9,
  padding: "13px 16px",
  borderRadius: 12,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 800,
  fontSize: 13.5,
  cursor: "pointer",
  minHeight: 48,
  boxShadow: "0 4px 12px rgba(159, 120, 45, 0.22)",
};

const actionCardExcel: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 9,
  padding: "13px 16px",
  borderRadius: 12,
  border: "1.5px solid #2b6e49",
  background: "#eef8f2",
  color: "#1f5939",
  fontWeight: 800,
  fontSize: 13.5,
  cursor: "pointer",
  minHeight: 48,
};

const actionCardGold: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 9,
  padding: "13px 16px",
  borderRadius: 12,
  border: "1.5px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 800,
  fontSize: 13.5,
  cursor: "pointer",
  minHeight: 48,
};

const actionCardCredential: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 9,
  padding: "13px 16px",
  borderRadius: 12,
  border: "1.5px solid #2c4c7c",
  background: "#eef3fa",
  color: "#1e3a63",
  fontWeight: 800,
  fontSize: 13.5,
  cursor: "pointer",
  minHeight: 48,
};

const miniExcelBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "6px 12px",
  borderRadius: 8,
  border: "1px solid #2b6e49",
  background: "#ffffff",
  color: "#1f5939",
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
};

const exportDropdownMenu: React.CSSProperties = {
  position: "absolute",
  right: 0,
  top: "calc(100% + 6px)",
  minWidth: 270,
  background: "#ffffff",
  border: "1.5px solid #dccfb8",
  borderRadius: 12,
  padding: 6,
  boxShadow: "0 12px 30px rgba(43, 33, 21, 0.14)",
  zIndex: 50,
  display: "flex",
  flexDirection: "column",
  gap: 2,
};

const exportMenuItem: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  width: "100%",
  padding: "9px 12px",
  borderRadius: 8,
  border: "none",
  background: "transparent",
  color: "#2b2115",
  fontSize: 13,
  fontWeight: 600,
  textAlign: "left",
  cursor: "pointer",
};

const tenantBarStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#fffdf7",
  border: "1px solid #e3d5ba",
  borderRadius: 14,
  padding: "12px 16px",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
};

const eyebrowBadge: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "5px 11px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#8f6922",
  fontSize: 10.5,
  fontWeight: 700,
  letterSpacing: 0.9,
  marginBottom: 8,
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: "clamp(22px, 5.5vw, 28px)",
  fontWeight: 800,
  color: "#2b2115",
  lineHeight: 1.2,
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: "#6d5c46",
  fontSize: 14,
  lineHeight: 1.5,
};

const kpiBox: React.CSSProperties = {
  minWidth: 0,
  background: "#faf6ed",
  border: "1px solid #eadec6",
  borderRadius: 12,
  padding: "12px 13px",
  display: "flex",
  flexDirection: "column",
  gap: 4,
};

const kpiLabel: React.CSSProperties = {
  fontSize: 11.5,
  color: "#7a6850",
  fontWeight: 600,
};

const kpiValue: React.CSSProperties = {
  fontSize: 20,
  color: "#2b2115",
  fontWeight: 800,
};

const cardStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  background: "#fffdf9",
  border: "1px solid #e6dcc8",
  borderRadius: 18,
  padding: "20px 16px",
  boxShadow: "0 8px 24px rgba(84, 63, 30, 0.05)",
};

const sectionHeading: React.CSSProperties = {
  margin: "0 0 6px",
  fontSize: 18,
  fontWeight: 700,
  color: "#2b2115",
  display: "flex",
  alignItems: "center",
  gap: 8,
  lineHeight: 1.25,
};

const mutedText: React.CSSProperties = {
  margin: 0,
  fontSize: 13.5,
  color: "#6d5c46",
  lineHeight: 1.45,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  minWidth: 0,
  fontSize: 12,
  fontWeight: 600,
  color: "#4a3b28",
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "9px 11px",
  marginTop: 5,
  border: "1px solid #dccfb8",
  borderRadius: 10,
  background: "#ffffff",
  color: "#2b2115",
  fontSize: 13.5,
  minHeight: 40,
};

const goldPrimaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 15px",
  borderRadius: 10,
  border: "1px solid #9f782d",
  background: "linear-gradient(135deg, #c59b43 0%, #9f782d 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const whatsappPrimaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 14px",
  borderRadius: 10,
  border: "1px solid #16803c",
  background: "linear-gradient(135deg, #25d366 0%, #128c7e 100%)",
  color: "#ffffff",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  minHeight: 42,
};

const loginPdfBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #1e5b3f",
  background: "#eaf7f0",
  color: "#174b33",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  minHeight: 42,
};

const goldOutlineBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #c59b43",
  background: "#fbf6ea",
  color: "#7d5b1b",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const backBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  padding: "10px 13px",
  borderRadius: 10,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
  textDecoration: "none",
  minHeight: 42,
};

const iconWhatsappBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #16803c",
  background: "#e7f9ee",
  color: "#128c7e",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const iconFeeSlipBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #b7dec8",
  background: "#eaf7f0",
  color: "#174b33",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const iconActionBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #dccfb8",
  background: "#faf6ed",
  color: "#4a3b28",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const iconDeleteBtn: React.CSSProperties = {
  padding: "7px 9px",
  borderRadius: 8,
  border: "1px solid #f0caca",
  background: "#fff4f4",
  color: "#a82828",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
};

const noticeBanner: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "13px 14px",
  borderRadius: 12,
  border: "1px solid",
  fontSize: 13.5,
  fontWeight: 600,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 880,
};

const thStyle: React.CSSProperties = {
  padding: "11px 10px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 700,
  color: "#5c4d3c",
  borderBottom: "1px solid #e4d7be",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "11px 10px",
  fontSize: 13,
  color: "#2b2115",
  borderBottom: "1px solid #f0e8d8",
};

const classPill: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#f7f0df",
  border: "1px solid #e2cfa4",
  color: "#735318",
  fontWeight: 700,
  fontSize: 12,
};

const deptPill: React.CSSProperties = {
  display: "inline-block",
  padding: "3px 9px",
  borderRadius: 999,
  background: "#eef3fa",
  border: "1px solid #c5d6eb",
  color: "#1e3a63",
  fontWeight: 700,
  fontSize: 11,
};

const statusActiveBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#e7f6ee",
  border: "1px solid #b7dec8",
  color: "#1e5b3f",
  fontSize: 11.5,
  fontWeight: 700,
};

const statusInactiveBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  background: "#fdf5e4",
  border: "1px solid #e5cfa0",
  color: "#8a621b",
  fontSize: 11.5,
  fontWeight: 700,
};

const mobileStudentCard: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e6dcc8",
  borderRadius: 14,
  padding: "14px",
};

const modalOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(33, 24, 12, 0.55)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
  zIndex: 9999,
};

const modalCard: React.CSSProperties = {
  width: "100%",
  maxWidth: 540,
  background: "#fffdf9",
  border: "2px solid #b68d40",
  borderRadius: 18,
  padding: "20px",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
};

const modalFieldLabel: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 700,
  color: "#7a6850",
  marginBottom: 2,
};
