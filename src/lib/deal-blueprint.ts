export type DealStageKey =
  | "ALLOTMENT_ISSUED"
  | "AGREEMENT_EXECUTION"
  | "HOME_LOAN_SANCTION"
  | "BANK_DISBURSEMENT"
  | "TDS_GST_COMPLIANCE"
  | "SALE_DEED_REGISTRATION"
  | "SNAG_INSPECTION"
  | "POSSESSION_HANDOVER"
  | "CLOSED_WON"
  | "CLOSED_LOST";

export type KycLevel = "Verified in Customer" | "Legal Review" | "Bank / SRO Ready" | "Complete";

export interface DealStageDefinition {
  key: DealStageKey;
  order: number;
  label: string;
  shortLabel: string;
  entryCriteria: string;
  exitCriteria: string;
  automationAction: string;
  mandatoryConditionToNext?: string;
  kycLevel: KycLevel;
  propertyStatusTrigger?: "BOOKED" | "AVAILABLE" | "SOLD";
  badgeClass: string;
  dotClass: string;
}

export const DEAL_STAGES: DealStageDefinition[] = [
  {
    key: "ALLOTMENT_ISSUED",
    order: 1,
    label: "Allotment & BBA Drafting",
    shortLabel: "Allotment & BBA",
    entryCriteria: "Customer KYC & token completed in Customer module",
    exitCriteria: "Allotment Letter & Draft BBA vetted and dispatched",
    automationAction: 'Property status → "Booked", lock BBA terms',
    mandatoryConditionToNext: "BBA draft approved & sent to buyer",
    kycLevel: "Verified in Customer",
    propertyStatusTrigger: "BOOKED",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    dotClass: "bg-sky-500",
  },
  {
    key: "AGREEMENT_EXECUTION",
    order: 2,
    label: "Agreement for Sale Execution",
    shortLabel: "Agreement Exec",
    entryCriteria: "Draft BBA approved by buyer",
    exitCriteria: "Stamp duty paid & Agreement for Sale executed",
    automationAction: "Unlock Bank Sanction & Tripartite Agreement desk",
    mandatoryConditionToNext: "Agreement for Sale signed & stamped",
    kycLevel: "Legal Review",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dotClass: "bg-indigo-500",
  },
  {
    key: "HOME_LOAN_SANCTION",
    order: 3,
    label: "Home Loan Sanction & TPA / NOC",
    shortLabel: "Loan & TPA",
    entryCriteria: "Executed Agreement for Sale",
    exitCriteria: "Bank Sanction, Tripartite Agreement & Builder NOC issued",
    automationAction: "Route deal to Bank Disbursement / Self-Funded schedule",
    mandatoryConditionToNext: "Loan sanctioned + TPA/NOC issued (or Self-Funded confirmed)",
    kycLevel: "Bank / SRO Ready",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    dotClass: "bg-purple-500",
  },
  {
    key: "BANK_DISBURSEMENT",
    order: 4,
    label: "Bank Tranche Disbursement",
    shortLabel: "Disbursement",
    entryCriteria: "Loan sanctioned & TPA executed",
    exitCriteria: "All construction-linked bank tranches disbursed",
    automationAction: "Send Architect Progress Certificate & Bank Demand Advice",
    mandatoryConditionToNext: "Disbursement tranches reconciled",
    kycLevel: "Bank / SRO Ready",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
    dotClass: "bg-violet-500",
  },
  {
    key: "TDS_GST_COMPLIANCE",
    order: 5,
    label: "TDS (Form 26QB) & Statutory Taxes",
    shortLabel: "TDS & GST",
    entryCriteria: "Tranche payments in progress / nearing completion",
    exitCriteria: "1% TDS Form 26QB / 16B, GST & IFMS deposits verified",
    automationAction: "Issue Tax & Accounts Reconciliation Clearance",
    mandatoryConditionToNext: "Form 26QB / 16B & statutory dues cleared",
    kycLevel: "Bank / SRO Ready",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    dotClass: "bg-amber-500",
  },
  {
    key: "SALE_DEED_REGISTRATION",
    order: 6,
    label: "Sale Deed & SRO Registration",
    shortLabel: "Registration",
    entryCriteria: "Statutory taxes & stamp duty challan cleared",
    exitCriteria: "Sale Deed registered at Sub-Registrar Office (SRO)",
    automationAction: "Record Registry Deed No. & unlock Pre-Possession QC",
    mandatoryConditionToNext: "SRO Registry Deed Number recorded",
    kycLevel: "Complete",
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
    dotClass: "bg-cyan-500",
  },
  {
    key: "SNAG_INSPECTION",
    order: 7,
    label: "Pre-Possession Snag & QC Inspection",
    shortLabel: "Snag & QC",
    entryCriteria: "Sale Deed registered / OC received",
    exitCriteria: "Joint site inspection completed & all snags resolved",
    automationAction: "Notify Facility & Accounts for No-Dues Certificate",
    mandatoryConditionToNext: "All snag checklist items cleared",
    kycLevel: "Complete",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    dotClass: "bg-teal-500",
  },
  {
    key: "POSSESSION_HANDOVER",
    order: 8,
    label: "No-Dues & Key Handover",
    shortLabel: "Handover",
    entryCriteria: "Snag list signed off",
    exitCriteria: "No-Dues Certificate issued, meters recorded & keys handed over",
    automationAction: "Issue Possession Certificate & activate DLP warranty",
    mandatoryConditionToNext: "No-Dues Certificate & physical keys handed over",
    kycLevel: "Complete",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
    dotClass: "bg-orange-500",
  },
  {
    key: "CLOSED_WON",
    order: 9,
    label: "Closed Won (Sold & Handed Over)",
    shortLabel: "Closed Won",
    entryCriteria: "Keys & Possession Certificate signed",
    exitCriteria: "Deal archived & brokerage settled",
    automationAction: 'Mark deal complete, Property → "Sold", trigger post-handover DLP',
    kycLevel: "Complete",
    propertyStatusTrigger: "SOLD",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-300",
    dotClass: "bg-emerald-600",
  },
  {
    key: "CLOSED_LOST",
    order: 10,
    label: "Cancelled / Unit Released",
    shortLabel: "Cancelled",
    entryCriteria: "Deal cancelled or defaulted",
    exitCriteria: "Refund / Credit Note processed & unit released",
    automationAction: 'Property status → "Available"',
    kycLevel: "Verified in Customer",
    propertyStatusTrigger: "AVAILABLE",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotClass: "bg-rose-600",
  },
];

