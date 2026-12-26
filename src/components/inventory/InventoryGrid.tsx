"use client";

import { useState, useTransition, useRef, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Plus,
  Upload,
  RefreshCw,
  ChevronDown,
  MoreVertical,
  FileText,
  CheckCircle2,
  XCircle,
  EyeOff,
  Clock,
  X,
  Loader2,
  ArrowRight,
  FileCheck,
  Layers,
  Calculator,
  User,
  LayoutGrid,
  Table2,
  ArrowUpDown,
} from "lucide-react";
import {
  holdUnitAction,
  releaseUnitAction,
  updateUnitStatusAction,
} from "@/actions/inventory-actions";
import Link from "next/link";
import { BulkImportModal } from "./BulkImportModal";
import { AddInventoryModal } from "./AddInventoryModal";
import { AxioCostSheetModal } from "@/components/customers/AxioCostSheetModal";
import { formatCurrency } from "@/lib/utils";
import {
  AXIO_FLOORS,
  AxioCostSheetBreakdown,
  calculateAxioCostSheet,
  getAxioUnitsForFloor,
} from "@/lib/axio-area-statement";
import {
  InventoryUnitSyncRecord,
  SyncedUnitStatus,
  normalizeAxioUnitNumber,
  readInventorySyncMap,
  subscribeInventorySync,
  writeInventoryUnitSync,
} from "@/lib/inventory-sync";

interface Props {
  projects: any[];
  initialUnits: any[];
  userRole: string;
  leads: any[];
}

export interface MergedInventoryUnit {
  id: string;
  dbId?: string;
  unitNumber: string;
  unitName: string;
  series: "Iolite" | "Avalon" | "Xena";
  floor: number;
  category: "1BHK" | "STUDIO";
  unitType: string;
  description: string;
  carpetSqft: number;
  buaSqft: number;
  sbuaSqft: number;
  balconySqft: number;
  isCornerPlc: boolean;
  status: SyncedUnitStatus;
  costSheet: AxioCostSheetBreakdown;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  bookingId?: string;
  bookingNumber?: string;
  heldByName?: string;
  heldUntil?: string;
  projectName: string;
}

/* ─── Status Color Map (Pure White Card Inside + Crisp Colored Border) ─── */
const CARD_STYLES: Record<
  SyncedUnitStatus,
  { bg: string; border: string; pillBg: string; pillText: string; label: string }
> = {
  AVAILABLE: { bg: "#3B8CFF", border: "#3B8CFF", pillBg: "#F0F6FF", pillText: "#2570E8", label: "Available" },
  HELD: { bg: "#f59e0b", border: "#f59e0b", pillBg: "#fffbeb", pillText: "#b45309", label: "Hold" },
  BOOKED: { bg: "#1d4ed8", border: "#1d4ed8", pillBg: "#eff6ff", pillText: "#1d4ed8", label: "Booked" },
  SOLD: { bg: "#059669", border: "#059669", pillBg: "#ecfdf5", pillText: "#047857", label: "Sold" },
  BLOCKED: { bg: "#e11d48", border: "#e11d48", pillBg: "#fff1f2", pillText: "#be123c", label: "Cancelled" },
};

function formatCompactLakhs(val: number): string {
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
  return formatCurrency(val);
}

