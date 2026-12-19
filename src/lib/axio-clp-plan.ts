export interface AxioCLPStage {
  srNo: number;
  stage: string;
  percentage: number;
  code: string;
  category: "BOOKING" | "FOUNDATION" | "LOWER_SLAB" | "UPPER_SLAB" | "FINISHING";
  extraNote?: string;
}

export const URBANGAON_AXIO_CLP_STAGES: AxioCLPStage[] = [
  { srNo: 1, stage: "At the Time of Booking", percentage: 10, code: "MS_BOOKING", category: "BOOKING" },
  { srNo: 2, stage: "45 Days of Booking", percentage: 10, code: "MS_45DAYS", category: "BOOKING" },
  { srNo: 3, stage: "On Casting of Stilt Floor", percentage: 10, code: "MS_STILT", category: "FOUNDATION" },
  { srNo: 4, stage: "On Casting of 5th Floor", percentage: 10, code: "MS_SLAB_5", category: "LOWER_SLAB" },
  { srNo: 5, stage: "On Casting of 10th Floor", percentage: 10, code: "MS_SLAB_10", category: "LOWER_SLAB" },
  { srNo: 6, stage: "On Casting of 14th Floor", percentage: 10, code: "MS_SLAB_14", category: "UPPER_SLAB" },
  { srNo: 7, stage: "On Casting of 18th Floor", percentage: 10, code: "MS_SLAB_18", category: "UPPER_SLAB" },
  { srNo: 8, stage: "On Casting of External Plaster", percentage: 10, code: "MS_EXT_PLASTER", category: "FINISHING" },
  { srNo: 9, stage: "On Casting of Interior Work", percentage: 10, code: "MS_INTERIOR", category: "FINISHING" },
  {
    srNo: 10,
    stage: "30 Days Before Possession",
    percentage: 10,
    code: "MS_POSSESSION",
    category: "FINISHING",
    extraNote: "+ Extra Charges + Stamp Duty + GST",
  },
];

export const TOTAL_AXIO_CLP_PERCENTAGE = URBANGAON_AXIO_CLP_STAGES.reduce((acc, s) => acc + s.percentage, 0); // 100%
