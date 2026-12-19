"use client";

import { useMemo, useState } from "react";
import {
  X,
  Building2,
  CheckCircle2,
  Layers,
  Printer,
  Sparkles,
  Calculator,
  ArrowRight,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import {
  AXIO_FLOORS,
  AxioCostSheetBreakdown,
  AxioUnitCategory,
  AxioUnitSpec,
  FLOOR_BAND_REFERENCE,
  calculateAxioCostSheet,
  getAxioUnitByNumber,
  getAxioUnitsForFloor,
} from "@/lib/axio-area-statement";
import { URBANGAON_AXIO_CLP_STAGES } from "@/lib/axio-clp-plan";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customerName: string;
  initialUnitNumber?: string;
  onApplyCostSheet: (breakdown: AxioCostSheetBreakdown) => void;
}

export function AxioCostSheetModal({
  isOpen,
  onClose,
  customerName,
  initialUnitNumber = "0101",
  onApplyCostSheet,
}: Props) {
  const initialUnit = useMemo(
    () => getAxioUnitByNumber(initialUnitNumber) || getAxioUnitsForFloor(1)[0],
    [initialUnitNumber]
  );

  const [selectedFloor, setSelectedFloor] = useState<number>(initialUnit.floor);
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | AxioUnitCategory>("ALL");
  const [selectedUnit, setSelectedUnit] = useState<AxioUnitSpec>(initialUnit);
  const [showFloorBands, setShowFloorBands] = useState(false);

  const floorUnits = useMemo(() => {
    const all = getAxioUnitsForFloor(selectedFloor);
    if (categoryFilter === "ALL") return all;
    return all.filter((u) => u.category === categoryFilter);
  }, [selectedFloor, categoryFilter]);

  const breakdown = useMemo(() => calculateAxioCostSheet(selectedUnit), [selectedUnit]);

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
            .page-break { page-break-before: always; margin-top: 26px; }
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
                <tr style="background:#eff6ff;"><td style="padding:9px 10px;border:1px solid #bfdbfe;font-weight:700;color:#1e3a8a;">Cost of Apartment — Agreement Value (BV + PLC)</td><td style="padding:9px 10px;border:1px solid #bfdbfe;text-align:right;font-weight:700;color:#1e3a8a;font-variant-numeric:tabular-nums;">${formatCurrency(breakdown.agreementValue)}</td></tr>
              </tbody>
            </table>

            <h2>B. Additional Deposits &amp; Infrastructure Charges (incl. 18% GST)</h2>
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
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white w-full max-w-6xl max-h-[92vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200/90 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#F0F6FF] via-white to-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#3B8CFF] text-white flex items-center justify-center shadow-sm">
              <Calculator className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 font-heading">
                  UrbanGaon AXIO — Area Statement &amp; Cost Sheet
                </h2>
              </div>
              <p className="text-[11px] text-slate-500">
                Select Floor &amp; Unit for <strong>{customerName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFloorBands((v) => !v)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
            >
              {showFloorBands ? "Hide Floor Bands" : "View Floor Band PLC Rates"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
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

        {/* Main 2-Column Body (Independent column scroll — zero dead whitespace) */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* LEFT: Floor & Unit Selector (5 cols) */}
          <div className="lg:col-span-5 p-4 flex flex-col min-h-0 gap-3 bg-slate-50/40">
            <div className="space-y-2 flex-shrink-0">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#3B8CFF]" />
                  <span>1. Select Floor (1 – 19)</span>
                </label>
                <span className="text-[11px] font-semibold text-slate-500">
                  {floorUnits.length} units on Floor {selectedFloor}
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {AXIO_FLOORS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handleFloorChange(f)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold border transition cursor-pointer ${selectedFloor === f
                      ? "bg-[#3B8CFF] text-white border-[#3B8CFF] shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-[#F0F6FF] hover:text-[#2570E8]"
                      }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {(
                [
                  { key: "ALL", label: "All Units" },
                  { key: "1BHK", label: "1BHK (Avalon / Iolite)" },
                  { key: "STUDIO", label: "Studio (Xena)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategoryFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${categoryFilter === tab.key
                    ? "bg-[#3B8CFF] text-white border-[#3B8CFF]"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-[#F0F6FF]"
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Unit Grid — stretches to fill full left-panel height */}
            <div className="flex flex-col flex-1 min-h-0 gap-1.5">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5 flex-shrink-0">
                <Building2 className="w-3.5 h-3.5 text-[#3B8CFF]" />
                <span>2. Select Unit Number</span>
              </div>
              <div className="grid grid-cols-2 gap-2 flex-1 min-h-[220px] overflow-y-auto pr-1 content-start">
                {floorUnits.map((u) => {
                  const isSelected = selectedUnit.unitNumber === u.unitNumber;
                  const preview = calculateAxioCostSheet(u);
                  return (
                    <button
                      key={u.unitNumber}
                      type="button"
                      onClick={() => setSelectedUnit(u)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${isSelected
                        ? "bg-[#F0F6FF] border-[#3B8CFF] ring-2 ring-[#3B8CFF]/20"
                        : "bg-white border-slate-200 hover:border-blue-300"
                        }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900">
                          {u.unitNumber}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${u.category === "1BHK"
                            ? "bg-blue-50 text-[#2570E8]"
                            : "bg-sky-50 text-sky-700"
                            }`}
                        >
                          {u.category}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                        {u.unitName} · {u.unitType}
                      </div>
                      <div className="flex items-center justify-between gap-1 mt-1.5 pt-1.5 border-t border-slate-100 text-[10px]">
                        <span className="text-slate-500">SBUA {u.sbuaSqft} ft²</span>
                        <span className="font-bold text-[#2570E8]">
                          {formatCurrency(preview.agreementValue)}
                        </span>
                      </div>
                      {u.isCornerPlc && (
                        <span className="inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-[#2570E8] border border-blue-200">
                          Corner PLC +2.5%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Sorted Live Cost Sheet Breakdown (7 cols) */}
          <div className="lg:col-span-7 p-4 space-y-3 lg:overflow-y-auto">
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
                <div className="px-3.5 py-2.5 bg-[#F0F6FF] flex items-center justify-between font-bold text-[#1E40AF]">
                  <span>Cost of Apartment — Agreement Value (BV + PLC)</span>
                  <span className="text-sm font-bold">{formatCurrency(breakdown.agreementValue)}</span>
                </div>
              </div>
            </div>

            {/* Section B: Additional Costs & GST */}
            <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                B. Additional Deposits &amp; Infrastructure Charges (incl. 18% GST)
              </div>
              <div className="overflow-x-auto">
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

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={openPrintPdfTab}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF Preview</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyCostSheet(breakdown);
                openPrintPdfTab();
                onClose();
              }}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-[#3B8CFF] hover:bg-[#2570E8] text-white shadow-sm inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Apply Unit {breakdown.unit.unitNumber} &amp; Sync Payment Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
