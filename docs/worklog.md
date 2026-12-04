# Arbeitsprotokoll — PnP-Charakter-Dashboard

**Zweck:** Fortsetzungs-Wissen ohne erneutes Lesen des Codes. Bei jeder neuen Session
zuerst diese Datei + `git log --oneline -10` lesen, dann gezielt weiterarbeiten.

**Regel:** Diese Datei wird nach jedem abgeschlossenen Arbeitsschritt aktualisiert
(Ziel-Commit-Hash + Status + offene Punkte). Sie ersetzt das Neuanalysieren des Codes.

---

## Aktueller Stand (Stand: 2026-12-02)

| Bereich | Status | Commit |
|---------|--------|--------|
| Phase 1 (ESLint/Prettier/Vitest/Storybook) | Vitest + Prettier aktiv, ESLint offen | `4f8cb17` |
| Shadowrun Edge als verbrauchbarer Pool | ✅ fertig | `3a9effa` |

### Offen / nächste Schritte
- ESLint-Setup (Phase 1 letzter offener Punkt) — noch nicht begonnen
- `.prettierignore` + `.prettierrc` liegen uncommitted im Working Tree
- `package.json` / `package-lock.json` haben uncommittete Änderungen (Prettier/Vitest-Historie)

---

## Abgeschlossene Arbeitspakete

### Shadowrun: Edge als verbrauchbarer Pool (2026-12-02)
**Ziel:** Edge im Universal-Dashboard als aktueller Wert anzeigen, mit Abstreichen
beim Einsatz und Wiederaufladen.

**Umgesetzt:**
- `src/systems/shadowrun/shadowrunRules.ts` — `getEdgePool(resource, edgeAttribute)`:
  Maximum folgt dem EDG-Attribut, `current` wird auf `0..max` geklemmt, fehlende
  Ressource (Bestandscharakter) gilt als voll, Attributsdelta wird verrechnet.
- `src/systems/shadowrun/ShadowrunEdgeCard.tsx` — neue Karte: Zähler `current / max`,
  `ChargeTracker` zum Abhaken, Buttons „Edge verwenden (−1)“, „Aufladen (+1)“,
  „Voll aufladen“. Property `compact` blendet den Tracker aus (Kampf-Reiter).
- `src/systems/shadowrun/ShadowrunPlugin.tsx` — `resources.edge` in `createBase`
  initialisiert, in `resourceDefinitions` ergänzt, Karte in Übersicht (bei den
  Zustandsmonitoren) und im Kampf-Reiter eingebunden.
- `src/systems/shadowrun/__tests__/shadowrunEdge.test.ts` — 6 Tests für `getEdgePool`.

**Verifiziert:** `tsc --noEmit` sauber · 53/53 Vitest-Tests grün · `vite build` ok ·
Live im Browser geprüft (Abstreichen, Aufladen, Voll-aufladen, Reload-Persistenz,
EDG 6→7 ⇒ Pool 7/7).

**Fundort in der UI:** Übersicht-Reiter → unter den Zustandsmonitoren (Körperlicher /
Geistiger Schaden) steht die Edge-Karte. Kampf-Reiter → direkt unter „Initiative &
Verteidigung“, dort kompakt ohne Kästchen.

**Commits (file-by-file):** `cae415c` → `2368d77` → `f9834fb` → `3a9effa` (gepusht).

---

## Wiederaufnahme-Checkliste

1. `docs/worklog.md` (diese Datei) lesen — Stand und offene Punkte.
2. `git log --oneline -10` + `git status --short` — was ist tatsächlich drin?
3. Nur die Dateien anfassen, die in der Aufgabe genannt sind. **Kein** globales
   `read_file` über Plugin-Dateien; gezielt `search_files` mit Muster und `read_file`
   mit `offset`/`limit`.
4. Nach jedem abgeschlossenen Schritt: Commit (file-by-file) + Push + dieses
   Protokoll aktualisieren.
