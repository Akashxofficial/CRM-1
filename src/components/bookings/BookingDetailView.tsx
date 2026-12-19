"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Printer,
  CheckCircle2,
  Landmark,
  FileCheck,
  Scale,
  KeyRound,
  ReceiptIndianRupee,
  ClipboardCheck,
  Plus,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Building2,
  Percent,
} from "lucide-react";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { updateDealStageAction } from "@/actions/bookings-actions";
import {
  ACTIVE_PROGRESSION_STAGES,
  DEAL_STAGES,
  DealStageKey,
  getDealStageMeta,
  getNextProgressionStage,
  normalizeDealStage,
  validateDealStageTransition,
} from "@/lib/deal-blueprint";
import {
  derivePropertyStatusFromStage,
  findSyncedDealRecord,
  subscribeDealSync,
  writeDealSyncRecord,
} from "@/lib/deal-sync";
import { PrintableBookingConfirmation } from "./PrintableBookingConfirmation";
import Link from "next/link";

interface Props {
  booking: any;
  userRole: string;
}

interface DisbursementTranche {
  id: string;
  trancheName: string;
  amount: number;
  requestDate: string;
  architectCertSent: boolean;
  status: "REQUESTED" | "APPROVED" | "DISBURSED";
  utrRef: string;
}

interface SnagItem {
  id: string;
  area: string;
  item: string;
  status: "PENDING" | "DEFECT_LOGGED" | "CLEARED";
  remark: string;
}

interface DealExecutionWorkspace {
  // Stage 1 & 2: BBA & Agreement Execution
  bbaVetted: boolean;
  bbaDispatchedDate: string;
  agreementExecuted: boolean;
  agreementDate: string;
  eStampChallanNo: string;

  // Stage 3 & 4: Home Loan, TPA & Bank Tranches
  fundingMode: "HOME_LOAN" | "SELF_FUNDED";
  bankName: string;
  sanctionAmount: number;
  interestRate: number;
  sanctionLetterNo: string;
  loanSanctioned: boolean;
  tpaExecuted: boolean;
  builderNocIssued: boolean;
  tranches: DisbursementTranche[];

  // Stage 5 & 6: Tax (TDS 26QB / GST) & SRO Registration
  tdsChallan26QB: string;
  tdsForm16BVerified: boolean;
  gstReconciled: boolean;
  ifmsCorpusCleared: boolean;
  stampDutyPercent: number;
  registrationFeePercent: number;
  stampDutyChallanNo: string;
  sroOfficeName: string;
  sroAppointmentDate: string;
  saleDeedNumber: string;
  saleDeedRegistered: boolean;

  // Channel Partner / Brokerage Desk
  brokerName: string;
  brokerReraNo: string;
  brokeragePercent: number;
  brokerageInvoiceNo: string;
  brokerageStatus: "DIRECT_SALE" | "PENDING" | "APPROVED" | "PAID";

  // Stage 7 & 8: Snag Inspection & Key Handover
  snags: SnagItem[];
  noDuesIssued: boolean;
  possessionStatus: "NOT_STARTED" | "SNAG_IN_PROGRESS" | "READY_FOR_HANDOVER" | "HANDOVER_COMPLETE";
  handoverDate: string;
  electricityMeterNo: string;
  waterMeterNo: string;
  keysHandedOver: boolean;
  updatedAt: string;
}

function buildInitialWorkspace(booking: any): DealExecutionWorkspace {
  const agreementValue = Number(booking.agreementValue) || 10000000;
  const defaultLoan = Math.round(agreementValue * 0.75);
  const today = new Date().toISOString().split("T")[0];

  return {
    bbaVetted: false,
    bbaDispatchedDate: "",
    agreementExecuted: false,
    agreementDate: "",
    eStampChallanNo: "",

    fundingMode: "HOME_LOAN",
    bankName: "HDFC Bank Ltd.",
    sanctionAmount: defaultLoan,
    interestRate: 8.65,
    sanctionLetterNo: "",
    loanSanctioned: false,
    tpaExecuted: false,
    builderNocIssued: false,
    tranches: [
      {
        id: `tranche-${booking.id}-1`,
        trancheName: "Tranche 1 — Agreement & Foundation Demand",
        amount: Math.round(defaultLoan * 0.25),
        requestDate: today,
        architectCertSent: true,
        status: "REQUESTED",
        utrRef: "",
      },
      {
        id: `tranche-${booking.id}-2`,
        trancheName: "Tranche 2 — Superstructure Slab Progress",
        amount: Math.round(defaultLoan * 0.4),
        requestDate: today,
        architectCertSent: false,
        status: "REQUESTED",
        utrRef: "",
      },
      {
        id: `tranche-${booking.id}-3`,
        trancheName: "Tranche 3 — Finishing & Possession Release",
        amount: Math.round(defaultLoan * 0.35),
        requestDate: today,
        architectCertSent: false,
        status: "REQUESTED",
        utrRef: "",
      },
    ],

    tdsChallan26QB: "",
    tdsForm16BVerified: false,
    gstReconciled: false,
    ifmsCorpusCleared: false,
    stampDutyPercent: 7,
    registrationFeePercent: 1,
    stampDutyChallanNo: "",
    sroOfficeName: "Sub-Registrar Office, Jaipur",
    sroAppointmentDate: "",
    saleDeedNumber: "",
    saleDeedRegistered: false,

    brokerName: booking.salesAgent?.name ? `${booking.salesAgent.name} (Internal)` : "Direct Channel",
    brokerReraNo: "",
    brokeragePercent: 2,
    brokerageInvoiceNo: "",
    brokerageStatus: "PENDING",

    snags: [
      { id: "snag-1", area: "Civil & Masonry", item: "Wall plaster alignment & dampness check", status: "PENDING", remark: "" },
      { id: "snag-2", area: "Electrical", item: "DB box, earthing, switches & AC points", status: "PENDING", remark: "" },
      { id: "snag-3", area: "Plumbing & Sanitary", item: "Water pressure, drain slope & CP fittings", status: "PENDING", remark: "" },
      { id: "snag-4", area: "Flooring & Tiling", item: "Hollow tile tap test & grouting finish", status: "PENDING", remark: "" },
      { id: "snag-5", area: "Doors & Windows", item: "Locks, hinges, UPVC glass & balcony railing", status: "PENDING", remark: "" },
      { id: "snag-6", area: "Painting & Final Clean", item: "Final putty coat, paint touch-ups & deep clean", status: "PENDING", remark: "" },
    ],
    noDuesIssued: false,
    possessionStatus: booking.possession?.status === "HANDOVER_COMPLETE" ? "HANDOVER_COMPLETE" : "NOT_STARTED",
    handoverDate: booking.possession?.scheduledDate
      ? new Date(booking.possession.scheduledDate).toISOString().split("T")[0]
      : "",
    electricityMeterNo: booking.possession?.electricityMeterNo || "",
    waterMeterNo: booking.possession?.waterMeterNo || "",
    keysHandedOver: false,
    updatedAt: new Date().toISOString(),
  };
}