export const ACTIVE_PROGRESSION_STAGES: DealStageKey[] = [
  "ALLOTMENT_ISSUED",
  "AGREEMENT_EXECUTION",
  "HOME_LOAN_SANCTION",
  "BANK_DISBURSEMENT",
  "TDS_GST_COMPLIANCE",
  "SALE_DEED_REGISTRATION",
  "SNAG_INSPECTION",
  "POSSESSION_HANDOVER",
  "CLOSED_WON",
];

export function normalizeDealStage(status?: string | null): DealStageKey {
  const raw = String(status || "").toUpperCase().trim();
  const exact = DEAL_STAGES.find((s) => s.key === raw);
  if (exact) return exact.key;

  // Backward-compatible mapping from legacy / booking statuses
  if (raw === "CANCELLED" || raw === "LOST") return "CLOSED_LOST";
  if (raw === "COMPLETED" || raw === "SOLD" || raw === "WON") return "CLOSED_WON";
  if (raw === "ALLOTMENT_LETTER_GENERATED" || raw === "ALLOTMENT_LETTER_SIGNED") {
    return "AGREEMENT_EXECUTION";
  }
  if (raw === "HOME_LOAN_PROCESSING") return "HOME_LOAN_SANCTION";
  if (raw === "DEMAND_LETTER_SENT" || raw === "PAYMENT_TRACKING") return "BANK_DISBURSEMENT";
  if (raw === "FINAL_REMINDER") return "TDS_GST_COMPLIANCE";
  if (raw === "CONFIRMED" || raw === "TOKEN_AMOUNT_RECEIVED") return "ALLOTMENT_ISSUED";
  return "ALLOTMENT_ISSUED";
}

