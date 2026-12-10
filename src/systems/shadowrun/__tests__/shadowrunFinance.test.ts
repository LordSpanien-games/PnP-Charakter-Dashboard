import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIFESTYLE,
  DEFAULT_LIFESTYLE_COST,
  SHADOWRUN_UNIT,
  bookEntry,
  editEntry,
  getLifestyleCost,
  getLifestyleName,
  getShadowrunBalance,
  lifestyleDeductionAmount,
  normalizeEntries,
  parseAmountInput,
  removeEntry,
  setBalance,
} from "../shadowrunFinance";

describe("getShadowrunBalance", () => {
  it("liefert 0 ohne Währungsdaten", () => {
    expect(getShadowrunBalance(undefined)).toBe(0);
    expect(getShadowrunBalance({})).toBe(0);
  });

  it("liest das Nuyen-Konto", () => {
    expect(getShadowrunBalance({ [SHADOWRUN_UNIT]: 18500 })).toBe(18500);
  });

  it("fällt auf den ersten Währungseintrag zurück", () => {
    expect(getShadowrunBalance({ Cr: 250 })).toBe(250);
  });
});

describe("Lifestyle", () => {
  it("nutzt Voreinstellungen, wenn nichts gesetzt ist", () => {
    expect(getLifestyleName({})).toBe(DEFAULT_LIFESTYLE);
    expect(getLifestyleCost({})).toBe(DEFAULT_LIFESTYLE_COST);
  });

  it("liest gesetzte Werte", () => {
    expect(getLifestyleName({ lifestyle: "Oberschicht" })).toBe("Oberschicht");
    expect(getLifestyleCost({ lifestyleCost: 12000 })).toBe(12000);
  });

  it("berechnet den anteiligen Abzug", () => {
    expect(lifestyleDeductionAmount(5000, 1)).toBe(5000);
    expect(lifestyleDeductionAmount(5000, 0.5)).toBe(2500);
    expect(lifestyleDeductionAmount(5000, 0.25)).toBe(1250);
  });

  it("begrenzt ungültige Anteile und Kosten", () => {
    expect(lifestyleDeductionAmount(5000, 2)).toBe(5000);
    expect(lifestyleDeductionAmount(5000, -1)).toBe(0);
    expect(lifestyleDeductionAmount(0, 0.5)).toBe(0);
    expect(lifestyleDeductionAmount(-100, 0.5)).toBe(0);
  });

  it("rundet halbe Kosten kaufmännisch", () => {
    expect(lifestyleDeductionAmount(3333, 0.5)).toBe(1667);
  });
});

describe("parseAmountInput", () => {
  it("akzeptiert einfache Zahlen", () => {
    expect(parseAmountInput("500")).toBe(500);
    expect(parseAmountInput("-250")).toBe(-250);
    expect(parseAmountInput(" 42 ")).toBe(42);
  });

  it("akzeptiert deutsche Schreibweise", () => {
    expect(parseAmountInput("1.234")).toBe(1234);
    expect(parseAmountInput("1.234,50")).toBe(1234.5);
  });

  it("lehnt ungültige Eingaben ab", () => {
    expect(parseAmountInput("")).toBeNull();
    expect(parseAmountInput("abc")).toBeNull();
    expect(parseAmountInput("12abc")).toBeNull();
  });
});

describe("normalizeEntries", () => {
  it("liefert bei fehlender Historie eine leere Liste", () => {
    expect(normalizeEntries(undefined)).toEqual([]);
    expect(normalizeEntries("kein Array")).toEqual([]);
  });

  it("ergänzt fehlende IDs und entfernt ungültige Beträge", () => {
    const result = normalizeEntries([
      { description: "Lohn", amount: 500 },
      { id: "x2", description: "Miete", amount: "unfug" },
      null,
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].id).toBeTruthy();
    expect(result[0].amount).toBe(500);
    expect(result[1].id).toBe("x2");
    expect(result[1].amount).toBe(0);
  });
});

describe("bookEntry", () => {
  const entries = normalizeEntries([
    { id: "1", description: "Lohn", amount: 1000, balanceAfter: 1000 },
  ]);

  it("bucht eine Ausgabe und senkt den Kontostand", () => {
    const result = bookEntry(entries, 1000, {
      id: "2",
      description: "Lebensstil",
      amount: -500,
    });
    expect(result.balance).toBe(500);
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0].id).toBe("2");
    expect(result.entries[0].balanceAfter).toBe(500);
  });

  it("bucht einen Eingang", () => {
    const result = bookEntry(entries, 1000, {
      id: "2",
      description: "Auftrag",
      amount: 250,
    });
    expect(result.balance).toBe(1250);
    expect(result.entries[0].balanceAfter).toBe(1250);
  });
});

describe("setBalance", () => {
  it("setzt das Guthaben und protokolliert die Differenz", () => {
    const result = setBalance([], 1000, 2500);
    expect(result.balance).toBe(2500);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].amount).toBe(1500);
  });

  it("erzeugt keine Buchung, wenn sich nichts ändert", () => {
    const result = setBalance([], 1000, 1000);
    expect(result.entries).toHaveLength(0);
    expect(result.balance).toBe(1000);
  });
});

describe("editEntry", () => {
  // Neueste Buchung steht vorne. Startsaldo 0, deshalb: -500 dann +1000 => 500.
  const entries = normalizeEntries([
    { id: "2", description: "Lohn", amount: 1000, balanceAfter: 500 },
    { id: "1", description: "Miete", amount: -500, balanceAfter: -500 },
  ]);

  it("ändert den Betrag und korrigiert Guthaben sowie Stände", () => {
    const result = editEntry(entries, 500, "1", { amount: -700 });
    expect(result.balance).toBe(300);
    expect(result.entries[0].balanceAfter).toBe(300);
    expect(result.entries[1].balanceAfter).toBe(-700);
  });

  it("ändert nur die Beschreibung ohne Guthabenseffekt", () => {
    const result = editEntry(entries, 500, "1", { description: "Wohnung" });
    expect(result.balance).toBe(500);
    expect(result.entries[1].description).toBe("Wohnung");
  });

  it("ignoriert unbekannte IDs", () => {
    const result = editEntry(entries, 500, "gibtsnicht", { amount: -1 });
    expect(result.balance).toBe(500);
    expect(result.entries).toHaveLength(2);
  });
});

describe("removeEntry", () => {
  const entries = normalizeEntries([
    { id: "2", description: "Lohn", amount: 1000, balanceAfter: 500 },
    { id: "1", description: "Miete", amount: -500, balanceAfter: -500 },
  ]);

  it("nimmt die Buchung zurück und korrigiert die Stände", () => {
    const result = removeEntry(entries, 500, "1");
    expect(result.balance).toBe(1000);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].balanceAfter).toBe(1000);
  });

  it("ignoriert unbekannte IDs", () => {
    const result = removeEntry(entries, 500, "gibtsnicht");
    expect(result.balance).toBe(500);
    expect(result.entries).toHaveLength(2);
  });
});
