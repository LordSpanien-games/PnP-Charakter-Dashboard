# Arbeitsprotokoll — PnP-Charakter-Dashboard

**Zweck:** Fortsetzungs-Wissen ohne erneutes Lesen des Codes. Bei jeder neuen Session
zuerst diese Datei + `git log --oneline -10` lesen, dann gezielt weiterarbeiten.

**Regel:** Diese Datei wird nach jedem abgeschlossenen Arbeitsschritt aktualisiert
(Ziel-Commit-Hash + Status + offene Punkte). Sie ersetzt das Neuanalysieren des Codes.

---

## Aktueller Stand (Stand: 2026-12-10)

| Bereich | Status | Commit |
|---------|--------|--------|
| Phase 1 (ESLint/Prettier/Vitest/Storybook) | Vitest + Prettier aktiv, ESLint offen | `4f8cb17` |
| Shadowrun Edge als verbrauchbarer Pool | ✅ fertig | `3a9effa` |
| Shadowrun Finanzen: Nuyen, Lifestyle, Kontoverlauf | ✅ fertig | `adbf2ec` |
| Shadowrun Übersicht: StatTile-Komponente, größere Feldbeschriftung | ✅ fertig | `7e41303` |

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

### Shadowrun: Finanzen, Lifestyle & Kontoverlauf (2026-12-09)
**Ziel:** Nuyen-Guthaben und Lebensstil im Dashboard bearbeiten, einen
Kontoverlauf mit Ein- und Abgängen führen und den Lifestyle per Tastendruck
(auch anteilig) abziehen können.

