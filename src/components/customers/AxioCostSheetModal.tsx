"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Building2,
  CheckCircle2,
  Layers,
  Printer,
  Calculator,
  ArrowRight,
  Tag,
  Gift,
  BookmarkCheck,
  AlertTriangle,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  AXIO_FLOORS,
  AxioCostSheetBreakdown,
  AxioReferralScheme,
  AxioUnitCategory,
  AxioUnitSpec,
  FLOOR_BAND_REFERENCE,
  REFERRAL_CODE_PRESETS,
  calculateAxioCostSheet,
  getAxioUnitByNumber,
  getAxioUnitsForFloor,
} from "@/lib/axio-area-statement";
import { URBANGAON_AXIO_CLP_STAGES } from "@/lib/axio-clp-plan";
import {
  InventoryUnitSyncRecord,
  normalizeAxioUnitNumber,
  readInventorySyncMap,
  subscribeInventorySync,
  writeInventoryUnitSync,
} from "@/lib/inventory-sync";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  initialUnitNumber?: string;
  initialReferral?: AxioReferralScheme | null;
  onApplyCostSheet: (breakdown: AxioCostSheetBreakdown) => void;
}

export function AxioCostSheetModal({
  isOpen,
  onClose,
  customerId,
  customerName,
  customerPhone,
  initialUnitNumber = "0101",
  initialReferral = null,
  onApplyCostSheet,
}: Props) {
  const initialUnit = useMemo(
    () => getAxioUnitByNumber(initialUnitNumber) || getAxioUnitsForFloor(1)[0],
    [initialUnitNumber]
  );

  const [selectedFloor, setSelectedFloor] = useState<number>(initialUnit.floor);
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | AxioUnitCategory | "BOOKED">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "AVAILABLE" | "BOOKED_CURRENT" | "BOOKED_OTHER" | "HELD">("ALL");
  const [selectedUnit, setSelectedUnit] = useState<AxioUnitSpec>(initialUnit);
  const [showFloorBands, setShowFloorBands] = useState(false);
  const [mobileTab, setMobileTab] = useState<"selector" | "costsheet">("selector");
  const [inventorySyncMap, setInventorySyncMap] = useState<Record<string, InventoryUnitSyncRecord>>({});
  const [otherBuyerNameInput, setOtherBuyerNameInput] = useState<string>("");

  const customerShortName = useMemo(() => {
    const cleaned = (customerName || "")
      .replace(/^(mr\.?|mrs\.?|ms\.?|m\/s\.?|dr\.?)\s+/i, "")
      .trim();
    const first = cleaned.split(/\s+/)[0] || customerName || "Customer";
    return first.charAt(0).toUpperCase() + first.slice(1);
  }, [customerName]);

  useEffect(() => {
    if (!isOpen) return;
    const refresh = () => setInventorySyncMap(readInventorySyncMap());
    refresh();
    return subscribeInventorySync(refresh);
  }, [isOpen]);

  const isOwnedByCurrentCustomer = (rec?: InventoryUnitSyncRecord): boolean => {
    if (!rec) return false;
    if (customerId && rec.customerId && rec.customerId === customerId) return true;
    if (
      rec.customerName &&
      customerName &&
      rec.customerName.trim().toLowerCase() === customerName.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  };

  type UnitBookingVisualState = "AVAILABLE" | "BOOKED_CURRENT" | "BOOKED_OTHER" | "HELD";

  const getUnitBookingState = (
    unitNumber: string
  ): { state: UnitBookingVisualState; record?: InventoryUnitSyncRecord } => {
    const rec = inventorySyncMap[unitNumber];
    if (!rec || rec.status === "AVAILABLE" || rec.status === "BLOCKED") {
      return { state: "AVAILABLE", record: rec };
    }
    if (rec.status === "HELD") {
      return { state: "HELD", record: rec };
    }
    if (rec.status === "BOOKED" || rec.status === "SOLD") {
      return {
        state: isOwnedByCurrentCustomer(rec) ? "BOOKED_CURRENT" : "BOOKED_OTHER",
        record: rec,
      };
    }
    return { state: "AVAILABLE", record: rec };
  };

  // Customer Referral Scheme state
  const [appliedReferral, setAppliedReferral] = useState<AxioReferralScheme | null>(initialReferral);
  const [isReferralOpen, setIsReferralOpen] = useState<boolean>(false);
  const [refCodeInput, setRefCodeInput] = useState<string>(initialReferral?.code || "");
  const [refFlatInput, setRefFlatInput] = useState<string>(initialReferral?.referrerFlatNo || "");
  const [refDiscountType, setRefDiscountType] = useState<"FLAT" | "PERCENT">(
    initialReferral?.discountType || "PERCENT"
  );
  const [refDiscountValue, setRefDiscountValue] = useState<string>(
    initialReferral?.discountValue ? String(initialReferral.discountValue) : "1"
  );
  const [refError, setRefError] = useState<string>("");

  const allFloorUnits = useMemo(() => getAxioUnitsForFloor(selectedFloor), [selectedFloor]);

  const floorBookedCount = useMemo(
    () =>
      allFloorUnits.filter((u) => {
        const st = inventorySyncMap[u.unitNumber]?.status;
        return st === "BOOKED" || st === "SOLD";
      }).length,
    [allFloorUnits, inventorySyncMap]
  );

  const bookedFloorsSummary = useMemo(() => {
    const map: Record<number, { current: number; other: number }> = {};
    Object.values(inventorySyncMap).forEach((rec) => {
      if (rec.status !== "BOOKED" && rec.status !== "SOLD") return;
      const spec = getAxioUnitByNumber(rec.unitNumber);
      if (!spec) return;
      if (!map[spec.floor]) map[spec.floor] = { current: 0, other: 0 };
      if (isOwnedByCurrentCustomer(rec)) map[spec.floor].current += 1;
      else map[spec.floor].other += 1;
    });
    return map;
  }, [inventorySyncMap, customerId, customerName]);

  const floorUnits = useMemo(() => {
    let list = allFloorUnits;
    if (categoryFilter === "BOOKED") {
      list = list.filter((u) => {
        const st = inventorySyncMap[u.unitNumber]?.status;
        return st === "BOOKED" || st === "SOLD";
      });
    } else if (categoryFilter !== "ALL") {
      list = list.filter((u) => u.category === categoryFilter);
    }

    if (statusFilter !== "ALL") {
      list = list.filter((u) => getUnitBookingState(u.unitNumber).state === statusFilter);
    }
    return list;
  }, [allFloorUnits, categoryFilter, statusFilter, inventorySyncMap, customerId, customerName]);

  const breakdown = useMemo(
    () => calculateAxioCostSheet(selectedUnit, appliedReferral),
    [selectedUnit, appliedReferral]
  );

  const selectedBookingInfo = useMemo(
    () => getUnitBookingState(selectedUnit.unitNumber),
    [selectedUnit.unitNumber, inventorySyncMap, customerId, customerName]
  );

  useEffect(() => {
    if (selectedBookingInfo.state === "BOOKED_OTHER") {
      setOtherBuyerNameInput(selectedBookingInfo.record?.customerName || "");
    } else {
      setOtherBuyerNameInput("");
    }
  }, [selectedUnit.unitNumber, selectedBookingInfo.state, selectedBookingInfo.record?.customerName]);

  const handleSetUnitStatus = (
    targetState: UnitBookingVisualState,
    customOtherBuyerName?: string
  ) => {
    if (targetState === "AVAILABLE") {
      writeInventoryUnitSync({
        unitNumber: selectedUnit.unitNumber,
        status: "AVAILABLE",
      });
    } else if (targetState === "BOOKED_CURRENT") {
      writeInventoryUnitSync({
        unitNumber: selectedUnit.unitNumber,
        status: "BOOKED",
        customerId,
        customerName,
        customerPhone,
        agreementValue: breakdown.agreementValue,
        grandTotal: breakdown.grandTotal,
      });
    } else if (targetState === "BOOKED_OTHER") {
      const buyerName =
        (customOtherBuyerName ?? otherBuyerNameInput).trim() ||
        (selectedBookingInfo.state === "BOOKED_OTHER" && selectedBookingInfo.record?.customerName) ||
        "Other Customer";
      writeInventoryUnitSync({
        unitNumber: selectedUnit.unitNumber,
        status: "BOOKED",
        customerId: `other:${selectedUnit.unitNumber}`,
        customerName: buyerName,
        agreementValue: breakdown.agreementValue,
        grandTotal: breakdown.grandTotal,
      });
    } else if (targetState === "HELD") {
      writeInventoryUnitSync({
        unitNumber: selectedUnit.unitNumber,
        status: "HELD",
        customerId,
        customerName,
        customerPhone,
        heldByName: customerName,
        agreementValue: breakdown.agreementValue,
        grandTotal: breakdown.grandTotal,
      });
    }
    setInventorySyncMap(readInventorySyncMap());
  };

  // Live lookup of referrer flat details from Area Statement + Inventory Sync
  const referrerFlatLookup = useMemo(() => {
    const cleanNo = normalizeAxioUnitNumber(refFlatInput);
    if (!cleanNo) return null;
    const unitMatch = getAxioUnitByNumber(cleanNo);
    const invMap = typeof window !== "undefined" ? readInventorySyncMap() : {};
    const syncMatch = invMap[cleanNo];
    return {
      unitNumber: cleanNo,
      unitMatch,
      customerName: syncMatch?.customerName,
    };
  }, [refFlatInput]);

  const handleSelectReferralPreset = (preset: (typeof REFERRAL_CODE_PRESETS)[number]) => {
    setRefCodeInput(preset.code);
    setRefDiscountType(preset.discountType);
    setRefDiscountValue(String(preset.discountValue));
    setRefError("");
  };

  const handleApplyReferral = () => {
    setRefError("");
    const code = refCodeInput.trim().toUpperCase();
    const rawFlat = refFlatInput.trim();
    const cleanFlat = normalizeAxioUnitNumber(rawFlat) || rawFlat.toUpperCase();
    const parsedVal = Number(refDiscountValue);

    if (!code) {
      setRefError("Please enter or select a Referral Code.");
      return;
    }
    if (!rawFlat) {
      setRefError("Please enter the Referrer's Flat No. (e.g. 0102).");
      return;
    }
    if (cleanFlat === selectedUnit.unitNumber) {
      setRefError(`Referrer Flat No. (${cleanFlat}) cannot be the same as the unit being booked.`);
      return;
    }
    if (!parsedVal || parsedVal <= 0) {
      setRefError("Please enter a valid referral discount value greater than 0.");
      return;
    }
    if (refDiscountType === "PERCENT" && parsedVal > 20) {
      setRefError("Percentage referral discount cannot exceed 20%.");
      return;
    }

    setAppliedReferral({
      code,
      referrerFlatNo: cleanFlat,
      referrerName: referrerFlatLookup?.customerName,
      discountType: refDiscountType,
      discountValue: parsedVal,
    });
    setIsReferralOpen(false);
  };

  const handleRemoveReferral = () => {
    setAppliedReferral(null);
    setRefError("");
  };

  if (!isOpen) return null;

  const handleFloorChange = (floor: number) => {
    setSelectedFloor(floor);
    const units = getAxioUnitsForFloor(floor);
    const sameSlot = units.find((u) => u.unitNumber.slice(2) === selectedUnit.unitNumber.slice(2));
    setSelectedUnit(sameSlot || units[0]);
  };

  const openPrintPdfTab = () => {
    const win = window.open("", "_blank");
    if (!win) return;

    const now = new Date();
    const generatedDate = now.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const plus45Date = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const stampDuty7Percent = Math.round(breakdown.agreementValue * 0.07);
    const tds1Percent = Math.round(breakdown.agreementValue * 0.01);
    const origin = window.location.origin;
    const urbangaonLogoUrl = `${origin}/logos/urbangaon-logo.jpg?v=2`;
    const axioLogoUrl = `${origin}/logos/axio-logo.jpg?v=2`;

    const addRowsHtml = breakdown.additionalCosts
      .map(
        (r) => `
      <tr>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;"><strong>${r.label}</strong><br/><span style="font-size:11px;color:#64748b;">${r.rateNote}</span></td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;">${formatCurrency(r.basicCost)}</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;">${formatCurrency(r.sgst)}</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;">${formatCurrency(r.cgst)}</td>
        <td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${formatCurrency(r.totalCost)}</td>
      </tr>`
      )
      .join("");

    const clpRowsHtml = URBANGAON_AXIO_CLP_STAGES.map((st) => {
      const amt = Math.round((breakdown.agreementValue * st.percentage) / 100);
      const dateHint =
        st.srNo === 1
          ? ` (${generatedDate})`
          : st.srNo === 2
          ? ` (Due by ${plus45Date})`
          : "";
      return `
      <tr>
        <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:center;color:#64748b;font-weight:600;">${st.srNo}</td>
        <td style="padding:7px 10px;border:1px solid #e2e8f0;font-weight:600;color:#0f172a;">
          ${st.stage}<span style="font-size:11px;color:#475569;font-weight:500;">${dateHint}</span>${st.extraNote ? `<br/><span style="font-size:11px;color:#047857;font-weight:700;">${st.extraNote}</span>` : ""}
        </td>
        <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;">${st.percentage}%</td>
        <td style="padding:7px 10px;border:1px solid #e2e8f0;text-align:right;font-weight:700;font-variant-numeric:tabular-nums;">${formatCurrency(amt)}${st.extraNote ? `<br/><span style="font-size:10px;color:#64748b;font-weight:600;">+ Extra + Stamp + GST</span>` : ""}</td>
      </tr>`;
    }).join("");

    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
          <title>UrbanGaon_AXIO_Cost_Sheet_Unit_${breakdown.unit.unitNumber}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
              margin: 0;
              background: #f1f5f9;
              color: #0f172a;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .toolbar {
              position: sticky;
              top: 0;
              z-index: 20;
              background: #2570E8;
              color: #ffffff;
              padding: 12px 24px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 12px;
              box-shadow: 0 4px 12px rgba(37, 112, 232, 0.2);
            }
            .toolbar-title { font-size: 14px; font-weight: 700; }
            .toolbar-sub { font-size: 11px; color: #dbeafe; margin-top: 2px; }
            .toolbar-actions { display: flex; align-items: center; gap: 10px; }
            .btn {
              border: none;
              border-radius: 10px;
              padding: 9px 16px;
              font-size: 12px;
              font-weight: 700;
              cursor: pointer;
              display: inline-flex;
              align-items: center;
              gap: 6px;
            }
            .btn-print { background: #ffffff; color: #1e3a8a; }
            .btn-print:hover { background: #eff6ff; }
            .btn-pdf { background: #0f172a; color: #ffffff; }
            .btn-pdf:hover { background: #1e293b; }
            .sheet {
              max-width: 880px;
              margin: 24px auto 40px;
              background: #ffffff;
              border: 1px solid #dbeafe;
              border-radius: 16px;
              padding: 32px;
              box-shadow: 0 10px 25px rgba(37, 112, 232, 0.06);
            }
            .logo-strip {
              display: flex;
              justify-content: space-between;
              align-items: center;
              gap: 16px;
              padding-bottom: 14px;
              margin-bottom: 14px;
              border-bottom: 2px solid #3B8CFF;
            }
            .logo-ug {
              height: 46px;
              width: auto;
              object-fit: contain;
              display: block;
            }
            .logo-axio {
              height: 54px;
              width: auto;
              object-fit: contain;
              display: block;
              border-radius: 6px;
            }
            .header {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              padding-bottom: 12px;
              margin-bottom: 16px;
              border-bottom: 1px solid #e2e8f0;
            }
            .brand { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; color: #0f172a; }
            .brand span { color: #3B8CFF; }
            .meta { font-size: 12px; color: #475569; margin-top: 4px; }
            .grid4 {
              display: grid;
              grid-template-columns: repeat(4, 1fr);
              gap: 10px;
              margin: 14px 0 18px;
            }
            .kpi {
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 10px;
              padding: 10px;
              text-align: center;
            }
            .kpi.highlight { background: #eff6ff; border-color: #bfdbfe; }
            .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
            .kpi-val { font-size: 14px; font-weight: 700; margin-top: 3px; font-variant-numeric: tabular-nums; }
            h2 {
              font-size: 13px;
              text-transform: uppercase;
              letter-spacing: 0.04em;
              color: #1e40af;
              margin: 20px 0 8px;
            }
            table { width: 100%; border-collapse: collapse; font-size: 12px; page-break-inside: auto; }
            tr { page-break-inside: avoid; break-inside: avoid; }
            th {
              background: #f0f6ff;
              padding: 8px 10px;
              border: 1px solid #dbeafe;
              text-align: left;
              font-size: 11px;
              text-transform: uppercase;
              color: #1e40af;
              white-space: nowrap;
            }
            td.num { white-space: nowrap; }
            .terms-box {
              margin-top: 16px;
              padding: 14px 18px;
              border-radius: 10px;
              background: #f0f6ff;
              border: 1px solid #bfdbfe;
              font-size: 11px;
              color: #1e3a8a;
              line-height: 1.55;
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .terms-list {
              margin: 0;
              padding-left: 18px;
            }
            .terms-list li {
              margin-bottom: 4px;
            }
            .terms-list li:last-child {
              margin-bottom: 0;
            }
            .grand {
              margin-top: 16px;
              padding: 14px 18px;
              border-radius: 12px;
              background: #2570E8;
              color: #ffffff;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .grand-val { font-size: 20px; font-weight: 700; color: #ffffff; font-variant-numeric: tabular-nums; }
            .table-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
            .page-break { page-break-before: always; margin-top: 26px; }
            @media (max-width: 640px) {
              .toolbar { flex-direction: column; align-items: stretch; padding: 12px 14px; }
              .toolbar-actions { justify-content: stretch; }
              .toolbar-actions .btn { flex: 1; justify-content: center; }
              .sheet { margin: 10px; padding: 16px; border-radius: 12px; }
              .logo-strip { gap: 10px; }
              .logo-ug { height: 34px; }
              .logo-axio { height: 40px; }
              .header { flex-direction: column; gap: 8px; }
              .header > div:last-child { text-align: left !important; }
              .grid4 { grid-template-columns: repeat(2, 1fr); }
              .grand { flex-direction: column; align-items: flex-start; gap: 6px; }
              table { font-size: 11px; }
            }
            @media print {
              body { background: #ffffff; }
              .toolbar { display: none !important; }
              .sheet { margin: 0; border: none; border-radius: 0; box-shadow: none; padding: 0; max-width: 100%; }
            }
          </style>
        </head>
        <body>
          <div class="toolbar">
            <div>
              <div class="toolbar-title">UrbanGaon AXIO — Cost Sheet &amp; Payment Schedule (Unit ${breakdown.unit.unitNumber})</div>
              <div class="toolbar-sub">Synced with ${customerName} · Choose Print or Save as PDF</div>
            </div>
            <div class="toolbar-actions">
              <button class="btn btn-print" onclick="window.print()">🖨️ Print</button>
              <button class="btn btn-pdf" onclick="window.print()">⬇️ Download as PDF</button>
            </div>
          </div>

          <div class="sheet">
            <div class="logo-strip">
              <img src="${urbangaonLogoUrl}" alt="UrbanGaon — a perfect balance" class="logo-ug" />
              <img src="${axioLogoUrl}" alt="AXIO — An asset with the Class" class="logo-axio" />
            </div>

            <div class="header">
              <div>
                <div class="brand" style="font-size:18px;">Official Unit Cost Sheet &amp; Payment Schedule</div>
                <div class="meta">UrbanGaon <span>AXIO</span> · Managed Suites &amp; 1 BHK Luxe Residences</div>
              </div>
              <div style="text-align:right;font-size:12px;">
                <div><strong>Date:</strong> ${generatedDate}</div>
                <div><strong>Customer:</strong> ${customerName}</div>
                <div><strong>Unit:</strong> ${breakdown.unit.unitNumber} (${breakdown.unit.unitName}) · Floor ${breakdown.unit.floor}</div>
              </div>
            </div>

            <div style="font-size:12px;color:#334155;">
              <strong>Configuration:</strong> ${breakdown.unit.category} (${breakdown.unit.unitType}) · ${breakdown.unit.description} · <strong>${breakdown.floorBandLabel}</strong>${breakdown.unit.isCornerPlc ? " · <strong>Corner Flat (+2.5% PLC)</strong>" : ""}
            </div>

            <div class="grid4">
              <div class="kpi"><div class="kpi-label">Carpet Area</div><div class="kpi-val">${breakdown.unit.carpetSqft} sq.ft.</div></div>
              <div class="kpi"><div class="kpi-label">Built-Up (BUA)</div><div class="kpi-val">${breakdown.unit.buaSqft} sq.ft.</div></div>
              <div class="kpi highlight"><div class="kpi-label" style="color:#2570E8;">Super Built-Up (SBUA)</div><div class="kpi-val" style="color:#1e3a8a;">${breakdown.unit.sbuaSqft} sq.ft.</div></div>
              <div class="kpi"><div class="kpi-label">Balcony Area</div><div class="kpi-val">${breakdown.unit.balconySqft} sq.ft.</div></div>
            </div>

            <h2>A. Apartment Cost Breakdown (Agreement Value)</h2>
            <table>
              <thead>
                <tr><th>Particulars</th><th style="text-align:right;">Amount (₹)</th></tr>
              </thead>
              <tbody>
                <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;">Basic Value (BV) — ${breakdown.floorBandLabel}</td><td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;">${formatCurrency(breakdown.basicValue)}</td></tr>
                <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;">Floor Rise PLC (${breakdown.floorPlcPercent}%)</td><td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;">${formatCurrency(breakdown.floorPlcAmount)}</td></tr>
                <tr><td style="padding:8px 10px;border:1px solid #e2e8f0;">Corner Flat PLC (${breakdown.cornerPlcPercent}%)</td><td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-variant-numeric:tabular-nums;">${formatCurrency(breakdown.cornerPlcAmount)}</td></tr>
                ${
                  breakdown.referral && breakdown.referralDiscountAmount > 0
                    ? `<tr style="background:#f0fdf4;"><td style="padding:8px 10px;border:1px solid #bbf7d0;color:#166534;font-weight:600;">Less: Customer Referral Discount (Code: <strong>${breakdown.referral.code}</strong> · Ref Flat: <strong>${breakdown.referral.referrerFlatNo}</strong>${breakdown.referral.referrerName ? ` — ${breakdown.referral.referrerName}` : ""})</td><td style="padding:8px 10px;border:1px solid #bbf7d0;text-align:right;color:#166534;font-weight:700;font-variant-numeric:tabular-nums;">- ${formatCurrency(breakdown.referralDiscountAmount)}</td></tr>`
                    : ""
                }
                <tr style="background:#eff6ff;"><td style="padding:9px 10px;border:1px solid #bfdbfe;font-weight:700;color:#1e3a8a;">Cost of Apartment — ${breakdown.referral ? "Net " : ""}Agreement Value (${breakdown.referral ? "BV + PLC − Referral" : "BV + PLC"})</td><td style="padding:9px 10px;border:1px solid #bfdbfe;text-align:right;font-weight:700;color:#1e3a8a;font-variant-numeric:tabular-nums;">${formatCurrency(breakdown.agreementValue)}</td></tr>
              </tbody>
            </table>

            <h2>B. Additional Deposits &amp; Infrastructure Charges (incl. 18% GST)</h2>
            <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Particulars</th>
                  <th style="text-align:right;">Basic</th>
                  <th style="text-align:right;">SGST 9%</th>
                  <th style="text-align:right;">CGST 9%</th>
                  <th style="text-align:right;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${addRowsHtml}
                <tr style="background:#f1f5f9;">
                  <td colspan="4" style="padding:8px 10px;border:1px solid #e2e8f0;font-weight:800;">Total Additional Deposits (AC)</td>
                  <td style="padding:8px 10px;border:1px solid #e2e8f0;text-align:right;font-weight:800;font-variant-numeric:tabular-nums;">${formatCurrency(breakdown.totalAdditionalCost)}</td>
                </tr>
              </tbody>
            </table>
            </div>

            <div class="grand">
              <div>
                <div style="font-size:11px;text-transform:uppercase;color:#94a3b8;font-weight:700;">Grand Total of the Apartment</div>
                <div style="font-size:12px;color:#cbd5e1;">Agreement Value (${formatCurrency(breakdown.agreementValue)}) + Additional Deposits (${formatCurrency(breakdown.totalAdditionalCost)})</div>
              </div>
              <div class="grand-val">${formatCurrency(breakdown.grandTotal)}</div>
            </div>

            <div class="page-break">
              <h2>C. Synced 10-Stage Construction Linked Payment Plan (CLP)</h2>
              <table>
                <thead>
                  <tr>
                    <th style="width:50px;text-align:center;">Sr.</th>
                    <th>Construction Milestone</th>
                    <th style="text-align:right;width:85px;">% Due</th>
                    <th style="text-align:right;width:130px;">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  ${clpRowsHtml}
                  <tr style="background:#eff6ff;">
                    <td colspan="2" style="padding:8px 10px;border:1px solid #bfdbfe;font-weight:700;color:#1e3a8a;">Total Construction Linked Plan (100%)</td>
                    <td style="padding:8px 10px;border:1px solid #bfdbfe;text-align:right;font-weight:700;color:#1e3a8a;">100%</td>
                    <td style="padding:8px 10px;border:1px solid #bfdbfe;text-align:right;font-weight:700;color:#1e3a8a;font-variant-numeric:tabular-nums;">${formatCurrency(breakdown.agreementValue)}</td>
                  </tr>
                </tbody>
              </table>
              <div class="terms-box">
                <div style="font-weight:800;text-transform:uppercase;letter-spacing:0.03em;margin-bottom:6px;color:#1e40af;">Terms &amp; Conditions</div>
                <ol class="terms-list">
                  <li>Pricelist R3 w.e.f <strong>${generatedDate}</strong>.</li>
                  <li>Stamp Duty Charges @ <strong>7%</strong> (Approximate of <strong>${formatCurrency(stampDuty7Percent)}/-</strong>) of Total Sale Value (${formatCurrency(breakdown.agreementValue)}) shall be paid by the Client as per the present government norms. Charges are as per prevailing rates and subject to change.</li>
                  <li>Goods and Services Tax (GST), Development and Infrastructure Works are as per the prevailing rates and subject to change.</li>
                  <li>Delayed payment interest charged would attract additional applicable GST.</li>
                  <li>1% TDS (Approximate of <strong>${formatCurrency(tds1Percent)}/-</strong>) under Section 194-IA of the Income Tax Act is to be deducted by the Client and paid to the Income Tax Department by giving due credit to <strong>UrbanGaon</strong>.</li>
                  <li>Registration and Stamp Duty charges to be paid by the Customer at the time of execution of Sale Deed as per prevailing rates.</li>
                  <li>Demand note for payment will be on the basis of completion of the milestone attributed to the particular Unit. Check the construction status for payment dues.</li>
                  <li>Any other statutory charges which may be imposed by the authorities in future from time to time will also be payable by the Customer.</li>
                  <li>Basic Value is inclusive of dedicated car parking allocation as per unit configuration (1 BHK / Studio / Penthouse allotment terms).</li>
                  <li>Electricity consumption deposit as mentioned in the agreement will be collected along with the Final Payment Request.</li>
                  <li>When demand is raised according to CLP, the amount must be deposited within 30 days. After 30 days, interest will be applicable.</li>
                  <li>This Pricelist supersedes all previous Pricelists.</li>
                </ol>
              </div>
            </div>
          </div>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 lg:p-5">
      <div className="bg-white w-full max-w-6xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-slate-200 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top Header (Safe-area aware for iPhone Dynamic Island & Android status bar) */}
        <div className="px-3.5 sm:px-5 py-3 sm:py-4 pt-safe border-b border-slate-200/90 flex items-center justify-between gap-2.5 bg-gradient-to-r from-[#F0F6FF] via-white to-white flex-shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#3B8CFF] text-white flex items-center justify-center shadow-sm flex-shrink-0">
              <Calculator className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-base font-bold text-slate-900 font-heading truncate">
                UrbanGaon AXIO — Area Statement &amp; Cost Sheet
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Select Floor &amp; Unit for <strong>{customerName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setShowFloorBands((v) => !v)}
              className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer whitespace-nowrap"
            >
              <span className="hidden sm:inline">
                {showFloorBands ? "Hide Floor Bands" : "View Floor Band PLC Rates"}
              </span>
              <span className="sm:hidden">{showFloorBands ? "Hide PLC" : "PLC Rates"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile / Tablet 2-Tab Switcher (< lg) */}
        <div className="lg:hidden px-3.5 py-2 bg-slate-50 border-b border-slate-200 grid grid-cols-2 gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab("selector")}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              mobileTab === "selector"
                ? "bg-[#3B8CFF] text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            <span>1. Floor &amp; Unit</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                mobileTab === "selector" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {breakdown.unit.unitNumber}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("costsheet")}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              mobileTab === "costsheet"
                ? "bg-[#3B8CFF] text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            <span>2. Cost Sheet</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                mobileTab === "costsheet" ? "bg-white/20 text-white" : "bg-blue-50 text-[#2570E8]"
              }`}
            >
              {formatCurrency(breakdown.grandTotal)}
            </span>
          </button>
        </div>

        {/* Optional Floor Band Reference Strip */}
        {showFloorBands && (
          <div className="px-5 py-3 bg-indigo-50/60 border-b border-indigo-100">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
              {FLOOR_BAND_REFERENCE.map((b) => (
                <div key={b.band} className="p-2 rounded-xl bg-white border border-indigo-100">
                  <div className="font-bold text-slate-900">{b.band}</div>
                  <div className="text-[10px] font-semibold text-indigo-600">{b.plc}</div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    1BHK: <strong>{formatCurrency(b.oneBhk)}</strong> · Studio: <strong>{formatCurrency(b.studio)}</strong>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-indigo-700 font-semibold mt-1.5">
              Note: Corner Flats (Iolite &amp; Corner Xena units) carry an additional +2.5% Corner PLC on Basic Value.
            </p>
          </div>
        )}

        {/* Main 2-Column Body (Desktop: side-by-side independent scroll · Mobile/Tablet: active tab full-height scroll) */}
        <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-slate-200">
          {/* LEFT: Floor & Unit Selector (5 cols) */}
          <div
            className={`lg:col-span-5 p-3.5 sm:p-4 flex-col min-h-0 gap-3 bg-slate-50/40 ${
              mobileTab === "selector" ? "flex" : "hidden lg:flex"
            }`}
          >
            <div className="space-y-2 flex-shrink-0">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#3B8CFF]" />
                  <span>1. Select Floor (1 – {AXIO_FLOORS.length})</span>
                </label>
                <span className="text-[11px] font-semibold text-slate-500">
                  {floorUnits.length} units on Floor {selectedFloor}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 sm:gap-1">
                {AXIO_FLOORS.map((f) => {
                  const floorBooking = bookedFloorsSummary[f];
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => handleFloorChange(f)}
                      className={`relative min-w-[34px] h-8 sm:min-w-0 sm:w-7 sm:h-7 rounded-lg text-xs font-bold border transition cursor-pointer ${selectedFloor === f
                        ? "bg-[#3B8CFF] text-white border-[#3B8CFF] shadow-xs"
                        : floorBooking?.current
                        ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-[#F0F6FF] hover:text-[#2570E8]"
                        }`}
                    >
                      {f}
                      {floorBooking && (
                        <span
                          className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ring-1 ring-white ${
                            floorBooking.current ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                          title={
                            floorBooking.current
                              ? `${floorBooking.current} booked for ${customerName}`
                              : `${floorBooking.other} booked by other customer(s)`
                          }
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category & Status Filter Tabs */}
            <div className="flex items-center gap-1.5 flex-shrink-0 overflow-x-auto pb-0.5">
              {(
                [
                  { key: "ALL", label: "All Units" },
                  { key: "1BHK", label: "1BHK" },
                  { key: "STUDIO", label: "Studio" },
                  {
                    key: "BOOKED",
                    label: `Booked${floorBookedCount > 0 ? ` (${floorBookedCount})` : ""}`,
                  },
                ] as const
              ).map((tab) => {
                const isBookedTab = tab.key === "BOOKED";
                const isActive = categoryFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCategoryFilter(tab.key)}
                    className={`px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer whitespace-nowrap flex-shrink-0 ${
                      isActive
                        ? isBookedTab
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-[#3B8CFF] text-white border-[#3B8CFF]"
                        : isBookedTab
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-[#F0F6FF]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Unit Grid — stretches to fill full left-panel height */}
            <div className="flex flex-col flex-1 min-h-0 gap-1.5">
              <div className="text-xs font-bold text-slate-700 flex items-center justify-between gap-1.5 flex-shrink-0">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#3B8CFF]" />
                  <span>2. Select Unit Number</span>
                </span>
                <span className="lg:hidden text-[10px] font-semibold text-[#3B8CFF]">
                  Tap a unit to view cost sheet
                </span>
              </div>

              {/* Clickable Status Filter & Color Legend */}
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold flex-shrink-0">
                {(
                  [
                    {
                      key: "AVAILABLE",
                      label: "Available",
                      dot: "bg-white border border-slate-400",
                      activeClass: "bg-slate-800 text-white border-slate-800",
                      idleClass: "bg-white text-slate-600 border-slate-200 hover:border-slate-300",
                    },
                    {
                      key: "BOOKED_CURRENT",
                      label: `Booked (${customerShortName})`,
                      dot: "bg-emerald-500",
                      activeClass: "bg-emerald-600 text-white border-emerald-600",
                      idleClass: "bg-emerald-50/70 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
                    },
                    {
                      key: "BOOKED_OTHER",
                      label: "Booked (Other)",
                      dot: "bg-rose-500",
                      activeClass: "bg-rose-600 text-white border-rose-600",
                      idleClass: "bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100",
                    },
                    {
                      key: "HELD",
                      label: "Hold",
                      dot: "bg-amber-400",
                      activeClass: "bg-amber-500 text-white border-amber-500",
                      idleClass: "bg-amber-50/70 text-amber-700 border-amber-200 hover:bg-amber-100",
                    },
                  ] as const
                ).map((item) => {
                  const active = statusFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        setStatusFilter((prev) => (prev === item.key ? "ALL" : item.key))
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition cursor-pointer ${
                        active ? item.activeClass : item.idleClass
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${active ? "bg-white" : item.dot}`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                {statusFilter !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter("ALL")}
                    className="text-[10px] font-bold text-[#3B8CFF] hover:underline cursor-pointer px-1"
                  >
                    Clear
                  </button>
                )}
              </div>

              {floorUnits.length === 0 ? (
                <div className="flex-1 min-h-[140px] rounded-xl border border-dashed border-slate-200 bg-white flex flex-col items-center justify-center text-center p-4 gap-2">
                  <BookmarkCheck className="w-6 h-6 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-600">
                    No matching units on Floor {selectedFloor}
                  </p>
                  {statusFilter !== "ALL" ? (
                    <button
                      type="button"
                      onClick={() => setStatusFilter("ALL")}
                      className="text-[11px] font-bold text-[#3B8CFF] hover:underline cursor-pointer"
                    >
                      Show all statuses on Floor {selectedFloor}
                    </button>
                  ) : Object.keys(bookedFloorsSummary).length > 0 ? (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="text-[10px] text-slate-400">Jump to booked floor:</span>
                      {Object.keys(bookedFloorsSummary).map((fl) => (
                        <button
                          key={fl}
                          type="button"
                          onClick={() => handleFloorChange(Number(fl))}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                        >
                          Floor {fl}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("ALL")}
                      className="text-[11px] font-bold text-[#3B8CFF] hover:underline cursor-pointer"
                    >
                      Show all units on Floor {selectedFloor}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 flex-1 min-h-0 overflow-y-auto pr-1 content-start pb-2">
                  {floorUnits.map((u) => {
                    const isSelected = selectedUnit.unitNumber === u.unitNumber;
                    const preview = calculateAxioCostSheet(u);
                    const { state: bookingState, record: syncRec } = getUnitBookingState(u.unitNumber);

                    const cardColorClass =
                      bookingState === "BOOKED_CURRENT"
                        ? isSelected
                          ? "bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/25"
                          : "bg-emerald-50/85 border-emerald-400 hover:border-emerald-600"
                        : bookingState === "BOOKED_OTHER"
                        ? isSelected
                          ? "bg-rose-50 border-rose-500 ring-2 ring-rose-500/20"
                          : "bg-rose-50/75 border-rose-300 hover:border-rose-400"
                        : bookingState === "HELD"
                        ? isSelected
                          ? "bg-amber-50 border-amber-500 ring-2 ring-amber-400/25"
                          : "bg-amber-50/75 border-amber-300 hover:border-amber-400"
                        : isSelected
                        ? "bg-[#F0F6FF] border-[#3B8CFF] ring-2 ring-[#3B8CFF]/20"
                        : "bg-white border-slate-200 hover:border-blue-300";

                    return (
                      <button
                        key={u.unitNumber}
                        type="button"
                        onClick={() => {
                          setSelectedUnit(u);
                          if (typeof window !== "undefined" && window.innerWidth < 1024) {
                            setMobileTab("costsheet");
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer min-w-0 ${cardColorClass}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-slate-900">
                            {u.unitNumber}
                          </span>
                          <div className="flex items-center gap-1">
                            {bookingState === "BOOKED_CURRENT" && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-600 text-white">
                                {syncRec?.status === "SOLD" ? "Sold" : "Booked"}
                              </span>
                            )}
                            {bookingState === "BOOKED_OTHER" && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-rose-600 text-white">
                                {syncRec?.status === "SOLD" ? "Sold" : "Booked"}
                              </span>
                            )}
                            {bookingState === "HELD" && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500 text-white">
                                Hold
                              </span>
                            )}
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${u.category === "1BHK"
                                ? "bg-blue-50 text-[#2570E8]"
                                : "bg-sky-50 text-sky-700"
                                }`}
                            >
                              {u.category}
                            </span>
                          </div>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                          {u.unitName} · {u.unitType}
                        </div>
                        {bookingState === "BOOKED_CURRENT" && (
                          <div className="mt-1 text-[10px] font-bold text-emerald-700 truncate flex items-center gap-1">
                            <BookmarkCheck className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{customerName}</span>
                          </div>
                        )}
                        {bookingState === "BOOKED_OTHER" && (
                          <div className="mt-1 text-[10px] font-bold text-rose-700 truncate flex items-center gap-1">
                            <BookmarkCheck className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{syncRec?.customerName || "Other Buyer"}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-1 mt-1.5 pt-1.5 border-t border-slate-200/60 text-[10px]">
                          <span className="text-slate-500">SBUA {u.sbuaSqft} ft²</span>
                          <span
                            className={`font-bold ${
                              bookingState === "BOOKED_CURRENT"
                                ? "text-emerald-700"
                                : bookingState === "BOOKED_OTHER"
                                ? "text-rose-700"
                                : "text-[#2570E8]"
                            }`}
                          >
                            {formatCurrency(preview.agreementValue)}
                          </span>
                        </div>
                        {u.isCornerPlc && (
                          <span className="inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/80 text-[#2570E8] border border-blue-200">
                            Corner PLC +2.5%
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Sorted Live Cost Sheet Breakdown (7 cols) */}
          <div
            className={`lg:col-span-7 p-3.5 sm:p-4 space-y-3 overflow-y-auto min-h-0 ${
              mobileTab === "costsheet" ? "block" : "hidden lg:block"
            }`}
          >
            {/* Unit Particulars & Area Statement */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Selected Unit Particulars
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Unit {breakdown.unit.unitNumber} · {breakdown.unit.unitName} ({breakdown.unit.unitType})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Floor {breakdown.unit.floor} · {breakdown.unit.description}
                  </p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                  {breakdown.floorBandLabel}
                </span>
              </div>

              {/* Manual Unit Status Selector (4 options: Available, Booked Current, Booked Other, Hold) */}
              <div className="pt-2 border-t border-slate-200/70 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Unit {breakdown.unit.unitNumber} Status
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          key: "AVAILABLE",
                          label: "Available",
                          dot: "bg-slate-400",
                          activeClass: "bg-slate-800 text-white border-slate-800 shadow-xs",
                          idleClass: "bg-white text-slate-700 border-slate-200 hover:bg-slate-100",
                        },
                        {
                          key: "BOOKED_CURRENT",
                          label: `Booked (${customerShortName})`,
                          dot: "bg-emerald-500",
                          activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-xs",
                          idleClass: "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50",
                        },
                        {
                          key: "BOOKED_OTHER",
                          label: "Booked (Other)",
                          dot: "bg-rose-500",
                          activeClass: "bg-rose-600 text-white border-rose-600 shadow-xs",
                          idleClass: "bg-white text-rose-700 border-rose-200 hover:bg-rose-50",
                        },
                        {
                          key: "HELD",
                          label: "Hold",
                          dot: "bg-amber-400",
                          activeClass: "bg-amber-500 text-white border-amber-500 shadow-xs",
                          idleClass: "bg-white text-amber-700 border-amber-200 hover:bg-amber-50",
                        },
                      ] as const
                    ).map((opt) => {
                      const isActive = selectedBookingInfo.state === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => handleSetUnitStatus(opt.key)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                            isActive ? opt.activeClass : opt.idleClass
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${isActive ? "bg-white" : opt.dot}`}
                          />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedBookingInfo.state === "BOOKED_OTHER" && (
                  <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold min-w-0">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                      <span className="truncate">
                        Unit <strong>{breakdown.unit.unitNumber}</strong> marked Booked for{" "}
                        <strong>{selectedBookingInfo.record?.customerName || "Other Customer"}</strong>.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <input
                        type="text"
                        placeholder="Other buyer name..."
                        value={otherBuyerNameInput}
                        onChange={(e) => setOtherBuyerNameInput(e.target.value)}
                        onBlur={() => {
                          if (otherBuyerNameInput.trim()) {
                            handleSetUnitStatus("BOOKED_OTHER", otherBuyerNameInput.trim());
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && otherBuyerNameInput.trim()) {
                            handleSetUnitStatus("BOOKED_OTHER", otherBuyerNameInput.trim());
                          }
                        }}
                        className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-white border border-rose-200 text-slate-800 w-36 focus:outline-none focus:border-rose-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleSetUnitStatus("BOOKED_OTHER", otherBuyerNameInput.trim())}
                        className="px-2 py-1 text-[10px] font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200/70 text-center tabular-nums">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <span className="text-[10px] font-medium text-slate-400 block">Carpet Area</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">
                    {breakdown.unit.carpetSqft} sq.ft.
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <span className="text-[10px] font-medium text-slate-400 block">Built-Up (BUA)</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">
                    {breakdown.unit.buaSqft} sq.ft.
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F0F6FF] border border-blue-200">
                  <span className="text-[10px] text-[#2570E8] font-semibold block">Super Built-Up (SBUA)</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">
                    {breakdown.unit.sbuaSqft} sq.ft.
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <span className="text-[10px] font-medium text-slate-400 block">Balcony Area</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">
                    {breakdown.unit.balconySqft} sq.ft.
                  </span>
                </div>
              </div>
            </div>

            {/* Section A: Apartment Cost (Agreement Value = BV + PLC) */}
            <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
              <div className="px-3.5 py-2 bg-[#F0F6FF]/70 border-b border-blue-100 font-bold text-slate-800 flex items-center justify-between">
                <span>A. Apartment Cost Breakdown (Agreement Value)</span>
                <span className="text-[10px] font-semibold text-[#2570E8]">
                  Syncs to 10-Stage CLP Payment Plan
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                <div className="px-3.5 py-2 flex items-center justify-between">
                  <span className="text-slate-600">Basic Value (BV)</span>
                  <span className="font-bold text-slate-900">{formatCurrency(breakdown.basicValue)}</span>
                </div>
                <div className="px-3.5 py-2 flex items-center justify-between">
                  <span className="text-slate-600">Floor Rise PLC ({breakdown.floorPlcPercent}%)</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(breakdown.floorPlcAmount)}</span>
                </div>
                <div className="px-3.5 py-2 flex items-center justify-between">
                  <span className="text-slate-600">
                    Corner Flat PLC ({breakdown.cornerPlcPercent}%)
                  </span>
                  <span className="font-semibold text-slate-800">{formatCurrency(breakdown.cornerPlcAmount)}</span>
                </div>

                {/* Customer Referral Scheme Row */}
                <div className="px-3.5 py-2.5 bg-slate-50/70 space-y-2.5">
                  {breakdown.referral && breakdown.referralDiscountAmount > 0 && !isReferralOpen ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Gift className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                          <span className="font-bold text-emerald-700">
                            Customer Referral Discount
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                            {breakdown.referral.code}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-[#2570E8] border border-blue-200">
                            Ref Flat: {breakdown.referral.referrerFlatNo}
                            {breakdown.referral.referrerName ? ` (${breakdown.referral.referrerName})` : ""}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-emerald-700 tabular-nums">
                          - {formatCurrency(breakdown.referralDiscountAmount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsReferralOpen(true)}
                          className="text-[11px] font-semibold text-[#3B8CFF] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveReferral}
                          className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-[#3B8CFF]" />
                          <span>Customer Referral Scheme</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsReferralOpen((v) => !v);
                            setRefError("");
                          }}
                          className="text-[11px] font-bold text-[#3B8CFF] hover:text-[#2570E8] cursor-pointer"
                        >
                          {isReferralOpen ? "Close" : "+ Apply Referral Code"}
                        </button>
                      </div>

                      {isReferralOpen && (
                        <div className="p-3 rounded-xl bg-white border border-blue-200/80 space-y-2.5">
                          {/* Quick Preset Referral Codes */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-semibold text-slate-400">Presets:</span>
                            {REFERRAL_CODE_PRESETS.map((p) => (
                              <button
                                key={p.code}
                                type="button"
                                onClick={() => handleSelectReferralPreset(p)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  refCodeInput.toUpperCase() === p.code
                                    ? "bg-[#3B8CFF] text-white border-[#3B8CFF]"
                                    : "bg-[#F0F6FF] text-[#2570E8] border-blue-200 hover:bg-blue-100"
                                }`}
                              >
                                {p.code} ({p.label})
                              </button>
                            ))}
                          </div>

                          {/* Inputs: Referral Code, Referrer Flat No., Discount Value */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                                Referral Code *
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. UGREF1"
                                value={refCodeInput}
                                onChange={(e) => {
                                  const val = e.target.value.toUpperCase();
                                  setRefCodeInput(val);
                                  const preset = REFERRAL_CODE_PRESETS.find((p) => p.code === val);
                                  if (preset) {
                                    setRefDiscountType(preset.discountType);
                                    setRefDiscountValue(String(preset.discountValue));
                                  }
                                  setRefError("");
                                }}
                                className="w-full px-2.5 py-1.5 text-xs font-bold uppercase rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                                Referrer Flat No. *
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. 0102"
                                value={refFlatInput}
                                onChange={(e) => {
                                  setRefFlatInput(e.target.value);
                                  setRefError("");
                                }}
                                className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                              />
                              {referrerFlatLookup?.unitMatch && (
                                <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5 truncate">
                                  ✓ {referrerFlatLookup.unitMatch.unitName}
                                  {referrerFlatLookup.customerName
                                    ? ` · ${referrerFlatLookup.customerName}`
                                    : ""}
                                </span>
                              )}
                            </div>

                            <div>
                              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                                Discount ({refDiscountType === "PERCENT" ? "%" : "₹"})
                              </label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  step={refDiscountType === "PERCENT" ? "0.25" : "1000"}
                                  value={refDiscountValue}
                                  onChange={(e) => {
                                    setRefDiscountValue(e.target.value);
                                    setRefError("");
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg bg-slate-50 border border-slate-200 text-slate-900 tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextType = refDiscountType === "PERCENT" ? "FLAT" : "PERCENT";
                                    setRefDiscountType(nextType);
                                    setRefDiscountValue(nextType === "PERCENT" ? "1" : "50000");
                                  }}
                                  className="px-2 py-1.5 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer flex-shrink-0"
                                  title="Toggle % or Flat ₹"
                                >
                                  {refDiscountType === "PERCENT" ? "%" : "₹"}
                                </button>
                              </div>
                            </div>
                          </div>

                          {refError && (
                            <p className="text-[11px] font-semibold text-rose-600">{refError}</p>
                          )}

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setIsReferralOpen(false);
                                setRefError("");
                              }}
                              className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleApplyReferral}
                              className="px-3 py-1.5 text-[11px] font-bold rounded-lg bg-[#3B8CFF] hover:bg-[#2570E8] text-white transition cursor-pointer"
                            >
                              Apply Referral Discount
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="px-3.5 py-2.5 bg-[#F0F6FF] flex items-center justify-between font-bold text-[#1E40AF]">
                  <span>
                    Cost of Apartment — {breakdown.referral ? "Net " : ""}Agreement Value (
                    {breakdown.referral ? "BV + PLC − Referral" : "BV + PLC"})
                  </span>
                  <span className="text-sm font-bold">{formatCurrency(breakdown.agreementValue)}</span>
                </div>
              </div>
            </div>

            {/* Section B: Additional Costs & GST */}
            <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                B. Additional Deposits &amp; Infrastructure Charges (incl. 18% GST)
              </div>

              {/* Mobile Stacked Breakdown (< sm) — zero horizontal overflow on iPhone/Android */}
              <div className="sm:hidden divide-y divide-slate-100 tabular-nums">
                {breakdown.additionalCosts.map((row) => (
                  <div key={row.label} className="p-3 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 text-xs leading-snug">{row.label}</div>
                        <div className="text-[10px] text-slate-400">{row.rateNote}</div>
                      </div>
                      <span className="font-bold text-slate-900 text-xs whitespace-nowrap">
                        {formatCurrency(row.totalCost)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-slate-500">
                      <span>Basic: {formatCurrency(row.basicCost)}</span>
                      <span>SGST: {formatCurrency(row.sgst)}</span>
                      <span>CGST: {formatCurrency(row.cgst)}</span>
                    </div>
                  </div>
                ))}
                <div className="px-3 py-2.5 bg-slate-50 flex items-center justify-between font-bold text-slate-900">
                  <span>Total Additional Deposits (AC)</span>
                  <span>{formatCurrency(breakdown.totalAdditionalCost)}</span>
                </div>
              </div>

              {/* Tablet & Desktop Table (sm+) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50/70 text-[10px] uppercase text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="px-3 py-2">Particulars</th>
                      <th className="px-2 py-2 text-right">Basic</th>
                      <th className="px-2 py-2 text-right">SGST 9%</th>
                      <th className="px-2 py-2 text-right">CGST 9%</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {breakdown.additionalCosts.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3 py-1.5">
                          <div className="font-semibold text-slate-800">{row.label}</div>
                          <div className="text-[10px] text-slate-400">{row.rateNote}</div>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-slate-600">
                          {formatCurrency(row.basicCost)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-slate-500">
                          {formatCurrency(row.sgst)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-slate-500">
                          {formatCurrency(row.cgst)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono font-bold text-slate-900">
                          {formatCurrency(row.totalCost)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 font-bold text-slate-900">
                      <td colSpan={4} className="px-3 py-1.5">
                        Total Additional Deposits (AC)
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        {formatCurrency(breakdown.totalAdditionalCost)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grand Total Bar */}
            <div className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#2570E8] to-[#3B8CFF] text-white flex flex-wrap items-center justify-between gap-2 shadow-sm tabular-nums">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-blue-100 block font-bold">
                  Grand Total of the Apartment (Agreement Value + Additional Deposits)
                </span>
                <span className="text-xs text-blue-50">
                  {formatCurrency(breakdown.agreementValue)} + {formatCurrency(breakdown.totalAdditionalCost)}
                </span>
              </div>
              <span className="text-xl font-bold text-white font-heading tracking-tight">
                {formatCurrency(breakdown.grandTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions (Safe-area aware for iPhone Home Indicator & Android Nav Bar) */}
        <div className="px-3.5 sm:px-5 py-3 sm:py-3.5 pb-safe border-t border-slate-200 bg-slate-50/90 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 flex-shrink-0">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <button
              type="button"
              onClick={openPrintPdfTab}
              className="flex-1 sm:flex-initial justify-center px-3.5 py-2.5 sm:py-2 text-xs font-bold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF Preview</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden px-3.5 py-2.5 text-xs font-semibold rounded-xl text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedBookingInfo.state === "BOOKED_OTHER"}
              onClick={() => {
                if (selectedBookingInfo.state === "BOOKED_OTHER") return;
                onApplyCostSheet(breakdown);
                openPrintPdfTab();
                onClose();
              }}
              className={`w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 text-xs font-bold rounded-xl shadow-sm inline-flex items-center gap-1.5 transition ${
                selectedBookingInfo.state === "BOOKED_OTHER"
                  ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                  : selectedBookingInfo.state === "BOOKED_CURRENT"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  : "bg-[#3B8CFF] hover:bg-[#2570E8] text-white cursor-pointer"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span className="truncate">
                {selectedBookingInfo.state === "BOOKED_OTHER"
                  ? `Unit ${breakdown.unit.unitNumber} Already Booked`
                  : `Apply Unit ${breakdown.unit.unitNumber} & Sync Payment Plan`}
              </span>
              {selectedBookingInfo.state !== "BOOKED_OTHER" && (
                <ArrowRight className="w-3.5 h-3.5 flex-shrink-0" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
