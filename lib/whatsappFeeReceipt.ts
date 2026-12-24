import { supabase } from "./supabase";

export interface SendGuardianWhatsAppParams {
  studentId: string;
  feeRecordId?: string | null;
  paidAmount?: number;
  paymentMethod?: string;
  receiptNo?: string;
  paymentDate?: string;
  notes?: string;
}

/**
 * Normalizes Pakistani & international numbers for WhatsApp (wa.me)
 */
export function formatWhatsAppPhone(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) return "92" + digits.slice(1);
  if (digits.startsWith("3") && digits.length === 10) return "92" + digits;
  return digits;
}

/**
 * Fetches basic student details + fee summary from Supabase
 * and opens a short, parent-friendly WhatsApp receipt.
 */
export async function sendFeeReceiptToGuardianWhatsApp(
  params: SendGuardianWhatsAppParams
): Promise<{ ok: boolean; whatsappUrl?: string; error?: string }> {
  if (!supabase) {
    return { ok: false, error: "Supabase client is not configured." };
  }

  // 1. Fetch student details
  const { data: student, error: studErr } = await supabase
    .from("students")
    .select("*")
    .eq("id", params.studentId)
    .maybeSingle();

  if (studErr || !student) {
    return { ok: false, error: "Could not load student details." };
  }

  const rawGuardianNumber = student.guardian_phone || student.phone;
  const waPhone = formatWhatsAppPhone(rawGuardianNumber);

  if (!waPhone) {
    return {
      ok: false,
      error: `No valid Guardian WhatsApp number is saved for ${student.full_name}.`,
    };
  }

  // 2. Resolve Class & Department (fallback to `classes` table if `class_name` is empty)
  let classDisplay = student.class_name || student.grade || "";
  let departmentDisplay = student.department || student.dept || "";

  if ((!classDisplay || !departmentDisplay) && student.class_id) {
    const { data: cls } = await supabase
      .from("classes")
      .select("*")
      .eq("id", student.class_id)
      .maybeSingle();

    if (cls) {
      if (!classDisplay) classDisplay = cls.name || cls.class_name || "";
      if (!departmentDisplay) departmentDisplay = cls.department || cls.section || "";
    }
  }

  // 3. Fetch Institution Name
  let institutionName = "ZAMORA ERP Institution";
  if (student.institution_id) {
    const { data: inst } = await supabase
      .from("institutions")
      .select("name")
      .eq("id", student.institution_id)
      .maybeSingle();
    if (inst?.name) institutionName = inst.name;
  }

  // 4. Fetch Fee Record & Payments (if feeRecordId provided)
  let feeRecord: Record<string, any> | null = null;
  let totalPaidOnRecord = Number(params.paidAmount || 0);

  if (params.feeRecordId) {
    const [{ data: rec }, { data: payments }] = await Promise.all([
      supabase
        .from("fee_records")
        .select("amount, receipt_no, paid_at, status")
        .eq("id", params.feeRecordId)
        .maybeSingle(),
      supabase
        .from("fee_payments")
        .select("amount")
        .eq("fee_record_id", params.feeRecordId),
    ]);

    feeRecord = rec;

    if (payments && payments.length > 0) {
      totalPaidOnRecord = payments.reduce(
        (sum, p: any) => sum + Number(p.amount || 0),
        0
      );
    }
  }

  // 5. Build Short, Parent-Friendly WhatsApp Message
  const receiptNo =
    params.receiptNo ||
    feeRecord?.receipt_no ||
    `REC-${Date.now().toString().slice(-6)}`;

  const paidDateFormatted = new Date(
    params.paymentDate || feeRecord?.paid_at || new Date().toISOString()
  ).toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const totalFeeAmount = Number(feeRecord?.amount ?? params.paidAmount ?? 0);
  const currentPaid = Number(params.paidAmount ?? totalPaidOnRecord);
  const balanceDue = Math.max(0, totalFeeAmount - totalPaidOnRecord);

  const lines: string[] = [
    `*${institutionName.toUpperCase()}*`,
    `Assalam-o-Alaikum, Dear Parent,`,
    `We gratefully acknowledge receipt of your child's fee payment. Thank you for partnering with us in their bright future!`,
    ``,
    `*Student:* ${student.full_name || "N/A"}`,
    `*Father's Name:* ${student.father_name || student.guardian_name || "N/A"}`,
    `*Class:* ${classDisplay || "N/A"}`,
    `*Department:* ${departmentDisplay || "N/A"}`,
    ``,
    `*Receipt #:* ${receiptNo} (${paidDateFormatted})`,
    `*Paid Now:* Rs. ${currentPaid.toLocaleString("en-PK")} (${(params.paymentMethod || "Cash").toUpperCase()})`,
    balanceDue > 0
      ? `*Remaining Balance:* Rs. ${balanceDue.toLocaleString("en-PK")}`
      : `*Status:* PAID IN FULL`,
    ``,
    `_Warm regards, ${institutionName}_`,
  ];

  const messageText = lines.join("\n");
  const whatsappUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(
    messageText
  )}`;

  if (typeof window !== "undefined") {
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  }

  return { ok: true, whatsappUrl };
}
