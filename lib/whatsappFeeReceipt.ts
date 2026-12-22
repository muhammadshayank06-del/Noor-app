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
 * Examples:
 *  "0300-1234567"   -> "923001234567"
 *  "+92 300 1234567" -> "923001234567"
 *  "3001234567"     -> "923001234567"
 */
export function formatWhatsAppPhone(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) {
    return digits.slice(2);
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return "92" + digits.slice(1);
  }
  if (digits.startsWith("3") && digits.length === 10) {
    return "92" + digits;
  }
  return digits;
}

/**
 * Fetches full student profile + itemized fee invoice from Supabase
 * and opens WhatsApp directly to the guardian's recorded number.
 */
export async function sendFeeReceiptToGuardianWhatsApp(
  params: SendGuardianWhatsAppParams
): Promise<{ ok: boolean; whatsappUrl?: string; error?: string }> {
  if (!supabase) {
    return { ok: false, error: "Supabase client is not configured." };
  }

  // 1. Fetch ALL recorded fields of the student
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

  // 2. Fetch Institution Name
  let institutionName = "ZAMORA ERP Institution";
  if (student.institution_id) {
    const { data: inst } = await supabase
      .from("institutions")
      .select("name")
      .eq("id", student.institution_id)
      .maybeSingle();
    if (inst?.name) institutionName = inst.name;
  }

  // 3. Fetch Fee Record, Itemized Fee Components & Adjustments (if feeRecordId provided)
  let feeRecord: Record<string, any> | null = null;
  let feeItems: { component_name: string; amount: number }[] = [];
  let feeAdjustments: {
    adjustment_type: string;
    amount: number;
    reason?: string;
  }[] = [];
  let totalPaidOnRecord = Number(params.paidAmount || 0);

  if (params.feeRecordId) {
    const [{ data: rec }, { data: items }, { data: adjs }, { data: payments }] =
      await Promise.all([
        supabase
          .from("fee_records")
          .select("*")
          .eq("id", params.feeRecordId)
          .maybeSingle(),
        supabase
          .from("fee_record_items")
          .select("component_name, amount")
          .eq("fee_record_id", params.feeRecordId),
        supabase
          .from("fee_adjustments")
          .select("adjustment_type, amount, reason")
          .eq("fee_record_id", params.feeRecordId),
        supabase
          .from("fee_payments")
          .select("amount")
          .eq("fee_record_id", params.feeRecordId),
      ]);

    feeRecord = rec;
    feeItems = (items as any[]) || [];
    feeAdjustments = (adjs as any[]) || [];

    if (payments && payments.length > 0) {
      totalPaidOnRecord = payments.reduce(
        (sum, p: any) => sum + Number(p.amount || 0),
        0
      );
    }
  }

  // 4. Build Complete Student + Fee Invoice Message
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

  const rollDisplay = student.roll_no || student.roll_number || "N/A";
  const totalFeeAmount = Number(feeRecord?.amount ?? params.paidAmount ?? 0);
  const currentPaid = Number(params.paidAmount ?? totalPaidOnRecord);
  const balanceDue = Math.max(0, totalFeeAmount - totalPaidOnRecord);

  const lines: string[] = [
    `*${institutionName.toUpperCase()}*`,
    `*OFFICIAL FEE PAYMENT RECEIPT & STUDENT RECORD*`,
    `--------------------------------`,
    `*Receipt No:* ${receiptNo}`,
    `*Payment Date:* ${paidDateFormatted}`,
    `*Status:* ${(feeRecord?.status || "PAID").toUpperCase()}`,
    ``,
    `*STUDENT COMPLETE DETAILS*`,
    `• *Name:* ${student.full_name || "N/A"}`,
    `• *Father Name:* ${student.father_name || "N/A"}`,
    `• *Guardian:* ${student.guardian_name || student.father_name || "N/A"}`,
    `• *Guardian Phone:* ${rawGuardianNumber}`,
    `• *Class:* ${student.class_name || "N/A"}`,
    `• *Admission No:* ${student.admission_no || "N/A"}`,
    `• *Roll No:* ${rollDisplay}`,
    student.cnic_bform ? `• *CNIC / B-Form:* ${student.cnic_bform}` : "",
    student.date_of_birth ? `• *DOB:* ${student.date_of_birth}` : "",
    student.gender ? `• *Gender:* ${student.gender}` : "",
    student.blood_group ? `• *Blood Group:* ${student.blood_group}` : "",
    student.address ? `• *Address:* ${student.address}` : "",
    ``,
    `*FEE & INVOICE DETAILS*`,
    feeRecord?.academic_year
      ? `• *Academic Year:* ${feeRecord.academic_year}`
      : "",
    feeRecord?.fee_month ? `• *Fee Month:* ${feeRecord.fee_month}` : "",
    feeRecord?.due_date ? `• *Due Date:* ${feeRecord.due_date}` : "",
  ].filter(Boolean);

  if (feeItems.length > 0) {
    lines.push(``, `*Fee Breakdown:*`);
    feeItems.forEach((item) => {
      lines.push(
        `  - ${item.component_name}: Rs. ${Number(
          item.amount
        ).toLocaleString()}`
      );
    });
  }

  if (feeAdjustments.length > 0) {
    lines.push(``, `*Adjustments / Discounts:*`);
    feeAdjustments.forEach((adj) => {
      lines.push(
        `  - ${adj.adjustment_type}: Rs. ${Number(
          adj.amount
        ).toLocaleString()}${adj.reason ? ` (${adj.reason})` : ""}`
      );
    });
  }

  lines.push(
    ``,
    `• *Total Invoice Amount:* Rs. ${totalFeeAmount.toLocaleString()}`,
    `• *Amount Paid Now:* Rs. ${currentPaid.toLocaleString()}`,
    `• *Payment Method:* ${(params.paymentMethod || "Cash").toUpperCase()}`,
    `• *Remaining Balance:* Rs. ${balanceDue.toLocaleString()}`,
    params.notes ? `• *Remarks:* ${params.notes}` : "",
    `--------------------------------`,
    `_Thank you! Generated via ZAMORA Cloud ERP._`
  );

  const messageText = lines.filter((l) => l !== undefined).join("\n");
  const whatsappUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(
    messageText
  )}`;

  // Open WhatsApp directly on mobile or desktop
  if (typeof window !== "undefined") {
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  }

  return { ok: true, whatsappUrl };
}
