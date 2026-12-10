import React, { useEffect, useState } from "react";
import { Coins, Home, Minus, Plus, Trash2, Pencil, Check, X } from "lucide-react";
import { GenericCharacter } from "../../core/types";
import {
  SHADOWRUN_UNIT,
  ShadowrunFinanceEntry,
  bookEntry,
  editEntry,
  getLifestyleCost,
  getLifestyleName,
  getShadowrunBalance,
  lifestyleDeductionAmount,
  makeFinanceId,
  normalizeEntries,
  parseAmountInput,
  removeEntry,
  setBalance,
} from "./shadowrunFinance";

export interface ShadowrunFinanceCardProps {
  character: GenericCharacter;
  isEditing: boolean;
  onUpdate: (updates: Partial<GenericCharacter>) => void;
}

const fmt = (value: number) => value.toLocaleString("de-DE");

const nowLabel = () =>
  new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

/**
 * Finanzen-Karte für Shadowrun: Guthaben, Lebensstil (inkl. anteiligem
 * Abzug per Tastendruck) und vollständiger Kontoverlauf mit Ein-/Abgängen.
 */
export const ShadowrunFinanceCard: React.FC<ShadowrunFinanceCardProps> = ({
  character,
  isEditing,
  onUpdate,
}) => {
  const entries = normalizeEntries(character.systemData.nuyenHistory);
  const balance = getShadowrunBalance(character.currency);
  const lifestyleName = getLifestyleName(character.systemData);
  const lifestyleCost = getLifestyleCost(character.systemData);

  const [entryDescription, setEntryDescription] = useState("");
  const [entryAmount, setEntryAmount] = useState("");
  const [partialInput, setPartialInput] = useState("");
  const [balanceInput, setBalanceInput] = useState(String(balance));
  const [lifestyleInput, setLifestyleInput] = useState(lifestyleName);
  const [costInput, setCostInput] = useState(String(lifestyleCost));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");

  // Bei Charakterwechsel die Eingabefelder mit den gespeicherten Werten fuellen.
  useEffect(() => {
    setBalanceInput(String(balance));
    setLifestyleInput(lifestyleName);
    setCostInput(String(lifestyleCost));
    setEntryDescription("");
    setEntryAmount("");
    setEditingId(null);
    // Nur beim Charakterwechsel zuruecksetzen - sonst wuerde eine laufende
    // Eingabe beim Buchen ueberschrieben.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.name]);

  // Das Guthaben-Feld folgt dem gespeicherten Wert (z. B. nach einer Buchung).
  useEffect(() => {
    setBalanceInput(String(balance));
  }, [balance]);

  /** Schreibt Guthaben und Kontoverlauf gemeinsam zurück (flacher Merge in App.tsx). */
  const commit = (next: { entries: ShadowrunFinanceEntry[]; balance: number }) => {
    onUpdate({
      currency: { ...(character.currency || {}), [SHADOWRUN_UNIT]: next.balance },
      systemData: { ...character.systemData, nuyenHistory: next.entries },
    });
    setBalanceInput(String(next.balance));
  };

  const updateSystemData = (patch: Record<string, unknown>) => {
    onUpdate({ systemData: { ...character.systemData, ...patch } });
  };

  /** Bucht eine Ausgabe (negativer Betrag). */
  const payLifestyle = (fraction: number, label: string) => {
    const amount = lifestyleDeductionAmount(lifestyleCost, fraction);
    if (amount <= 0) return;
    commit(
      bookEntry(entries, balance, {
        id: makeFinanceId(),
        timestamp: nowLabel(),
        description: `Lebensstil (${lifestyleName}) ${label}`,
        amount: -amount,
        detail: `${fmt(amount)} ${SHADOWRUN_UNIT}`,
      })
    );
  };

  /** Zieht einen frei gewaehlten Teilbetrag des Lebensstils ab. */
  const payPartial = () => {
    const parsed = parseAmountInput(partialInput);
    if (parsed === null || parsed <= 0) return;
    const amount = Math.min(parsed, lifestyleCost);
    commit(
      bookEntry(entries, balance, {
        id: makeFinanceId(),
        timestamp: nowLabel(),
        description: `Lebensstil (${lifestyleName}) anteilig bezahlt`,
        amount: -amount,
        detail: `${fmt(amount)} ${SHADOWRUN_UNIT}`,
      })
    );
    setPartialInput("");
  };

  /** Freie Buchung über das Eingabefeld (Ein- oder Ausgang). */
  const submitManualEntry = (direction: 1 | -1) => {
    const parsed = parseAmountInput(entryAmount);
    if (parsed === null || parsed === 0) return;
    const description = entryDescription.trim() || (direction > 0 ? "Einnahme" : "Ausgabe");
    commit(
      bookEntry(entries, balance, {
        id: makeFinanceId(),
        timestamp: nowLabel(),
        description,
        amount: direction * Math.abs(parsed),
      })
    );
    setEntryDescription("");
    setEntryAmount("");
  };

  const startEditing = (entry: ShadowrunFinanceEntry) => {
    setEditingId(entry.id);
    setEditDescription(entry.description);
    setEditAmount(String(entry.amount));
  };

  const saveEntry = (id: string) => {
    const parsed = parseAmountInput(editAmount);
    if (parsed === null) return;
    const description = editDescription.trim();
    const current = entries.find((entry) => entry.id === id);
    // Bei Lifestyle-Buchungen das Detail (Betrag) mitziehen, damit Anzeige
    // und Betrag nicht auseinanderlaufen.
    const detail =
      current?.detail && description.startsWith("Lebensstil")
        ? `${fmt(Math.abs(parsed))} ${SHADOWRUN_UNIT}`
        : current?.detail;
    commit(editEntry(entries, balance, id, { description, amount: parsed, detail }));
    setEditingId(null);
  };

  const halfCost = lifestyleDeductionAmount(lifestyleCost, 0.5);

  return (
    <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl space-y-3">
      {/* Kopf: Guthaben + Lifestyle */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-mono font-bold text-zinc-300">
          <Coins size={14} className="text-amber-400" /> Finanzen & Lifestyle
        </div>
        <div
          data-testid="finance-balance"
          className={`text-lg font-black font-mono ${
            balance < 0 ? "text-red-400" : "text-amber-400"
          }`}
        >
          {fmt(balance)} {SHADOWRUN_UNIT}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span
          data-testid="finance-lifestyle"
          className="bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded text-[11px] font-mono text-zinc-300"
        >
          <Home size={11} className="inline mr-1 text-cyan-400" />
          {lifestyleName}
        </span>
        <span
          data-testid="finance-cost"
          className="bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded text-[11px] font-mono text-zinc-300"
        >
          {fmt(lifestyleCost)} {SHADOWRUN_UNIT} / Monat
        </span>
      </div>

      {/* Schnellbezahlen: Lifestyle anteilig per Tastendruck abziehen */}
      <div className="space-y-1.5">
        <span className="text-[10px] uppercase text-zinc-500 font-mono">Lebensstil bezahlen</span>
        <div className="flex flex-wrap gap-1.5">
          <button
            data-testid="finance-pay-full"
            onClick={() => payLifestyle(1, "bezahlt")}
            disabled={lifestyleCost <= 0}
            className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded-lg border border-cyan-700 bg-cyan-950/50 text-cyan-200 hover:bg-cyan-900/60 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Minus size={11} /> Voll abziehen ({fmt(lifestyleCost)})
          </button>
          <button
            data-testid="finance-pay-half"
            onClick={() => payLifestyle(0.5, "hal bezahlt")}
            disabled={halfCost <= 0}
            className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded-lg border border-amber-700 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Minus size={11} /> Halben Lifestyle ({fmt(halfCost)})
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            value={partialInput}
            onChange={(e) => setPartialInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              payPartial();
            }}
            placeholder="Teilbetrag"
            inputMode="numeric"
            className="w-24 bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-white font-mono text-right"
          />
          <button
            data-testid="finance-pay-partial"
            onClick={payPartial}
            className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
          >
            <Minus size={11} /> Teilbetrag abziehen
          </button>
        </div>
      </div>

      {/* Freie Buchung: Ein- und Abgänge */}
      <div className="space-y-1.5">
        <span className="text-[10px] uppercase text-zinc-500 font-mono">Buchung</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            value={entryDescription}
            onChange={(e) => setEntryDescription(e.target.value)}
            placeholder="Beschreibung"
            className="flex-1 min-w-[120px] bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-white font-mono"
          />
          <input
            value={entryAmount}
            onChange={(e) => setEntryAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitManualEntry(1);
            }}
            placeholder="Betrag"
            inputMode="numeric"
            className="w-24 bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-white font-mono text-right"
          />
          <button
            onClick={() => submitManualEntry(-1)}
            className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded-lg border border-red-800 bg-red-950/40 text-red-200 hover:bg-red-900/50"
          >
            <Minus size={11} /> Ausgang
          </button>
          <button
            onClick={() => submitManualEntry(1)}
            className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded-lg border border-emerald-800 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-900/50"
          >
            <Plus size={11} /> Eingang
          </button>
        </div>
      </div>

      {/* Stammdaten-Editor (nur im Bearbeiten-Modus) */}
      {isEditing && (
        <div className="space-y-1.5 pt-1 border-t border-zinc-800">
          <span className="text-[10px] uppercase text-zinc-500 font-mono">Stammdaten</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            <div>
              <label className="block text-[9px] uppercase text-zinc-500 font-mono mb-0.5">
                Guthaben ({SHADOWRUN_UNIT})
              </label>
              <div className="flex gap-1">
                <input
                  data-testid="finance-balance-input"
                  value={balanceInput}
                  onChange={(e) => setBalanceInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    const parsed = parseAmountInput(balanceInput);
                    if (parsed === null) return;
                    commit(setBalance(entries, balance, parsed));
                  }}
                  inputMode="numeric"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-white font-mono"
                />
                <button
                  onClick={() => {
                    const parsed = parseAmountInput(balanceInput);
                    if (parsed === null) return;
                    commit(setBalance(entries, balance, parsed));
                  }}
                  className="px-2 bg-zinc-800 hover:bg-zinc-700 rounded text-[10px] font-mono text-zinc-200"
                >
                  OK
                </button>
              </div>
            </div>
            <div>
              <label className="block text-[9px] uppercase text-zinc-500 font-mono mb-0.5">
                Lebensstil
              </label>
              <input
                data-testid="finance-lifestyle-input"
                value={lifestyleInput}
                onChange={(e) => {
                  const value = e.target.value;
                  setLifestyleInput(value);
                  const trimmed = value.trim();
                  if (trimmed) updateSystemData({ lifestyle: trimmed });
                }}
                onBlur={() => {
                  // Leeres Feld auf den gespeicherten Wert zuruecksetzen.
                  if (lifestyleInput.trim()) return;
                  setLifestyleInput(lifestyleName);
                }}
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[9px] uppercase text-zinc-500 font-mono mb-0.5">
                Kosten / Monat
              </label>
              <input
                data-testid="finance-cost-input"
                value={costInput}
                onChange={(e) => {
                  const value = e.target.value;
                  setCostInput(value);
                  const parsed = parseAmountInput(value);
                  if (parsed === null || parsed < 0) return;
                  updateSystemData({ lifestyleCost: parsed });
                }}
                onBlur={() => {
                  // Ungueltige Eingabe auf den gespeicherten Wert zuruecksetzen.
                  const parsed = parseAmountInput(costInput);
                  if (parsed !== null && parsed >= 0) return;
                  setCostInput(String(lifestyleCost));
                }}
                inputMode="numeric"
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-white font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* Kontoverlauf */}
      <div className="space-y-1.5 pt-1 border-t border-zinc-800">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase text-zinc-500 font-mono">
            Kontoverlauf ({entries.length})
          </span>
          <span className="text-[10px] font-mono text-zinc-500">
            {fmt(balance)} {SHADOWRUN_UNIT}
          </span>
        </div>
        {entries.length === 0 ? (
          <p className="text-[11px] text-zinc-600 font-mono">Noch keine Buchungen.</p>
        ) : (
          <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 text-[11px] font-mono bg-black/30 border border-zinc-800 rounded px-2 py-1"
              >
                {editingId === entry.id ? (
                  <div className="flex flex-1 items-center gap-1">
                    <input
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] text-white font-mono"
                    />
                    <input
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      inputMode="numeric"
                      className="w-20 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] text-white font-mono text-right"
                    />
                    <button
                      data-testid="finance-entry-save"
                      onClick={() => saveEntry(entry.id)}
                      className="text-emerald-400 hover:text-emerald-300"
                    >
                      <Check size={13} />
                    </button>
                    <button
                      data-testid="finance-entry-cancel"
                      onClick={() => setEditingId(null)}
                      className="text-zinc-500 hover:text-zinc-300"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div data-testid="finance-entry-description" className="truncate text-zinc-300">
                        {entry.description || "—"}
                        {entry.detail ? ` (${entry.detail})` : ""}
                      </div>
                      <div className="text-[9px] text-zinc-600">
                        {entry.timestamp ? `${entry.timestamp} · ` : ""}
                        {entry.balanceAfter !== undefined
                          ? `Stand ${fmt(entry.balanceAfter)} ${SHADOWRUN_UNIT}`
                          : ""}
                      </div>
                    </div>
                    <span
                      data-testid="finance-entry-amount"
                      className={`shrink-0 font-bold ${
                        entry.amount >= 0 ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      {entry.amount >= 0 ? "+" : ""}
                      {fmt(entry.amount)}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        data-testid="finance-entry-edit"
                        onClick={() => startEditing(entry)}
                        className="text-zinc-500 hover:text-zinc-200"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        onClick={() => commit(removeEntry(entries, balance, entry.id))}
                        className="text-zinc-600 hover:text-red-400"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