**Umgesetzt:**
- `src/systems/shadowrun/shadowrunFinance.ts` (neu) — reine, testbare Logik:
  `getShadowrunBalance`, `getLifestyleName/Cost`, `normalizeEntries`,
  `bookEntry`, `setBalance`, `editEntry`, `removeEntry`,
  `lifestyleDeductionAmount` (anteiliger Abzug), `parseAmountInput`
  (deutsche Schreibweise „1.234,50").
- `src/systems/shadowrun/ShadowrunFinanceCard.tsx` (neu) — Karte mit
  Guthaben-Anzeige, Lifestyle-Badges, Buttons „Voll abziehen" /
  „Halben Lifestyle" / „Teilbetrag abziehen", freier Buchung
  (Beschreibung + Betrag, Eingang/Ausgang), Kontoverlauf mit
  Bearbeiten/Löschen je Eintrag. Stammdaten (Guthaben, Lifestyle, Kosten)
  nur im Bearbeiten-Modus.
- `src/systems/shadowrun/ShadowrunPlugin.tsx` — Finanz-Karte in der Übersicht
  (ersetzt die rein lesende `CurrencyHistoryCard`), neuer Reiter
  „💰 Finanzen", Standard-Lifestyle „Mittelstand" (5.000 ¥) in `createBase`.
- `src/core/markdownExport.ts` — „Kosten/Monat" in den Finanzen-Export.
- Datenablage: Guthaben in `character.currency["¥"]`, Verlauf in
  `character.systemData.nuyenHistory`, Lifestyle in
  `systemData.lifestyle` / `systemData.lifestyleCost` (Legacy-Feldnamen
  bleiben kompatibel).

**Verifiziert:** `tsc --noEmit` sauber · 87/87 Vitest-Tests grün ·
`vite build` ok · live im Browser geprüft (halber Lifestyle 18.500 → 16.000 ¥,
freier Teilbetrag 1.250 ¥, freie Ausgabe/Eingang, Guthaben-Setzen mit
Korrekturbuchung, Lifestyle- und Kostenänderung, Buchung bearbeiten/löschen,
Reload-Persistenz).

**Fundort in der UI:** Übersicht-Reiter → Karte „Finanzen & Lifestyle" vor der
Gruppe. Zusätzlich Reiter „💰 Finanzen" in der Reiterleiste.

**Commits (file-by-file):** `cb91b59` → `bfc06c8` → `2733f42` → `955404e` →
`67d5c39` → `adbf2ec` (gepusht).

**Pitfalls (neu):**
- React 19 löst `onBlur` über das native `focusout` aus — ein
  programmatisch gesetztes `blur`-Event löst den Handler nicht aus.
  Deshalb speichern die Stammdaten-Felder bereits bei `onChange`.
- `onUpdate` in `App.tsx` merged flach: `systemData` und `currency` muessen
  bei jedem Update vollstaendig neu zusammengesetzt werden.
- `useEffect` über `[character.name, balance, …]` überschreibt eine laufende
  Eingabe beim Buchen; Effekt daher nur noch über `character.name`.

---

### Shadowrun: StatTile-Komponente & lesbarere Beschriftung (2026-12-10)
**Ziel:** Die Anzeigefelder der Übersicht (Attribute, Essenz, Initiative, Limits)
sollten ihre Optik aus einer einzigen Komponente beziehen statt aus kopierten
CSS-Klassen; die Beschriftung war auf kleinen Bildschirmen zu klein.

**Befund vorher:** Neun Attribut-Kacheln aus einer `.map()`-Schleife, daneben fünf
weitere Kacheln mit identischen, copy-pasteten Klassen — kein gemeinsames Objekt.

**Umgesetzt:**
- `src/core/uiKit.tsx` — neue Komponente `StatTile` (`label`, `value`,
  `subLabel`, `editContent`, `valueClassName`). Beschriftung von `text-[9px]
  text-zinc-500` auf `text-xs text-zinc-400` (12 px statt 9 px), Untertitel auf
  `text-[11px] text-zinc-400`, jeweils `leading-tight`. Reine Optik, keine Logik.
- `src/systems/shadowrun/ShadowrunPlugin.tsx` — Attribut- und Limit-Kacheln auf
  `StatTile` umgestellt; ca. 30 Zeilen Duplikat entfernt. Werte, Bearbeiten-Modus
  und Grid-Aufteilung unverändert.

**Verifiziert:** `tsc --noEmit` sauber (0 Fehler) · `npm run build` erfolgreich.
Auf ausdrücklichen Wunsch des Users **keine** Tests ergänzt/ausgeführt — die
Sichtprüfung und die Tests übernimmt der User selbst.

**Weitere Nutzung:** Andere Systeme können `StatTile` aus `core/uiKit` importieren,
um dieselbe Optik zu erhalten; eine Pflicht-Umstellung gab es nicht.

**Backup:** `backup_pnp_20261210-105341/` (uiKit.tsx + ShadowrunPlugin.tsx).

**Commits (file-by-file):** `4935517` → `7e41303` (gepusht).

---

### Shadowrun: Karma-Reiter nutzt dieselbe StatTile-Instanz (2026-12-10)
**Ziel:** Der Karma-Reiter sollte für die Optik dieselbe Objektinstanz
verwenden wie die Übersichtsseite statt eigener, kopierter Klassen.

**Befund vorher:** `ShadowrunKarmaView.tsx` hatte komplett eigene Kachel-Optiken
(`text-[9px]`/`text-[8px]`, eigene Farben) und zusätzlich lokale Duplikate von
`ATTR_KEYS` / `ATTR_LABELS`, die bereits in `shadowrunRules.ts` exportiert werden.

**Umgesetzt:**
- `src/core/uiKit.tsx` — `StatTile` erweitert: `variant` (`default` | `cyan` |
  `emerald` | `plain`), `size` (`sm` | `md`) und `footer` (Zusatzinhalte unter dem
  Wert, z. B. die +Karma-Buttons). Typografie liegt jetzt in zwei Lookup-Tabellen
  (`STAT_TILE_VARIANT`, `STAT_TILE_SIZE`).
- `src/systems/shadowrun/ShadowrunKarmaView.tsx` — Karma-Kacheln (Gesamt /
  Ausgegeben / Verfügbar) und Metatyp-Attribut-Kacheln auf `StatTile` umgestellt;
  lokale `ATTR_KEYS`/`ATTR_LABELS` gelöscht und stattdessen aus `shadowrunRules`
  importiert. Beschriftungen in Attribut- und Fertigkeitslisten von 8–9 px auf
  10–12 px angehoben. Logik, Berechnungen und Grid-Aufteilung unverändert.

**Verifiziert:** `tsc --noEmit` sauber (0 Fehler) · `npm run build` erfolgreich.
Keine Tests ausgeführt (User-Anweisung).

**Backup:** `backup_pnp_20261210-142906/` (uiKit.tsx + ShadowrunKarmaView.tsx).

**Commits (file-by-file):** `37229b3` → `643ed6e` (gepusht).

---

## Wiederaufnahme-Checkliste

1. `docs/worklog.md` (diese Datei) lesen — Stand und offene Punkte.
2. `git log --oneline -10` + `git status --short` — was ist tatsächlich drin?
3. Nur die Dateien anfassen, die in der Aufgabe genannt sind. **Kein** globales
   `read_file` über Plugin-Dateien; gezielt `search_files` mit Muster und `read_file`
   mit `offset`/`limit`.
4. Nach jedem abgeschlossenen Schritt: Commit (file-by-file) + Push + dieses
   Protokoll aktualisieren.