export function BookingDetailView({ booking, userRole }: Props) {
  const [activeTab, setActiveTab] = useState<"loan" | "registration" | "legal" | "handover">("loan");
  const [dealStage, setDealStage] = useState<DealStageKey>(() => normalizeDealStage(booking.status));
  const [workspace, setWorkspace] = useState<DealExecutionWorkspace>(() => buildInitialWorkspace(booking));
  const [stageNotice, setStageNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isBookingDocOpen, setIsBookingDocOpen] = useState(false);

  // Quick-add form states for Tranche & Snag
  const [newTrancheName, setNewTrancheName] = useState("");
  const [newTrancheAmount, setNewTrancheAmount] = useState("");
  const [newSnagArea, setNewSnagArea] = useState("Living / Bedroom");
  const [newSnagItem, setNewSnagItem] = useState("");

  const [isPending, startTransition] = useTransition();

  const workspaceStorageKey = `urbangaon_deal_exec_v2_${booking.id}`;

  const saveWorkspace = (next: DealExecutionWorkspace) => {
    try {
      window.localStorage.setItem(workspaceStorageKey, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  };

  const updateWorkspace = (patch: Partial<DealExecutionWorkspace>) => {
    setWorkspace((prev) => {
      const next: DealExecutionWorkspace = {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      saveWorkspace(next);
      return next;
    });
  };

  useEffect(() => {
    const hydrate = () => {
      try {
        const syncedRec = findSyncedDealRecord(booking.id, booking.leadId || booking.lead?.id);
        if (syncedRec?.stage) {
          setDealStage(normalizeDealStage(syncedRec.stage));
        }
        const savedWs = window.localStorage.getItem(workspaceStorageKey);
        if (savedWs) {
          const parsedWs = JSON.parse(savedWs);
          setWorkspace((prev) => ({ ...prev, ...parsedWs }));
        }
      } catch {
        // Ignore storage read errors
      }
    };

    hydrate();
    const unsubDeal = subscribeDealSync(hydrate);
    const onStorage = (e: StorageEvent) => {
      if (e.key === workspaceStorageKey) {
        hydrate();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      unsubDeal();
      window.removeEventListener("storage", onStorage);
    };
  }, [booking.id, booking.leadId, booking.lead?.id, workspaceStorageKey]);

  // Derived real-time metrics
  const agreementValue = Number(booking.agreementValue) || 0;
  const tdsApplicable = agreementValue >= 5000000;
  const tdsAmount = tdsApplicable ? Math.round(agreementValue * 0.01) : 0;
  const stampDutyAmount = Math.round((agreementValue * (workspace.stampDutyPercent || 0)) / 100);
  const registrationFeeAmount = Math.round((agreementValue * (workspace.registrationFeePercent || 0)) / 100);
  const brokerageAmount = Math.round((agreementValue * (workspace.brokeragePercent || 0)) / 100);

  const totalDisbursed = workspace.tranches
    .filter((t) => t.status === "DISBURSED")
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const disbursedPercent =
    workspace.sanctionAmount > 0
      ? Math.min(100, Math.round((totalDisbursed / workspace.sanctionAmount) * 100))
      : 0;

  const clearedSnagsCount = workspace.snags.filter((s) => s.status === "CLEARED").length;
  const allSnagsCleared = workspace.snags.length > 0 && clearedSnagsCount === workspace.snags.length;

  const currentStageMeta = getDealStageMeta(dealStage);
  const nextStageKey = getNextProgressionStage(dealStage);
  const nextStageMeta = nextStageKey ? getDealStageMeta(nextStageKey) : null;

  const validationCtx = {
    bbaApproved: workspace.bbaVetted,
    agreementExecuted: workspace.agreementExecuted,
    fundingConfirmed:
      workspace.fundingMode === "SELF_FUNDED"
        ? workspace.loanSanctioned
        : workspace.loanSanctioned && workspace.tpaExecuted && workspace.builderNocIssued,
    disbursementReconciled:
      workspace.fundingMode === "SELF_FUNDED" ||
      workspace.tranches.some((t) => t.status === "DISBURSED"),
    tdsGstCleared: (!tdsApplicable || workspace.tdsForm16BVerified) && workspace.gstReconciled,
    registryCompleted: workspace.saleDeedRegistered && Boolean(workspace.saleDeedNumber.trim()),
    snagCleared: allSnagsCleared,
    handoverCompleted: workspace.noDuesIssued && workspace.keysHandedOver,
  };

  const persistStageChange = (targetStage: DealStageKey, skipValidation = false) => {
    setStageNotice(null);
    if (!skipValidation) {
      const check = validateDealStageTransition(dealStage, targetStage, validationCtx);
      if (!check.allowed) {
        setStageNotice({
          type: "error",
          text: `Transition blocked: ${check.reason}`,
        });
        return;
      }
    }

    const meta = getDealStageMeta(targetStage);
    setDealStage(targetStage);
    writeDealSyncRecord({
      bookingId: booking.id,
      leadId: booking.leadId || booking.lead?.id,
      bookingNumber: booking.bookingNumber,
      customerName: booking.lead?.name,
      unitNumber: booking.unit?.unitNumber,
      agreementValue: Number(booking.agreementValue) || 0,
      stage: targetStage,
    });

    // Automatic stage side-effects on Deal Execution tabs
    if (targetStage === "SNAG_INSPECTION" && workspace.possessionStatus === "NOT_STARTED") {
      updateWorkspace({ possessionStatus: "SNAG_IN_PROGRESS" });
      setActiveTab("handover");
    } else if (targetStage === "POSSESSION_HANDOVER") {
      updateWorkspace({
        possessionStatus:
          workspace.possessionStatus === "HANDOVER_COMPLETE"
            ? "HANDOVER_COMPLETE"
            : "READY_FOR_HANDOVER",
      });
      setActiveTab("handover");
    } else if (targetStage === "CLOSED_WON") {
      updateWorkspace({
        possessionStatus: "HANDOVER_COMPLETE",
        keysHandedOver: true,
        noDuesIssued: true,
        handoverDate: workspace.handoverDate || new Date().toISOString().split("T")[0],
      });
    } else if (targetStage === "HOME_LOAN_SANCTION" || targetStage === "BANK_DISBURSEMENT") {
      setActiveTab("loan");
    } else if (targetStage === "TDS_GST_COMPLIANCE" || targetStage === "SALE_DEED_REGISTRATION") {
      setActiveTab("registration");
    } else if (targetStage === "ALLOTMENT_ISSUED" || targetStage === "AGREEMENT_EXECUTION") {
      setActiveTab("legal");
    }

    startTransition(async () => {
      await updateDealStageAction(booking.id, targetStage);
      setStageNotice({
        type: "success",
        text: `Deal moved to "${meta.label}". Automation: ${meta.automationAction}`,
      });
    });
  };

  const handleAddTranche = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newTrancheAmount);
    if (!newTrancheName.trim() || !amt || amt <= 0) return;
    const nextTranche: DisbursementTranche = {
      id: `tranche-${Date.now()}`,
      trancheName: newTrancheName.trim(),
      amount: amt,
      requestDate: new Date().toISOString().split("T")[0],
      architectCertSent: false,
      status: "REQUESTED",
      utrRef: "",
    };
    updateWorkspace({ tranches: [...workspace.tranches, nextTranche] });
    setNewTrancheName("");
    setNewTrancheAmount("");
  };

  const handleUpdateTranche = (id: string, patch: Partial<DisbursementTranche>) => {
    const updated = workspace.tranches.map((t) => (t.id === id ? { ...t, ...patch } : t));
    updateWorkspace({ tranches: updated });
  };

  const handleUpdateSnag = (id: string, patch: Partial<SnagItem>) => {
    const updated = workspace.snags.map((s) => (s.id === id ? { ...s, ...patch } : s));
    updateWorkspace({ snags: updated });
  };

  const handleAddSnag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSnagItem.trim()) return;
    const item: SnagItem = {
      id: `snag-${Date.now()}`,
      area: newSnagArea.trim() || "General",
      item: newSnagItem.trim(),
      status: "DEFECT_LOGGED",
      remark: "",
    };
    updateWorkspace({ snags: [...workspace.snags, item] });
    setNewSnagItem("");
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Booking Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs uppercase tracking-wider font-bold text-sky-400">
              Deal Execution &amp; Closing Desk
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                dealStage === "CLOSED_WON"
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                  : dealStage === "CLOSED_LOST"
                  ? "bg-rose-500/20 text-rose-300 border-rose-500/30"
                  : "bg-sky-500/20 text-sky-300 border-sky-500/30"
              }`}
            >
              {currentStageMeta.order}. {currentStageMeta.label}
            </span>
          </div>

          <h1 className="text-2xl lg:text-3xl font-extrabold mt-1 tracking-tight font-heading">
            Deal #{booking.bookingNumber} — {booking.lead?.name}
          </h1>

          <p className="text-xs text-slate-300 mt-1 flex flex-wrap gap-4">
            <span>Project: <strong>{booking.project?.name}</strong></span>
            <span>Unit: <strong>{booking.unit?.unitNumber} ({booking.unit?.type})</strong></span>
            <span>Agreement Value: <strong>{formatCurrency(agreementValue)}</strong></span>
            <span>Booking Date: <strong>{formatDate(booking.bookingDate)}</strong></span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/customers"
            className="px-3.5 py-2 text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 rounded-xl border border-emerald-400/30 transition inline-flex items-center gap-1.5"
            title="Booking, KYC & 24-Stage Payment Plan are managed in Customer Profile"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Customer KYC &amp; CLP Plan</span>
          </Link>
          <button
            onClick={() => setIsBookingDocOpen(true)}
            className="px-4 py-2 text-xs font-bold bg-white/10 hover:bg-white/20 text-white rounded-xl backdrop-blur-sm border border-white/10 transition flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print Deal Summary
          </button>
        </div>
      </div>

      {/* Zero-Overlap Separation Banner */}
      <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>
            <strong>Customer Module</strong> handles Booking Intake, KYC (PAN/Aadhaar), Token &amp; 24-Stage CLP Plan.{" "}
            <strong>Deal Module</strong> handles post-booking <strong>BBA, Bank Loan/TPA, TDS/GST, SRO Registration, Snag QC &amp; Key Handover</strong>.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-slate-400">
          Synced: {formatDateTime(workspace.updatedAt)}
        </span>
      </div>

      {/* Deal Execution Stages & Blueprint Flow Panel */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white font-heading">
                Post-Booking Deal Execution Pipeline
              </h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${currentStageMeta.badgeClass}`}
              >
                Stage {currentStageMeta.order} of {DEAL_STAGES.length} · {currentStageMeta.label}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                Dashboard Inventory: {derivePropertyStatusFromStage(dealStage)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Entry: <strong>{currentStageMeta.entryCriteria}</strong> · Exit:{" "}
              <strong>{currentStageMeta.exitCriteria}</strong> · Auto:{" "}
              <strong>{currentStageMeta.automationAction}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dealStage}
              disabled={isPending}
              onChange={(e) => persistStageChange(e.target.value as DealStageKey, true)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-50 border border-slate-200 text-slate-800 cursor-pointer"
              title="Jump to any Deal Stage"
            >
              {DEAL_STAGES.map((st) => (
                <option key={st.key} value={st.key}>
                  {st.order}. {st.label}
                </option>
              ))}
            </select>

            {nextStageMeta && dealStage !== "CLOSED_LOST" && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => persistStageChange(nextStageMeta.key, false)}
                className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <span>Advance → {nextStageMeta.shortLabel}</span>
              </button>
            )}

            {dealStage !== "CLOSED_LOST" && dealStage !== "CLOSED_WON" && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => persistStageChange("CLOSED_LOST", true)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
              >
                Cancel Deal
              </button>
            )}
          </div>
        </div>

        {stageNotice && (
          <div
            className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border ${
              stageNotice.type === "error"
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            <span>{stageNotice.text}</span>
            {stageNotice.type === "error" && nextStageMeta && (userRole === "ADMIN" || userRole === "SALES_MANAGER") && (
              <button
                type="button"
                onClick={() => persistStageChange(nextStageMeta.key, true)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-bold whitespace-nowrap cursor-pointer"
              >
                Admin Override
              </button>
            )}
          </div>
        )}

        {/* Responsive 9-Step Post-Booking Progression Stepper (Fits cleanly without clipping) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {ACTIVE_PROGRESSION_STAGES.map((stageKey, idx) => {
            const st = getDealStageMeta(stageKey);
            const currentIdx = ACTIVE_PROGRESSION_STAGES.indexOf(dealStage);
            const isCompleted = dealStage !== "CLOSED_LOST" && currentIdx > idx;
            const isCurrent = dealStage === stageKey;

            return (
              <button
                key={stageKey}
                type="button"
                onClick={() => persistStageChange(stageKey, true)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition inline-flex items-center gap-1.5 cursor-pointer ${
                  isCurrent
                    ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                    : isCompleted
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                ) : (
                  <span className="text-[10px] font-bold opacity-70">{st.order}</span>
                )}
                <span>{st.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Stage-Specific Dynamic Action Bar (Synced live with Lower Tabs) */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          {dealStage === "ALLOTMENT_ISSUED" && (
            <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 block">
                  Stage 1 · Allotment &amp; Builder-Buyer Agreement (BBA) Drafting
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  RERA clause check, unit carpet/SBUA verification &amp; draft BBA dispatch to {booking.lead?.name}.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 bg-white px-3 py-2 rounded-lg border border-sky-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workspace.bbaVetted}
                  onChange={(e) =>
                    updateWorkspace({
                      bbaVetted: e.target.checked,
                      bbaDispatchedDate: e.target.checked
                        ? workspace.bbaDispatchedDate || new Date().toISOString().split("T")[0]
                        : "",
                    })
                  }
                />
                <span>BBA Draft Vetted &amp; Dispatched</span>
              </label>
            </div>
          )}

          {dealStage === "AGREEMENT_EXECUTION" && (
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block">
                  Stage 2 · Agreement for Sale Execution &amp; e-Stamp
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  e-Stamp Challan: {workspace.eStampChallanNo || "Pending"} · Bilateral Execution Date:{" "}
                  {workspace.agreementDate ? formatDate(workspace.agreementDate) : "Not recorded"}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 bg-white px-3 py-2 rounded-lg border border-indigo-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workspace.agreementExecuted}
                  onChange={(e) =>
                    updateWorkspace({
                      agreementExecuted: e.target.checked,
                      agreementDate: e.target.checked
                        ? workspace.agreementDate || new Date().toISOString().split("T")[0]
                        : "",
                    })
                  }
                />
                <span>Agreement for Sale Stamped &amp; Signed</span>
              </label>
            </div>
          )}

          {dealStage === "HOME_LOAN_SANCTION" && (
            <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 block">
                  Stage 3 · Bank Sanction, Tripartite Agreement (TPA) &amp; Builder NOC
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  {workspace.fundingMode === "HOME_LOAN"
                    ? `${workspace.bankName} · Sanction: ${formatCurrency(workspace.sanctionAmount)} @ ${workspace.interestRate}%`
                    : "Self-Funded Buyer — Direct Milestone Payment Track"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
                <label className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-purple-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.loanSanctioned}
                    onChange={(e) => updateWorkspace({ loanSanctioned: e.target.checked })}
                  />
                  <span>{workspace.fundingMode === "HOME_LOAN" ? "Sanction Letter" : "Self-Fund Confirmed"}</span>
                </label>
                {workspace.fundingMode === "HOME_LOAN" && (
                  <>
                    <label className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-purple-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={workspace.tpaExecuted}
                        onChange={(e) => updateWorkspace({ tpaExecuted: e.target.checked })}
                      />
                      <span>TPA Signed</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-purple-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={workspace.builderNocIssued}
                        onChange={(e) => updateWorkspace({ builderNocIssued: e.target.checked })}
                      />
                      <span>Builder PTM / NOC</span>
                    </label>
                  </>
                )}
              </div>
            </div>
          )}

          {dealStage === "BANK_DISBURSEMENT" && (
            <div className="p-4 rounded-xl bg-violet-50/70 border border-violet-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 block">
                  Stage 4 · Construction-Linked Bank Tranche Disbursement
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  Disbursed: {formatCurrency(totalDisbursed)} of {formatCurrency(workspace.sanctionAmount)} ({disbursedPercent}%) across{" "}
                  {workspace.tranches.filter((t) => t.status === "DISBURSED").length}/{workspace.tranches.length} tranches
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("loan")}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-violet-600 hover:bg-violet-700 text-white cursor-pointer"
              >
                Manage Bank Tranches
              </button>
            </div>
          )}

          {dealStage === "TDS_GST_COMPLIANCE" && (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                  Stage 5 · Statutory Tax &amp; TDS (Sec 194-IA / Form 26QB)
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  {tdsApplicable
                    ? `Mandatory 1% TDS: ${formatCurrency(tdsAmount)} · Challan: ${workspace.tdsChallan26QB || "Pending"}`
                    : "Property below ₹50L — 1% TDS Sec 194-IA not mandatory"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
                {tdsApplicable && (
                  <label className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={workspace.tdsForm16BVerified}
                      onChange={(e) => updateWorkspace({ tdsForm16BVerified: e.target.checked })}
                    />
                    <span>Form 26QB / 16B Verified</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.gstReconciled}
                    onChange={(e) => updateWorkspace({ gstReconciled: e.target.checked })}
                  />
                  <span>GST &amp; IFMS Reconciled</span>
                </label>
              </div>
            </div>
          )}

          {dealStage === "SALE_DEED_REGISTRATION" && (
            <div className="p-4 rounded-xl bg-cyan-50/70 border border-cyan-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 block">
                  Stage 6 · Sale Deed &amp; Sub-Registrar Office (SRO) Execution
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  Stamp Duty + Reg Fee: {formatCurrency(stampDutyAmount + registrationFeeAmount)} · Deed No:{" "}
                  {workspace.saleDeedNumber || "Not registered yet"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("registration")}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer"
              >
                Open Registration Desk
              </button>
            </div>
          )}

          {dealStage === "SNAG_INSPECTION" && (
            <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 block">
                  Stage 7 · Pre-Possession Snag &amp; Joint Quality Inspection
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  Snag Checklist Cleared: {clearedSnagsCount} / {workspace.snags.length} items{" "}
                  {allSnagsCleared ? "✓ Ready for Handover" : "— Pending defect clearance"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("handover")}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
              >
                Inspect Snag Checklist
              </button>
            </div>
          )}

          {dealStage === "POSSESSION_HANDOVER" && (
            <div className="p-4 rounded-xl bg-orange-50/70 border border-orange-200/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700 block">
                  Stage 8 · No-Dues Clearance &amp; Physical Key Handover
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  No-Dues: {workspace.noDuesIssued ? "Issued" : "Pending"} · Keys:{" "}
                  {workspace.keysHandedOver ? "Handed Over" : "Pending"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
                <label className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-orange-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.noDuesIssued}
                    onChange={(e) => updateWorkspace({ noDuesIssued: e.target.checked })}
                  />
                  <span>No-Dues Certificate Issued</span>
                </label>
                <label className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-orange-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.keysHandedOver}
                    onChange={(e) =>
                      updateWorkspace({
                        keysHandedOver: e.target.checked,
                        possessionStatus: e.target.checked ? "HANDOVER_COMPLETE" : "READY_FOR_HANDOVER",
                      })
                    }
                  />
                  <span>Keys &amp; Possession Letter Signed</span>
                </label>
              </div>
            </div>
          )}

          {dealStage === "CLOSED_WON" && (
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  Stage 9 · Deal Closed Won (Unit Sold &amp; Handed Over)
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  Unit {booking.unit?.unitNumber} marked SOLD · Sale Deed: {workspace.saleDeedNumber || "Recorded"} · Handover:{" "}
                  {workspace.handoverDate ? formatDate(workspace.handoverDate) : "Completed"}
                </p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-600 text-white">
                Property → SOLD
              </span>
            </div>
          )}

          {dealStage === "CLOSED_LOST" && (
            <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">
                  Stage 10 · Deal Cancelled &amp; Unit Released
                </span>
                <p className="text-xs font-bold text-slate-900 mt-0.5">
                  Unit {booking.unit?.unitNumber} has been released back to AVAILABLE inventory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => persistStageChange("ALLOTMENT_ISSUED", true)}
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                Reopen Deal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 Deal-Exclusive KPI Cards (Zero Overlap with Customer Payment Plan) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-semibold uppercase text-slate-400">Bank Loan &amp; Disbursal</span>
          <div className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
            {workspace.fundingMode === "HOME_LOAN"
              ? formatCurrency(totalDisbursed)
              : "Self-Funded"}
          </div>
          <p className="text-xs text-purple-600 font-medium mt-1">
            {workspace.fundingMode === "HOME_LOAN"
              ? `${disbursedPercent}% of ${formatCurrency(workspace.sanctionAmount)} (${workspace.bankName})`
              : workspace.loanSanctioned
              ? "Self-fund source verified"
              : "Awaiting funding confirmation"}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-semibold uppercase text-slate-400">Statutory Tax (TDS 1% + Stamp)</span>
          <div className="mt-1.5 text-xl font-bold text-amber-600">
            {formatCurrency(tdsAmount + stampDutyAmount + registrationFeeAmount)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            TDS 26QB: {workspace.tdsForm16BVerified ? "Verified" : "Pending"} · GST:{" "}
            {workspace.gstReconciled ? "Cleared" : "Pending"}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-semibold uppercase text-slate-400">Legal &amp; SRO Registry</span>
          <div className="mt-1.5 text-xl font-bold text-cyan-600 truncate">
            {workspace.saleDeedRegistered
              ? workspace.saleDeedNumber || "Registered"
              : workspace.agreementExecuted
              ? "Agreement Signed"
              : "Drafting BBA"}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Brokerage ({workspace.brokeragePercent}%): {formatCurrency(brokerageAmount)} ({workspace.brokerageStatus})
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-semibold uppercase text-slate-400">Snag QC &amp; Key Handover</span>
          <div className="mt-1.5 text-xl font-bold text-emerald-600">
            {clearedSnagsCount} / {workspace.snags.length} Snags
          </div>
          <p className="text-xs text-slate-500 mt-1">
            NDC: {workspace.noDuesIssued ? "Issued" : "Pending"} · Keys:{" "}
            {workspace.keysHandedOver ? "Handed Over" : "Pending"}
          </p>
        </div>
      </div>

      {/* 4 Deal-Exclusive Operational Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <button
          onClick={() => setActiveTab("loan")}
          className={`py-3 px-5 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === "loan"
              ? "border-sky-500 text-sky-600"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <Landmark className="w-3.5 h-3.5" />
          <span>Loan, TPA &amp; Tranches ({workspace.tranches.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("registration")}
          className={`py-3 px-5 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === "registration"
              ? "border-sky-500 text-sky-600"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <ReceiptIndianRupee className="w-3.5 h-3.5" />
          <span>Registration &amp; Tax (TDS / GST)</span>
        </button>
        <button
          onClick={() => setActiveTab("legal")}
          className={`py-3 px-5 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === "legal"
              ? "border-sky-500 text-sky-600"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <Scale className="w-3.5 h-3.5" />
          <span>BBA Legal &amp; Brokerage</span>
        </button>
        <button
          onClick={() => setActiveTab("handover")}
          className={`py-3 px-5 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === "handover"
              ? "border-sky-500 text-sky-600"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Snag QC &amp; Key Handover ({clearedSnagsCount}/{workspace.snags.length})</span>
        </button>
      </div>

      {/* TAB 1: LOAN, TPA & BANK TRANCHES */}
      {activeTab === "loan" && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Home Loan Sanction, Tripartite Agreement (TPA) &amp; Builder NOC Desk
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Manage bank sanction terms, Permission to Mortgage (PTM), and construction-linked bank disbursements.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(["HOME_LOAN", "SELF_FUNDED"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateWorkspace({ fundingMode: m })}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      workspace.fundingMode === m
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {m === "HOME_LOAN" ? "Home Loan" : "Self-Funded"}
                  </button>
                ))}
              </div>
            </div>

            {workspace.fundingMode === "HOME_LOAN" ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Lending Bank / NBFC
                  </label>
                  <select
                    value={workspace.bankName}
                    onChange={(e) => updateWorkspace({ bankName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    <option value="HDFC Bank Ltd.">HDFC Bank Ltd.</option>
                    <option value="State Bank of India (SBI)">State Bank of India (SBI)</option>
                    <option value="ICICI Bank Ltd.">ICICI Bank Ltd.</option>
                    <option value="Axis Bank Ltd.">Axis Bank Ltd.</option>
                    <option value="LIC Housing Finance Ltd.">LIC Housing Finance Ltd.</option>
                    <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                    <option value="Bank of Baroda">Bank of Baroda</option>
                    <option value="Punjab National Bank">Punjab National Bank</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Sanctioned Loan Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={workspace.sanctionAmount}
                    onChange={(e) => updateWorkspace({ sanctionAmount: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Interest Rate (% p.a.)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={workspace.interestRate}
                    onChange={(e) => updateWorkspace({ interestRate: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                    Sanction Letter Ref No.
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HDFC/JPR/2026/8841"
                    value={workspace.sanctionLetterNo}
                    onChange={(e) => updateWorkspace({ sanctionLetterNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>

                <div className="md:col-span-4 flex flex-wrap gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={workspace.loanSanctioned}
                      onChange={(e) => updateWorkspace({ loanSanctioned: e.target.checked })}
                    />
                    <span>Loan Sanction Letter Received</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={workspace.tpaExecuted}
                      onChange={(e) => updateWorkspace({ tpaExecuted: e.target.checked })}
                    />
                    <span>Tripartite Agreement (TPA) Executed</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={workspace.builderNocIssued}
                      onChange={(e) => updateWorkspace({ builderNocIssued: e.target.checked })}
                    />
                    <span>Builder Permission to Mortgage (PTM / NOC) Issued</span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
                <p className="text-slate-600 dark:text-slate-300">
                  Buyer is purchasing via <strong>Self-Funding</strong>. No bank TPA/NOC required — proceed directly to Statutory Tax &amp; Registration once CLP instalments clear in Customer Profile.
                </p>
                <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.loanSanctioned}
                    onChange={(e) => updateWorkspace({ loanSanctioned: e.target.checked })}
                  />
                  <span>Self-Funding Source Confirmed</span>
                </label>
              </div>
            )}
          </div>

          {/* Bank Disbursement Tranches */}
          {workspace.fundingMode === "HOME_LOAN" && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Bank Disbursement Tranches &amp; Architect Progress Advice
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Disbursed: {formatCurrency(totalDisbursed)} ({disbursedPercent}% of Sanction)
                  </p>
                </div>
                <form onSubmit={handleAddTranche} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="New tranche label..."
                    value={newTrancheName}
                    onChange={(e) => setNewTrancheName(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="number"
                    placeholder="Amount (₹)"
                    value={newTrancheAmount}
                    onChange={(e) => setNewTrancheAmount(e.target.value)}
                    className="w-28 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 font-mono"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Tranche
                  </button>
                </form>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="p-4">Tranche Demand</th>
                      <th className="p-4">Amount</th>
                      <th className="p-4">Architect Cert</th>
                      <th className="p-4">Bank UTR / Ref</th>
                      <th className="p-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {workspace.tranches.map((tr) => (
                      <tr key={tr.id} className="hover:bg-slate-50/70">
                        <td className="p-4 font-semibold text-slate-900 dark:text-white">{tr.trancheName}</td>
                        <td className="p-4 font-bold font-mono text-slate-900 dark:text-white">
                          {formatCurrency(tr.amount)}
                        </td>
                        <td className="p-4">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={tr.architectCertSent}
                              onChange={(e) =>
                                handleUpdateTranche(tr.id, { architectCertSent: e.target.checked })
                              }
                            />
                            <span className={tr.architectCertSent ? "text-emerald-600 font-semibold" : "text-slate-400"}>
                              {tr.architectCertSent ? "Sent to Bank" : "Pending"}
                            </span>
                          </label>
                        </td>
                        <td className="p-4">
                          <input
                            type="text"
                            placeholder="Enter UTR..."
                            value={tr.utrRef}
                            onChange={(e) => handleUpdateTranche(tr.id, { utrRef: e.target.value })}
                            className="w-36 px-2 py-1 text-xs rounded-lg bg-slate-50 border border-slate-200 font-mono"
                          />
                        </td>
                        <td className="p-4">
                          <select
                            value={tr.status}
                            onChange={(e) =>
                              handleUpdateTranche(tr.id, {
                                status: e.target.value as DisbursementTranche["status"],
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                              tr.status === "DISBURSED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : tr.status === "APPROVED"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            <option value="REQUESTED">Requested</option>
                            <option value="APPROVED">Bank Approved</option>
                            <option value="DISBURSED">Disbursed</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REGISTRATION & TAX (TDS 26QB / GST / STAMP DUTY / SRO) */}
      {activeTab === "registration" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Statutory Tax & TDS Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4 text-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Statutory Tax Compliance — 1% TDS (Sec 194-IA) &amp; GST
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Mandatory 1% TDS deduction applies to properties valued at ₹50,00,000 or above.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-800">Calculated 1% TDS Liability</div>
                <div className="text-lg font-extrabold text-amber-900">{formatCurrency(tdsAmount)}</div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white text-amber-800 border border-amber-200">
                {tdsApplicable ? "Applicable (≥ ₹50L)" : "Exempt (< ₹50L)"}
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Form 26QB Challan / Acknowledgement No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. 26QB-2026-994120"
                  value={workspace.tdsChallan26QB}
                  onChange={(e) => updateWorkspace({ tdsChallan26QB: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.tdsForm16BVerified}
                    onChange={(e) => updateWorkspace({ tdsForm16BVerified: e.target.checked })}
                  />
                  <span>Form 16B TDS Certificate Received &amp; Matched in 26AS</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.gstReconciled}
                    onChange={(e) => updateWorkspace({ gstReconciled: e.target.checked })}
                  />
                  <span>GST Invoices Reconciled &amp; Cleared</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={workspace.ifmsCorpusCleared}
                    onChange={(e) => updateWorkspace({ ifmsCorpusCleared: e.target.checked })}
                  />
                  <span>IFMS / Club Membership / Advance Maintenance Cleared</span>
                </label>
              </div>
            </div>
          </div>

          {/* SRO Sale Deed Registration Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4 text-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Sale Deed &amp; Sub-Registrar Office (SRO) Registration
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Track Stamp Duty, Registration Fee, SRO slot appointment, and final Conveyance Deed number.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Stamp Duty (%) — {formatCurrency(stampDutyAmount)}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={workspace.stampDutyPercent}
                  onChange={(e) => updateWorkspace({ stampDutyPercent: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Reg. Fee (%) — {formatCurrency(registrationFeeAmount)}
                </label>
                <input
                  type="number"
                  step="0.25"
                  value={workspace.registrationFeePercent}
                  onChange={(e) => updateWorkspace({ registrationFeePercent: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Stamp Duty e-Challan No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. EGRAS-882104"
                  value={workspace.stampDutyChallanNo}
                  onChange={(e) => updateWorkspace({ stampDutyChallanNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  SRO Appointment Date
                </label>
                <input
                  type="date"
                  value={workspace.sroAppointmentDate}
                  onChange={(e) => updateWorkspace({ sroAppointmentDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Sub-Registrar Office (SRO)
                </label>
                <input
                  type="text"
                  value={workspace.sroOfficeName}
                  onChange={(e) => updateWorkspace({ sroOfficeName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Registered Sale Deed No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. DOC/2026/14902"
                  value={workspace.saleDeedNumber}
                  onChange={(e) => updateWorkspace({ saleDeedNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2.5 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={workspace.saleDeedRegistered}
                onChange={(e) => updateWorkspace({ saleDeedRegistered: e.target.checked })}
              />
              <span>Sale Deed Legally Registered &amp; Index-II Copy Archived</span>
            </label>
          </div>
        </div>
      )}

      {/* TAB 3: BBA LEGAL & BROKERAGE SETTLEMENT */}
      {activeTab === "legal" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* Legal Execution Tracker (Zero KYC overlap) */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                BBA &amp; Agreement Legal Execution Desk
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Post-booking legal milestones (Customer KYC &amp; Allotment uploads remain in Customer Profile).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  BBA Dispatch Date
                </label>
                <input
                  type="date"
                  value={workspace.bbaDispatchedDate}
                  onChange={(e) => updateWorkspace({ bbaDispatchedDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Agreement Execution Date
                </label>
                <input
                  type="date"
                  value={workspace.agreementDate}
                  onChange={(e) => updateWorkspace({ agreementDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Agreement e-Stamp Challan / Serial No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. IN-RJ891204118293X"
                  value={workspace.eStampChallanNo}
                  onChange={(e) => updateWorkspace({ eStampChallanNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workspace.bbaVetted}
                  onChange={(e) => updateWorkspace({ bbaVetted: e.target.checked })}
                />
                <span>Builder-Buyer Agreement (BBA) Vetted &amp; Dispatched</span>
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workspace.agreementExecuted}
                  onChange={(e) => updateWorkspace({ agreementExecuted: e.target.checked })}
                />
                <span>Agreement for Sale Bilaterally Signed &amp; Stamped</span>
              </label>
            </div>
          </div>

          {/* Channel Partner / Brokerage Commission Desk */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Channel Partner &amp; Brokerage Settlement
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Track broker RERA registration, commission payout, and invoice approval.
                </p>
              </div>
              <span className="text-sm font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                {formatCurrency(brokerageAmount)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Channel Partner / Broker Name
                </label>
                <input
                  type="text"
                  value={workspace.brokerName}
                  onChange={(e) => updateWorkspace({ brokerName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Broker RERA Registration No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. RAJ/A/2025/00412"
                  value={workspace.brokerReraNo}
                  onChange={(e) => updateWorkspace({ brokerReraNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Commission Rate (%)
                </label>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={10}
                  value={workspace.brokeragePercent}
                  onChange={(e) => updateWorkspace({ brokeragePercent: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Broker Invoice No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. INV-CP-2026-19"
                  value={workspace.brokerageInvoiceNo}
                  onChange={(e) => updateWorkspace({ brokerageInvoiceNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Brokerage Payout Status
                </label>
                <select
                  value={workspace.brokerageStatus}
                  onChange={(e) =>
                    updateWorkspace({
                      brokerageStatus: e.target.value as DealExecutionWorkspace["brokerageStatus"],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold cursor-pointer"
                >
                  <option value="DIRECT_SALE">Direct Sale (No Brokerage)</option>
                  <option value="PENDING">Pending Agreement / Collection Milestone</option>
                  <option value="APPROVED">Approved by Accounts</option>
                  <option value="PAID">Commission Paid &amp; Settled</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SNAG QC & KEY HANDOVER */}
      {activeTab === "handover" && (
        <div className="space-y-6 text-xs">
          {/* Snag Inspection Checklist */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pre-Possession Snag &amp; Joint Quality Inspection
                </h2>
                <p className="text-[11px] text-slate-400">
                  {clearedSnagsCount} of {workspace.snags.length} inspection points cleared
                </p>
              </div>

              <form onSubmit={handleAddSnag} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Room / Area"
                  value={newSnagArea}
                  onChange={(e) => setNewSnagArea(e.target.value)}
                  className="w-28 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="Log new snag / defect..."
                  value={newSnagItem}
                  onChange={(e) => setNewSnagItem(e.target.value)}
                  className="w-48 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Snag
                </button>
              </form>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {workspace.snags.map((snag) => (
                <div
                  key={snag.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {snag.area}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">{snag.item}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Site remark..."
                      value={snag.remark}
                      onChange={(e) => handleUpdateSnag(snag.id, { remark: e.target.value })}
                      className="w-40 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    />
                    <select
                      value={snag.status}
                      onChange={(e) =>
                        handleUpdateSnag(snag.id, {
                          status: e.target.value as SnagItem["status"],
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        snag.status === "CLEARED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : snag.status === "DEFECT_LOGGED"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      <option value="PENDING">Pending Inspection</option>
                      <option value="DEFECT_LOGGED">Defect Logged</option>
                      <option value="CLEARED">Cleared ✓</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* No-Dues & Physical Key Handover */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  No-Dues Certificate, Utility Meters &amp; Key Handover
                </h3>
                <p className="text-xs text-slate-400">
                  Final handover sign-off before marking Deal Closed Won.
                </p>
              </div>
              <Link
                href="/possession"
                className="px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-xl"
              >
                Open Possession Module →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Handover / Possession Date
                </label>
                <input
                  type="date"
                  value={workspace.handoverDate}
                  onChange={(e) => updateWorkspace({ handoverDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Electricity Meter No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. JVVNL-442910"
                  value={workspace.electricityMeterNo}
                  onChange={(e) => updateWorkspace({ electricityMeterNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">
                  Water Meter No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. PHED-881204"
                  value={workspace.waterMeterNo}
                  onChange={(e) => updateWorkspace({ waterMeterNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-100">
              <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workspace.noDuesIssued}
                  onChange={(e) => updateWorkspace({ noDuesIssued: e.target.checked })}
                />
                <span>Accounts No-Dues Certificate (NDC) Issued</span>
              </label>
              <label className="inline-flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workspace.keysHandedOver}
                  onChange={(e) =>
                    updateWorkspace({
                      keysHandedOver: e.target.checked,
                      possessionStatus: e.target.checked ? "HANDOVER_COMPLETE" : "READY_FOR_HANDOVER",
                    })
                  }
                />
                <span>Physical Keys &amp; Possession Certificate Handed Over</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Printable Booking Document Modal */}
      <PrintableBookingConfirmation
        isOpen={isBookingDocOpen}
        onClose={() => setIsBookingDocOpen(false)}
        booking={booking}
      />
    </div>
  );
}
