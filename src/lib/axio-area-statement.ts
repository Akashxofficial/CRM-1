export type AxioUnitCategory = "1BHK" | "STUDIO";

export interface AxioUnitSpec {
  unitNumber: string; // e.g. "0101"
  unitName: string; // e.g. "iolite-0101"
  series: "Iolite" | "Avalon" | "Xena";
  floor: number; // 1..19
  category: AxioUnitCategory;
  description: string;
  unitType: string; // e.g. "Type-01"
  carpetSqft: number;
  buaSqft: number;
  sbuaSqft: number;
  balconySqft: number;
  isCornerPlc: boolean;
}

export interface AxioAdditionalCostRow {
  label: string;
  rateNote: string;
  basicCost: number;
  sgst: number;
  cgst: number;
  totalCost: number;
}

export interface AxioReferralScheme {
  code: string;
  referrerFlatNo: string;
  referrerName?: string;
  discountType: "FLAT" | "PERCENT";
  discountValue: number;
}

export const REFERRAL_CODE_PRESETS: Array<{
  code: string;
  label: string;
  discountType: "FLAT" | "PERCENT";
  discountValue: number;
}> = [
  { code: "UGREF1", label: "1% Off", discountType: "PERCENT", discountValue: 1 },
  { code: "UGREF2", label: "2% Off", discountType: "PERCENT", discountValue: 2 },
  { code: "UGREF50K", label: "₹50,000 Off", discountType: "FLAT", discountValue: 50000 },
  { code: "UGREF1L", label: "₹1,00,000 Off", discountType: "FLAT", discountValue: 100000 },
];

export interface AxioCostSheetBreakdown {
  unit: AxioUnitSpec;
  floorBandLabel: string;
  basicValue: number;
  floorPlcPercent: number;
  floorPlcAmount: number;
  cornerPlcPercent: number;
  cornerPlcAmount: number;
  totalPlcPercent: number;
  totalPlcAmount: number;
  grossAgreementValue: number; // BV + PLC (before referral discount)
  referral: AxioReferralScheme | null;
  referralDiscountAmount: number;
  agreementValue: number; // Net Agreement Value (BV + PLC - Referral Discount)
  additionalCosts: AxioAdditionalCostRow[];
  totalAdditionalCost: number;
  grandTotal: number;
}

interface FloorTemplateUnit {
  slot: string; // "01".."22"
  series: "Iolite" | "Avalon" | "Xena";
  category: AxioUnitCategory;
  description: string;
  unitType: string;
  carpetSqft: number;
  buaSqft: number;
  sbuaSqft: number;
  balconySqft: number;
  isCornerPlc: boolean;
}

