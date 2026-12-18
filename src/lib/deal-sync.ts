import { DealStageKey, getDealStageMeta, normalizeDealStage } from "./deal-blueprint";

export const DEAL_SYNC_STORAGE_KEY = "urbangaon_deal_sync_v1";
export const LEGACY_DEAL_STAGES_KEY = "urbangaon_deal_stages_v1";
export const DEAL_SYNC_EVENT = "urbangaon:deal-sync";

export interface DealSyncRecord {
  bookingId: string;
  leadId?: string;
  bookingNumber?: string;
  customerName?: string;
  unitNumber?: string;
  agreementValue?: number;
  stage: DealStageKey;
  propertyStatus: "BOOKED" | "SOLD" | "AVAILABLE";
  updatedAt: string;
}

export function derivePropertyStatusFromStage(stage: DealStageKey): "BOOKED" | "SOLD" | "AVAILABLE" {
  const meta = getDealStageMeta(stage);
  if (meta.propertyStatusTrigger === "SOLD") return "SOLD";
  if (meta.propertyStatusTrigger === "AVAILABLE") return "AVAILABLE";
  return "BOOKED";
}

export function readDealSyncMap(): Record<string, DealSyncRecord> {
  if (typeof window === "undefined") return {};
  const map: Record<string, DealSyncRecord> = {};

  try {
    // 1. Read legacy map first
    const legacyRaw = window.localStorage.getItem(LEGACY_DEAL_STAGES_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (legacyParsed && typeof legacyParsed === "object") {
        Object.entries(legacyParsed).forEach(([id, st]) => {
          const normalized = normalizeDealStage(String(st));
          map[id] = {
            bookingId: id,
            stage: normalized,
            propertyStatus: derivePropertyStatusFromStage(normalized),
            updatedAt: new Date().toISOString(),
          };
        });
      }
    }

    // 2. Overlay unified sync records
    const raw = window.localStorage.getItem(DEAL_SYNC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        Object.entries(parsed).forEach(([key, rec]) => {
          const r = rec as Partial<DealSyncRecord>;
          if (r && r.stage) {
            const normalized = normalizeDealStage(r.stage);
            map[key] = {
              bookingId: r.bookingId || key,
              leadId: r.leadId,
              bookingNumber: r.bookingNumber,
              customerName: r.customerName,
              unitNumber: r.unitNumber,
              agreementValue: r.agreementValue,
              stage: normalized,
              propertyStatus: derivePropertyStatusFromStage(normalized),
              updatedAt: r.updatedAt || new Date().toISOString(),
            };
          }
        });
      }
    }
  } catch {
    // Ignore storage read errors
  }

  return map;
}

export function writeDealSyncRecord(input: {
  bookingId: string;
  leadId?: string;
  bookingNumber?: string;
  customerName?: string;
  unitNumber?: string;
  agreementValue?: number;
  stage: DealStageKey;
}): DealSyncRecord {
  const normalized = normalizeDealStage(input.stage);
  const record: DealSyncRecord = {
    bookingId: input.bookingId,
    leadId: input.leadId,
    bookingNumber: input.bookingNumber,
    customerName: input.customerName,
    unitNumber: input.unitNumber,
    agreementValue: input.agreementValue,
    stage: normalized,
    propertyStatus: derivePropertyStatusFromStage(normalized),
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      const existing = readDealSyncMap();
      existing[record.bookingId] = record;
      window.localStorage.setItem(DEAL_SYNC_STORAGE_KEY, JSON.stringify(existing));

      // Keep legacy map updated for full backward compatibility
      const legacy = JSON.parse(window.localStorage.getItem(LEGACY_DEAL_STAGES_KEY) || "{}");
      legacy[record.bookingId] = normalized;
      if (record.leadId) {
        legacy[`lead:${record.leadId}`] = normalized;
      }
      window.localStorage.setItem(LEGACY_DEAL_STAGES_KEY, JSON.stringify(legacy));

      // Broadcast same-tab real-time event
      window.dispatchEvent(new CustomEvent(DEAL_SYNC_EVENT, { detail: record }));
    } catch {
      // Ignore storage write errors
    }
  }

  return record;
}

export function findSyncedDealRecord(
  bookingId?: string | null,
  leadId?: string | null
): DealSyncRecord | null {
  const map = readDealSyncMap();
  if (bookingId && map[bookingId]) return map[bookingId];
  if (leadId) {
    const byLead = Object.values(map).find((r) => r.leadId === leadId);
    if (byLead) return byLead;
    if (map[`lead:${leadId}`]) return map[`lead:${leadId}`];
  }
  return null;
}

export function subscribeDealSync(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (e.key === DEAL_SYNC_STORAGE_KEY || e.key === LEGACY_DEAL_STAGES_KEY) {
      onChange();
    }
  };
  const handleCustom = () => onChange();

  window.addEventListener("storage", handleStorage);
  window.addEventListener(DEAL_SYNC_EVENT, handleCustom);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(DEAL_SYNC_EVENT, handleCustom);
  };
}
