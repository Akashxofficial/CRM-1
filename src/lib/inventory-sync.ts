import { readDealSyncMap, subscribeDealSync } from "./deal-sync";

export const INVENTORY_SYNC_STORAGE_KEY = "urbangaon_inventory_sync_v1";
export const INVENTORY_SYNC_EVENT = "urbangaon:inventory-sync";

export type SyncedUnitStatus = "AVAILABLE" | "HELD" | "BOOKED" | "SOLD" | "BLOCKED";

export interface InventoryUnitSyncRecord {
  unitNumber: string; // normalized 4-digit e.g. "0101"
  status: SyncedUnitStatus;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  bookingId?: string;
  bookingNumber?: string;
  heldByName?: string;
  heldUntil?: string;
  agreementValue?: number;
  grandTotal?: number;
  updatedAt: string;
}

export function normalizeAxioUnitNumber(raw?: string | null): string {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.length <= 4) return digits.padStart(4, "0");
  return digits.slice(0, 4);
}

export function readInventorySyncMap(): Record<string, InventoryUnitSyncRecord> {
  if (typeof window === "undefined") return {};
  const map: Record<string, InventoryUnitSyncRecord> = {};

  try {
    // 1. Direct Inventory & Customer Cost Sheet sync records
    const raw = window.localStorage.getItem(INVENTORY_SYNC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        Object.entries(parsed).forEach(([k, v]) => {
          const rec = v as Partial<InventoryUnitSyncRecord>;
          const unitNo = normalizeAxioUnitNumber(rec?.unitNumber || k);
          if (unitNo && rec?.status) {
            map[unitNo] = {
              unitNumber: unitNo,
              status: rec.status,
              customerId: rec.customerId,
              customerName: rec.customerName,
              customerPhone: rec.customerPhone,
              bookingId: rec.bookingId,
              bookingNumber: rec.bookingNumber,
              heldByName: rec.heldByName,
              heldUntil: rec.heldUntil,
              agreementValue: rec.agreementValue,
              grandTotal: rec.grandTotal,
              updatedAt: rec.updatedAt || new Date().toISOString(),
            };
          }
        });
      }
    }

    // 2. Overlay live Deal Execution statuses (BOOKED / SOLD / AVAILABLE)
    const dealMap = readDealSyncMap();
    Object.values(dealMap).forEach((deal) => {
      const unitNo = normalizeAxioUnitNumber(deal.unitNumber);
      if (!unitNo) return;
      const existing = map[unitNo];
      map[unitNo] = {
        ...existing,
        unitNumber: unitNo,
        status: deal.propertyStatus,
        customerId: deal.leadId || existing?.customerId,
        customerName: deal.customerName || existing?.customerName,
        bookingId: deal.bookingId.startsWith("lead:") ? existing?.bookingId : deal.bookingId,
        bookingNumber: deal.bookingNumber || existing?.bookingNumber,
        agreementValue: deal.agreementValue || existing?.agreementValue,
        updatedAt: deal.updatedAt || new Date().toISOString(),
      };
    });
  } catch {
    // Ignore storage read errors
  }

  return map;
}

export function writeInventoryUnitSync(
  input: Omit<InventoryUnitSyncRecord, "updatedAt"> & { previousUnitNumber?: string }
): InventoryUnitSyncRecord {
  const unitNo = normalizeAxioUnitNumber(input.unitNumber);
  const record: InventoryUnitSyncRecord = {
    unitNumber: unitNo,
    status: input.status,
    customerId: input.customerId,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    bookingId: input.bookingId,
    bookingNumber: input.bookingNumber,
    heldByName: input.heldByName,
    heldUntil: input.heldUntil,
    agreementValue: input.agreementValue,
    grandTotal: input.grandTotal,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined" && unitNo) {
    try {
      const raw = window.localStorage.getItem(INVENTORY_SYNC_STORAGE_KEY);
      const existing: Record<string, InventoryUnitSyncRecord> = raw ? JSON.parse(raw) : {};

      // If customer switched from a previous unit to a new unit, release the previous one back to AVAILABLE
      if (input.previousUnitNumber) {
        const prevNo = normalizeAxioUnitNumber(input.previousUnitNumber);
        if (prevNo && prevNo !== unitNo && existing[prevNo]?.customerId === input.customerId) {
          existing[prevNo] = {
            unitNumber: prevNo,
            status: "AVAILABLE",
            updatedAt: new Date().toISOString(),
          };
        }
      }

      existing[unitNo] = record;
      window.localStorage.setItem(INVENTORY_SYNC_STORAGE_KEY, JSON.stringify(existing));
      window.dispatchEvent(new CustomEvent(INVENTORY_SYNC_EVENT, { detail: record }));
    } catch {
      // Ignore storage write errors
    }
  }

  return record;
}

export function subscribeInventorySync(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (e.key === INVENTORY_SYNC_STORAGE_KEY) {
      onChange();
    }
  };
  const handleCustom = () => onChange();
  const unsubDeals = subscribeDealSync(onChange);

  window.addEventListener("storage", handleStorage);
  window.addEventListener(INVENTORY_SYNC_EVENT, handleCustom);
  return () => {
    unsubDeals();
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(INVENTORY_SYNC_EVENT, handleCustom);
  };
}