// Exact dimensions & areas extracted from Area_Statement_Axio.xlsx (Floors 2-19 typical 22-unit layout)
const TYPICAL_FLOOR_UNITS: FloorTemplateUnit[] = [
  { slot: "01", series: "Iolite", category: "1BHK", description: "1BHK Bottom Row — Right End (Corner)", unitType: "Type-01", carpetSqft: 310.54, buaSqft: 387.4, sbuaSqft: 522.99, balconySqft: 35.2, isCornerPlc: true },
  { slot: "02", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "03", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "04", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "05", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "06", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "07", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "08", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "09", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "10", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "11", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02A", carpetSqft: 335.4, buaSqft: 408.27, sbuaSqft: 551.16, balconySqft: 36.27, isCornerPlc: false },
  { slot: "12", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02A", carpetSqft: 335.4, buaSqft: 408.27, sbuaSqft: 551.16, balconySqft: 36.27, isCornerPlc: false },
  { slot: "13", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "14", series: "Iolite", category: "1BHK", description: "1BHK Bottom Row — Left End (Corner)", unitType: "Type-03", carpetSqft: 313.35, buaSqft: 391.15, sbuaSqft: 528.05, balconySqft: 36.27, isCornerPlc: true },
  { slot: "15", series: "Xena", category: "STUDIO", description: "Studio Top-Left Wing — Typical Unit", unitType: "Type-04", carpetSqft: 240.68, buaSqft: 290.74, sbuaSqft: 392.5, balconySqft: 20.13, isCornerPlc: false },
  { slot: "16", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-05", carpetSqft: 241.76, buaSqft: 302.36, sbuaSqft: 408.19, balconySqft: 29.92, isCornerPlc: false },
  { slot: "17", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-05A", carpetSqft: 241.76, buaSqft: 293.96, sbuaSqft: 396.85, balconySqft: 22.17, isCornerPlc: false },
  { slot: "18", series: "Xena", category: "STUDIO", description: "Studio Top-Left Wing — Corner Unit", unitType: "Type-06", carpetSqft: 240.79, buaSqft: 293.42, sbuaSqft: 396.12, balconySqft: 21.64, isCornerPlc: true },
  { slot: "19", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-07", carpetSqft: 254.24, buaSqft: 320.98, sbuaSqft: 433.32, balconySqft: 27.99, isCornerPlc: false },
  { slot: "20", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-08", carpetSqft: 248.22, buaSqft: 296.55, sbuaSqft: 400.34, balconySqft: 18.73, isCornerPlc: false },
  { slot: "21", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-08", carpetSqft: 248.22, buaSqft: 296.55, sbuaSqft: 400.34, balconySqft: 18.73, isCornerPlc: false },
  { slot: "22", series: "Xena", category: "STUDIO", description: "Studio Top-Middle — Corner Unit", unitType: "Type-09", carpetSqft: 248.22, buaSqft: 302.14, sbuaSqft: 407.89, balconySqft: 20.99, isCornerPlc: true },
];

// Floor 1 has 19 units (0101-0119) per Area Statement sheet
const FIRST_FLOOR_UNITS: FloorTemplateUnit[] = [
  ...TYPICAL_FLOOR_UNITS.slice(0, 9), // 01..09
  { slot: "10", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02A", carpetSqft: 335.4, buaSqft: 408.28, sbuaSqft: 551.17, balconySqft: 36.27, isCornerPlc: false },
  { slot: "11", series: "Avalon", category: "1BHK", description: "1BHK Bottom Row — Typical Unit", unitType: "Type-02", carpetSqft: 335.4, buaSqft: 415.15, sbuaSqft: 560.46, balconySqft: 36.27, isCornerPlc: false },
  { slot: "12", series: "Iolite", category: "1BHK", description: "1BHK Bottom Row — Left End (Corner)", unitType: "Type-03", carpetSqft: 313.35, buaSqft: 391.15, sbuaSqft: 528.05, balconySqft: 36.27, isCornerPlc: true },
  { slot: "13", series: "Xena", category: "STUDIO", description: "Studio Top-Left Wing — Typical Unit", unitType: "Type-04", carpetSqft: 240.68, buaSqft: 290.74, sbuaSqft: 392.5, balconySqft: 20.13, isCornerPlc: false },
  { slot: "14", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-05", carpetSqft: 241.76, buaSqft: 302.36, sbuaSqft: 408.19, balconySqft: 29.92, isCornerPlc: false },
  { slot: "15", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-05A", carpetSqft: 241.76, buaSqft: 293.96, sbuaSqft: 396.85, balconySqft: 22.17, isCornerPlc: false },
  { slot: "16", series: "Xena", category: "STUDIO", description: "Studio Top-Left Wing — Corner Unit", unitType: "Type-06", carpetSqft: 240.79, buaSqft: 293.42, sbuaSqft: 396.12, balconySqft: 21.64, isCornerPlc: true },
  { slot: "17", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-07", carpetSqft: 254.24, buaSqft: 320.98, sbuaSqft: 433.32, balconySqft: 27.99, isCornerPlc: false },
  { slot: "18", series: "Xena", category: "STUDIO", description: "Studio Top-Middle Studio", unitType: "Type-08", carpetSqft: 248.22, buaSqft: 296.55, sbuaSqft: 400.34, balconySqft: 18.73, isCornerPlc: false },
  { slot: "19", series: "Xena", category: "STUDIO", description: "Studio Top-Middle — Corner Unit", unitType: "Type-09", carpetSqft: 248.22, buaSqft: 302.14, sbuaSqft: 407.89, balconySqft: 20.99, isCornerPlc: true },
];

export const AXIO_FLOORS = Array.from({ length: 19 }, (_, i) => i + 1);

export function getAxioUnitsForFloor(floor: number): AxioUnitSpec[] {
  const safeFloor = Math.min(19, Math.max(1, Math.round(floor)));
  const floorPrefix = safeFloor < 10 ? `0${safeFloor}` : `${safeFloor}`;
  const templates = safeFloor === 1 ? FIRST_FLOOR_UNITS : TYPICAL_FLOOR_UNITS;

  return templates.map((tpl) => {
    const unitNumber = `${floorPrefix}${tpl.slot}`;
    return {
      unitNumber,
      unitName: `${tpl.series.toLowerCase()}-${unitNumber}`,
      series: tpl.series,
      floor: safeFloor,
      category: tpl.category,
      description: tpl.description,
      unitType: tpl.unitType,
      carpetSqft: tpl.carpetSqft,
      buaSqft: tpl.buaSqft,
      sbuaSqft: tpl.sbuaSqft,
      balconySqft: tpl.balconySqft,
      isCornerPlc: tpl.isCornerPlc,
    };
  });
}

export function getAxioUnitByNumber(unitNumber: string): AxioUnitSpec | null {
  const clean = String(unitNumber || "").replace(/[^0-9]/g, "").padStart(4, "0");
  const floor = parseInt(clean.slice(0, 2), 10);
  if (Number.isNaN(floor) || floor < 1 || floor > 19) return null;
  const floorUnits = getAxioUnitsForFloor(floor);
  return floorUnits.find((u) => u.unitNumber === clean) || null;
}

export function getFloorBandPricing(floor: number, category: AxioUnitCategory): {
  label: string;
  basicValue: number;
  floorPlcPercent: number;
} {
  const base = category === "1BHK" ? 6000000 : 5000000;
  if (floor <= 5) {
    return { label: "1st – 5th Floor (Base)", basicValue: base, floorPlcPercent: 0 };
  }
  if (floor <= 10) {
    return { label: "6th – 10th Floor (5% Floor PLC)", basicValue: base, floorPlcPercent: 5 };
  }
  if (floor <= 15) {
    return { label: "11th – 15th Floor (7.5% Floor PLC)", basicValue: base, floorPlcPercent: 7.5 };
  }
  if (floor <= 17) {
    return { label: "16th – 17th Floor (10% Floor PLC)", basicValue: base, floorPlcPercent: 10 };
  }
  return { label: "18th – 19th Floor (15% Floor PLC)", basicValue: base, floorPlcPercent: 15 };
}

export function calculateAxioCostSheet(
  unit: AxioUnitSpec,
  referral?: AxioReferralScheme | null
): AxioCostSheetBreakdown {
  const band = getFloorBandPricing(unit.floor, unit.category);
  const basicValue = band.basicValue;
  const floorPlcPercent = band.floorPlcPercent;
  const floorPlcAmount = Math.round((basicValue * floorPlcPercent) / 100);
  const cornerPlcPercent = unit.isCornerPlc ? 2.5 : 0;
  const cornerPlcAmount = Math.round((basicValue * cornerPlcPercent) / 100);
  const totalPlcPercent = floorPlcPercent + cornerPlcPercent;
  const totalPlcAmount = floorPlcAmount + cornerPlcAmount;
  const grossAgreementValue = basicValue + totalPlcAmount;

  let appliedReferral: AxioReferralScheme | null = null;
  let referralDiscountAmount = 0;

  if (
    referral &&
    referral.code.trim() &&
    referral.referrerFlatNo.trim() &&
    referral.discountValue > 0
  ) {
    const rawDiscount =
      referral.discountType === "PERCENT"
        ? Math.round((grossAgreementValue * referral.discountValue) / 100)
        : Math.round(referral.discountValue);
    referralDiscountAmount = Math.min(grossAgreementValue, Math.max(0, rawDiscount));
    appliedReferral = {
      ...referral,
      code: referral.code.trim().toUpperCase(),
      referrerFlatNo: referral.referrerFlatNo.trim().toUpperCase(),
    };
  }

  const agreementValue = Math.max(0, grossAgreementValue - referralDiscountAmount);

  // Additional Costs matching Area_Statement_Axio.xlsx (Sheet2 rows 20-26)
  const makeGstRow = (label: string, rateNote: string, basicCost: number, gstApplicable = true): AxioAdditionalCostRow => {
    const sgst = gstApplicable ? Math.round(basicCost * 0.09) : 0;
    const cgst = gstApplicable ? Math.round(basicCost * 0.09) : 0;
    return {
      label,
      rateNote,
      basicCost,
      sgst,
      cgst,
      totalCost: basicCost + sgst + cgst,
    };
  };

  const upfrontMaintBasic = Math.round(unit.sbuaSqft * 5 * 12);
  const waterInfraBasic = Math.round(unit.sbuaSqft * 40);
  const stampDutyBasic = Math.round(agreementValue * 0.07);

  const additionalCosts: AxioAdditionalCostRow[] = [
    makeGstRow("Maintenance Deposit One Time (IFMS)", "One-time refundable deposit", 100000, false),
    makeGstRow("Upfront Maintenance Charges (12 Months)", "₹5 / sq.ft. × 12 months (SBUA)", upfrontMaintBasic, true),
    makeGstRow("Documentation Charges", "Legal & agreement drafting", 20000, true),
    makeGstRow("Electric Substation Cost", "Dedicated HT/LT infrastructure", 50000, true),
    makeGstRow("Water Infrastructure Charges", "₹40 / sq.ft. (SBUA)", waterInfraBasic, true),
    makeGstRow(
      "Stamp Duty @ 7% (If applicable)",
      "7% of Agreement Value · Subject to change as per govt norms",
      stampDutyBasic,
      false
    ),
  ];

  const totalAdditionalCost = additionalCosts.reduce((sum, r) => sum + r.totalCost, 0);
  const grandTotal = agreementValue + totalAdditionalCost;

  return {
    unit,
    floorBandLabel: band.label,
    basicValue,
    floorPlcPercent,
    floorPlcAmount,
    cornerPlcPercent,
    cornerPlcAmount,
    totalPlcPercent,
    totalPlcAmount,
    grossAgreementValue,
    referral: appliedReferral,
    referralDiscountAmount,
    agreementValue,
    additionalCosts,
    totalAdditionalCost,
    grandTotal,
  };
}

export const FLOOR_BAND_REFERENCE = [
  { band: "1st – 5th Floor", plc: "0% (Base)", oneBhk: 6000000, studio: 5000000 },
  { band: "6th – 10th Floor", plc: "5% PLC", oneBhk: 6300000, studio: 5250000 },
  { band: "11th – 15th Floor", plc: "7.5% PLC", oneBhk: 6450000, studio: 5375000 },
  { band: "16th – 17th Floor", plc: "10% PLC", oneBhk: 6600000, studio: 5500000 },
  { band: "18th – 19th Floor", plc: "15% PLC", oneBhk: 6900000, studio: 5750000 },
] as const;