export function getDealStageMeta(stageKey?: string | null): DealStageDefinition {
  const normalized = normalizeDealStage(stageKey);
  return DEAL_STAGES.find((s) => s.key === normalized) || DEAL_STAGES[0];
}

export function getNextProgressionStage(current: DealStageKey): DealStageKey | null {
  const idx = ACTIVE_PROGRESSION_STAGES.indexOf(current);
  if (idx === -1 || idx >= ACTIVE_PROGRESSION_STAGES.length - 1) return null;
  return ACTIVE_PROGRESSION_STAGES[idx + 1];
}

export interface TransitionCheckResult {
  allowed: boolean;
  reason?: string;
}

export function validateDealStageTransition(
  fromStage: DealStageKey,
  toStage: DealStageKey,
  ctx: {
    bbaApproved?: boolean;
    agreementExecuted?: boolean;
    fundingConfirmed?: boolean;
    disbursementReconciled?: boolean;
    tdsGstCleared?: boolean;
    registryCompleted?: boolean;
    snagCleared?: boolean;
    handoverCompleted?: boolean;
  }
): TransitionCheckResult {
  if (toStage === "CLOSED_LOST") {
    return { allowed: true };
  }
  if (fromStage === "ALLOTMENT_ISSUED" && toStage === "AGREEMENT_EXECUTION" && !ctx.bbaApproved) {
    return { allowed: false, reason: "BBA draft must be vetted and dispatched first." };
  }
  if (fromStage === "AGREEMENT_EXECUTION" && toStage === "HOME_LOAN_SANCTION" && !ctx.agreementExecuted) {
    return { allowed: false, reason: "Agreement for Sale must be stamped and executed." };
  }
  if (fromStage === "HOME_LOAN_SANCTION" && toStage === "BANK_DISBURSEMENT" && !ctx.fundingConfirmed) {
    return { allowed: false, reason: "Home Loan sanction + TPA/NOC (or Self-Funded confirmation) is required." };
  }
  if (fromStage === "BANK_DISBURSEMENT" && toStage === "TDS_GST_COMPLIANCE" && !ctx.disbursementReconciled) {
    return { allowed: false, reason: "At least one bank disbursement tranche or payment confirmation is required." };
  }
  if (fromStage === "TDS_GST_COMPLIANCE" && toStage === "SALE_DEED_REGISTRATION" && !ctx.tdsGstCleared) {
    return { allowed: false, reason: "Form 26QB (1% TDS) and statutory GST/IFMS compliance must be verified." };
  }
  if (fromStage === "SALE_DEED_REGISTRATION" && toStage === "SNAG_INSPECTION" && !ctx.registryCompleted) {
    return { allowed: false, reason: "SRO Sale Deed registration number must be recorded first." };
  }
  if (fromStage === "SNAG_INSPECTION" && toStage === "POSSESSION_HANDOVER" && !ctx.snagCleared) {
    return { allowed: false, reason: "All pre-possession snag checklist items must be cleared." };
  }
  if (toStage === "CLOSED_WON" && !ctx.handoverCompleted) {
    return { allowed: false, reason: "No-Dues Certificate and Key Handover must be completed before Closed Won." };
  }
  return { allowed: true };
}

export function calculateOverdueInterest(
  outstandingAmount: number,
  dueDate: Date | string,
  annualRatePercent = 12,
  waived = false
) {
  const due = new Date(dueDate);
  const now = new Date();
  const diffMs = now.getTime() - due.getTime();
  const overdueDays = Number.isNaN(diffMs) ? 0 : Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  const dailyInterest =
    outstandingAmount > 0 && annualRatePercent > 0
      ? (outstandingAmount * (annualRatePercent / 100)) / 365
      : 0;
  const rawTotalInterest = overdueDays * dailyInterest;
  return {
    overdueDays,
    dailyInterest: Math.round(dailyInterest),
    totalInterest: waived ? 0 : Math.round(rawTotalInterest),
    rawTotalInterest: Math.round(rawTotalInterest),
  };
}
