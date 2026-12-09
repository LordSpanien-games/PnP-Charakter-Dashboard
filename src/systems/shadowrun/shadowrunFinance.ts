import { CurrencyData } from "../../core/types";

/** Währungseinheit der Shadowrun-Welt: Nuyen. */
export const SHADOWRUN_UNIT = "¥";

/** Voreinstellungen wie im Legacy-Dashboard (Shadowrun-Standardcharakter). */
export const DEFAULT_LIFESTYLE = "Mittelstand";
export const DEFAULT_LIFESTYLE_COST = 5000;

/** Ein Buchungseintrag im Kontoverlauf. */
export interface ShadowrunFinanceEntry {
  id: string;
  description: string;
  /** Negativ = Ausgang (z. B. Lebensstil), positiv = Eingang. */
  amount: number;
  /** Kontostand nach dieser Buchung. */
  balanceAfter?: number;
  detail?: string;
  timestamp?: string;
}

/** Erzeugt eine ID für einen Verlaufseintrag. */
export const makeFinanceId = (): string =>
  `nuyen_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

/**
 * Liest eine Zahl aus einem Eingabefeld. Akzeptiert deutsche Schreibweise
 * ("1.234,50") und einfache Zahlen. Gibt null zurück, wenn der Wert ungültig ist.
 */
export const parseAmountInput = (raw: string): number | null => {
  const cleaned = raw.trim().replace(/\s/g, "");
  if (!cleaned) return null;
  let normalized = cleaned;
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, "");
  } else {
    normalized = cleaned.replace(",", ".");
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
};

/** Aktueller Kontostand (Nuyen). */
export const getShadowrunBalance = (currency?: CurrencyData): number => {
  if (!currency) return 0;
  const direct = currency[SHADOWRUN_UNIT];
  if (typeof direct === "number" && Number.isFinite(direct)) return direct;
  const fallback = Object.values(currency).find((v) => typeof v === "number" && Number.isFinite(v));
  return fallback ?? 0;
};

/** Name des Lebensstils (mit Voreinstellung). */
export const getLifestyleName = (systemData: Record<string, unknown>): string => {
  const value = systemData.lifestyle;
  return typeof value === "string" && value.trim() ? value.trim() : DEFAULT_LIFESTYLE;
};

/** Monatliche Kosten des Lebensstils (mit Voreinstellung). */
export const getLifestyleCost = (systemData: Record<string, unknown>): number => {
  const value = systemData.lifestyleCost;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return DEFAULT_LIFESTYLE_COST;
};

/** Normalisiert gespeicherte Verlaufseinträge (Bestandscharaktere, Legacy-Import). */
export const normalizeEntries = (raw: unknown): ShadowrunFinanceEntry[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => !!entry && typeof entry === "object")
    .map((entry: any) => {
      const amount = Number(entry.amount);
      const balanceAfter = Number(entry.balanceAfter);
      return {
        id: typeof entry.id === "string" && entry.id ? entry.id : makeFinanceId(),
        description: typeof entry.description === "string" ? entry.description : "",
        amount: Number.isFinite(amount) ? amount : 0,
        balanceAfter: Number.isFinite(balanceAfter) ? balanceAfter : undefined,
        detail: typeof entry.detail === "string" ? entry.detail : undefined,
        timestamp: typeof entry.timestamp === "string" ? entry.timestamp : undefined,
      };
    });
};

/**
 * Verschiebt die Saldiowerte aller Buchungen bis einschließlich des angegebenen
 * Index (neueste Buchungen stehen im Array vorne).
 */
const shiftBalanceAfters = (
  entries: ShadowrunFinanceEntry[],
  maxIndex: number,
  delta: number
): ShadowrunFinanceEntry[] =>
  entries.map((entry, index) =>
    index <= maxIndex && entry.balanceAfter !== undefined
      ? { ...entry, balanceAfter: entry.balanceAfter + delta }
      : entry
  );

/** Bucht eine Ein- oder Ausgabe und aktualisiert den Kontostand. */
export const bookEntry = (
  entries: ShadowrunFinanceEntry[],
  balance: number,
  entry: Omit<ShadowrunFinanceEntry, "balanceAfter">
): { entries: ShadowrunFinanceEntry[]; balance: number } => {
  const newBalance = balance + entry.amount;
  return {
    entries: [{ ...entry, balanceAfter: newBalance }, ...entries],
    balance: newBalance,
  };
};

/**
 * Setzt den Kontostand direkt. Die Differenz wird als Korrektur gebucht,
 * damit der Kontoverlauf vollständig bleibt.
 */
export const setBalance = (
  entries: ShadowrunFinanceEntry[],
  balance: number,
  newBalance: number,
  entry?: Omit<ShadowrunFinanceEntry, "balanceAfter">
): { entries: ShadowrunFinanceEntry[]; balance: number } => {
  const delta = newBalance - balance;
  if (delta === 0) return { entries, balance };
  return bookEntry(entries, balance, {
    id: makeFinanceId(),
    description: entry?.description ?? "Guthaben angepasst",
    amount: delta,
    detail: entry?.detail,
    timestamp: entry?.timestamp,
  });
};

/** Ändert eine bestehende Buchung und korrigiert Guthaben sowie Folgestände. */
export const editEntry = (
  entries: ShadowrunFinanceEntry[],
  balance: number,
  id: string,
  patch: { description?: string; amount?: number; detail?: string }
): { entries: ShadowrunFinanceEntry[]; balance: number } => {
  const index = entries.findIndex((entry) => entry.id === id);
  if (index === -1) return { entries, balance };
  const current = entries[index];
  const nextAmount = patch.amount !== undefined ? patch.amount : current.amount;
  const delta = nextAmount - current.amount;
  const patched = entries.map((entry, i) =>
    i === index ? { ...entry, ...patch, amount: nextAmount } : entry
  );
  return {
    entries: shiftBalanceAfters(patched, index, delta),
    balance: balance + delta,
  };
};

/** Löscht eine Buchung und nimmt ihre Wirkung auf das Guthaben zurück. */
export const removeEntry = (
  entries: ShadowrunFinanceEntry[],
  balance: number,
  id: string
): { entries: ShadowrunFinanceEntry[]; balance: number } => {
  const index = entries.findIndex((entry) => entry.id === id);
  if (index === -1) return { entries, balance };
  const current = entries[index];
  const remaining = entries.filter((_, i) => i !== index);
  const delta = -current.amount;
  return {
    entries: shiftBalanceAfters(remaining, index - 1, delta),
    balance: balance + delta,
  };
};

/**
 * Betrag, der beim anteiligen Bezahlen des Lebensstils abgebucht wird.
 * `fraction` = 1 (voll) bis 0 (kein Abzug), z. B. 0.5 für die Hälfte.
 */
export const lifestyleDeductionAmount = (cost: number, fraction: number): number => {
  if (!Number.isFinite(cost) || cost <= 0) return 0;
  const factor = Math.max(0, Math.min(1, fraction));
  return Math.round(cost * factor);
};
