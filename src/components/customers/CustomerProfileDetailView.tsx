"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  Edit2,
  Mail,
  Send,
  Plus,
  Wand2,
  Trash2,
  CheckCircle2,
  Circle,
  Upload,
  FileText,
  ChevronRight,
  IndianRupee,
  Check,
  Building,
  Phone,
  User,
  Share2,
  Download,
  AlertCircle,
  FileCheck,
  Clock,
  Calendar,
  PhoneCall,
  MessageSquare,
  Sparkles,
  UserCheck,
  Camera,
  X,
  Eye,
  ExternalLink,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  addLeadActivityAction,
  addLeadTaskAction,
  toggleTaskStatusAction,
} from "@/actions/leads-actions";
import {
  DEAL_STAGES,
  DealStageKey,
  getDealStageMeta,
  normalizeDealStage,
} from "@/lib/deal-blueprint";
import {
  findSyncedDealRecord,
  subscribeDealSync,
  writeDealSyncRecord,
} from "@/lib/deal-sync";
import {
  AxioCostSheetBreakdown,
  calculateAxioCostSheet,
  getAxioUnitByNumber,
  getAxioUnitsForFloor,
} from "@/lib/axio-area-statement";
import { writeInventoryUnitSync } from "@/lib/inventory-sync";
import { AxioCostSheetModal } from "./AxioCostSheetModal";
import { RecordPaymentModal } from "@/components/payments/RecordPaymentModal";
import { PrintableDemandLetter } from "@/components/payments/PrintableDemandLetter";
import { PrintableReceipt } from "@/components/payments/PrintableReceipt";

interface MilestoneItem {
  id: string;
  index: number;
  title: string;
  status: "Unpaid" | "Partial" | "Paid";
  note?: string;
  amount: number;
  paidAmount?: number;
  dueAmount?: number;
  dueDate?: string;
  raised: boolean;
  emailed?: boolean;
}

interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
  date?: string;
}

interface UploadedDocRecord {
  id: string;
  name: string;
  fileName: string;
  fileType?: string;
  fileDataUrl?: string;
  uploadedAt: string;
}

const DOCUMENT_TAGS = [
  "Allotment Letter",
  "Agreement to Sale",
  "Sale Deed",
  "NOC",
  "OC / CC",
  "Possession Letter",
  "KYC - Aadhaar",
  "KYC - PAN",
] as const;

function matchDocumentTag(rawText: string): string | null {
  const t = rawText.toLowerCase().trim();
  if (!t) return null;
  if (t.includes("allotment")) return "Allotment Letter";
  if (t.includes("agreement") || /\bats\b/.test(t)) return "Agreement to Sale";
  if (t.includes("sale deed") || /\bdeed\b/.test(t)) return "Sale Deed";
  if (/\bnoc\b/.test(t) || t.includes("no objection")) return "NOC";
  if (/\boc\b/.test(t) || /\bcc\b/.test(t) || t.includes("occupancy") || t.includes("completion")) {
    return "OC / CC";
  }
  if (t.includes("possession")) return "Possession Letter";
  if (t.includes("aadhaar") || t.includes("aadhar")) return "KYC - Aadhaar";
  if (/\bpan\b/.test(t)) return "KYC - PAN";
  return null;
}

interface ActivityLogItem {
  id: string;
  type: string;
  title: string;
  notes?: string | null;
  createdAt: string | Date;
  performedBy?: { name?: string | null } | null;
}

interface FollowUpTaskItem {
  id: string;
  title: string;
  description?: string | null;
  dueDate: string | Date;
  status: string;
  priority?: string;
}

type PlanUnitType = "SBUA" | "1BHK";

const DEFAULT_TOTAL_PLAN_PRICE = 6150000;

const PAYMENT_PLAN_CONFIGS: Record<
  PlanUnitType,
  { label: string; areaSqft: number; ratePerSqft: number; totalPrice: number }
> = {
  SBUA: {
    label: "SBUA (Super Built-Up Area)",
    areaSqft: 625,
    ratePerSqft: 8000,
    totalPrice: 5000000,
  },
  "1BHK": {
    label: "1 BHK",
    areaSqft: 900,
    ratePerSqft: Math.round(DEFAULT_TOTAL_PLAN_PRICE / 900),
    totalPrice: DEFAULT_TOTAL_PLAN_PRICE,
  },
};

const AXIO_CLP_STAGES: { index: number; title: string; pct: number; extraNote?: string }[] = [
  { index: 1, title: "At the Time of Booking", pct: 10 },
  { index: 2, title: "45 Days of Booking", pct: 10 },
  { index: 3, title: "On Casting of Stilt Floor", pct: 10 },
  { index: 4, title: "On Casting of 5th Floor", pct: 10 },
  { index: 5, title: "On Casting of 10th Floor", pct: 10 },
  { index: 6, title: "On Casting of 14th Floor", pct: 10 },
  { index: 7, title: "On Casting of 18th Floor", pct: 10 },
  { index: 8, title: "On Casting of External Plaster", pct: 10 },
  { index: 9, title: "On Casting of Interior Work", pct: 10 },
  {
    index: 10,
    title: "30 Days Before Possession (+ Extra Charges + Stamp Duty + GST)",
    pct: 10,
    extraNote: "+ Extra Charges + Stamp Duty + GST",
  },
];

type CoOwnerRole = "CO_OWNER" | "NOMINEE" | "SECONDARY_CONTACT";

interface CoOwnerEntry {
  id: string;
  role?: CoOwnerRole;
  salutation?: string;
  firstName?: string;
  lastName?: string;
  relationPrefix?: string;
  relationName?: string;
  relationship?: string;
  phone?: string;
  email?: string;
  panNumber?: string;
  aadhaarNumber?: string;
  dob?: string;
  nationality?: string;
  profession?: string;
  residentialStatus?: string;
  ownershipPercent?: string;
  sameAddressAsPrimary?: boolean;
  address?: string;
  photoUrl?: string;
  // Backward-compatible legacy fields
  coOwnerName: string;
  secondaryContact: string;
  nomineeName: string;
}

