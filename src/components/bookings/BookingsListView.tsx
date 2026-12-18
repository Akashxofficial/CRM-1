"use client";

import { useEffect, useState, useTransition } from "react";
import {
  CalendarCheck,
  Search,
  Plus,
  FileText,
  CheckCircle,
  CheckCircle2,
  Building,
  User,
  ArrowRight,
  Sparkles,
  Download,
  Loader2,
  LayoutGrid,
  List,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { approveBookingAction, updateDealStageAction } from "@/actions/bookings-actions";
import {
  DEAL_STAGES,
  DealStageKey,
  getDealStageMeta,
  getNextProgressionStage,
  normalizeDealStage,
} from "@/lib/deal-blueprint";
import {
  readDealSyncMap,
  subscribeDealSync,
  writeDealSyncRecord,
} from "@/lib/deal-sync";
import Link from "next/link";
import { BookingConversionWizard } from "./BookingConversionWizard";

interface Props {
  initialBookings: any[];
  projects: any[];
  leads: any[];
  availableUnits: any[];
  paymentPlans: any[];
  userRole: string;
}

export function BookingsListView({
  initialBookings,
  projects,
  leads,
  availableUnits,
  paymentPlans,
  userRole,
}: Props) {
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [selectedStage, setSelectedStage] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"pipeline" | "table">("pipeline");
  const [searchQuery, setSearchQuery] = useState("");
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Local synced stage overrides so transitions reflect instantaneously in both DB & demo mode
  const [stageOverrides, setStageOverrides] = useState<Record<string, DealStageKey>>({});

  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const syncFromStore = () => {
      const map = readDealSyncMap();
      const next: Record<string, DealStageKey> = {};
      Object.entries(map).forEach(([key, rec]) => {
        next[key] = rec.stage;
      });
      setStageOverrides(next);
    };
    syncFromStore();
    return subscribeDealSync(syncFromStore);
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const getBookingStage = (b: any): DealStageKey =>
    stageOverrides[b.id] ||
    (b.leadId ? stageOverrides[`lead:${b.leadId}`] : undefined) ||
    normalizeDealStage(b.status);

  const handleStageChange = (booking: any, nextStage: DealStageKey) => {
    const meta = getDealStageMeta(nextStage);
    const nextOverrides = { ...stageOverrides, [booking.id]: nextStage };
    setStageOverrides(nextOverrides);
    writeDealSyncRecord({
      bookingId: booking.id,
      leadId: booking.leadId || booking.lead?.id,
      bookingNumber: booking.bookingNumber,
      customerName: booking.lead?.name,
      unitNumber: booking.unit?.unitNumber,
      agreementValue: Number(booking.agreementValue) || 0,
      stage: nextStage,
    });

    startTransition(async () => {
      await updateDealStageAction(booking.id, nextStage);
      showToast(
        `#${booking.bookingNumber} → ${meta.label} (${meta.automationAction})`
      );
    });
  };

  const filteredBookings = initialBookings.filter((b) => {
    if (selectedProjectId !== "ALL" && b.projectId !== selectedProjectId) return false;
    if (selectedStage !== "ALL" && getBookingStage(b) !== selectedStage) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNum = b.bookingNumber.toLowerCase().includes(q);
      const matchLead = b.lead?.name.toLowerCase().includes(q);
      const matchUnit = b.unit?.unitNumber.toLowerCase().includes(q);
      if (!matchNum && !matchLead && !matchUnit) return false;
    }
    return true;
  });

  const handleApprove = (bookingId: string) => {
    startTransition(async () => {
      await approveBookingAction(bookingId);
      window.location.reload();
    });
  };

  const exportCSV = () => {
    const headers = ["Booking #", "Customer", "Phone", "Project", "Unit", "Agreement Value", "Token Received", "Status", "Sales Agent", "Date"];
    const rows = filteredBookings.map((b) => [
      `"${b.bookingNumber}"`,
      `"${b.lead?.name || ""}"`,
      `"${b.lead?.phone || ""}"`,
      `"${b.project?.name || ""}"`,
      `"${b.unit?.unitNumber || ""}"`,
      `"${b.agreementValue}"`,
      `"${b.bookingAmountReceived}"`,
      `"${getDealStageMeta(getBookingStage(b)).label}"`,
      `"${b.salesAgent?.name || "Direct"}"`,
      `"${formatDate(b.bookingDate)}"`,
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `urbangaon_bookings_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-semibold text-slate-900 tracking-normal flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-[#3B8CFF]" /> Deals &amp; Blueprint Pipeline
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Post-booking Deal Execution Pipeline: BBA &amp; Agreement, Bank Loan/TPA, TDS 26QB &amp; GST, SRO Registration, Snag QC &amp; Key Handover.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Pipeline / Table Toggle */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode("pipeline")}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === "pipeline"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Blueprint Stages</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          <button
            onClick={exportCSV}
            className="px-3.5 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>

          <button
            onClick={() => setIsWizardOpen(true)}
            className="px-4 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white rounded-xl shadow-md flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> 1-Click New Booking
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px]">
          <div className="relative">
            <input
              type="text"
              placeholder="Search by Booking #, Customer name or Unit #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          </div>
        </div>

        <div className="w-48">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        <div className="w-60">
          <select
            value={selectedStage}
            onChange={(e) => setSelectedStage(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          >
            <option value="ALL">All 11 Deal Stages</option>
            {DEAL_STAGES.map((stage) => (
              <option key={stage.key} value={stage.key}>
                {stage.order}. {stage.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 11-Stage Blueprint Pipeline Board */}
      {viewMode === "pipeline" ? (
        <div className="overflow-x-auto pb-3">
          <div className="flex gap-3.5 min-w-max">
            {DEAL_STAGES.map((stage) => {
              const stageDeals = filteredBookings.filter(
                (b) => getBookingStage(b) === stage.key
              );
              const stageValue = stageDeals.reduce(
                (sum, b) => sum + (Number(b.agreementValue) || 0),
                0
              );

              return (
                <div
                  key={stage.key}
                  className="w-[275px] flex-shrink-0 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col overflow-hidden"
                >
                  {/* Stage Column Header */}
                  <div className="p-3.5 border-b border-slate-100 bg-slate-50/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${stage.dotClass}`} />
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {stage.order}. {stage.label}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 flex-shrink-0">
                        {stageDeals.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>KYC: {stage.kycLevel}</span>
                      <span className="font-semibold text-slate-700">
                        {formatCurrency(stageValue)}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate" title={stage.automationAction}>
                      Auto: {stage.automationAction}
                    </p>
                  </div>

                  {/* Stage Deals Cards */}
                  <div className="p-2.5 space-y-2.5 flex-1 max-h-[540px] overflow-y-auto bg-slate-50/30">
                    {stageDeals.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-[11px] text-slate-400">
                        No deals in this stage
                      </div>
                    ) : (
                      stageDeals.map((b) => {
                        const nextStage = getNextProgressionStage(stage.key);
                        const nextMeta = nextStage ? getDealStageMeta(nextStage) : null;

                        return (
                          <div
                            key={b.id}
                            className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-2xs space-y-2 hover:border-sky-300 transition"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <Link
                                  href={`/bookings/${b.id}`}
                                  className="text-xs font-bold text-slate-900 hover:text-[#3B8CFF] block truncate"
                                >
                                  {b.lead?.name || "Customer"}
                                </Link>
                                <span className="text-[10px] font-mono text-sky-600 font-semibold">
                                  #{b.bookingNumber}
                                </span>
                              </div>
                              <span className="text-[11px] font-extrabold text-slate-900 whitespace-nowrap">
                                {formatCurrency(b.agreementValue)}
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2">
                              <span className="truncate">
                                Unit {b.unit?.unitNumber} · {b.project?.name}
                              </span>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                              {nextMeta ? (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleStageChange(b, nextMeta.key)}
                                  className="flex-1 px-2 py-1 text-[10px] font-bold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition truncate cursor-pointer"
                                  title={`Move to ${nextMeta.label}`}
                                >
                                  → {nextMeta.shortLabel}
                                </button>
                              ) : (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${stage.badgeClass}`}
                                >
                                  {stage.shortLabel}
                                </span>
                              )}

                              <Link
                                href={`/bookings/${b.id}`}
                                className="px-2 py-1 text-[10px] font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition flex-shrink-0"
                              >
                                Open
                              </Link>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Bookings Table */
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase font-bold text-[10px]">
                <tr>
                  <th className="p-4">Booking #</th>
                  <th className="p-4">Buyer / Customer</th>
                  <th className="p-4">Unit &amp; Project</th>
                  <th className="p-4">Agreement Value</th>
                  <th className="p-4">Booking Token</th>
                  <th className="p-4">Deal Stage (Blueprint)</th>
                  <th className="p-4">Sales Agent</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBookings.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400 text-xs">
                      No bookings found. Convert a lead to create a booking!
                    </td>
                  </tr>
                )}
                {filteredBookings.map((b) => {
                  const stageKey = getBookingStage(b);
                  const stageMeta = getDealStageMeta(stageKey);

                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="p-4">
                        <Link
                          href={`/bookings/${b.id}`}
                          className="font-bold text-sky-600 hover:text-sky-500 font-mono text-sm block"
                        >
                          #{b.bookingNumber}
                        </Link>
                        <span className="text-[10px] text-slate-400">{formatDate(b.bookingDate)}</span>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-900 dark:text-white">{b.lead?.name}</div>
                        <div className="text-slate-400 text-[11px]">{b.lead?.phone}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          Unit {b.unit?.unitNumber} ({b.unit?.type})
                        </div>
                        <div className="text-slate-400 text-[11px]">{b.project?.name} • {b.unit?.tower?.name}</div>
                      </td>
                      <td className="p-4 font-bold text-slate-900 dark:text-white text-sm">
                        {formatCurrency(b.agreementValue)}
                      </td>
                      <td className="p-4 font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(b.bookingAmountReceived)}
                      </td>
                      <td className="p-4">
                        <select
                          value={stageKey}
                          disabled={isPending}
                          onChange={(e) => handleStageChange(b, e.target.value as DealStageKey)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer focus:outline-none ${stageMeta.badgeClass}`}
                        >
                          {DEAL_STAGES.map((st) => (
                            <option key={st.key} value={st.key}>
                              {st.order}. {st.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-4 text-slate-500">
                        {b.salesAgent?.name || "Direct / Admin"}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/bookings/${b.id}`}
                            className="px-3 py-1 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition flex items-center gap-1"
                          >
                            <span>Manage</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Conversion Wizard Modal */}
      <BookingConversionWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        leads={leads}
        availableUnits={availableUnits}
        paymentPlans={paymentPlans}
      />
    </div>
  );
}
