import React, { FC } from "react";
import { Minus, Plus, Zap } from "lucide-react";
import { GenericCharacter } from "../../core/types";
import { ChargeTracker } from "../../core/uiKit";
import { getEdgePool } from "./shadowrunRules";

export interface ShadowrunEdgeCardProps {
  character: GenericCharacter;
  onUpdate: (updates: Partial<GenericCharacter>) => void;
  /** Kompaktvariante für den Kampf-Reiter: nur Zähler + Schnellaktionen. */
  compact?: boolean;
}

/**
 * Edge als verbrauchbarer Pool:
 * - Das Maximum ist immer das EDG-Attribut (Attributssteigerungen wirken sofort).
 * - Einzelne Edge-Punkte lassen sich abhaken (verbrauchen) und wieder aufladen.
 * - Der Wert wird in `resources.edge` gespeichert und überlebt Reload/Export.
 */
export const ShadowrunEdgeCard: FC<ShadowrunEdgeCardProps> = ({
  character,
  onUpdate,
  compact = false,
}) => {
  const edgeAttribute = Math.max(0, Math.floor(Number(character.attributes.EDG) || 0));
  const edge = getEdgePool(character.resources.edge, edgeAttribute);

  const setCurrent = (value: number) => {
    const max = edge.max;
    const current = Math.min(max, Math.max(0, Math.round(value)));
    onUpdate({ resources: { ...character.resources, edge: { current, max } } });
  };

  const btnBase =
    "flex items-center gap-1 px-2 py-1 text-[10px] font-mono rounded-lg border transition-colors disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-[9px] uppercase text-zinc-500 font-mono">
          <Zap size={12} className="text-amber-400" /> Edge
        </div>
        <div className="text-sm font-mono font-bold text-amber-300">
          {edge.current} / {edge.max}
        </div>
      </div>

      {!compact && (
        <>
          <ChargeTracker current={edge.current} max={edge.max} onToggle={setCurrent} />
          <p className="text-[9px] text-zinc-600 font-mono">
            Gefülltes Kästchen anklicken = Edge verbrauchen · leeres Kästchen = wiederherstellen
          </p>
        </>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setCurrent(edge.current - 1)}
          disabled={edge.current <= 0}
          className={`${btnBase} bg-amber-700/40 hover:bg-amber-600/50 text-amber-200 border-amber-800/60`}
        >
          <Minus size={12} /> Edge verwenden (−1)
        </button>
        <button
          type="button"
          onClick={() => setCurrent(edge.current + 1)}
          disabled={edge.current >= edge.max}
          className={`${btnBase} bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border-zinc-700`}
        >
          <Plus size={12} /> Aufladen (+1)
        </button>
        <button
          type="button"
          onClick={() => setCurrent(edge.max)}
          disabled={edge.current >= edge.max}
          className={`${btnBase} bg-emerald-800/40 hover:bg-emerald-700/50 text-emerald-200 border-emerald-800/60`}
        >
          Voll aufladen
        </button>
      </div>
    </div>
  );
};