const CO_OWNER_ROLE_META: Record<CoOwnerRole, { label: string; badgeClass: string }> = {
  CO_OWNER: {
    label: "Co-Owner (Joint Buyer)",
    badgeClass: "bg-[#F0F6FF] text-[#2570E8] border-blue-200",
  },
  NOMINEE: {
    label: "Nominee",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
  SECONDARY_CONTACT: {
    label: "Secondary Contact",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

function parsePersonName(rawName: string): {
  salutation: string;
  firstName: string;
  middleName: string;
  lastName: string;
} {
  const cleaned = String(rawName || "").trim();
  const salMatch = cleaned.match(/^(Mr\.|Ms\.|Mrs\.|Dr\.)\s*/i);
  const salutation = salMatch ? salMatch[1] : "Mr.";
  const rest = salMatch ? cleaned.slice(salMatch[0].length).trim() : cleaned;
  const parts = rest.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { salutation, firstName: "", middleName: "", lastName: "" };
  if (parts.length === 1) return { salutation, firstName: parts[0], middleName: "", lastName: "" };
  if (parts.length === 2) return { salutation, firstName: parts[0], middleName: "", lastName: parts[1] };
  return {
    salutation,
    firstName: parts[0],
    middleName: parts.slice(1, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

function composePersonName(salutation: string, firstName: string, middleName: string, lastName: string): string {
  return [salutation.trim(), firstName.trim(), middleName.trim(), lastName.trim()]
    .filter(Boolean)
    .join(" ");
}

function resizePassportPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select an image file."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const targetW = 210;
        const targetH = 270;
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const offsetX = (targetW - drawW) / 2;
        const offsetY = (targetH - drawH) / 2;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Could not process image."));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

interface Props {
  customer?: any;
  onBack?: () => void;
  onCustomerUpdate?: (updated: any) => void;
}

export function CustomerProfileDetailView({
  customer: initialCustomer,
  onBack,
  onCustomerUpdate,
}: Props) {
  // Parse initial name & Lead Enquiry fields cleanly (1:1 sync with Leads Form)
  const initialParsedName = parsePersonName(initialCustomer?.name || "Pratik Gowardhane");

  const [customer, setCustomer] = useState({
    id: initialCustomer?.id || "cust-pratik",
    salutation: initialCustomer?.salutation || initialParsedName.salutation,
    firstName: initialCustomer?.firstName || initialParsedName.firstName,
    middleName: initialCustomer?.middleName || initialParsedName.middleName,
    lastName: initialCustomer?.lastName || initialParsedName.lastName,
    name: initialCustomer?.name || "Pratik Gowardhane",
    phone: initialCustomer?.phone || "7045901129",
    email: initialCustomer?.email || "pratik291190@gmail.com",
    panNumber: (() => {
      if (initialCustomer?.panNumber) return initialCustomer.panNumber;
      const act = (initialCustomer?.activities || []).find(
        (a: any) => typeof a?.notes === "string" && /PAN:/i.test(a.notes)
      );
      const m = act?.notes?.match(/PAN:\s*([A-Z0-9]{10})/i);
      return m?.[1]?.toUpperCase() || "";
    })(),
    aadhaarNumber: initialCustomer?.aadhaarNumber || "",
    relationPrefix: initialCustomer?.relationPrefix || "S/o",
    relationName: initialCustomer?.relationName || "",
    dob: initialCustomer?.dob || "",
    nationality: initialCustomer?.nationality || "Indian",
    profession: initialCustomer?.profession || "",
    residentialStatus: initialCustomer?.residentialStatus || "Resident",
    city: initialCustomer?.city || "Jaipur",
    state: initialCustomer?.state || "Rajasthan",
    pinCode: initialCustomer?.pinCode || "",
    photoUrl: initialCustomer?.photoUrl || "",
    coOwnerName: initialCustomer?.coOwnerName || "",
    secondaryContact: initialCustomer?.secondaryContact || initialCustomer?.secondaryPhone || "",
    nomineeName: initialCustomer?.nomineeName || "",
    leadSource: initialCustomer?.source || "Direct",
    salesOfficer: initialCustomer?.salesOfficer || initialCustomer?.assignedTo?.name || "",
    leadAssignee: initialCustomer?.leadAssignee || initialCustomer?.assignedTo?.name || "",
    project: initialCustomer?.project?.name || "Vastu CRM",
    unit: initialCustomer?.interestedUnit?.unitNumber || "Plot 7",
    category: initialCustomer?.interestedType || "Plot",
    agreedPrice: DEFAULT_TOTAL_PLAN_PRICE,
    billingEmail: initialCustomer?.email || "pratik291190@gmail.com",
    correspondenceAddress: (() => {
      if (initialCustomer?.correspondenceAddress) return initialCustomer.correspondenceAddress;
      const act = (initialCustomer?.activities || []).find(
        (a: any) => typeof a?.notes === "string" && a.notes.includes("- Correspondence:")
      );
      const m = act?.notes?.match(/- Correspondence:\s*(.*)/);
      return m?.[1]?.trim() || "";
    })(),
    permanentAddress: initialCustomer?.permanentAddress || "",
  });

  // Edit Modals
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [isEditingBilling, setIsEditingBilling] = useState(false);
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);
  const [isCostSheetModalOpen, setIsCostSheetModalOpen] = useState(false);
  const [axioCostSheet, setAxioCostSheet] = useState<AxioCostSheetBreakdown>(() => {
    const matched =
      getAxioUnitByNumber(initialCustomer?.interestedUnit?.unitNumber || "0101") ||
      getAxioUnitsForFloor(1)[0];
    return calculateAxioCostSheet(matched);
  });
  const [isCoOwnerModalOpen, setIsCoOwnerModalOpen] = useState(false);
  const [editingCoOwnerId, setEditingCoOwnerId] = useState<string | null>(null);
  const [coOwnerEntries, setCoOwnerEntries] = useState<CoOwnerEntry[]>(() => {
    const hasInitial =
      initialCustomer?.coOwnerName ||
      initialCustomer?.secondaryContact ||
      initialCustomer?.secondaryPhone ||
      initialCustomer?.nomineeName;
    if (!hasInitial) return [];
    const parsedCo = parsePersonName(initialCustomer?.coOwnerName || initialCustomer?.nomineeName || "");
    return [
      {
        id: "co-1",
        role: initialCustomer?.coOwnerName ? "CO_OWNER" : initialCustomer?.nomineeName ? "NOMINEE" : "SECONDARY_CONTACT",
        firstName: parsedCo.firstName,
        lastName: parsedCo.lastName,
        relationship: "",
        phone: initialCustomer?.secondaryContact || initialCustomer?.secondaryPhone || "",
        email: "",
        panNumber: "",
        ownershipPercent: initialCustomer?.coOwnerName ? "50" : "",
        sameAddressAsPrimary: true,
        address: "",
        coOwnerName: initialCustomer?.coOwnerName || "",
        secondaryContact:
          initialCustomer?.secondaryContact || initialCustomer?.secondaryPhone || "",
        nomineeName: initialCustomer?.nomineeName || "",
      },
    ];
  });
  const [modalCoRole, setModalCoRole] = useState<CoOwnerRole>("CO_OWNER");
  const [modalCoSalutation, setModalCoSalutation] = useState("Mr.");
  const [modalCoFirstName, setModalCoFirstName] = useState("");
  const [modalCoLastName, setModalCoLastName] = useState("");
  const [modalCoRelationPrefix, setModalCoRelationPrefix] = useState("S/o");
  const [modalCoRelationName, setModalCoRelationName] = useState("");
  const [modalCoRelationship, setModalCoRelationship] = useState("Spouse");
  const [modalCoPhone, setModalCoPhone] = useState("");
  const [modalCoEmail, setModalCoEmail] = useState("");
  const [modalCoPan, setModalCoPan] = useState("");
  const [modalCoAadhaar, setModalCoAadhaar] = useState("");
  const [modalCoDob, setModalCoDob] = useState("");
  const [modalCoNationality, setModalCoNationality] = useState("Indian");
  const [modalCoProfession, setModalCoProfession] = useState("");
  const [modalCoResidentialStatus, setModalCoResidentialStatus] = useState("Resident");
  const [modalCoOwnership, setModalCoOwnership] = useState("50");
  const [modalCoSameAddress, setModalCoSameAddress] = useState(true);
  const [modalCoAddress, setModalCoAddress] = useState("");
  const [modalCoOwnerPhoto, setModalCoOwnerPhoto] = useState("");

  // Form states for Customer Details edits (synced with Leads Form)
  const [editSalutation, setEditSalutation] = useState(customer.salutation);
  const [editFirstName, setEditFirstName] = useState(customer.firstName);
  const [editMiddleName, setEditMiddleName] = useState(customer.middleName);
  const [editLastName, setEditLastName] = useState(customer.lastName);
  const [editPhone, setEditPhone] = useState(customer.phone);
  const [editEmail, setEditEmail] = useState(customer.email);
  const [editPanNumber, setEditPanNumber] = useState(customer.panNumber);
  const [editAadhaarNumber, setEditAadhaarNumber] = useState(customer.aadhaarNumber);
  const [editRelationPrefix, setEditRelationPrefix] = useState(customer.relationPrefix);
  const [editRelationName, setEditRelationName] = useState(customer.relationName);
  const [editDob, setEditDob] = useState(customer.dob);
  const [editNationality, setEditNationality] = useState(customer.nationality);
  const [editProfession, setEditProfession] = useState(customer.profession);
  const [editResidentialStatus, setEditResidentialStatus] = useState(customer.residentialStatus);
  const [editCity, setEditCity] = useState(customer.city);
  const [editStateName, setEditStateName] = useState(customer.state);
  const [editPinCode, setEditPinCode] = useState(customer.pinCode);
  const [editLeadSource, setEditLeadSource] = useState(customer.leadSource);
  const [editSalesOfficer, setEditSalesOfficer] = useState(customer.salesOfficer);
  const [editLeadAssignee, setEditLeadAssignee] = useState(customer.leadAssignee);
  const [editBillingEmail, setEditBillingEmail] = useState(customer.billingEmail);
  const [editCorrespondenceAddress, setEditCorrespondenceAddress] = useState(
    customer.correspondenceAddress
  );
  const [editPermanentAddress, setEditPermanentAddress] = useState(
    customer.permanentAddress
  );

  // Payment Plan Milestones (UrbanGaon Axio Construction Linked Plan — synced to ₹61,50,000)
  const [milestones, setMilestones] = useState<MilestoneItem[]>(() =>
    AXIO_CLP_STAGES.map((stage) => {
      const amount = Math.round((DEFAULT_TOTAL_PLAN_PRICE * stage.pct) / 100);
      if (stage.index === 1) {
        const initialPaid = 50000;
        return {
          id: `m-${stage.index}`,
          index: stage.index,
          title: stage.title,
          status: "Partial" as const,
          amount,
          paidAmount: initialPaid,
          dueAmount: Math.max(0, amount - initialPaid),
          dueDate: new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          raised: true,
          emailed: true,
        };
      }
      return {
        id: `m-${stage.index}`,
        index: stage.index,
        title: stage.title,
        status: "Unpaid" as const,
        amount,
        raised: false,
      };
    })
  );

  // Post Sale Checklist (Exact data from screenshot)
  const [checklist, setChecklist] = useState<ChecklistItem[]>([
    {
      id: "c-1",
      title: "Allotment Letter Issued",
      completed: true,
      date: "25 Aug 2026",
    },
    {
      id: "c-2",
      title: "Agreement to Sale Signed",
      completed: true,
      date: "24 Aug 2026",
    },
    {
      id: "c-3",
      title: "Sale Deed / Registration Done",
      completed: true,
      date: "24 Aug 2026",
    },
    {
      id: "c-4",
      title: "OC / CC Received",
      completed: false,
    },
    {
      id: "c-5",
      title: "Key Handover / Possession Given",
      completed: false,
    },
  ]);

  // Document upload state (persisted per customer)
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocRecord[]>([]);
  const [docObjectUrls, setDocObjectUrls] = useState<Record<string, string>>({});
  const [viewingDoc, setViewingDoc] = useState<UploadedDocRecord | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<UploadedDocRecord | null>(null);

  // Active Payment Modal / Demand Letter / Email / Edit
  const [payingMilestone, setPayingMilestone] = useState<MilestoneItem | null>(null);
  const [demandLetterMilestone, setDemandLetterMilestone] = useState<MilestoneItem | null>(null);
  const [emailingMilestone, setEmailingMilestone] = useState<MilestoneItem | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<MilestoneItem | null>(null);
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [editMilestoneTitle, setEditMilestoneTitle] = useState("");
  const [editMilestoneAmount, setEditMilestoneAmount] = useState("");
  const [editMilestonePaid, setEditMilestonePaid] = useState("");
  const [editMilestoneDueDate, setEditMilestoneDueDate] = useState("");
  const [editMilestoneRaised, setEditMilestoneRaised] = useState(false);
  const [editMilestoneEmailed, setEditMilestoneEmailed] = useState(false);
  const [storageHydrated, setStorageHydrated] = useState(false);
  const [selectedPlanType, setSelectedPlanType] = useState<PlanUnitType>(() => {
    const raw = String(initialCustomer?.interestedType || "").toUpperCase();
    if (raw.includes("SBUA")) return "SBUA";
    return "1BHK";
  });
  const [customerDealStage, setCustomerDealStage] = useState<DealStageKey>(() =>
    normalizeDealStage(initialCustomer?.booking?.status || initialCustomer?.status)
  );
  const [toastMsg, setToastMsg] = useState("");

  // Synced Activity Log & Next Follow-Up State
  const [activities, setActivities] = useState<ActivityLogItem[]>(() =>
    Array.isArray(initialCustomer?.activities) ? initialCustomer.activities : []
  );
  const [followUpTasks, setFollowUpTasks] = useState<FollowUpTaskItem[]>(() =>
    Array.isArray(initialCustomer?.tasks) ? initialCustomer.tasks : []
  );
  const [isEditingFollowUp, setIsEditingFollowUp] = useState(false);
  const [quickFollowUpInput, setQuickFollowUpInput] = useState("");
  const [isSavingFollowUp, setIsSavingFollowUp] = useState(false);
  const [timelineTab, setTimelineTab] = useState<"ALL" | "CALLS" | "SITE_VISITS" | "FOLLOWUPS">("ALL");

  const storageKey = `urbangaon_payment_plan_v4_${customer.id}`;
  const planTypeStorageKey = `urbangaon_payment_plan_type_v2_${customer.id}`;
  const costSheetStorageKey = `urbangaon_axio_cost_sheet_v1_${customer.id}`;
  const activityStorageKey = `urbangaon_customer_activity_v1_${customer.id}`;

  useEffect(() => {
    try {
      const savedSheet = window.localStorage.getItem(costSheetStorageKey);
      if (savedSheet) {
        const parsed = JSON.parse(savedSheet) as AxioCostSheetBreakdown;
        if (parsed?.unit?.unitNumber) {
          setAxioCostSheet(calculateAxioCostSheet(parsed.unit, parsed.referral || null));
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, [costSheetStorageKey]);

  const handleApplyAxioCostSheet = (breakdown: AxioCostSheetBreakdown) => {
    const previousUnitNumber = axioCostSheet.unit.unitNumber;
    setAxioCostSheet(breakdown);
    try {
      window.localStorage.setItem(costSheetStorageKey, JSON.stringify(breakdown));
    } catch {
      // Ignore storage write errors
    }

    // Sync unit assignment live into Inventory Module
    writeInventoryUnitSync({
      unitNumber: breakdown.unit.unitNumber,
      previousUnitNumber,
      status: customerDealStage === "CLOSED_WON" ? "SOLD" : "BOOKED",
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      agreementValue: breakdown.agreementValue,
      grandTotal: breakdown.grandTotal,
    });

    const nextPlanType: PlanUnitType = breakdown.unit.category === "STUDIO" ? "SBUA" : "1BHK";
    setSelectedPlanType(nextPlanType);
    try {
      window.localStorage.setItem(planTypeStorageKey, nextPlanType);
    } catch {
      // Ignore storage write errors
    }

    // Recalculate all 24 CLP milestones from the exact Agreement Value (BV + PLC)
    setMilestones((prev) =>
      prev.map((m, idx) => {
        const stageDef = AXIO_CLP_STAGES[idx];
        const pct = stageDef ? stageDef.pct : totalPlan > 0 ? (m.amount / totalPlan) * 100 : 0;
        const nextAmount = Math.round((breakdown.agreementValue * pct) / 100);
        const currentPaid = Math.min(nextAmount, m.paidAmount || 0);
        const remaining = Math.max(0, nextAmount - currentPaid);
        const nextStatus: MilestoneItem["status"] =
          nextAmount > 0 && remaining === 0
            ? "Paid"
            : currentPaid > 0
              ? "Partial"
              : "Unpaid";

        return {
          ...m,
          amount: nextAmount,
          paidAmount: currentPaid > 0 ? currentPaid : undefined,
          dueAmount: currentPaid > 0 ? remaining : undefined,
          status: nextStatus,
        };
      })
    );

    setCustomer((prev) => ({
      ...prev,
      unit: `${breakdown.unit.unitNumber} (${breakdown.unit.unitName})`,
      category: `${breakdown.unit.category} · ${breakdown.unit.unitType}`,
      agreedPrice: breakdown.agreementValue,
    }));

    showToast(
      `Synced Unit ${breakdown.unit.unitNumber} · Agreement ${formatCurrency(breakdown.agreementValue)} · Grand Total ${formatCurrency(breakdown.grandTotal)}`
    );
  };

  useEffect(() => {
    try {
      const savedPlanType = window.localStorage.getItem(planTypeStorageKey);
      if (savedPlanType === "SBUA" || savedPlanType === "1BHK") {
        setSelectedPlanType(savedPlanType);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [planTypeStorageKey]);

  const handlePlanTypeChange = (nextType: PlanUnitType) => {
    const cfg = PAYMENT_PLAN_CONFIGS[nextType];
    setSelectedPlanType(nextType);
    try {
      window.localStorage.setItem(planTypeStorageKey, nextType);
    } catch {
      // Ignore storage write errors
    }

    setMilestones((prev) =>
      prev.map((m, idx) => {
        const stageDef = AXIO_CLP_STAGES[idx];
        const pct = stageDef ? stageDef.pct : totalPlan > 0 ? (m.amount / totalPlan) * 100 : 0;
        const nextAmount = Math.round((cfg.totalPrice * pct) / 100);
        const currentPaid = Math.min(nextAmount, m.paidAmount || 0);
        const remaining = Math.max(0, nextAmount - currentPaid);
        const nextStatus: MilestoneItem["status"] =
          nextAmount > 0 && remaining === 0
            ? "Paid"
            : currentPaid > 0
              ? "Partial"
              : "Unpaid";

        return {
          ...m,
          amount: nextAmount,
          paidAmount: currentPaid > 0 ? currentPaid : undefined,
          dueAmount: currentPaid > 0 ? remaining : undefined,
          status: nextStatus,
        };
      })
    );

    setCustomer((prev) => ({
      ...prev,
      agreedPrice: cfg.totalPrice,
      category: cfg.label,
    }));

    showToast(
      `Payment plan updated: ${cfg.label} (${formatCurrency(cfg.totalPrice)} · ₹${cfg.ratePerSqft.toLocaleString("en-IN")}/sq.ft.)`
    );
  };
  const detailsStorageKey = `urbangaon_customer_details_v1_${customer.id}`;
  const coOwnersStorageKey = `urbangaon_customer_coowners_v1_${customer.id}`;
  const billingStorageKey = `urbangaon_customer_billing_v1_${customer.id}`;
  const docsStorageKey = `urbangaon_customer_docs_v1_${customer.id}`;
  const dealStageStorageKey = `urbangaon_customer_deal_stage_v1_${customer.id}`;

  useEffect(() => {
    const syncStage = () => {
      try {
        const bookingId = initialCustomer?.booking?.id || initialCustomer?.bookings?.[0]?.id;
        const synced = findSyncedDealRecord(bookingId, customer.id);
        if (synced?.stage) {
          setCustomerDealStage(normalizeDealStage(synced.stage));
          return;
        }
        const savedStage = window.localStorage.getItem(dealStageStorageKey);
        if (savedStage) {
          setCustomerDealStage(normalizeDealStage(savedStage));
        }
      } catch {
        // Ignore storage read errors
      }
    };
    syncStage();
    return subscribeDealSync(syncStage);
  }, [dealStageStorageKey, customer.id, initialCustomer?.booking?.id, initialCustomer?.bookings]);

  const handleCustomerDealStageChange = (nextStage: DealStageKey) => {
    const meta = getDealStageMeta(nextStage);
    setCustomerDealStage(nextStage);
    const bookingId =
      initialCustomer?.booking?.id ||
      initialCustomer?.bookings?.[0]?.id ||
      `lead:${customer.id}`;
    try {
      window.localStorage.setItem(dealStageStorageKey, nextStage);
    } catch {
      // Ignore storage write errors
    }
    writeDealSyncRecord({
      bookingId,
      leadId: customer.id,
      customerName: customer.name,
      unitNumber: customer.unit,
      agreementValue: Number(customer.agreedPrice) || 0,
      stage: nextStage,
    });
    showToast(`Deal Stage → ${meta.label} (Synced with Deals & Dashboard)`);
  };

  useEffect(() => {
    try {
      const savedDocs = window.localStorage.getItem(docsStorageKey);
      if (savedDocs) {
        const parsed = JSON.parse(savedDocs);
        if (Array.isArray(parsed)) {
          setUploadedDocs(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, [docsStorageKey]);

  const persistUploadedDocs = (nextDocs: UploadedDocRecord[]) => {
    setUploadedDocs(nextDocs);
    try {
      window.localStorage.setItem(docsStorageKey, JSON.stringify(nextDocs));
    } catch {
      // If storage quota is exceeded by large data URLs, persist metadata without binary payload
      try {
        const lightDocs = nextDocs.map(({ fileDataUrl: _omit, ...rest }) => rest);
        window.localStorage.setItem(docsStorageKey, JSON.stringify(lightDocs));
      } catch {
        // Ignore storage write errors
      }
    }
  };

  const findDocForTag = (tag: string): UploadedDocRecord | undefined =>
    uploadedDocs.find((doc) => {
      const normalizedTag = tag.toLowerCase();
      if (doc.name.toLowerCase() === normalizedTag) return true;
      if (matchDocumentTag(doc.name) === tag) return true;
      if (matchDocumentTag(doc.fileName) === tag) return true;
      return false;
    });

  const isDocTagUploaded = (tag: string) => Boolean(findDocForTag(tag));

  const getViewableDocUrl = (doc: UploadedDocRecord | null): string => {
    if (!doc) return "";
    return docObjectUrls[doc.id] || doc.fileDataUrl || "";
  };

  const uploadedTagsCount = DOCUMENT_TAGS.filter((tag) => isDocTagUploaded(tag)).length;

  useEffect(() => {
    try {
      const savedBilling = window.localStorage.getItem(billingStorageKey);
      if (savedBilling) {
        const parsed = JSON.parse(savedBilling);
        setCustomer((prev) => ({
          ...prev,
          billingEmail: parsed.billingEmail ?? prev.billingEmail,
          correspondenceAddress: parsed.correspondenceAddress ?? prev.correspondenceAddress,
          permanentAddress: parsed.permanentAddress ?? prev.permanentAddress,
        }));
        if (parsed.billingEmail !== undefined) setEditBillingEmail(parsed.billingEmail);
        if (parsed.correspondenceAddress !== undefined) {
          setEditCorrespondenceAddress(parsed.correspondenceAddress);
        }
        if (parsed.permanentAddress !== undefined) {
          setEditPermanentAddress(parsed.permanentAddress);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, [billingStorageKey]);

  useEffect(() => {
    try {
      const savedCoOwners = window.localStorage.getItem(coOwnersStorageKey);
      if (savedCoOwners) {
        const parsed = JSON.parse(savedCoOwners);
        if (Array.isArray(parsed)) {
          setCoOwnerEntries(parsed);
          return;
        }
      }
      // Migrate any previously saved co-owner/secondary/nominee from details cache
      const savedDetails = window.localStorage.getItem(detailsStorageKey);
      if (savedDetails) {
        const parsedDetails = JSON.parse(savedDetails);
        if (
          parsedDetails.coOwnerName ||
          parsedDetails.secondaryContact ||
          parsedDetails.nomineeName
        ) {
          setCoOwnerEntries([
            {
              id: "co-migrated-1",
              coOwnerName: parsedDetails.coOwnerName || "",
              secondaryContact: parsedDetails.secondaryContact || "",
              nomineeName: parsedDetails.nomineeName || "",
            },
          ]);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, [coOwnersStorageKey, detailsStorageKey]);

  const persistCoOwners = (nextEntries: CoOwnerEntry[]) => {
    setCoOwnerEntries(nextEntries);
    try {
      window.localStorage.setItem(coOwnersStorageKey, JSON.stringify(nextEntries));
    } catch {
      // Ignore storage write errors
    }
  };

  const handleCustomerPhotoUpload = async (file?: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await resizePassportPhoto(file);
      setCustomer((prev) => {
        const next = { ...prev, photoUrl: dataUrl };
        try {
          const existing = JSON.parse(window.localStorage.getItem(detailsStorageKey) || "{}");
          window.localStorage.setItem(
            detailsStorageKey,
            JSON.stringify({ ...existing, photoUrl: dataUrl })
          );
          const phoneDigits = String(prev.phone || "").replace(/\D/g, "").slice(-10);
          if (phoneDigits) {
            window.localStorage.setItem(
              `urbangaon_customer_photo_by_phone_${phoneDigits}`,
              dataUrl
            );
          }
        } catch {
          // Ignore storage write errors
        }
        return next;
      });
      if (onCustomerUpdate && initialCustomer) {
        onCustomerUpdate({ ...initialCustomer, photoUrl: dataUrl });
      }
      showToast("Customer passport photo updated!");
    } catch {
      showToast("Please upload a valid image file.");
    }
  };

  const handleRemoveCustomerPhoto = () => {
    setCustomer((prev) => ({ ...prev, photoUrl: "" }));
    try {
      const existing = JSON.parse(window.localStorage.getItem(detailsStorageKey) || "{}");
      window.localStorage.setItem(
        detailsStorageKey,
        JSON.stringify({ ...existing, photoUrl: "" })
      );
      const phoneDigits = String(customer.phone || "").replace(/\D/g, "").slice(-10);
      if (phoneDigits) {
        window.localStorage.removeItem(`urbangaon_customer_photo_by_phone_${phoneDigits}`);
      }
    } catch {
      // Ignore storage write errors
    }
    if (onCustomerUpdate && initialCustomer) {
      onCustomerUpdate({ ...initialCustomer, photoUrl: "" });
    }
    showToast("Customer photo removed.");
  };

  const handleCoOwnerInlinePhotoUpload = async (entryId: string, file?: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await resizePassportPhoto(file);
      const next = coOwnerEntries.map((item) =>
        item.id === entryId ? { ...item, photoUrl: dataUrl } : item
      );
      persistCoOwners(next);
      showToast("Co-Owner passport photo updated!");
    } catch {
      showToast("Please upload a valid image file.");
    }
  };

  const handleRemoveCoOwnerPhoto = (entryId: string) => {
    const next = coOwnerEntries.map((item) =>
      item.id === entryId ? { ...item, photoUrl: "" } : item
    );
    persistCoOwners(next);
    showToast("Co-Owner photo removed.");
  };

  const handleOpenAddCoOwner = () => {
    setEditingCoOwnerId(null);
    setModalCoRole("CO_OWNER");
    setModalCoSalutation("Mr.");
    setModalCoFirstName("");
    setModalCoLastName("");
    setModalCoRelationPrefix("S/o");
    setModalCoRelationName("");
    setModalCoRelationship("Spouse");
    setModalCoPhone("");
    setModalCoEmail("");
    setModalCoPan("");
    setModalCoAadhaar("");
    setModalCoDob("");
    setModalCoNationality("Indian");
    setModalCoProfession("");
    setModalCoResidentialStatus("Resident");
    setModalCoOwnership("50");
    setModalCoSameAddress(true);
    setModalCoAddress("");
    setModalCoOwnerPhoto("");
    setIsCoOwnerModalOpen(true);
  };

  const handleOpenEditCoOwner = (entry: CoOwnerEntry) => {
    setEditingCoOwnerId(entry.id);
    const inferredRole: CoOwnerRole =
      entry.role ||
      (entry.coOwnerName ? "CO_OWNER" : entry.nomineeName ? "NOMINEE" : "SECONDARY_CONTACT");
    const parsed = parsePersonName(
      entry.firstName
        ? `${entry.firstName} ${entry.lastName || ""}`
        : entry.coOwnerName || entry.nomineeName || ""
    );
    setModalCoRole(inferredRole);
    setModalCoSalutation(entry.salutation || parsed.salutation || "Mr.");
    setModalCoFirstName(entry.firstName ?? parsed.firstName);
    setModalCoLastName(entry.lastName ?? parsed.lastName);
    setModalCoRelationPrefix(entry.relationPrefix || "S/o");
    setModalCoRelationName(entry.relationName || "");
    setModalCoRelationship(entry.relationship || "Spouse");
    setModalCoPhone(entry.phone || entry.secondaryContact || "");
    setModalCoEmail(entry.email || "");
    setModalCoPan(entry.panNumber || "");
    setModalCoAadhaar(entry.aadhaarNumber || "");
    setModalCoDob(entry.dob || "");
    setModalCoNationality(entry.nationality || "Indian");
    setModalCoProfession(entry.profession || "");
    setModalCoResidentialStatus(entry.residentialStatus || "Resident");
    setModalCoOwnership(entry.ownershipPercent || (inferredRole === "CO_OWNER" ? "50" : ""));
    setModalCoSameAddress(entry.sameAddressAsPrimary !== false);
    setModalCoAddress(entry.address || "");
    setModalCoOwnerPhoto(entry.photoUrl || "");
    setIsCoOwnerModalOpen(true);
  };

  const handleSaveCoOwnerEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const firstName = modalCoFirstName.trim();
    const lastName = modalCoLastName.trim();
    const fullName = [modalCoSalutation.trim(), firstName, lastName].filter(Boolean).join(" ");
    const phone = modalCoPhone.trim();
    if (!firstName && !phone) return;

    const entryPayload: Omit<CoOwnerEntry, "id"> = {
      role: modalCoRole,
      salutation: modalCoSalutation.trim() || "Mr.",
      firstName,
      lastName,
      relationPrefix: modalCoRelationPrefix.trim() || "S/o",
      relationName: modalCoRelationName.trim(),
      relationship: modalCoRelationship.trim(),
      phone,
      email: modalCoEmail.trim(),
      panNumber: modalCoPan.trim().toUpperCase(),
      aadhaarNumber: modalCoAadhaar.trim(),
      dob: modalCoDob.trim(),
      nationality: modalCoNationality.trim() || "Indian",
      profession: modalCoProfession.trim(),
      residentialStatus: modalCoResidentialStatus.trim() || "Resident",
      ownershipPercent: modalCoRole === "CO_OWNER" ? modalCoOwnership.trim() : "",
      sameAddressAsPrimary: modalCoSameAddress,
      address: modalCoSameAddress ? "" : modalCoAddress.trim(),
      photoUrl: modalCoOwnerPhoto,
      // Keep legacy fields populated for backward compatibility
      coOwnerName: modalCoRole === "CO_OWNER" ? fullName : "",
      secondaryContact: phone,
      nomineeName: modalCoRole === "NOMINEE" ? fullName : "",
    };

    if (editingCoOwnerId) {
      const next = coOwnerEntries.map((item) =>
        item.id === editingCoOwnerId ? { ...item, ...entryPayload } : item
      );
      persistCoOwners(next);
      showToast(`${CO_OWNER_ROLE_META[modalCoRole].label} updated!`);
    } else {
      const next = [
        ...coOwnerEntries,
        {
          id: `co-${Date.now()}`,
          ...entryPayload,
        },
      ];
      persistCoOwners(next);
      showToast(`${CO_OWNER_ROLE_META[modalCoRole].label} added!`);
    }

    setIsCoOwnerModalOpen(false);
    setEditingCoOwnerId(null);
  };

  const handleDeleteCoOwnerEntry = (id: string) => {
    const next = coOwnerEntries.filter((item) => item.id !== id);
    persistCoOwners(next);
    showToast("Co-Owner / Nominee entry removed.");
  };

  useEffect(() => {
    try {
      const savedDetails = window.localStorage.getItem(detailsStorageKey);
      if (savedDetails) {
        const parsed = JSON.parse(savedDetails);
        const parsedFromName = parsed.name ? parsePersonName(parsed.name) : null;
        setCustomer((prev) => ({
          ...prev,
          salutation: parsed.salutation ?? parsedFromName?.salutation ?? prev.salutation,
          firstName: parsed.firstName ?? parsedFromName?.firstName ?? prev.firstName,
          middleName: parsed.middleName ?? parsedFromName?.middleName ?? prev.middleName,
          lastName: parsed.lastName ?? parsedFromName?.lastName ?? prev.lastName,
          name: parsed.name ?? prev.name,
          phone: parsed.phone ?? prev.phone,
          email: parsed.email ?? prev.email,
          panNumber: parsed.panNumber ?? prev.panNumber,
          aadhaarNumber: parsed.aadhaarNumber ?? prev.aadhaarNumber,
          relationPrefix: parsed.relationPrefix ?? prev.relationPrefix,
          relationName: parsed.relationName ?? prev.relationName,
          dob: parsed.dob ?? prev.dob,
          nationality: parsed.nationality ?? prev.nationality,
          profession: parsed.profession ?? prev.profession,
          residentialStatus: parsed.residentialStatus ?? prev.residentialStatus,
          city: parsed.city ?? prev.city,
          state: parsed.state ?? prev.state,
          pinCode: parsed.pinCode ?? prev.pinCode,
          photoUrl: parsed.photoUrl ?? prev.photoUrl,
          leadSource: parsed.leadSource ?? prev.leadSource,
          salesOfficer: parsed.salesOfficer ?? prev.salesOfficer,
          leadAssignee: parsed.leadAssignee ?? prev.leadAssignee,
        }));
        if (parsed.salutation !== undefined) setEditSalutation(parsed.salutation);
        if (parsed.firstName !== undefined) setEditFirstName(parsed.firstName);
        if (parsed.middleName !== undefined) setEditMiddleName(parsed.middleName);
        if (parsed.lastName !== undefined) setEditLastName(parsed.lastName);
        if (parsed.phone !== undefined) setEditPhone(parsed.phone);
        if (parsed.email !== undefined) setEditEmail(parsed.email);
        if (parsed.panNumber !== undefined) setEditPanNumber(parsed.panNumber);
        if (parsed.aadhaarNumber !== undefined) setEditAadhaarNumber(parsed.aadhaarNumber);
        if (parsed.relationPrefix !== undefined) setEditRelationPrefix(parsed.relationPrefix);
        if (parsed.relationName !== undefined) setEditRelationName(parsed.relationName);
        if (parsed.dob !== undefined) setEditDob(parsed.dob);
        if (parsed.nationality !== undefined) setEditNationality(parsed.nationality);
        if (parsed.profession !== undefined) setEditProfession(parsed.profession);
        if (parsed.residentialStatus !== undefined) setEditResidentialStatus(parsed.residentialStatus);
        if (parsed.city !== undefined) setEditCity(parsed.city);
        if (parsed.state !== undefined) setEditStateName(parsed.state);
        if (parsed.pinCode !== undefined) setEditPinCode(parsed.pinCode);
        if (parsed.leadSource !== undefined) setEditLeadSource(parsed.leadSource);
        if (parsed.salesOfficer !== undefined) setEditSalesOfficer(parsed.salesOfficer);
        if (parsed.leadAssignee !== undefined) setEditLeadAssignee(parsed.leadAssignee);
        if (parsed.photoUrl) return;
      }
      // Fallback: sync passport photo saved by phone from UrbanGaon Customer Enquiry Form
      const phoneDigits = String(customer.phone || "").replace(/\D/g, "").slice(-10);
      if (phoneDigits) {
        const byPhone = window.localStorage.getItem(
          `urbangaon_customer_photo_by_phone_${phoneDigits}`
        );
        if (byPhone) {
          setCustomer((prev) => ({ ...prev, photoUrl: prev.photoUrl || byPhone }));
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, [detailsStorageKey]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(activityStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.activities) && parsed.activities.length > 0 && activities.length === 0) {
          setActivities(parsed.activities);
        }
        if (Array.isArray(parsed.tasks) && parsed.tasks.length > 0 && followUpTasks.length === 0) {
          setFollowUpTasks(parsed.tasks);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, [activityStorageKey]);

  const syncCustomerActivityState = (
    nextActivities: ActivityLogItem[],
    nextTasks: FollowUpTaskItem[]
  ) => {
    setActivities(nextActivities);
    setFollowUpTasks(nextTasks);
    try {
      window.localStorage.setItem(
        activityStorageKey,
        JSON.stringify({ activities: nextActivities, tasks: nextTasks })
      );
    } catch {
      // Ignore storage write errors
    }
    if (onCustomerUpdate && initialCustomer) {
      onCustomerUpdate({
        ...initialCustomer,
        activities: nextActivities,
        tasks: nextTasks,
      });
    }
  };

  const lastContactedActivity = activities[0] || null;
  const pendingFollowUps = [...followUpTasks]
    .filter((t) => t.status !== "COMPLETED")
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  const nextFollowUpTask = pendingFollowUps[0] || null;

  const formatDateTimeShort = (val?: string | Date | null) => {
    if (!val) return "";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const toLocalDateTimeInput = (daysAhead: number, hoursOffset?: number) => {
    const d = new Date();
    if (typeof hoursOffset === "number") {
      d.setHours(d.getHours() + hoursOffset, 0, 0, 0);
    } else {
      d.setDate(d.getDate() + daysAhead);
      d.setHours(11, 0, 0, 0);
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  };

  const getFollowUpBadge = (dueDate: string | Date) => {
    const due = new Date(dueDate);
    const now = new Date();
    if (due.getTime() < now.getTime()) {
      return {
        label: "Overdue",
        className: "bg-rose-50 text-rose-600 border-rose-200",
      };
    }
    if (due.toDateString() === now.toDateString()) {
      return {
        label: "Due Today",
        className: "bg-amber-50 text-amber-700 border-amber-200",
      };
    }
    return {
      label: "Scheduled",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  };

  const handleSaveQuickFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickFollowUpInput) return;

    setIsSavingFollowUp(true);
    try {
      const taskRes = await addLeadTaskAction({
        leadId: customer.id,
        phone: customer.phone,
        title: `Follow-up with ${customer.name}`,
        description: `Scheduled from Customer Profile (${customer.project} • ${customer.unit})`,
        dueDate: quickFollowUpInput,
        priority: "HIGH",
      });

      const createdTask: FollowUpTaskItem = {
        id: taskRes.task?.id || `task-${Date.now()}`,
        title: taskRes.task?.title || `Follow-up with ${customer.name}`,
        description: taskRes.task?.description,
        dueDate: taskRes.task?.dueDate || quickFollowUpInput,
        status: "PENDING",
        priority: "HIGH",
      };

      syncCustomerActivityState(activities, [createdTask, ...followUpTasks]);
      setIsEditingFollowUp(false);
      setQuickFollowUpInput("");
      showToast("Next follow-up date synced to CRM & Today view!");
    } finally {
      setIsSavingFollowUp(false);
    }
  };

  const handleCompleteFollowUp = async (taskId: string) => {
    const nextTasks = followUpTasks.map((t) =>
      t.id === taskId ? { ...t, status: "COMPLETED" } : t
    );
    syncCustomerActivityState(activities, nextTasks);
    await toggleTaskStatusAction(taskId, "COMPLETED");
    showToast("Follow-up marked as completed!");
  };

  const filteredTimelineActivities =
    timelineTab === "CALLS"
      ? activities.filter((a) => a.type === "CALL" || a.type === "WHATSAPP")
      : timelineTab === "SITE_VISITS"
        ? activities.filter((a) => a.type === "SITE_VISIT")
        : activities;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMilestones(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    } finally {
      setStorageHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(milestones));
    } catch {
      // Ignore storage write errors
    }
  }, [milestones, storageHydrated, storageKey]);

  const getDefaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3000);
  };

  // Milestone financial aggregations
  const totalPlan = milestones.reduce((acc, m) => acc + m.amount, 0);
  const totalCollected = milestones.reduce((acc, m) => acc + (m.paidAmount || 0), 0);
  const totalBalance = totalPlan - totalCollected;

  // Checklist counts
  const completedCount = checklist.filter((c) => c.completed).length;
  const totalChecklist = checklist.length;

  const toggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const nowCompleted = !item.completed;
          return {
            ...item,
            completed: nowCompleted,
            date: nowCompleted ? new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : undefined,
          };
        }
        return item;
      })
    );
  };

  const handleSaveCustomerDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const composedName =
      composePersonName(editSalutation, editFirstName, editMiddleName, editLastName) || customer.name;
    const updatedDetails = {
      salutation: editSalutation.trim() || "Mr.",
      firstName: editFirstName.trim(),
      middleName: editMiddleName.trim(),
      lastName: editLastName.trim(),
      name: composedName,
      phone: editPhone.trim(),
      email: editEmail.trim(),
      panNumber: editPanNumber.trim().toUpperCase(),
      aadhaarNumber: editAadhaarNumber.trim(),
      relationPrefix: editRelationPrefix.trim() || "S/o",
      relationName: editRelationName.trim(),
      dob: editDob.trim(),
      nationality: editNationality.trim() || "Indian",
      profession: editProfession.trim(),
      residentialStatus: editResidentialStatus.trim() || "Resident",
      city: editCity.trim(),
      state: editStateName.trim(),
      pinCode: editPinCode.trim(),
      correspondenceAddress: editCorrespondenceAddress.trim(),
      photoUrl: customer.photoUrl,
      leadSource: editLeadSource.trim() || "Direct",
      salesOfficer: editSalesOfficer.trim(),
      leadAssignee: editLeadAssignee.trim(),
    };
    setCustomer((prev) => ({
      ...prev,
      ...updatedDetails,
    }));
    try {
      window.localStorage.setItem(detailsStorageKey, JSON.stringify(updatedDetails));
      // Keep Billing Recipients Mailing/Correspondence Address 100% synced
      const existingBilling = JSON.parse(window.localStorage.getItem(billingStorageKey) || "{}");
      window.localStorage.setItem(
        billingStorageKey,
        JSON.stringify({
          ...existingBilling,
          billingEmail: existingBilling.billingEmail || customer.billingEmail,
          correspondenceAddress: updatedDetails.correspondenceAddress,
          permanentAddress: existingBilling.permanentAddress ?? customer.permanentAddress,
        })
      );
    } catch {
      // Ignore storage write errors
    }
    if (onCustomerUpdate && initialCustomer) {
      onCustomerUpdate({
        ...initialCustomer,
        ...updatedDetails,
        source: updatedDetails.leadSource,
        assignedTo: updatedDetails.salesOfficer
          ? { ...(initialCustomer.assignedTo || {}), name: updatedDetails.salesOfficer }
          : initialCustomer.assignedTo,
      });
    }
    setIsEditingCustomer(false);
    showToast("Customer details updated & synced!");
  };

  const handleSaveBillingDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedBilling = {
      billingEmail: editBillingEmail.trim(),
      correspondenceAddress: editCorrespondenceAddress.trim(),
      permanentAddress: editPermanentAddress.trim(),
    };
    setCustomer((prev) => ({
      ...prev,
      ...updatedBilling,
    }));
    try {
      window.localStorage.setItem(billingStorageKey, JSON.stringify(updatedBilling));
    } catch {
      // Ignore storage write errors
    }
    setIsEditingBilling(false);
    showToast("Billing recipients & addresses updated!");
  };

  const handlePaySubmit = (amountPaid: number, mode?: string, ref?: string) => {
    if (!payingMilestone) return;
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id === payingMilestone.id) {
          const currentPaid = Math.min(m.amount, (m.paidAmount || 0) + amountPaid);
          const remaining = Math.max(0, m.amount - currentPaid);
          return {
            ...m,
            paidAmount: currentPaid,
            dueAmount: remaining,
            raised: true,
            dueDate: m.dueDate || getDefaultDueDate(),
            status: remaining === 0 ? "Paid" : "Partial",
            note: ref ? `${mode || "Payment"} · Ref: ${ref}` : m.note,
          };
        }
        return m;
      })
    );
    setPayingMilestone(null);
    showToast(`Payment of ${formatCurrency(amountPaid)} recorded successfully!`);
  };

  const handleOpenEmailModal = (m: MilestoneItem) => {
    const remaining = m.dueAmount ?? Math.max(0, m.amount - (m.paidAmount || 0));
    const dueDate = m.dueDate || getDefaultDueDate();
    setEmailingMilestone(m);
    setEmailTo(customer.billingEmail || customer.email);
    setEmailSubject(`Payment Demand Notice – ${m.title} (${customer.project} / ${customer.unit})`);
    setEmailBody(
      `Dear ${customer.name},\n\nThis is a payment demand notice for milestone "${m.title}" for your allotted unit ${customer.unit} at ${customer.project}.\n\nMilestone Amount: ${formatCurrency(m.amount)}\nAmount Due: ${formatCurrency(remaining)}\nDue Date: ${dueDate}\n\nPlease remit the payment on or before the due date.\n\nWarm regards,\nUrbanGaon Accounts Team`
    );
  };

  const handleSendDemandEmail = (e: React.FormEvent, openMailClient = false) => {
    e.preventDefault();
    if (!emailingMilestone) return;
    const dueDate = emailingMilestone.dueDate || getDefaultDueDate();

    setMilestones((prev) =>
      prev.map((m) =>
        m.id === emailingMilestone.id
          ? {
            ...m,
            emailed: true,
            raised: true,
            dueDate: m.dueDate || dueDate,
          }
          : m
      )
    );

    if (openMailClient && emailTo) {
      const mailtoUrl = `mailto:${encodeURIComponent(emailTo)}?subject=${encodeURIComponent(
        emailSubject
      )}&body=${encodeURIComponent(emailBody)}`;
      window.location.href = mailtoUrl;
    }

    const sentTitle = emailingMilestone.title;
    setEmailingMilestone(null);
    showToast(`Demand email sent to ${emailTo} for ${sentTitle}!`);
  };

  const handleRaiseDemandLetter = (m: MilestoneItem) => {
    const dueDate = m.dueDate || getDefaultDueDate();
    const updatedMilestone: MilestoneItem = {
      ...m,
      raised: true,
      dueDate,
      dueAmount: m.dueAmount ?? Math.max(0, m.amount - (m.paidAmount || 0)),
    };

    setMilestones((prev) =>
      prev.map((item) => (item.id === m.id ? updatedMilestone : item))
    );
    setDemandLetterMilestone(updatedMilestone);
    showToast(`Demand letter raised for ${m.title}!`);
  };

  const handleOpenEditMilestone = (m: MilestoneItem) => {
    setEditingMilestone(m);
    setEditMilestoneTitle(m.title);
    setEditMilestoneAmount(String(m.amount));
    setEditMilestonePaid(String(m.paidAmount || 0));
    setEditMilestoneDueDate(m.dueDate || "");
    setEditMilestoneRaised(Boolean(m.raised));
    setEditMilestoneEmailed(Boolean(m.emailed));
  };

  const handleSaveEditMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMilestone) return;

    const nextAmount = Math.max(0, Number(editMilestoneAmount) || 0);
    const nextPaid = Math.min(nextAmount, Math.max(0, Number(editMilestonePaid) || 0));
    const nextDue = Math.max(0, nextAmount - nextPaid);
    const nextStatus: MilestoneItem["status"] =
      nextAmount > 0 && nextDue === 0
        ? "Paid"
        : nextPaid > 0
          ? "Partial"
          : "Unpaid";

    setMilestones((prev) =>
      prev.map((m) =>
        m.id === editingMilestone.id
          ? {
            ...m,
            title: editMilestoneTitle.trim() || m.title,
            amount: nextAmount,
            paidAmount: nextPaid > 0 ? nextPaid : undefined,
            dueAmount: nextPaid > 0 || nextStatus === "Partial" ? nextDue : undefined,
            dueDate: editMilestoneDueDate.trim() || undefined,
            raised: editMilestoneRaised,
            emailed: editMilestoneEmailed,
            status: nextStatus,
          }
          : m
      )
    );

    const updatedTitle = editMilestoneTitle.trim() || editingMilestone.title;
    setEditingMilestone(null);
    showToast(`Milestone "${updatedTitle}" updated!`);
  };

  const handleDirectTagUpload = (tag: string, file: File | null) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast("File exceeds 10MB limit. Please choose a smaller file.");
      return;
    }

    const docId = `doc-${Date.now()}`;
    const objectUrl = URL.createObjectURL(file);
    setDocObjectUrls((prev) => ({ ...prev, [docId]: objectUrl }));

    const baseRecord: UploadedDocRecord = {
      id: docId,
      name: tag,
      fileName: file.name,
      fileType: file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : ""),
      uploadedAt: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };

    const nextDocs = [
      baseRecord,
      ...uploadedDocs.filter((d) => d.name.toLowerCase() !== tag.toLowerCase()),
    ];
    persistUploadedDocs(nextDocs);
    showToast(`"${tag}" (${file.name}) uploaded!`);

    // Also persist data URL for files <= 2MB so View continues working after page reload
    if (file.size <= 2 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : undefined;
        if (!dataUrl) return;
        setUploadedDocs((prev) => {
          const updated = prev.map((d) =>
            d.id === docId ? { ...d, fileDataUrl: dataUrl } : d
          );
          try {
            window.localStorage.setItem(docsStorageKey, JSON.stringify(updated));
          } catch {
            // Ignore quota errors
          }
          return updated;
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleConfirmDeleteDoc = () => {
    if (!deletingDoc) return;
    const { id, name } = deletingDoc;
    if (docObjectUrls[id]) {
      URL.revokeObjectURL(docObjectUrls[id]);
      setDocObjectUrls((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
    if (viewingDoc?.id === id) {
      setViewingDoc(null);
    }
    const nextDocs = uploadedDocs.filter((d) => d.id !== id);
    persistUploadedDocs(nextDocs);
    setDeletingDoc(null);
    showToast(`"${name}" deleted — marked missing.`);
  };

  const handleDeleteMilestone = (id: string) => {
    setMilestones((prev) =>
      prev
        .filter((m) => m.id !== id)
        .map((m, idx) => ({ ...m, index: idx + 1 }))
    );
    showToast("Milestone removed from plan.");
  };

  return (
    <div className="space-y-5 font-sans animate-in fade-in duration-150">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header: Back Button, Customer Name & Compact Meta Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-500 hover:text-slate-900 transition shadow-2xs cursor-pointer flex-shrink-0"
            aria-label="Go Back"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-none font-heading truncate">
              {customer.name}
            </h1>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {customer.project} • {customer.unit}
            </p>
          </div>
        </div>

        {/* Compact Responsive Lead Source & Lead Assignee Badges (Solid Emerald Theme) */}
        <div className="flex flex-wrap items-center gap-1.5 pl-11 lg:pl-0">
          <span
            title={`Lead Source: ${customer.leadSource || "Direct"}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white shadow-xs shadow-emerald-600/20 text-[11px] max-w-[190px] sm:max-w-[215px]"
          >
            <span className="text-emerald-100 font-medium flex-shrink-0">Source:</span>
            <span className="font-bold text-white truncate">
              {(customer.leadSource || "Direct").split("/")[0].trim()}
            </span>
          </span>

          <span
            title={`Lead Assignee: ${customer.leadAssignee || "Unassigned"}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white shadow-xs shadow-emerald-600/20 text-[11px] max-w-[180px] sm:max-w-[205px]"
          >
            <UserCheck className="w-3 h-3 text-emerald-100 flex-shrink-0" />
            <span className="text-emerald-100 font-medium flex-shrink-0">Assignee:</span>
            <span className="font-bold text-white truncate">
              {(customer.leadAssignee || "Unassigned").replace(/\s*\([^)]*\)\s*/g, "").trim()}
            </span>
          </span>
        </div>
      </div>

      {/* Main Grid: 2 Column Layout (Left: Customer Details, Billing, Payment Plan, Documents | Right: Booking Summary, Unit & Cost Sheet, Post-Sale Checklist) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Customer Details Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-bold text-slate-900 font-heading">Customer Details</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenAddCoOwner}
                  className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg flex items-center gap-1 transition cursor-pointer"
                  title="Add Co-Owner, Secondary Contact & Nominee"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Co-Owner / Nominee</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingCustomer(true)}
                  className="text-xs font-semibold text-[#3B8CFF] hover:text-[#2570E8] flex items-center gap-1 transition cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-4">
              {/* Customer Passport-Size Photo (35x45mm Portrait Ratio) */}
              <div className="relative group flex-shrink-0">
                <label
                  className="block w-[78px] h-[98px] rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-[#3B8CFF] hover:bg-blue-50/40 overflow-hidden cursor-pointer transition relative shadow-2xs"
                  title="Upload Customer Passport Photo"
                >
                  {customer.photoUrl ? (
                    <>
                      <img
                        src={customer.photoUrl}
                        alt={customer.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-slate-900/45 opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center text-white text-[10px] font-semibold gap-0.5">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Change</span>
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 group-hover:text-[#3B8CFF] px-1 text-center gap-1">
                      <Camera className="w-4 h-4" />
                      <span className="text-[9px] font-semibold leading-tight">
                        Passport Photo
                      </span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleCustomerPhotoUpload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {customer.photoUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveCustomerPhoto}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-300 shadow-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                    title="Remove photo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex-1 min-w-0 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3">
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">Primary Applicant Name</span>
                  <span className="text-xs font-bold text-slate-900 block">
                    {customer.name}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">
                    {customer.relationPrefix || "S/o"} (Father / Spouse)
                  </span>
                  <span
                    className={`text-xs block ${
                      customer.relationName ? "font-bold text-slate-900" : "font-medium text-slate-400"
                    }`}
                  >
                    {customer.relationName || "Not added"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">Mobile Number</span>
                  <span className="text-xs font-bold text-slate-900 block">{customer.phone}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">Email Address</span>
                  <span className="text-xs font-bold text-slate-900 block break-all">{customer.email}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">PAN Card No.</span>
                  <span
                    className={`text-xs block font-mono ${
                      customer.panNumber ? "font-bold text-slate-900" : "font-medium text-slate-400"
                    }`}
                  >
                    {customer.panNumber || "Not added"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">Aadhaar No.</span>
                  <span
                    className={`text-xs block font-mono ${
                      customer.aadhaarNumber ? "font-bold text-slate-900" : "font-medium text-slate-400"
                    }`}
                  >
                    {customer.aadhaarNumber || "Not added"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">DOB / Age</span>
                  <span
                    className={`text-xs block ${
                      customer.dob ? "font-bold text-slate-900" : "font-medium text-slate-400"
                    }`}
                  >
                    {customer.dob
                      ? (() => {
                          const age = Math.floor(
                            (Date.now() - new Date(customer.dob).getTime()) / (365.25 * 24 * 3600 * 1000)
                          );
                          return age > 0 && age < 120 ? `${customer.dob} (${age} yrs)` : customer.dob;
                        })()
                      : "Not added"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">Profession</span>
                  <span
                    className={`text-xs block ${
                      customer.profession ? "font-bold text-slate-900" : "font-medium text-slate-400"
                    }`}
                  >
                    {customer.profession || "Not added"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block mb-0.5">Residential Status</span>
                  <span className="inline-flex text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#F0F6FF] text-[#2570E8] border border-blue-200/80">
                    {customer.residentialStatus || "Resident"}
                  </span>
                </div>
                <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-100 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    <span>
                      <span className="text-slate-400">Nationality:</span>{" "}
                      <strong className="text-slate-800">{customer.nationality || "Indian"}</strong>
                    </span>
                    <span>
                      <span className="text-slate-400">City:</span>{" "}
                      <strong className="text-slate-800">{customer.city || "—"}</strong>
                    </span>
                    <span>
                      <span className="text-slate-400">State:</span>{" "}
                      <strong className="text-slate-800">{customer.state || "—"}</strong>
                    </span>
                    <span>
                      <span className="text-slate-400">PIN:</span>{" "}
                      <strong className="text-slate-800 font-mono">{customer.pinCode || "—"}</strong>
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Mailing Address:</span>{" "}
                    <strong className={customer.correspondenceAddress ? "text-slate-800" : "text-slate-400 font-medium"}>
                      {customer.correspondenceAddress || "Not added"}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1A. Co-Owner, Secondary Contact & Nominee Module (Added via + button) */}
          {coOwnerEntries.length > 0 && (
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <h2 className="text-sm font-bold text-slate-900 font-heading">
                    Co-Owner, Secondary &amp; Nominee ({coOwnerEntries.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddCoOwner}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add More</span>
                </button>
              </div>

              <div className="space-y-3">
                {coOwnerEntries.map((entry, idx) => {
                  const roleKey: CoOwnerRole =
                    entry.role ||
                    (entry.coOwnerName
                      ? "CO_OWNER"
                      : entry.nomineeName
                      ? "NOMINEE"
                      : "SECONDARY_CONTACT");
                  const roleMeta = CO_OWNER_ROLE_META[roleKey];
                  const displayName =
                    [entry.salutation, entry.firstName, entry.lastName].filter(Boolean).join(" ") ||
                    entry.coOwnerName ||
                    entry.nomineeName ||
                    "Not added";
                  const displayPhone = entry.phone || entry.secondaryContact || "Not added";
                  const resolvedAddress =
                    entry.sameAddressAsPrimary !== false
                      ? customer.correspondenceAddress
                        ? `${customer.correspondenceAddress} (Same as Primary)`
                        : "Same as Primary Applicant"
                      : entry.address || "Not added";

                  return (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Entry #{idx + 1}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleMeta.badgeClass}`}
                          >
                            {roleMeta.label}
                          </span>
                          {roleKey === "CO_OWNER" && entry.ownershipPercent && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Share: {entry.ownershipPercent}%
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCoOwner(entry)}
                            className="text-[11px] font-semibold text-[#3B8CFF] hover:text-[#2570E8] flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCoOwnerEntry(entry.id)}
                            className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                            title="Remove entry"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-start gap-4">
                        {/* Passport-Size Photo (35x45mm Portrait Ratio) */}
                        <div className="relative group flex-shrink-0">
                          <label
                            className="block w-[78px] h-[98px] rounded-xl border border-dashed border-slate-300 bg-white hover:border-[#3B8CFF] hover:bg-blue-50/30 overflow-hidden cursor-pointer transition relative shadow-2xs"
                            title="Upload Passport Photo"
                          >
                            {entry.photoUrl ? (
                              <>
                                <img
                                  src={entry.photoUrl}
                                  alt={displayName}
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-slate-900/45 opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center text-white text-[10px] font-semibold gap-0.5">
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>Change</span>
                                </div>
                              </>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 group-hover:text-[#3B8CFF] px-1 text-center gap-1">
                                <Camera className="w-4 h-4" />
                                <span className="text-[9px] font-semibold leading-tight">
                                  Passport Photo
                                </span>
                              </div>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                handleCoOwnerInlinePhotoUpload(entry.id, e.target.files?.[0]);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {entry.photoUrl && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCoOwnerPhoto(entry.id)}
                              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-300 shadow-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                              title="Remove photo"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2.5">
                          <div>
                            <span className="text-[11px] text-slate-400 block mb-0.5">Full Name</span>
                            <span className="text-xs font-bold text-slate-900 block">{displayName}</span>
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-400 block mb-0.5">
                              {entry.relationPrefix || "S/o"} (Father / Spouse)
                            </span>
                            <span
                              className={`text-xs block ${
                                entry.relationName ? "font-bold text-slate-900" : "font-medium text-slate-400"
                              }`}
                            >
                              {entry.relationName || "Not added"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-400 block mb-0.5">Relationship</span>
                            <span
                              className={`text-xs block ${
                                entry.relationship ? "font-bold text-slate-900" : "font-medium text-slate-400"
                              }`}
                            >
                              {entry.relationship || "Not specified"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-400 block mb-0.5">Mobile Number</span>
                            <span className="text-xs font-bold text-slate-900 block">{displayPhone}</span>
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-400 block mb-0.5">Email</span>
                            <span
                              className={`text-xs block break-all ${
                                entry.email ? "font-bold text-slate-900" : "font-medium text-slate-400"
                              }`}
                            >
                              {entry.email || "Not added"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-400 block mb-0.5">DOB / Age</span>
                            <span
                              className={`text-xs block ${
                                entry.dob ? "font-bold text-slate-900" : "font-medium text-slate-400"
                              }`}
                            >
                              {entry.dob
                                ? (() => {
                                    const age = Math.floor(
                                      (Date.now() - new Date(entry.dob).getTime()) /
                                        (365.25 * 24 * 3600 * 1000)
                                    );
                                    return age > 0 && age < 120 ? `${entry.dob} (${age} yrs)` : entry.dob;
                                  })()
                                : "Not added"}
                            </span>
                          </div>
                          {roleKey === "CO_OWNER" && (
                            <>
                              <div>
                                <span className="text-[11px] text-slate-400 block mb-0.5">PAN Card No.</span>
                                <span
                                  className={`text-xs block font-mono ${
                                    entry.panNumber ? "font-bold text-slate-900" : "font-medium text-slate-400"
                                  }`}
                                >
                                  {entry.panNumber || "Not added"}
                                </span>
                              </div>
                              <div>
                                <span className="text-[11px] text-slate-400 block mb-0.5">Aadhaar No.</span>
                                <span
                                  className={`text-xs block font-mono ${
                                    entry.aadhaarNumber ? "font-bold text-slate-900" : "font-medium text-slate-400"
                                  }`}
                                >
                                  {entry.aadhaarNumber || "Not added"}
                                </span>
                              </div>
                              <div>
                                <span className="text-[11px] text-slate-400 block mb-0.5">Profession</span>
                                <span
                                  className={`text-xs block ${
                                    entry.profession ? "font-bold text-slate-900" : "font-medium text-slate-400"
                                  }`}
                                >
                                  {entry.profession || "Not added"}
                                </span>
                              </div>
                            </>
                          )}
                          <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200/60 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                            <span>
                              <span className="text-slate-400">Status:</span>{" "}
                              <strong className="text-[#2570E8]">{entry.residentialStatus || "Resident"}</strong>
                            </span>
                            <span>
                              <span className="text-slate-400">Nationality:</span>{" "}
                              <strong className="text-slate-800">{entry.nationality || "Indian"}</strong>
                            </span>
                            <span>
                              <span className="text-slate-400">Mailing Address:</span>{" "}
                              <strong className="text-slate-800">{resolvedAddress}</strong>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1B. Last Contacted, Next Follow-Up & Quick Call / Activity Log */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#3B8CFF]" />
                <h2 className="text-sm font-bold text-slate-900 font-heading">
                  Last Contacted &amp; Next Follow-Up
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href={`tel:${customer.phone}`}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 inline-flex items-center gap-1 transition"
                >
                  <PhoneCall className="w-3 h-3" />
                  <span>Call Now</span>
                </a>
                <a
                  href={`https://wa.me/${String(customer.phone).replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1 transition"
                >
                  <MessageSquare className="w-3 h-3 text-emerald-600" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Last Contacted & Next Follow-Up Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Last Contacted */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Last Contacted
                </span>
                {lastContactedActivity ? (
                  <div className="mt-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900">
                        {formatDateTimeShort(lastContactedActivity.createdAt)}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-[#3B8CFF] border border-blue-200/70">
                        {lastContactedActivity.type}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-medium truncate">
                      {lastContactedActivity.title}
                    </p>
                    {lastContactedActivity.notes && (
                      <p className="text-[11px] text-slate-500 truncate">
                        {lastContactedActivity.notes}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-slate-400 mt-1.5">
                    Not contacted yet
                  </p>
                )}
              </div>

              {/* Next Follow-Up Date */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Next Follow-Up Date
                  </span>
                  <div className="flex items-center gap-2">
                    {nextFollowUpTask && !isEditingFollowUp && (
                      <button
                        type="button"
                        onClick={() => handleCompleteFollowUp(nextFollowUpTask.id)}
                        className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                        title="Mark current follow-up completed"
                      >
                        ✓ Done
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingFollowUp((v) => !v);
                        if (!quickFollowUpInput) {
                          setQuickFollowUpInput(toLocalDateTimeInput(1));
                        }
                      }}
                      className="text-[11px] font-semibold text-[#3B8CFF] hover:text-[#2570E8] cursor-pointer"
                    >
                      {isEditingFollowUp ? "Cancel" : nextFollowUpTask ? "Reschedule" : "+ Set Date"}
                    </button>
                  </div>
                </div>

                {isEditingFollowUp ? (
                  <form onSubmit={handleSaveQuickFollowUp} className="mt-2 space-y-2">
                    <input
                      type="datetime-local"
                      value={quickFollowUpInput}
                      onChange={(e) => setQuickFollowUpInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]/20"
                      required
                    />
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <div className="flex items-center gap-1 flex-wrap">
                        {[
                          { label: "+2h", days: 0, hours: 2 },
                          { label: "Tomorrow", days: 1 },
                          { label: "+3 Days", days: 3 },
                          { label: "+7 Days", days: 7 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() =>
                              setQuickFollowUpInput(
                                toLocalDateTimeInput(preset.days, preset.hours)
                              )
                            }
                            className="px-2 py-0.5 text-[10px] font-semibold rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="submit"
                        disabled={isSavingFollowUp}
                        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#3B8CFF] hover:bg-[#2570E8] text-white disabled:opacity-50 cursor-pointer"
                      >
                        {isSavingFollowUp ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </form>
                ) : nextFollowUpTask ? (
                  <div className="mt-1 space-y-1">
                    {(() => {
                      const badge = getFollowUpBadge(nextFollowUpTask.dueDate);
                      return (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Calendar className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                          <span className="text-xs font-bold text-slate-900">
                            {formatDateTimeShort(nextFollowUpTask.dueDate)}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      );
                    })()}
                    <p className="text-[11px] text-slate-500 truncate">
                      {nextFollowUpTask.title}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-slate-400 mt-1.5">
                    Not scheduled — click &ldquo;+ Set Date&rdquo;
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 2. Billing Recipients Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-400" />
                <h2 className="text-sm font-bold text-slate-900 font-heading">Billing Recipients</h2>
              </div>
              <button
                onClick={() => setIsEditingBilling(true)}
                className="text-xs font-semibold text-[#3B8CFF] hover:text-[#2570E8] flex items-center gap-1 transition cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-400">To</span>
              <span className="font-bold text-slate-900 break-all">{customer.billingEmail}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3.5 mt-3.5 border-t border-slate-100">
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Correspondence Address</span>
                <span
                  className={`text-xs block leading-relaxed ${customer.correspondenceAddress
                      ? "font-bold text-slate-900"
                      : "font-medium text-slate-400"
                    }`}
                >
                  {customer.correspondenceAddress || "Not added"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Permanent Address</span>
                <span
                  className={`text-xs block leading-relaxed ${customer.permanentAddress
                      ? "font-bold text-slate-900"
                      : "font-medium text-slate-400"
                    }`}
                >
                  {customer.permanentAddress || "Not added"}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Payment Plan Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h2 className="text-sm font-bold text-slate-900 font-heading">Payment Plan</h2>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="payment-plan-unit-type"
                  className="text-[11px] font-semibold text-slate-500 whitespace-nowrap"
                >
                  Unit Type:
                </label>
                <select
                  id="payment-plan-unit-type"
                  value={selectedPlanType}
                  onChange={(e) => handlePlanTypeChange(e.target.value as PlanUnitType)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100/70 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition cursor-pointer"
                >
                  <option value="1BHK">1 BHK — ₹61,50,000</option>
                  <option value="SBUA">SBUA (Super Built-Up Area) — ₹50,00,000</option>
                </select>
              </div>
            </div>

            {/* Total Plan / Collected / Balance Bar */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 py-3 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-slate-50 via-white to-slate-50 border border-slate-200/80 text-center tabular-nums">
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold block truncate">Total Plan</span>
                <span className="text-xs sm:text-sm md:text-base font-extrabold text-slate-900 font-heading block mt-0.5 truncate">
                  {formatCurrency(totalPlan)}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold block truncate">Collected</span>
                <span className="text-xs sm:text-sm md:text-base font-extrabold text-emerald-600 font-heading block mt-0.5 truncate">
                  {formatCurrency(totalCollected)}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold block truncate">Balance</span>
                <span className="text-xs sm:text-sm md:text-base font-extrabold text-rose-600 font-heading block mt-0.5 truncate">
                  {formatCurrency(totalBalance)}
                </span>
              </div>
            </div>

            {/* Milestones List */}
            <div className="divide-y divide-slate-100">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group hover:bg-slate-50/60 -mx-2 px-2 rounded-xl transition"
                >
                  {/* Left: Index & Milestone Title + Details */}
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="text-xs font-semibold text-slate-400 w-4 text-center mt-0.5">
                      {m.index}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">{m.title}</span>
                        {m.status === "Paid" ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Paid
                          </span>
                        ) : m.status === "Partial" ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            Partial
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            Unpaid
                          </span>
                        )}
                        {!m.raised && (
                          <span className="text-[11px] text-slate-400">• not raised</span>
                        )}
                      </div>

                      {/* Financial info line */}
                      <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-slate-700">
                          {formatCurrency(m.amount)} ({AXIO_CLP_STAGES[m.index - 1]?.pct ?? Math.round((m.amount / (totalPlan || 1)) * 1000) / 10}%)
                        </span>
                        {(m.paidAmount ?? 0) > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-600 font-medium">
                              {formatCurrency(m.paidAmount!)} paid
                            </span>
                          </>
                        )}
                        {(m.dueAmount ?? 0) > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-rose-600 font-medium">
                              {formatCurrency(m.dueAmount!)} due
                            </span>
                          </>
                        )}
                        {m.dueDate && (
                          <>
                            <span>•</span>
                            <span className="text-slate-400">due {m.dueDate}</span>
                          </>
                        )}
                        {m.emailed && (
                          <>
                            <span>•</span>
                            <span className="text-slate-400">emailed</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap self-start sm:self-center pl-7 sm:pl-0">
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline-block" />

                    {/* Pay button */}
                    <button
                      type="button"
                      onClick={() => setPayingMilestone(m)}
                      disabled={m.status === "Paid"}
                      className={`px-3 py-1 rounded-lg border font-bold text-xs flex items-center gap-1 transition shadow-2xs ${m.status === "Paid"
                          ? "bg-emerald-100/70 text-emerald-700 border-emerald-200 cursor-default opacity-80"
                          : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200/80 cursor-pointer"
                        }`}
                    >
                      {m.status === "Paid" ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Paid</span>
                        </>
                      ) : (
                        <>
                          <span>₹</span>
                          <span>Pay</span>
                        </>
                      )}
                    </button>

                    {/* Email action */}
                    <button
                      type="button"
                      onClick={() => handleOpenEmailModal(m)}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${m.emailed
                          ? "text-emerald-600 bg-emerald-50/70 hover:bg-emerald-100"
                          : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        }`}
                      title={m.emailed ? "Resend Demand Email" : "Send Demand Email"}
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </button>

                    {/* Send / Dispatch action */}
                    <button
                      type="button"
                      onClick={() => handleRaiseDemandLetter(m)}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${m.raised
                          ? "text-amber-600 bg-amber-50 hover:bg-amber-100"
                          : "text-amber-500 hover:text-amber-700 hover:bg-amber-50"
                        }`}
                      title={m.raised ? "View / Print Demand Letter" : "Raise Demand Letter"}
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>

                    {/* Edit action */}
                    <button
                      type="button"
                      onClick={() => handleOpenEditMilestone(m)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                      title="Edit Milestone"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete action */}
                    <button
                      type="button"
                      onClick={() => handleDeleteMilestone(m.id)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Delete Milestone"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* CLP 30-Day Demand & Interest Terms Note */}
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-900 leading-relaxed">
              <strong>Payment Terms Note:</strong> When demand is raised according to CLP, the amount must be deposited within 30 days. After 30 days, interest will be applicable.
            </div>

            {/* Bottom Actions: Add Demand Letter & Generate Plan */}
            <div className="pt-2 flex flex-wrap items-center gap-3 sm:gap-6 text-xs font-semibold text-[#3B8CFF]">
              <button
                type="button"
                onClick={() => setIsAddingMilestone(true)}
                className="hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Demand Letter</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  showToast("Payment plan recalculated according to unit cost!");
                }}
                className="text-slate-500 hover:text-slate-900 hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Generate plan</span>
              </button>
            </div>
          </div>

          {/* 4. Documents Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 font-heading">Documents</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Click any document tab below to browse &amp; upload (Max 10MB)
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  {uploadedTagsCount} Uploaded
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertCircle className="w-3 h-3" />
                  {DOCUMENT_TAGS.length - uploadedTagsCount} Missing
                </span>
              </div>
            </div>

            {/* Direct Click-to-Browse Document Tabs: Green when uploaded, Red when missing */}
            <div className="flex items-center gap-2 flex-wrap">
              {DOCUMENT_TAGS.map((tag) => {
                const uploaded = isDocTagUploaded(tag);
                return (
                  <label
                    key={tag}
                    title={
                      uploaded
                        ? `${tag} — Uploaded (click to replace file)`
                        : `${tag} — Missing (click to browse & upload)`
                    }
                    className={`px-3 py-1.5 text-[11px] font-semibold rounded-xl border transition cursor-pointer inline-flex items-center gap-1.5 select-none active:scale-95 ${uploaded
                        ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300"
                        : "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                      }`}
                  >
                    {uploaded ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                    )}
                    <span>{tag}</span>
                    <input
                      type="file"
                      accept=".pdf,image/*,.doc,.docx"
                      className="hidden"
                      onChange={(e) => {
                        handleDirectTagUpload(tag, e.target.files?.[0] || null);
                        e.target.value = "";
                      }}
                    />
                  </label>
                );
              })}
            </div>

            {/* Uploaded Documents List */}
            {uploadedDocs.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                  Uploaded Files ({uploadedDocs.length})
                </span>
                <div className="space-y-1.5">
                  {uploadedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/50 border border-emerald-200/70 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 block truncate">{doc.name}</span>
                          <span className="text-[11px] text-slate-500 block truncate">
                            {doc.fileName} · {doc.uploadedAt}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => setViewingDoc(doc)}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                          title={`View ${doc.name}`}
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingDoc(doc)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title={`Delete ${doc.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* 1. Booking Summary Card */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900 font-heading">Booking Summary</h2>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Unit</span>
                <span className="font-bold text-slate-900">{customer.unit}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Category</span>
                <span className="font-bold text-slate-900">{customer.category}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Final Price</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(totalPlan)}
                </span>
              </div>
              <div className="pt-2.5 mt-2.5 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Deal Stage</span>
                  <span className="text-[10px] font-semibold text-slate-500">
                    KYC: {getDealStageMeta(customerDealStage).kycLevel}
                  </span>
                </div>
                <select
                  value={customerDealStage}
                  onChange={(e) =>
                    handleCustomerDealStageChange(e.target.value as DealStageKey)
                  }
                  className={`w-full px-2.5 py-1.5 text-[11px] font-bold rounded-xl border cursor-pointer focus:outline-none ${getDealStageMeta(customerDealStage).badgeClass
                    }`}
                >
                  {DEAL_STAGES.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.order}. {st.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 leading-snug">
                  Auto: {getDealStageMeta(customerDealStage).automationAction}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Unit & Cost Sheet Card (Synced with Area_Statement_Axio.xlsx) */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 font-heading">Unit &amp; Cost Sheet</h2>
                <span className="text-[10px] font-semibold text-[#3B8CFF]">
                  Axio Area Statement
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsCostSheetModalOpen(true)}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#F0F6FF] hover:bg-blue-100 text-[#3B8CFF] border border-blue-200/80 flex items-center gap-1 transition cursor-pointer"
              >
                <FileText className="w-3 h-3" />
                <span>Select / View</span>
              </button>
            </div>

            {/* Sorted Unit Summary */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Unit</span>
                <span className="font-bold text-slate-900 text-right">
                  {axioCostSheet.unit.unitNumber} · {axioCostSheet.unit.unitName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Floor &amp; Type</span>
                <span className="font-bold text-slate-900 text-right">
                  Floor {axioCostSheet.unit.floor} · {axioCostSheet.unit.category} ({axioCostSheet.unit.unitType})
                </span>
              </div>
              {axioCostSheet.unit.isCornerPlc && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">PLC Tag</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#2570E8] border border-blue-200">
                    Corner Flat (+2.5% PLC)
                  </span>
                </div>
              )}
            </div>

            {/* Compact Area Statement Grid */}
            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span className="text-slate-400">Carpet</span>
                <span className="font-bold text-slate-800">{axioCostSheet.unit.carpetSqft} ft²</span>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span className="text-slate-400">BUA</span>
                <span className="font-bold text-slate-800">{axioCostSheet.unit.buaSqft} ft²</span>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-[#F0F6FF] border border-blue-100 flex items-center justify-between">
                <span className="text-[#2570E8] font-medium">SBUA</span>
                <span className="font-bold text-slate-900">{axioCostSheet.unit.sbuaSqft} ft²</span>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                <span className="text-slate-400">Balcony</span>
                <span className="font-bold text-slate-800">{axioCostSheet.unit.balconySqft} ft²</span>
              </div>
            </div>

            {/* Sorted Price Breakup */}
            <div className="space-y-1.5 pt-2.5 border-t border-slate-100 text-xs tabular-nums">
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Basic Value (BV)</span>
                <span className="font-semibold text-slate-800">
                  {formatCurrency(axioCostSheet.basicValue)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">
                  Total PLC ({axioCostSheet.totalPlcPercent}%)
                </span>
                <span className="font-semibold text-slate-800">
                  {formatCurrency(axioCostSheet.totalPlcAmount)}
                </span>
              </div>
              {axioCostSheet.referral && axioCostSheet.referralDiscountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 gap-2">
                  <span className="font-semibold truncate">
                    Referral ({axioCostSheet.referral.code} · Flat {axioCostSheet.referral.referrerFlatNo})
                  </span>
                  <span className="font-bold whitespace-nowrap">
                    - {formatCurrency(axioCostSheet.referralDiscountAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-500 font-semibold">Agreement Value</span>
                <span className="font-bold text-[#3B8CFF]">
                  {formatCurrency(totalPlan)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="text-slate-400">Additional + GST</span>
                <span className="font-semibold text-slate-800">
                  {formatCurrency(axioCostSheet.totalAdditionalCost)}
                </span>
              </div>
              <div className="pt-2 mt-1 border-t border-slate-200/80 flex items-center justify-between">
                <span className="font-bold text-slate-900">Grand Total</span>
                <span className="font-bold text-slate-900 text-sm font-heading">
                  {formatCurrency(totalPlan + axioCostSheet.totalAdditionalCost)}
                </span>
              </div>
            </div>
          </div>

            {/* 3. Post-Sale Checklist Card */}
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900 font-heading">Post-Sale Checklist</h2>

              {/* Progress bar */}
              <div>
                <div className="text-xs text-slate-500 font-medium mb-1.5">
                  {completedCount} of {totalChecklist} completed
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                    style={{ width: `${(completedCount / totalChecklist) * 100}%` }}
                  />
                </div>
              </div>

              {/* Checklist Items */}
              <div className="space-y-3 pt-1">
                {checklist.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => toggleChecklistItem(item.id)}
                    className="flex items-start justify-between gap-2 text-xs group cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 group-hover:text-slate-400 flex-shrink-0 mt-0.5" />
                      )}
                      <span
                        className={`leading-tight font-medium ${item.completed
                            ? "text-slate-400 line-through"
                            : "text-slate-800 group-hover:text-slate-900"
                          }`}
                      >
                        {item.title}
                      </span>
                    </div>

                    {item.date && (
                      <span className="text-[11px] text-slate-400 font-normal whitespace-nowrap">
                        {item.date}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Quick Call / Activity Log Card (Right Column below Post-Sale Checklist) */}
            <div className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <PhoneCall className="w-4 h-4 text-[#3B8CFF] flex-shrink-0" />
                  <h2 className="text-sm font-bold text-slate-900 font-heading truncate">
                    Quick Call / Activity Log
                  </h2>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 flex-shrink-0">
                  {activities.length}
                </span>
              </div>

              {/* Synced Activity & Follow-Up Timeline */}
              {activities.length === 0 && followUpTasks.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No call or activity logs synced yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1 flex-wrap">
                    {[
                      { key: "ALL", label: `All (${activities.length})` },
                      {
                        key: "CALLS",
                        label: `Calls (${activities.filter((a) => a.type === "CALL" || a.type === "WHATSAPP").length})`,
                      },
                      {
                        key: "SITE_VISITS",
                        label: `Site Visits (${activities.filter((a) => a.type === "SITE_VISIT").length})`,
                      },
                      { key: "FOLLOWUPS", label: `Follow-Ups (${pendingFollowUps.length})` },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setTimelineTab(tab.key as any)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${timelineTab === tab.key
                            ? "bg-slate-100 text-slate-900"
                            : "text-slate-500 hover:text-slate-800"
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {timelineTab === "FOLLOWUPS" ? (
                      followUpTasks.length === 0 ? (
                        <p className="text-[11px] text-slate-400 py-2">No follow-ups scheduled.</p>
                      ) : (
                        followUpTasks.map((task) => {
                          const isDone = task.status === "COMPLETED";
                          return (
                            <div
                              key={task.id}
                              className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100 space-y-1"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => !isDone && handleCompleteFollowUp(task.id)}
                                    disabled={isDone}
                                    className="mt-0.5 cursor-pointer disabled:cursor-default flex-shrink-0"
                                    title={isDone ? "Completed" : "Mark Completed"}
                                  >
                                    {isDone ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                    ) : (
                                      <Circle className="w-3.5 h-3.5 text-slate-300 hover:text-emerald-500" />
                                    )}
                                  </button>
                                  <p
                                    className={`text-xs font-semibold leading-snug break-words ${isDone ? "text-slate-400 line-through" : "text-slate-800"
                                      }`}
                                  >
                                    {task.title}
                                  </p>
                                </div>
                              </div>
                              {task.description && (
                                <p className="text-[11px] text-slate-500 pl-5 break-words">
                                  {task.description}
                                </p>
                              )}
                              <span className="text-[10px] font-medium text-slate-400 block pl-5">
                                {formatDateTimeShort(task.dueDate)}
                              </span>
                            </div>
                          );
                        })
                      )
                    ) : filteredTimelineActivities.length === 0 ? (
                      <p className="text-[11px] text-slate-400 py-2">No matching activities yet.</p>
                    ) : (
                      filteredTimelineActivities.slice(0, 10).map((act) => (
                        <div
                          key={act.id}
                          className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-white border border-slate-200 text-slate-700 truncate max-w-[120px]">
                              {act.type}
                            </span>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                              {formatDateTimeShort(act.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-800 leading-snug break-words">
                            {act.title}
                          </p>
                          {act.notes && (
                            <p className="text-[11px] text-slate-500 break-words leading-relaxed">
                              {act.notes}
                            </p>
                          )}
                          {act.performedBy?.name && (
                            <span className="text-[10px] text-slate-400 font-medium block">
                              By {act.performedBy.name}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Edit Customer Details Modal (Synced 1:1 with Leads Enquiry Form) */}
        {isEditingCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-lg w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 mb-1 font-heading">Edit Customer Details</h3>
              <p className="text-xs text-slate-500 mb-4">
                Primary applicant KYC &amp; contact details synced with Leads Enquiry Form (street addresses stay in Billing Recipients).
              </p>
              <form onSubmit={handleSaveCustomerDetails} className="space-y-3.5">
                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Title</label>
                    <select
                      value={editSalutation}
                      onChange={(e) => setEditSalutation(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="Mr.">Mr.</option>
                      <option value="Ms.">Ms.</option>
                      <option value="Mrs.">Mrs.</option>
                      <option value="M/s.">M/s.</option>
                      <option value="Dr.">Dr.</option>
                    </select>
                  </div>
                  <div className="col-span-8 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">First Name *</label>
                    <input
                      type="text"
                      value={editFirstName}
                      onChange={(e) => setEditFirstName(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200"
                      required
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Middle Name</label>
                    <input
                      type="text"
                      value={editMiddleName}
                      onChange={(e) => setEditMiddleName(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Last Name</label>
                    <input
                      type="text"
                      value={editLastName}
                      onChange={(e) => setEditLastName(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Relation</label>
                    <select
                      value={editRelationPrefix}
                      onChange={(e) => setEditRelationPrefix(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="S/o">S/o</option>
                      <option value="D/o">D/o</option>
                      <option value="W/o">W/o</option>
                    </select>
                  </div>
                  <div className="col-span-8 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Father / Spouse Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Mr. Rajesh Gupta"
                      value={editRelationName}
                      onChange={(e) => setEditRelationName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Nationality</label>
                    <input
                      type="text"
                      placeholder="Indian"
                      value={editNationality}
                      onChange={(e) => setEditNationality(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Profession</label>
                    <input
                      type="text"
                      placeholder="e.g. Business, Salaried, Doctor"
                      value={editProfession}
                      onChange={(e) => setEditProfession(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Residential Status</label>
                    <select
                      value={editResidentialStatus}
                      onChange={(e) => setEditResidentialStatus(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="Resident">Resident</option>
                      <option value="Non-Resident (NRI)">Non-Resident (NRI)</option>
                      <option value="Foreign National (OCI/PIO)">Foreign National (OCI/PIO)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Mobile Number *</label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Email Address *</label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">PAN Card No.</label>
                    <input
                      type="text"
                      maxLength={10}
                      placeholder="ABCDE1234F"
                      value={editPanNumber}
                      onChange={(e) => setEditPanNumber(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Aadhaar No.</label>
                    <input
                      type="text"
                      maxLength={14}
                      placeholder="XXXX-XXXX-1234"
                      value={editAadhaarNumber}
                      onChange={(e) => setEditAadhaarNumber(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={editDob}
                      onChange={(e) => setEditDob(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">City</label>
                    <input
                      type="text"
                      placeholder="Jaipur"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">State</label>
                    <input
                      type="text"
                      placeholder="Rajasthan"
                      value={editStateName}
                      onChange={(e) => setEditStateName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">PIN Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="302006"
                      value={editPinCode}
                      onChange={(e) => setEditPinCode(e.target.value.replace(/\D/g, ""))}
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Mailing / Correspondence Address (Synced with Billing Recipients)
                  </label>
                  <input
                    type="text"
                    placeholder="House / Flat No., Street, Landmark..."
                    value={editCorrespondenceAddress}
                    onChange={(e) => setEditCorrespondenceAddress(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Lead Source</label>
                    <input
                      type="text"
                      placeholder="Website, Referral..."
                      value={editLeadSource}
                      onChange={(e) => setEditLeadSource(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Sales Officer</label>
                    <input
                      type="text"
                      placeholder="Rahul Verma"
                      value={editSalesOfficer}
                      onChange={(e) => setEditSalesOfficer(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Lead Assignee</label>
                    <input
                      type="text"
                      placeholder="Ananya Sharma"
                      value={editLeadAssignee}
                      onChange={(e) => setEditLeadAssignee(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingCustomer(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add / Edit Co-Owner, Secondary Contact & Nominee Modal (Role-Based, Zero Clash) */}
        {isCoOwnerModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-lg w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 mb-1 font-heading">
                {editingCoOwnerId ? "Edit Co-Owner / Nominee" : "Add Co-Owner, Nominee or Secondary Contact"}
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Select role to capture clean, non-clashing details for {customer.name}.
              </p>
              <form onSubmit={handleSaveCoOwnerEntry} className="space-y-3.5">
                {/* Role Selector Pills */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: "CO_OWNER", label: "Co-Owner" },
                      { key: "NOMINEE", label: "Nominee" },
                      { key: "SECONDARY_CONTACT", label: "Secondary" },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setModalCoRole(r.key)}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        modalCoRole === r.key
                          ? "bg-[#3B8CFF] text-white border-[#3B8CFF] shadow-xs"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                {/* Passport Photo Upload in Modal */}
                <div className="flex items-center gap-3.5">
                  <label className="block w-[68px] h-[86px] rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-[#3B8CFF] overflow-hidden cursor-pointer transition flex-shrink-0">
                    {modalCoOwnerPhoto ? (
                      <img
                        src={modalCoOwnerPhoto}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-center px-1 gap-1">
                        <Camera className="w-4 h-4" />
                        <span className="text-[9px] font-semibold leading-tight">Passport Photo</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const dataUrl = await resizePassportPhoto(f);
                          setModalCoOwnerPhoto(dataUrl);
                        } catch {
                          showToast("Please upload a valid image file.");
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-800">Passport Size Photo</p>
                    <p className="text-[11px] text-slate-400">
                      Click frame to upload (auto-fitted to 35×45mm portrait).
                    </p>
                    {modalCoOwnerPhoto && (
                      <button
                        type="button"
                        onClick={() => setModalCoOwnerPhoto("")}
                        className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove photo
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Title</label>
                    <select
                      value={modalCoSalutation}
                      onChange={(e) => setModalCoSalutation(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="Mr.">Mr.</option>
                      <option value="Ms.">Ms.</option>
                      <option value="Mrs.">Mrs.</option>
                      <option value="M/s.">M/s.</option>
                      <option value="Dr.">Dr.</option>
                    </select>
                  </div>
                  <div className="col-span-8 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">First Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Priya"
                      value={modalCoFirstName}
                      onChange={(e) => setModalCoFirstName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                      required
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Last Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Gupta"
                      value={modalCoLastName}
                      onChange={(e) => setModalCoLastName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Relation</label>
                    <select
                      value={modalCoRelationPrefix}
                      onChange={(e) => setModalCoRelationPrefix(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="S/o">S/o</option>
                      <option value="D/o">D/o</option>
                      <option value="W/o">W/o</option>
                    </select>
                  </div>
                  <div className="col-span-8 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Father / Spouse Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Mr. Rajesh Gupta"
                      value={modalCoRelationName}
                      onChange={(e) => setModalCoRelationName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={modalCoDob}
                      onChange={(e) => setModalCoDob(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Relationship</label>
                    <select
                      value={modalCoRelationship}
                      onChange={(e) => setModalCoRelationship(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Sibling">Sibling</option>
                      <option value="Business Partner">Business Partner</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Mobile Number *</label>
                    <input
                      type="text"
                      placeholder="e.g. +91 98765 43210"
                      value={modalCoPhone}
                      onChange={(e) => setModalCoPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      placeholder="e.g. priya@email.com"
                      value={modalCoEmail}
                      onChange={(e) => setModalCoEmail(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Nationality</label>
                    <input
                      type="text"
                      placeholder="Indian"
                      value={modalCoNationality}
                      onChange={(e) => setModalCoNationality(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Profession</label>
                    <input
                      type="text"
                      placeholder="e.g. Business, Salaried"
                      value={modalCoProfession}
                      onChange={(e) => setModalCoProfession(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Residential Status</label>
                    <select
                      value={modalCoResidentialStatus}
                      onChange={(e) => setModalCoResidentialStatus(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                    >
                      <option value="Resident">Resident</option>
                      <option value="Non-Resident (NRI)">Non-Resident (NRI)</option>
                      <option value="Foreign National (OCI/PIO)">Foreign National (OCI/PIO)</option>
                    </select>
                  </div>
                </div>

                {modalCoRole === "CO_OWNER" && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">PAN Card No.</label>
                      <input
                        type="text"
                        maxLength={10}
                        placeholder="ABCDE1234F"
                        value={modalCoPan}
                        onChange={(e) => setModalCoPan(e.target.value.toUpperCase())}
                        className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Aadhaar No.</label>
                      <input
                        type="text"
                        maxLength={14}
                        placeholder="XXXX-XXXX-1234"
                        value={modalCoAadhaar}
                        onChange={(e) => setModalCoAadhaar(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Ownership Share (%)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        placeholder="50"
                        value={modalCoOwnership}
                        onChange={(e) => setModalCoOwnership(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={modalCoSameAddress}
                      onChange={(e) => setModalCoSameAddress(e.target.checked)}
                    />
                    <span>Same Address as Primary Applicant</span>
                  </label>
                  {!modalCoSameAddress && (
                    <input
                      type="text"
                      placeholder="Enter correspondence address..."
                      value={modalCoAddress}
                      onChange={(e) => setModalCoAddress(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                    />
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCoOwnerModalOpen(false);
                      setEditingCoOwnerId(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!modalCoFirstName.trim() && !modalCoPhone.trim()}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {editingCoOwnerId ? "Save Changes" : "Add Entry"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Billing Recipients Modal */}
        {isEditingBilling && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 mb-4">Edit Billing Recipients</h3>
              <form onSubmit={handleSaveBillingDetails} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Billing Email (To)</label>
                  <input
                    type="email"
                    value={editBillingEmail}
                    onChange={(e) => setEditBillingEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Correspondence Address
                  </label>
                  <textarea
                    rows={2}
                    placeholder="House / Flat No., Street, City, State, PIN..."
                    value={editCorrespondenceAddress}
                    onChange={(e) => setEditCorrespondenceAddress(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Permanent Address
                    </label>
                    {editCorrespondenceAddress.trim() && (
                      <button
                        type="button"
                        onClick={() => setEditPermanentAddress(editCorrespondenceAddress)}
                        className="text-[11px] font-semibold text-[#3B8CFF] hover:text-[#2570E8] cursor-pointer"
                      >
                        Same as Correspondence
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Permanent residential address..."
                    value={editPermanentAddress}
                    onChange={(e) => setEditPermanentAddress(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingBilling(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white"
                  >
                    Update Billing Email
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Milestone Modal */}
        {isAddingMilestone && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 mb-4">Add Payment Demand Milestone</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.target as any;
                  const title = form.title.value;
                  const amount = Number(form.amount.value);
                  if (title && amount) {
                    setMilestones((prev) => [
                      ...prev,
                      {
                        id: `m-${Date.now()}`,
                        index: prev.length + 1,
                        title,
                        amount,
                        status: "Unpaid",
                        raised: false,
                      },
                    ]);
                    setIsAddingMilestone(false);
                    showToast("New milestone demand added!");
                  }
                }}
                className="space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Milestone Name</label>
                  <input
                    name="title"
                    placeholder="e.g. On Flooring / Internal Plaster"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹)</label>
                  <input
                    name="amount"
                    type="number"
                    placeholder="e.g. 500000"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingMilestone(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white"
                  >
                    Add Milestone
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Record Payment Modal */}
        {payingMilestone && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 mb-1">Record Collection Payment</h3>
              <p className="text-xs text-slate-500 mb-4">
                Milestone: <strong>{payingMilestone.title}</strong> (Total: {formatCurrency(payingMilestone.amount)})
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.target as any;
                  const amt = Number(form.amount.value);
                  const mode = form.mode?.value;
                  const ref = form.ref?.value;
                  if (amt > 0) {
                    handlePaySubmit(amt, mode, ref);
                  }
                }}
                className="space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                  <input
                    name="amount"
                    type="number"
                    min={1}
                    max={payingMilestone.dueAmount ?? Math.max(0, payingMilestone.amount - (payingMilestone.paidAmount || 0))}
                    defaultValue={payingMilestone.dueAmount ?? Math.max(0, payingMilestone.amount - (payingMilestone.paidAmount || 0))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    name="mode"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none"
                  >
                    <option value="NEFT">NEFT / RTGS / IMPS</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="UPI">UPI</option>
                    <option value="DD">Demand Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reference No. / UTR</label>
                  <input
                    name="ref"
                    placeholder="e.g. UTR-982374619"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPayingMilestone(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Record Payment
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Send Demand Email Modal */}
        {emailingMilestone && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-lg w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 mb-1">Send Demand Email</h3>
              <p className="text-xs text-slate-500 mb-4">
                Stage {emailingMilestone.index}: <strong>{emailingMilestone.title}</strong>
              </p>
              <form onSubmit={(e) => handleSendDemandEmail(e, false)} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Recipient Email</label>
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Message</label>
                  <textarea
                    rows={6}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEmailingMilestone(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleSendDemandEmail(e as any, true)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-800 hover:bg-slate-100 cursor-pointer"
                  >
                    Open in Mail App
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white cursor-pointer"
                  >
                    Mark &amp; Send Email
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Milestone Modal */}
        {editingMilestone && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 mb-4">Edit Milestone</h3>
              <form onSubmit={handleSaveEditMilestone} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Milestone Name</label>
                  <input
                    type="text"
                    value={editMilestoneTitle}
                    onChange={(e) => setEditMilestoneTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Total Amount (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={editMilestoneAmount}
                      onChange={(e) => setEditMilestoneAmount(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={editMilestonePaid}
                      onChange={(e) => setEditMilestonePaid(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="text"
                    placeholder="e.g. 24 Aug 2026"
                    value={editMilestoneDueDate}
                    onChange={(e) => setEditMilestoneDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#3B8CFF]"
                  />
                </div>
                <div className="flex items-center gap-5 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editMilestoneRaised}
                      onChange={(e) => setEditMilestoneRaised(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Demand Raised</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editMilestoneEmailed}
                      onChange={(e) => setEditMilestoneEmailed(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Email Sent</span>
                  </label>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingMilestone(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white cursor-pointer"
                  >
                    Save Milestone
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Printable Demand Letter Modal */}
        {demandLetterMilestone && (
          <PrintableDemandLetter
            isOpen={Boolean(demandLetterMilestone)}
            onClose={() => setDemandLetterMilestone(null)}
            schedule={{
              milestoneName: demandLetterMilestone.title,
              milestoneCode: `MS_${String(demandLetterMilestone.index).padStart(2, "0")}`,
              percentage:
                totalPlan > 0
                  ? Number(((demandLetterMilestone.amount / totalPlan) * 100).toFixed(1))
                  : 0,
              dueAmount:
                demandLetterMilestone.dueAmount ??
                Math.max(0, demandLetterMilestone.amount - (demandLetterMilestone.paidAmount || 0)),
              dueDate: demandLetterMilestone.dueDate || getDefaultDueDate(),
            }}
            booking={{
              bookingNumber: `UG-${String(customer.id).slice(-6).toUpperCase()}`,
              agreementValue: totalPlan,
              lead: {
                name: customer.name,
                phone: customer.phone,
                email: customer.billingEmail || customer.email,
              },
              unit: {
                unitNumber: customer.unit,
                type: customer.category,
                tower: { name: "UrbanGaon Axio" },
              },
              project: {
                name: customer.project,
                location: "Civil Lines, Jaipur, Rajasthan",
                reraNumber: "RAJ/P/2026/AXIO",
                organization: { name: "UrbanGaon Real Estate" },
              },
            }}
          />
        )}

        {/* View Uploaded Document Modal */}
        {viewingDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90dvh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">{viewingDoc.name}</h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {viewingDoc.fileName} · Uploaded {viewingDoc.uploadedAt}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {getViewableDocUrl(viewingDoc) && (
                    <>
                      <a
                        href={getViewableDocUrl(viewingDoc)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1.5 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Open</span>
                      </a>
                      <a
                        href={getViewableDocUrl(viewingDoc)}
                        download={viewingDoc.fileName}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Download</span>
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewingDoc(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
                    aria-label="Close viewer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-slate-100 min-h-[360px] flex items-center justify-center overflow-auto p-3">
                {(() => {
                  const url = getViewableDocUrl(viewingDoc);
                  if (!url) {
                    return (
                      <div className="text-center p-8 max-w-sm space-y-2">
                        <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                        <p className="text-xs font-bold text-slate-700">Preview unavailable for this saved file</p>
                        <p className="text-[11px] text-slate-500">
                          Files over 2MB are previewable in the session they are uploaded. Click the{" "}
                          <strong>{viewingDoc.name}</strong> tab to re-upload and preview.
                        </p>
                      </div>
                    );
                  }

                  const isPdf =
                    viewingDoc.fileType?.includes("pdf") ||
                    viewingDoc.fileName.toLowerCase().endsWith(".pdf");
                  const isImage =
                    viewingDoc.fileType?.startsWith("image/") ||
                    /\.(png|jpe?g|gif|webp|bmp)$/i.test(viewingDoc.fileName);

                  if (isPdf) {
                    return (
                      <iframe
                        src={url}
                        title={viewingDoc.name}
                        className="w-full h-[70dvh] rounded-xl border border-slate-200 bg-white"
                      />
                    );
                  }
                  if (isImage) {
                    return (
                      <img
                        src={url}
                        alt={viewingDoc.name}
                        className="max-w-full max-h-[70dvh] rounded-xl shadow-sm object-contain bg-white"
                      />
                    );
                  }
                  return (
                    <div className="text-center p-8 space-y-3">
                      <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                      <p className="text-xs font-bold text-slate-800">{viewingDoc.fileName}</p>
                      <a
                        href={url}
                        download={viewingDoc.fileName}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download File</span>
                      </a>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* Delete Document Confirmation Popup */}
        {deletingDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white rounded-2xl p-5 sm:p-6 max-w-md w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-5 h-5 text-rose-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">Delete Document?</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Are you sure you want to delete{" "}
                    <strong className="text-slate-900">{deletingDoc.name}</strong> (
                    {deletingDoc.fileName})? This will mark the document tab as missing.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeletingDoc(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteDoc}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs cursor-pointer"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Axio Area Statement & Cost Sheet Modal */}
        <AxioCostSheetModal
          isOpen={isCostSheetModalOpen}
          onClose={() => setIsCostSheetModalOpen(false)}
          customerId={customer.id}
          customerName={customer.name}
          customerPhone={customer.phone}
          initialUnitNumber={axioCostSheet.unit.unitNumber}
          initialReferral={axioCostSheet.referral}
          onApplyCostSheet={handleApplyAxioCostSheet}
        />
      </div>
      );
}
