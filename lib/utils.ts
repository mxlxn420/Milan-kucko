import { format } from "date-fns";
import { hu } from "date-fns/locale";
import type { PricingRule } from "@/types";

export const CLEANING_FEE      = 0;   // jelenleg nem számítjuk fel
export const TOURIST_TAX       = 700;   // per fő / éj
export const MAX_GUESTS        = 4;

// Robustus dátum összehasonlítás: a tárolt dateFrom/dateTo lehet 22:00 UTC
// (ha DayPicker toISOString()-gel lett mentve Magyarországról), ezért
// helyi dátumstringet hasonlítunk, nem UTC timestampet.
function toDateStr(d: Date | string): string {
  return format(typeof d === "string" ? new Date(d) : d, "yyyy-MM-dd");
}

// ── Lezárt napok (BlockedPeriod) ─────────────────────────────────
// A BlockedPeriod dateFrom…dateTo MINDKÉT végét beleértve zárt napokat jelent
// (21–22. zárás = 21. és 22. is zárva, azokra az éjszakákra nem lehet foglalni).

const DAY_MS = 24 * 60 * 60 * 1000;

/** Tárolt dátumból (UTC éjfél vagy 22:00 UTC) időzónától független yyyy-MM-dd nap. */
export function blockedDayKey(d: Date | string): string {
  const t = (typeof d === "string" ? new Date(d) : d).getTime();
  return new Date(t + 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** yyyy-MM-dd napkulcs eltolása n nappal (UTC-ben, óraátállítástól függetlenül). */
export function addDaysToKey(key: string, n: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Egy zárt időszak összes napja yyyy-MM-dd formában, mindkét végét beleértve. */
export function closedDayKeys(dateFrom: Date | string, dateTo: Date | string): string[] {
  const keys: string[] = [];
  const last = blockedDayKey(dateTo);
  for (let k = blockedDayKey(dateFrom); k <= last; k = addDaysToKey(k, 1)) keys.push(k);
  return keys;
}

/** yyyy-MM-dd napkulcsból UTC éjfél Date (adatbázisba / összehasonlításhoz). */
export function keyToUtcDate(key: string): Date {
  return new Date(`${key}T00:00:00Z`);
}

export function getApplicablePricingRule(
  checkIn: Date,
  checkOut: Date,
  rules: PricingRule[]
): PricingRule | null {
  const active = rules.filter((r) => r.isActive);
  const period = active
    .filter((r) => r.dateFrom && r.dateTo)
    .sort((a, b) => b.priority - a.priority);

  const ciStr = toDateStr(checkIn);
  const coStr = toDateStr(checkOut);

  for (const rule of period) {
    const fromStr = toDateStr(rule.dateFrom!);
    const toStr   = toDateStr(rule.dateTo!);
    if (
      (ciStr >= fromStr && ciStr <= toStr) ||
      (coStr >= fromStr && coStr <= toStr)
    ) return rule;
  }
  return active.find((r) => !r.dateFrom && !r.dateTo) ?? null;
}

export function getRuleForNight(date: Date, rules: PricingRule[]): PricingRule | null {
  const active  = rules.filter((r) => r.isActive).sort((a, b) => b.priority - a.priority);
  const dateStr = toDateStr(date);
  return (
    active.find((r) => {
      if (!r.dateFrom || !r.dateTo) return false;
      return dateStr >= toDateStr(r.dateFrom) && dateStr <= toDateStr(r.dateTo);
    }) ?? active.find((r) => !r.dateFrom && !r.dateTo) ?? null
  );
}

/** A foglaláshoz JSON-ként tárolt extra szolgáltatások normalizálása (emailekhez). */
export function parseStoredExtraServices(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const s = (raw ?? {}) as Record<string, unknown>;
    return {
      name:        String(s.name ?? ""),
      total:       Number(s.total ?? 0),
      quantity:    s.quantity != null ? Number(s.quantity) : undefined,
      nights:      s.nights   != null ? Number(s.nights)   : undefined,
      price:       s.price    != null ? Number(s.price)    : undefined,
      pricingType: typeof s.pricingType === "string" ? s.pricingType : undefined,
    };
  });
}

export function getNightRateFromRule(rule: PricingRule, date: Date, personCount: number): number {
  const isWeekend = [5, 6].includes(date.getDay());
  let tier1to2: number, tier3: number, tier4: number;
  if (isWeekend) {
    const wkday3 = rule.price3 > 0 ? rule.price3 : rule.pricePerNight;
    const wkday4 = rule.price4 > 0 ? rule.price4 : wkday3;
    tier1to2 = rule.weekendPrice > 0 ? rule.weekendPrice : rule.pricePerNight;
    tier3 = rule.weekendPrice3 > 0 ? rule.weekendPrice3 : wkday3;
    tier4 = rule.weekendPrice4 > 0 ? rule.weekendPrice4 : wkday4;
  } else {
    tier1to2 = rule.pricePerNight;
    tier3 = rule.price3 > 0 ? rule.price3 : tier1to2;
    tier4 = rule.price4 > 0 ? rule.price4 : tier3;
  }
  return personCount >= 4 ? tier4 : personCount >= 3 ? tier3 : tier1to2;
}

export function getAdminNightBreakdown(
  checkIn: Date,
  checkOut: Date,
  rules: PricingRule[],
  personCount: number
): { count: number; rate: number }[] {
  const groups: { count: number; rate: number }[] = [];
  const cur = new Date(checkIn);
  while (cur < checkOut) {
    const rule = getRuleForNight(cur, rules);
    const rate = rule ? getNightRateFromRule(rule, cur, personCount) : 0;
    if (groups.length > 0 && groups[groups.length - 1].rate === rate) {
      groups[groups.length - 1].count++;
    } else {
      groups.push({ count: 1, rate });
    }
    cur.setDate(cur.getDate() + 1);
  }
  return groups;
}

export function formatDateHu(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "yyyy. MMMM d.", { locale: hu });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("hu-HU", {
    style: "currency", currency: "HUF",
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount);
}