/* ─── Right Drawer: Full Live Axio Area Statement & Cost Sheet ─── */
function UnitDrawer({
  unit,
  onClose,
  userRole,
  onHold,
  onRelease,
  onStatusChange,
  onOpenCostSheetModal,
  isPending,
}: {
  unit: MergedInventoryUnit;
  onClose: () => void;
  userRole: string;
  onHold: (unit: MergedInventoryUnit) => void;
  onRelease: (unit: MergedInventoryUnit) => void;
  onStatusChange: (unit: MergedInventoryUnit, s: SyncedUnitStatus) => void;
  onOpenCostSheetModal: (unit: MergedInventoryUnit) => void;
  isPending: boolean;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const style = CARD_STYLES[unit.status] || CARD_STYLES.AVAILABLE;
  const cs = unit.costSheet;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="fixed right-0 top-0 h-[100dvh] w-full sm:w-[420px] max-w-full z-50 flex flex-col bg-white shadow-2xl border-l border-slate-200 animate-slide-in-right pb-safe">
        {/* Header strip */}
        <div className="p-5 pt-safe text-white flex-shrink-0" style={{ backgroundColor: style.bg }}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-85">
                {unit.projectName} · Floor {unit.floor}
              </p>
              <h2 className="text-2xl font-bold mt-0.5 tracking-tight font-heading">
                Unit {unit.unitNumber}
              </h2>
              <p className="text-xs opacity-90 mt-0.5">
                {unit.unitName} · {unit.category} ({unit.unitType})
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold bg-white/20 px-2.5 py-1 rounded-full">
                {style.label}
              </span>
              <button
                onClick={onClose}
                className="p-1.5 bg-white/20 hover:bg-white/30 rounded-lg transition cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Customer / Assignment Banner (Synced from Customer Module & Deal Module) */}
          {(unit.customerName || unit.heldByName) && (
            <div className="rounded-xl p-3.5 bg-[#F0F6FF] border border-blue-200 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#1E40AF] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  {unit.status === "HELD" ? "Held Prospect / Agent" : "Assigned Customer (Synced)"}
                </span>
                {unit.bookingNumber && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#2570E8] border border-blue-200">
                    #{unit.bookingNumber}
                  </span>
                )}
              </div>
              <p className="text-slate-900 font-bold text-sm">
                {unit.customerName || unit.heldByName}
                {unit.customerPhone && (
                  <span className="text-xs font-normal text-slate-500 ml-1.5">
                    ({unit.customerPhone})
                  </span>
                )}
              </p>
              {unit.heldUntil && unit.status === "HELD" && (
                <p className="text-[11px] text-amber-700">
                  Hold expires: <strong>{new Date(unit.heldUntil).toLocaleString()}</strong>
                </p>
              )}
              <div className="flex items-center gap-3 pt-1">
                <Link
                  href="/customers"
                  className="text-[11px] font-bold text-[#2570E8] hover:underline"
                >
                  Open Customer Profile →
                </Link>
                {unit.bookingId && (
                  <Link
                    href={`/bookings/${unit.bookingId}`}
                    className="text-[11px] font-bold text-slate-700 hover:underline"
                  >
                    Open Deal Desk →
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Axio Area Statement (4-box grid) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Area Statement
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {cs.floorBandLabel}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-[10px] text-slate-400 block">Carpet Area</span>
                <span className="font-bold text-slate-900">{unit.carpetSqft} sq.ft.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-[10px] text-slate-400 block">Built-Up (BUA)</span>
                <span className="font-bold text-slate-900">{unit.buaSqft} sq.ft.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F0F6FF] border border-blue-200">
                <span className="text-[10px] text-[#2570E8] font-semibold block">Super Built-Up (SBUA)</span>
                <span className="font-bold text-slate-900">{unit.sbuaSqft} sq.ft.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="text-[10px] text-slate-400 block">Balcony Area</span>
                <span className="font-bold text-slate-900">{unit.balconySqft} sq.ft.</span>
              </div>
            </div>
          </div>

          {/* Live Cost Sheet Summary */}
          <div className="rounded-xl border border-slate-200 overflow-hidden text-xs tabular-nums">
            <div className="px-3.5 py-2 bg-[#F0F6FF] border-b border-blue-100 font-bold text-[#1E40AF]">
              Axio Cost Sheet Breakdown
            </div>
            <div className="divide-y divide-slate-100">
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-slate-500">Basic Value (BV)</span>
                <span className="font-semibold text-slate-900">{formatCurrency(cs.grossAgreementValue)}</span>
              </div>
              <div className="px-3.5 py-2 bg-slate-50 flex justify-between font-bold text-slate-900">
                <span>Agreement Value</span>
                <span className="text-[#2570E8]">{formatCurrency(cs.agreementValue)}</span>
              </div>
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-slate-500">Additional + GST + 7% Stamp Duty</span>
                <span className="font-semibold text-slate-900">{formatCurrency(cs.totalAdditionalCost)}</span>
              </div>
              <div className="px-3.5 py-2.5 bg-[#2570E8] text-white flex justify-between font-bold text-sm">
                <span>Grand Total</span>
                <span>{formatCurrency(cs.grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Primary Cost Sheet PDF Action */}
          <button
            type="button"
            onClick={() => onOpenCostSheetModal(unit)}
            className="w-full py-2.5 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Calculator className="w-4 h-4" />
            <span>Open Full Cost Sheet &amp; Print / PDF</span>
          </button>

          {/* Status & Lifecycle Actions */}
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Quick Status Actions (Real-Time Sync)
            </span>

            {unit.status === "AVAILABLE" && (
              <button
                onClick={() => {
                  onClose();
                  setTimeout(() => onHold(unit), 60);
                }}
                className="w-full py-2 text-xs font-bold rounded-xl border border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" /> Hold Unit (48h)
              </button>
            )}

            {unit.status === "HELD" && (
              <button
                onClick={() => {
                  onRelease(unit);
                  onClose();
                }}
                disabled={isPending}
                className="w-full py-2 text-xs font-bold rounded-xl border border-slate-300 text-slate-700 bg-slate-50 hover:bg-slate-100 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Release Hold → Available
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              {unit.status !== "BOOKED" && (
                <button
                  onClick={() => {
                    onStatusChange(unit, "BOOKED");
                    onClose();
                  }}
                  disabled={isPending}
                  className="py-2 text-xs font-bold rounded-xl bg-[#F0F6FF] hover:bg-blue-100 text-[#1E40AF] border border-blue-200 transition cursor-pointer"
                >
                  Mark Booked
                </button>
              )}
              {unit.status !== "SOLD" && (
                <button
                  onClick={() => {
                    onStatusChange(unit, "SOLD");
                    onClose();
                  }}
                  disabled={isPending}
                  className="py-2 text-xs font-bold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                >
                  Mark Sold
                </button>
              )}
              {unit.status !== "AVAILABLE" && (
                <button
                  onClick={() => {
                    onStatusChange(unit, "AVAILABLE");
                    onClose();
                  }}
                  disabled={isPending}
                  className="py-2 text-xs font-bold rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                >
                  Mark Available
                </button>
              )}
              {userRole === "ADMIN" && unit.status !== "BLOCKED" && (
                <button
                  onClick={() => {
                    onStatusChange(unit, "BLOCKED");
                    onClose();
                  }}
                  disabled={isPending}
                  className="py-2 text-xs font-bold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                >
                  Cancel / Block
                </button>
              )}
            </div>

            {(unit.status === "AVAILABLE" || unit.status === "HELD") && (
              <Link
                href={`/bookings?unitId=${unit.dbId || unit.unitNumber}`}
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-2 transition"
              >
                <span>1-Click Convert to Booking</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/* ─── 3-dot Context Menu ─── */
function UnitContextMenu({
  unit,
  userRole,
  onViewDetail,
  onOpenCostSheetModal,
  onHold,
  onRelease,
  onStatusChange,
  open,
  setOpen,
}: {
  unit: MergedInventoryUnit;
  userRole: string;
  onViewDetail: (u: MergedInventoryUnit) => void;
  onOpenCostSheetModal: (u: MergedInventoryUnit) => void;
  onHold: (u: MergedInventoryUnit) => void;
  onRelease: (u: MergedInventoryUnit) => void;
  onStatusChange: (u: MergedInventoryUnit, s: SyncedUnitStatus) => void;
  open: boolean;
  setOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [alignLeft, setAlignLeft] = useState(false);

  useEffect(() => {
    if (open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      setAlignLeft(rect.left < 220);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleDocClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDocClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-5 h-5 flex items-center justify-center rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition flex-shrink-0 cursor-pointer"
        title="Options"
      >
        <MoreVertical className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          className={`absolute top-6 z-[100] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden py-1 animate-in fade-in zoom-in-95 duration-100 ${alignLeft ? "left-0" : "right-0"
            }`}
          style={{ minWidth: 185 }}
          onClick={(e) => e.stopPropagation()}
        >
          <MenuItem
            icon={<Calculator className="w-3.5 h-3.5 text-[#3B8CFF]" />}
            label="Full Cost Sheet & PDF"
            onClick={() => {
              setOpen(false);
              onOpenCostSheetModal(unit);
            }}
          />
          <MenuItem
            icon={<FileText className="w-3.5 h-3.5 text-slate-400" />}
            label="Unit Details Drawer"
            onClick={() => {
              setOpen(false);
              onViewDetail(unit);
            }}
          />
          <div className="my-1 border-t border-slate-100" />
          <MenuItem
            icon={<Clock className="w-3.5 h-3.5 text-amber-500" />}
            label="Hold Unit (48h)"
            onClick={() => {
              setOpen(false);
              onHold(unit);
            }}
          />
          <MenuItem
            icon={<FileCheck className="w-3.5 h-3.5 text-[#2570E8]" />}
            label="Mark as Booked"
            onClick={() => {
              setOpen(false);
              onStatusChange(unit, "BOOKED");
            }}
          />
          <MenuItem
            icon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
            label="Mark as Sold"
            onClick={() => {
              setOpen(false);
              onStatusChange(unit, "SOLD");
            }}
          />
          <MenuItem
            icon={<RefreshCw className="w-3.5 h-3.5 text-slate-500" />}
            label="Release → Available"
            onClick={() => {
              setOpen(false);
              onRelease(unit);
            }}
          />
          {userRole === "ADMIN" && (
            <>
              <div className="my-1 border-t border-slate-100" />
              <MenuItem
                icon={<EyeOff className="w-3.5 h-3.5 text-rose-500" />}
                label="Cancel / Block Unit"
                danger
                onClick={() => {
                  setOpen(false);
                  onStatusChange(unit, "BLOCKED");
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon,
  label,
  danger,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium transition text-left cursor-pointer ${danger ? "text-rose-600 hover:bg-rose-50" : "text-slate-700 hover:bg-slate-50"
        }`}
    >
      {icon} {label}
    </button>
  );
}

/* ─── Individual Unit Card (Synced with Axio Area Statement & Customer Module) ─── */
function UnitCard({
  unit,
  userRole,
  onViewDetail,
  onOpenCostSheetModal,
  onHold,
  onRelease,
  onStatusChange,
}: {
  unit: MergedInventoryUnit;
  userRole: string;
  onViewDetail: (u: MergedInventoryUnit) => void;
  onOpenCostSheetModal: (u: MergedInventoryUnit) => void;
  onHold: (u: MergedInventoryUnit) => void;
  onRelease: (u: MergedInventoryUnit) => void;
  onStatusChange: (u: MergedInventoryUnit, s: SyncedUnitStatus) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const style = CARD_STYLES[unit.status] || CARD_STYLES.AVAILABLE;
  const assignee = unit.customerName || (unit.status === "HELD" ? unit.heldByName : undefined);

  return (
    <div
      className={`relative rounded-xl bg-white border cursor-pointer select-none transition-all duration-150 overflow-visible flex flex-col justify-between p-2.5 text-slate-900 shadow-2xs ${menuOpen
          ? "z-[100] shadow-2xl"
          : "z-0 hover:z-20 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]"
        }`}
      style={{ borderColor: style.border, minHeight: 104 }}
      onClick={() => onViewDetail(unit)}
    >
      {/* Top row: Unit No + Context Menu */}
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0">
          <span className="text-xs font-bold text-slate-900 leading-tight block truncate">
            {unit.unitNumber}
          </span>
          <span className="text-[10px] text-slate-500 block truncate">{unit.series}</span>
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <UnitContextMenu
            unit={unit}
            userRole={userRole}
            onViewDetail={onViewDetail}
            onOpenCostSheetModal={onOpenCostSheetModal}
            onHold={onHold}
            onRelease={onRelease}
            onStatusChange={onStatusChange}
            open={menuOpen}
            setOpen={setMenuOpen}
          />
        </div>
      </div>

      {/* Badges: Category + Non-Available Status Pill */}
      <div className="flex items-center gap-1 flex-wrap mt-1.5">
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md leading-tight bg-[#F0F6FF] text-[#2570E8] border border-blue-200/80">
          {unit.category}
        </span>
        {unit.status !== "AVAILABLE" && (
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-md leading-tight"
            style={{ backgroundColor: style.pillBg, color: style.pillText }}
          >
            {style.label}
          </span>
        )}
      </div>

      {/* Synced Customer Name (if booked/sold/held) */}
      {assignee && (
        <div className="mt-1 text-[10px] font-semibold text-slate-700 truncate" title={assignee}>
          {assignee}
        </div>
      )}

      {/* Bottom: Real SBUA & Synced Agreement Price */}
      <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-1 text-[10px] tabular-nums">
        <span className="text-slate-500 truncate">{Math.round(unit.sbuaSqft)} ft²</span>
        <span className="font-bold text-[#2570E8] whitespace-nowrap">
          {formatCompactLakhs(unit.costSheet.agreementValue)}
        </span>
      </div>
    </div>
  );
}

/* ─── Hold Modal ─── */
function HoldModal({
  unit,
  leads,
  onClose,
  onSubmit,
  isPending,
}: {
  unit: MergedInventoryUnit;
  leads: any[];
  onClose: () => void;
  onSubmit: (leadId: string, leadName: string, leadPhone: string, hours: number) => void;
  isPending: boolean;
}) {
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [holdHours, setHoldHours] = useState(48);

  const selectedLead = leads.find((l) => l.id === selectedLeadId);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 font-heading">
            Hold Unit {unit.unitNumber} ({unit.unitName})
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-500">
          Agreement Value: <strong>{formatCurrency(unit.costSheet.agreementValue)}</strong> · Grand Total:{" "}
          <strong>{formatCurrency(unit.costSheet.grandTotal)}</strong>
        </p>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
            Link Prospect Customer / Lead
          </label>
          <select
            value={selectedLeadId}
            onChange={(e) => setSelectedLeadId(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none"
          >
            <option value="">Select an active lead...</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.phone})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
            Hold Duration
          </label>
          <select
            value={holdHours}
            onChange={(e) => setHoldHours(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none"
          >
            <option value={24}>24 Hours</option>
            <option value={48}>48 Hours (Standard)</option>
            <option value={72}>72 Hours</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-3 py-2 text-xs text-slate-500 hover:text-slate-800 font-semibold cursor-pointer">
            Cancel
          </button>
          <button
            onClick={() =>
              onSubmit(
                selectedLeadId,
                selectedLead?.name || "Sales Agent Hold",
                selectedLead?.phone || "",
                holdHours
              )
            }
            disabled={isPending}
            className="px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white rounded-xl shadow flex items-center gap-1.5 transition cursor-pointer"
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Confirm Hold
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN INVENTORY COMMAND CENTER
═══════════════════════════════════════════ */
export function InventoryGrid({ projects, initialUnits, userRole, leads }: Props) {
  const [viewMode, setViewMode] = useState<"MATRIX" | "CARDS">("MATRIX");
  const [floorOrder, setFloorOrder] = useState<"ASC" | "DESC">("ASC");
  const [selectedFloor, setSelectedFloor] = useState<number | "ALL">("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | "1BHK" | "STUDIO">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("unitNumber");

  const [syncMap, setSyncMap] = useState<Record<string, InventoryUnitSyncRecord>>({});
  const [drawerUnitNumber, setDrawerUnitNumber] = useState<string | null>(null);
  const [costSheetUnit, setCostSheetUnit] = useState<MergedInventoryUnit | null>(null);
  const [holdUnit, setHoldUnit] = useState<MergedInventoryUnit | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3200);
  };

  // Subscribe to real-time updates from Customer Module (Unit & Cost Sheet) + Deal Module
  useEffect(() => {
    const refresh = () => setSyncMap(readInventorySyncMap());
    refresh();
    return subscribeInventorySync(refresh);
  }, []);

  // Build complete 17-Floor UrbanGaon AXIO inventory (371 units) merged with DB records & live sync
  const allUnits: MergedInventoryUnit[] = useMemo(() => {
    const dbUnitByNo = new Map<string, any>();
    (initialUnits || []).forEach((u) => {
      const normalized = normalizeAxioUnitNumber(u.unitNumber);
      if (normalized) dbUnitByNo.set(normalized, u);
    });

    const projectName = projects?.[0]?.name || "UrbanGaon AXIO";
    const merged: MergedInventoryUnit[] = [];

    for (const floor of AXIO_FLOORS) {
      const floorSpecs = getAxioUnitsForFloor(floor);
      for (const spec of floorSpecs) {
        const dbMatch = dbUnitByNo.get(spec.unitNumber);
        const liveSync = syncMap[spec.unitNumber];
        const costSheet = calculateAxioCostSheet(spec);

        let status: SyncedUnitStatus = "AVAILABLE";
        if (liveSync?.status) {
          status = liveSync.status;
        } else if (dbMatch?.status) {
          const raw = String(dbMatch.status).toUpperCase();
          if (raw === "BOOKED" || raw === "SOLD" || raw === "HELD" || raw === "BLOCKED") {
            status = raw;
          }
        }

        merged.push({
          id: dbMatch?.id || `axio-${spec.unitNumber}`,
          dbId: dbMatch?.id,
          unitNumber: spec.unitNumber,
          unitName: spec.unitName,
          series: spec.series,
          floor: spec.floor,
          category: spec.category,
          unitType: spec.unitType,
          description: spec.description,
          carpetSqft: spec.carpetSqft,
          buaSqft: spec.buaSqft,
          sbuaSqft: spec.sbuaSqft,
          balconySqft: spec.balconySqft,
          isCornerPlc: spec.isCornerPlc,
          status,
          costSheet,
          customerId: liveSync?.customerId || dbMatch?.booking?.leadId,
          customerName: liveSync?.customerName || dbMatch?.booking?.lead?.name,
          customerPhone: liveSync?.customerPhone || dbMatch?.booking?.lead?.phone,
          bookingId: liveSync?.bookingId || dbMatch?.booking?.id,
          bookingNumber: liveSync?.bookingNumber || dbMatch?.booking?.bookingNumber,
          heldByName: liveSync?.heldByName || dbMatch?.heldBy?.name,
          heldUntil: liveSync?.heldUntil || dbMatch?.heldUntil,
          projectName,
        });
      }
    }

    return merged;
  }, [initialUnits, projects, syncMap]);

  const drawerUnit = useMemo(
    () => (drawerUnitNumber ? allUnits.find((u) => u.unitNumber === drawerUnitNumber) || null : null),
    [allUnits, drawerUnitNumber]
  );

  // Helper: does unit match active non-floor filters (status, category, search)?
  const matchesActiveFilters = useCallback(
    (u: MergedInventoryUnit) => {
      if (selectedStatus !== "ALL" && u.status !== selectedStatus) return false;
      if (selectedCategory === "1BHK" && u.category !== "1BHK") return false;
      if (selectedCategory === "STUDIO" && u.category !== "STUDIO") return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          u.unitNumber.toLowerCase().includes(q) ||
          u.unitName.toLowerCase().includes(q) ||
          u.unitType.toLowerCase().includes(q) ||
          (u.customerName || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    },
    [selectedStatus, selectedCategory, searchQuery]
  );

  const hasActiveFilter =
    selectedStatus !== "ALL" || selectedCategory !== "ALL" || searchQuery.trim().length > 0;

  // Filtered + sorted units (for Card Grid & count indicator)
  const filteredUnits = useMemo(() => {
    return allUnits
      .filter((u) => {
        if (selectedFloor !== "ALL" && u.floor !== selectedFloor) return false;
        return matchesActiveFilters(u);
      })
      .sort((a, b) => {
        if (sortBy === "price_asc") return a.costSheet.agreementValue - b.costSheet.agreementValue;
        if (sortBy === "price_desc") return b.costSheet.agreementValue - a.costSheet.agreementValue;
        if (sortBy === "area") return b.sbuaSqft - a.sbuaSqft;
        return a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true });
      });
  }, [allUnits, selectedFloor, matchesActiveFilters, sortBy]);

  // Floor-grouped rows for Single-Page All-Floor Matrix (Floors 1–19 on one screen)
  const matrixFloorRows = useMemo(() => {
    const byFloor = new Map<number, MergedInventoryUnit[]>();
    allUnits.forEach((u) => {
      const list = byFloor.get(u.floor) || [];
      list.push(u);
      byFloor.set(u.floor, list);
    });

    const floors = selectedFloor === "ALL" ? [...AXIO_FLOORS] : [selectedFloor];
    if (floorOrder === "DESC") floors.reverse();

    return floors.map((floor) => {
      const units = (byFloor.get(floor) || []).sort((a, b) =>
        a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true })
      );
      const bookedCount = units.filter((u) => u.status === "BOOKED" || u.status === "SOLD").length;
      const holdCount = units.filter((u) => u.status === "HELD").length;
      const availableCount = units.filter((u) => u.status === "AVAILABLE").length;
      return { floor, units, bookedCount, holdCount, availableCount };
    });
  }, [allUnits, selectedFloor, floorOrder]);

  // Live Tower-wide KPI stats
  const stats = useMemo(
    () => ({
      AVAILABLE: allUnits.filter((u) => u.status === "AVAILABLE").length,
      HELD: allUnits.filter((u) => u.status === "HELD").length,
      BOOKED: allUnits.filter((u) => u.status === "BOOKED").length,
      SOLD: allUnits.filter((u) => u.status === "SOLD").length,
      CANCELLED: allUnits.filter((u) => u.status === "BLOCKED").length,
    }),
    [allUnits]
  );

  const handleRelease = useCallback((unit: MergedInventoryUnit) => {
    writeInventoryUnitSync({
      unitNumber: unit.unitNumber,
      status: "AVAILABLE",
    });
    showToast(`Unit ${unit.unitNumber} released → AVAILABLE`);
    if (unit.dbId) {
      startTransition(async () => {
        await releaseUnitAction(unit.dbId!);
      });
    }
  }, []);

  const handleStatusChange = useCallback((unit: MergedInventoryUnit, newStatus: SyncedUnitStatus) => {
    writeInventoryUnitSync({
      unitNumber: unit.unitNumber,
      status: newStatus,
      customerId: newStatus === "AVAILABLE" ? undefined : unit.customerId,
      customerName: newStatus === "AVAILABLE" ? undefined : unit.customerName,
      customerPhone: newStatus === "AVAILABLE" ? undefined : unit.customerPhone,
      bookingId: newStatus === "AVAILABLE" ? undefined : unit.bookingId,
      bookingNumber: newStatus === "AVAILABLE" ? undefined : unit.bookingNumber,
      agreementValue: unit.costSheet.agreementValue,
      grandTotal: unit.costSheet.grandTotal,
    });
    showToast(`Unit ${unit.unitNumber} updated → ${CARD_STYLES[newStatus].label}`);
    if (unit.dbId) {
      startTransition(async () => {
        await updateUnitStatusAction(unit.dbId!, newStatus);
      });
    }
  }, []);

  const handleHoldSubmit = useCallback(
    (leadId: string, leadName: string, leadPhone: string, hours: number) => {
      if (!holdUnit) return;
      const heldUntil = new Date(Date.now() + hours * 3600 * 1000).toISOString();
      writeInventoryUnitSync({
        unitNumber: holdUnit.unitNumber,
        status: "HELD",
        customerId: leadId || undefined,
        customerName: leadName,
        customerPhone: leadPhone || undefined,
        heldByName: leadName,
        heldUntil,
        agreementValue: holdUnit.costSheet.agreementValue,
        grandTotal: holdUnit.costSheet.grandTotal,
      });
      showToast(`Unit ${holdUnit.unitNumber} placed on ${hours}h Hold for ${leadName}`);
      const dbId = holdUnit.dbId;
      setHoldUnit(null);
      if (dbId) {
        startTransition(async () => {
          await holdUnitAction(dbId, leadId || undefined, hours);
        });
      }
    },
    [holdUnit]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-3.5 sm:p-5 lg:p-6 space-y-5">
      {toastMsg && (
        <div className="fixed top-5 right-5 z-[120] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2 animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-[#3B8CFF] flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 leading-tight tracking-tight font-heading">
            UrbanGaon AXIO — Live Inventory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {allUnits.length} units across {AXIO_FLOORS.length} floors · Synced in real time with Customer Cost Sheet &amp; Deal stages
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View Mode Toggle: Single-Page All-Floor Sheet vs Card Grid */}
          <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setViewMode("MATRIX");
                setSelectedFloor("ALL");
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === "MATRIX"
                  ? "bg-[#3B8CFF] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>All-Floor Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("CARDS")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === "CARDS"
                  ? "bg-[#3B8CFF] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Card Grid</span>
            </button>
          </div>

          {userRole === "ADMIN" && (
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="p-2 bg-white border border-slate-200 rounded-xl text-slate-500 hover:bg-slate-50 transition shadow-2xs cursor-pointer"
              title="Bulk Import CSV"
            >
              <Upload className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => {
              setSyncMap(readInventorySyncMap());
              showToast("Inventory synced with Customer & Deal records");
            }}
            className="p-2 bg-white border border-slate-200 rounded-xl text-slate-500 hover:bg-slate-50 transition shadow-2xs cursor-pointer"
            title="Sync Now"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#3B8CFF] hover:bg-[#2570E8] text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Inventory
          </button>
        </div>
      </div>

      {/* ── Status Summary Cards (Live Tower-Wide Counts) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5 tabular-nums">
        {[
          { label: "Available", count: stats.AVAILABLE, status: "AVAILABLE", numColor: "#2570E8", bg: "#F0F6FF", border: "#BFDBFE" },
          { label: "Hold", count: stats.HELD, status: "HELD", numColor: "#d97706", bg: "#fffbeb", border: "#fde68a" },
          { label: "Booked", count: stats.BOOKED, status: "BOOKED", numColor: "#1e40af", bg: "#eff6ff", border: "#93c5fd" },
          { label: "Sold", count: stats.SOLD, status: "SOLD", numColor: "#059669", bg: "#ecfdf5", border: "#a7f3d0" },
          { label: "Cancelled", count: stats.CANCELLED, status: "BLOCKED", numColor: "#e11d48", bg: "#fff1f2", border: "#fecdd3" },
        ].map(({ label, count, status, numColor, bg, border }) => (
          <button
            key={status}
            onClick={() => setSelectedStatus(selectedStatus === status ? "ALL" : status)}
            className="rounded-2xl p-3.5 sm:p-4 text-left transition-all border cursor-pointer"
            style={{
              backgroundColor: bg,
              borderColor: selectedStatus === status ? numColor : border,
              boxShadow: selectedStatus === status ? `0 0 0 2px ${border}` : "none",
            }}
          >
            <span className="text-2xl sm:text-3xl font-bold leading-none block tracking-tight font-heading" style={{ color: numColor }}>
              {count}
            </span>
            <span className="block text-xs font-semibold text-slate-500 mt-1.5">{label}</span>
          </button>
        ))}
      </div>

      {/* ── Floor Selector Bar (Floors 1 – 19, synced with Area Statement) ── */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#3B8CFF]" />
            <span>Select Floor (1 – {AXIO_FLOORS.length})</span>
          </span>
          <span className="text-[11px] font-semibold text-slate-400">
            Showing {filteredUnits.length} unit{filteredUnits.length === 1 ? "" : "s"}
            {selectedFloor === "ALL" ? ` across all ${AXIO_FLOORS.length} floors` : ` on Floor ${selectedFloor}`}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedFloor("ALL")}
            className={`px-3 h-8 rounded-lg text-xs font-bold border transition cursor-pointer ${selectedFloor === "ALL"
                ? "bg-[#3B8CFF] text-white border-[#3B8CFF] shadow-xs"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-[#F0F6FF] hover:text-[#2570E8]"
              }`}
          >
            All ({allUnits.length})
          </button>
          {AXIO_FLOORS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSelectedFloor(f)}
              className={`min-w-[34px] h-8 rounded-lg text-xs font-bold border transition cursor-pointer ${selectedFloor === f
                  ? "bg-[#3B8CFF] text-white border-[#3B8CFF] shadow-xs"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-[#F0F6FF] hover:text-[#2570E8]"
                }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* ── Search & Filter Bar ── */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs px-4 py-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search unit no, series (iolite/avalon/xena) or customer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-800 focus:outline-none"
          />
        </div>

        <SelectFilter
          value={selectedStatus}
          onChange={setSelectedStatus}
          options={[
            { value: "ALL", label: "All Status" },
            { value: "AVAILABLE", label: "Available" },
            { value: "HELD", label: "On Hold" },
            { value: "BOOKED", label: "Booked" },
            { value: "SOLD", label: "Sold" },
            { value: "BLOCKED", label: "Cancelled" },
          ]}
        />

        <SelectFilter
          value={selectedCategory}
          onChange={(v) => setSelectedCategory(v as any)}
          options={[
            { value: "ALL", label: "All Categories" },
            { value: "1BHK", label: "1BHK (Avalon / Iolite)" },
            { value: "STUDIO", label: "Studio (Xena)" },
          ]}
        />

        {viewMode === "MATRIX" ? (
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFloorOrder((prev) => (prev === "ASC" ? "DESC" : "ASC"))}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 hover:bg-[#F0F6FF] text-slate-700 hover:text-[#2570E8] border border-slate-200 transition cursor-pointer"
              title="Toggle floor display order"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{floorOrder === "ASC" ? "Floors 1 → 19" : "Floors 19 → 1"}</span>
            </button>
          </div>
        ) : (
          <div className="ml-auto">
            <SelectFilter
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: "unitNumber", label: "Sort: Unit No." },
                { value: "price_asc", label: "Price: Low → High" },
                { value: "price_desc", label: "Price: High → Low" },
                { value: "area", label: "SBUA: Largest" },
              ]}
            />
          </div>
        )}
      </div>

      {/* ── Main Inventory View: Single-Page All-Floor Matrix OR Card Grid ── */}
      {viewMode === "MATRIX" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {/* Matrix Header & Color Legend */}
          <div className="px-4 py-3 bg-[#1E40AF] text-white flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <Table2 className="w-4 h-4 text-blue-200 flex-shrink-0" />
              <div>
                <h2 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
                  UrbanGaon AXIO — All-Floor Stacking Sheet (Floors 1–{AXIO_FLOORS.length} · {allUnits.length} Units)
                </h2>
                <p className="text-[10px] text-blue-100">
                  Click any unit cell to open its live Cost Sheet, Customer Profile &amp; Status Controls
                </p>
              </div>
            </div>

            {/* Compact Spreadsheet Color Legend */}
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white text-slate-800 border border-slate-300">
                <span className="w-2 h-2 rounded-xs bg-white border border-slate-400" />
                Available ({stats.AVAILABLE})
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-600 text-white border border-red-700">
                <span className="w-2 h-2 rounded-xs bg-white" />
                Booked ({stats.BOOKED})
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-yellow-300 text-slate-900 border border-yellow-500">
                <span className="w-2 h-2 rounded-xs bg-amber-700" />
                Hold ({stats.HELD})
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-600 text-white border border-emerald-700">
                <span className="w-2 h-2 rounded-xs bg-white" />
                Sold ({stats.SOLD})
              </span>
              {stats.CANCELLED > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-200 text-slate-700 border border-slate-400">
                  Cancelled ({stats.CANCELLED})
                </span>
              )}
            </div>
          </div>

          {/* Single-Page Scrollable Matrix Table (All 19 Floors in one sheet) */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center tabular-nums min-w-[1160px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-[10px] font-bold text-slate-600 uppercase">
                  <th className="sticky left-0 z-20 bg-slate-100 border-r border-slate-300 px-2.5 py-2 text-left w-[96px] min-w-[96px]">
                    Floor
                  </th>
                  {Array.from({ length: 22 }, (_, i) => i + 1).map((slotNum) => {
                    const isStudioStart = slotNum === 13;
                    return (
                      <th
                        key={slotNum}
                        className={`px-1 py-2 border-r border-slate-200 min-w-[50px] ${
                          isStudioStart ? "border-l-2 border-l-[#3B8CFF]" : ""
                        }`}
                      >
                        <div className="text-[10px] font-bold text-slate-700">
                          {String(slotNum).padStart(2, "0")}
                        </div>
                        <div className="text-[8px] font-semibold text-slate-400 leading-tight">
                          {slotNum <= 12 ? "1BHK" : "STD"}
                        </div>
                      </th>
                    );
                  })}
                  <th className="px-2 py-2 bg-slate-100 border-l border-slate-300 text-right min-w-[74px]">
                    Avl / Tot
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-300">
                {matrixFloorRows.map(({ floor, units, bookedCount, holdCount, availableCount }) => {
                  const totalOnFloor = units.length;
                  return (
                    <tr key={floor} className="hover:bg-blue-50/20">
                      {/* Sticky Left Floor Label */}
                      <td className="sticky left-0 z-10 bg-slate-50 border-r border-slate-300 px-2.5 py-1.5 text-left">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-slate-900">
                            F-{String(floor).padStart(2, "0")}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {bookedCount > 0 && (
                              <span
                                className="px-1 py-0.2 rounded text-[9px] font-bold bg-red-600 text-white"
                                title={`${bookedCount} Booked/Sold on Floor ${floor}`}
                              >
                                {bookedCount}B
                              </span>
                            )}
                            {holdCount > 0 && (
                              <span
                                className="px-1 py-0.2 rounded text-[9px] font-bold bg-yellow-300 text-slate-900"
                                title={`${holdCount} On Hold on Floor ${floor}`}
                              >
                                {holdCount}H
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 22 Unit Cells (Floor 1 has 19 units + 3 empty trailing cells) */}
                      {Array.from({ length: 22 }, (_, idx) => {
                        const unit = units[idx];
                        const isStudioStart = idx === 12;

                        if (!unit) {
                          return (
                            <td
                              key={`empty-${floor}-${idx}`}
                              className={`bg-slate-100/70 border-r border-slate-200 p-0.5 ${
                                isStudioStart ? "border-l-2 border-l-[#3B8CFF]" : ""
                              }`}
                            >
                              <span className="text-[9px] text-slate-300">—</span>
                            </td>
                          );
                        }

                        const isMatch = matchesActiveFilters(unit);
                        const shortBuyer = unit.customerName
                          ? unit.customerName
                              .replace(/^(mr\.?|mrs\.?|ms\.?|m\/s\.?|dr\.?)\s+/i, "")
                              .trim()
                              .split(/\s+/)[0]
                          : "";

                        const cellStyle =
                          unit.status === "BOOKED"
                            ? "bg-red-600 text-white hover:bg-red-700"
                            : unit.status === "HELD"
                            ? "bg-yellow-300 text-slate-900 hover:bg-yellow-400"
                            : unit.status === "SOLD"
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : unit.status === "BLOCKED"
                            ? "bg-slate-200 text-slate-600 hover:bg-slate-300"
                            : "bg-white text-slate-800 hover:bg-[#F0F6FF] hover:text-[#2570E8]";

                        const tooltipText = [
                          `Unit ${unit.unitNumber} (${unit.unitName} · ${unit.category})`,
                          `Floor ${unit.floor} · SBUA ${unit.sbuaSqft} sq.ft.`,
                          `Agreement Value: ${formatCurrency(unit.costSheet.agreementValue)}`,
                          `Status: ${CARD_STYLES[unit.status].label}${
                            unit.customerName ? ` — ${unit.customerName}` : ""
                          }`,
                        ].join(" | ");

                        return (
                          <td
                            key={unit.unitNumber}
                            className={`p-0 border-r border-slate-200 ${
                              isStudioStart ? "border-l-2 border-l-[#3B8CFF]" : ""
                            }`}
                          >
                            <button
                              type="button"
                              title={tooltipText}
                              onClick={() => setDrawerUnitNumber(unit.unitNumber)}
                              className={`w-full h-full px-1 py-1.5 flex flex-col items-center justify-center transition cursor-pointer ${cellStyle} ${
                                hasActiveFilter && !isMatch ? "opacity-20" : "opacity-100"
                              }`}
                            >
                              <span className="text-[11px] font-extrabold leading-none tracking-tight">
                                {unit.unitNumber}
                              </span>
                              <span
                                className={`text-[8px] font-semibold leading-tight mt-0.5 truncate max-w-[48px] ${
                                  unit.status === "BOOKED" || unit.status === "SOLD"
                                    ? "text-white/90"
                                    : unit.status === "HELD"
                                    ? "text-slate-800"
                                    : "text-slate-400"
                                }`}
                              >
                                {shortBuyer || (unit.category === "1BHK" ? "1BHK" : "STD")}
                              </span>
                            </button>
                          </td>
                        );
                      })}

                      {/* Right Floor Summary */}
                      <td className="px-2 py-1.5 bg-slate-50 border-l border-slate-300 text-right text-[10px] font-bold text-slate-700 whitespace-nowrap">
                        <span className="text-[#2570E8]">{availableCount}</span>
                        <span className="text-slate-400">/{totalOnFloor}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : filteredUnits.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-14 text-center">
          <p className="text-slate-400 text-sm font-medium">No units match the current filters.</p>
          <button
            onClick={() => {
              setSelectedFloor("ALL");
              setSelectedStatus("ALL");
              setSelectedCategory("ALL");
              setSearchQuery("");
            }}
            className="mt-3 text-xs text-[#3B8CFF] font-bold hover:underline cursor-pointer"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div
          className="grid gap-2.5"
          style={{ gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))" }}
        >
          {filteredUnits.map((unit) => (
            <UnitCard
              key={unit.unitNumber}
              unit={unit}
              userRole={userRole}
              onViewDetail={(u) => setDrawerUnitNumber(u.unitNumber)}
              onOpenCostSheetModal={(u) => setCostSheetUnit(u)}
              onHold={setHoldUnit}
              onRelease={handleRelease}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      )}

      {/* ── Right Side Drawer (Axio Area Statement & Cost Sheet) ── */}
      {drawerUnit && (
        <UnitDrawer
          unit={drawerUnit}
          onClose={() => setDrawerUnitNumber(null)}
          userRole={userRole}
          onHold={(u) => {
            setDrawerUnitNumber(null);
            setHoldUnit(u);
          }}
          onRelease={handleRelease}
          onStatusChange={handleStatusChange}
          onOpenCostSheetModal={(u) => {
            setDrawerUnitNumber(null);
            setCostSheetUnit(u);
          }}
          isPending={isPending}
        />
      )}

      {/* ── Full Axio Cost Sheet & PDF Modal directly from Inventory ── */}
      {costSheetUnit && (
        <AxioCostSheetModal
          isOpen={true}
          onClose={() => setCostSheetUnit(null)}
          customerId={costSheetUnit.customerId}
          customerName={costSheetUnit.customerName || "Prospective Buyer"}
          customerPhone={costSheetUnit.customerPhone}
          initialUnitNumber={costSheetUnit.unitNumber}
          onApplyCostSheet={(breakdown) => {
            writeInventoryUnitSync({
              unitNumber: breakdown.unit.unitNumber,
              status: costSheetUnit.status === "SOLD" ? "SOLD" : "BOOKED",
              customerId: costSheetUnit.customerId,
              customerName: costSheetUnit.customerName || "Assigned Buyer",
              customerPhone: costSheetUnit.customerPhone,
              agreementValue: breakdown.agreementValue,
              grandTotal: breakdown.grandTotal,
            });
            showToast(
              `Unit ${breakdown.unit.unitNumber} synced (${formatCurrency(breakdown.agreementValue)})`
            );
          }}
        />
      )}

      {/* ── Hold Modal ── */}
      {holdUnit && (
        <HoldModal
          unit={holdUnit}
          leads={leads}
          onClose={() => setHoldUnit(null)}
          onSubmit={handleHoldSubmit}
          isPending={isPending}
        />
      )}

      {/* ── Bulk Import Modal ── */}
      <BulkImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        projects={projects}
      />

      {/* ── Add Inventory Modal ── */}
      <AddInventoryModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        projects={projects}
        selectedProjectId={projects?.[0]?.id || "ALL"}
      />
    </div>
  );
}

/* ── Reusable Select ── */
function SelectFilter({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none pl-3 pr-7 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-700 focus:outline-none cursor-pointer font-semibold"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
    </div>
  );
}
