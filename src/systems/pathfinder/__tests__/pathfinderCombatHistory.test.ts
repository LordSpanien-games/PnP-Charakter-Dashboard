import {describe, expect, it} from 'vitest';
import {
  appendCombatHistory,
  formatCombatHistoryLabel,
  formatCombatHistoryTime,
  makeCombatHistoryEntry,
  readCombatHistory,
  sumCombatHistory,
} from '../pathfinderCombatHistory';
import {GenericCharacter} from '../../../core/types';

const hitA = makeCombatHistoryEntry(
  {weaponName: 'Schurkenschwert', handLabel: 'Haupthand', attackBonus: 7, damage: 18, critical: false, status: ''},
  '2026-11-26T13:30:00.000Z',
);
const hitB = makeCombatHistoryEntry(
  {weaponName: 'Schurkenschwert', handLabel: 'Haupthand', attackBonus: 2, damage: 24, critical: true, status: 'blutend'},
  '2026-11-26T13:31:00.000Z',
);

describe('makeCombatHistoryEntry', () => {
  it('vergibt ID und Zeitpunkt', () => {
    expect([typeof hitA.id === 'string' && hitA.id.length > 0, hitA.timestamp]).toEqual([
      true,
      '2026-11-26T13:30:00.000Z',
    ]);
  });
});

describe('appendCombatHistory', () => {
  it('stellt die neuesten Schläge nach vorn', () => {
    const history = appendCombatHistory(appendCombatHistory([], hitA), hitB);

    expect(history.map(h => h.id)).toEqual([hitB.id, hitA.id]);
  });
});

describe('sumCombatHistory', () => {
  it('summiert den Schaden aller Einträge', () => {
    const history = appendCombatHistory(appendCombatHistory([], hitA), hitB);

    expect(sumCombatHistory(history)).toBe(42);
  });

  it('summiert eine leere Liste zu 0', () => {
    expect(sumCombatHistory([])).toBe(0);
  });
});

describe('formatCombatHistoryLabel', () => {
  it('zeigt Angriffsbonus und Schaden', () => {
    expect(formatCombatHistoryLabel(hitA)).toBe('Schurkenschwert +7 · 18 Schaden');
  });

  it('vermeidet doppeltes Vorzeichen bei negativem Bonus', () => {
    const hit = makeCombatHistoryEntry({
      weaponName: 'Keule',
      handLabel: 'Haupthand',
      attackBonus: -2,
      damage: 4,
      critical: false,
      status: '',
    });

    expect(formatCombatHistoryLabel(hit)).toBe('Keule -2 · 4 Schaden');
  });
});

describe('formatCombatHistoryTime', () => {
  it('formatiert als HH:MM', () => {
    expect(/^([01]\d|2[0-3]):[0-5]\d$/.test(formatCombatHistoryTime(hitA.timestamp))).toBe(true);
  });

  it('zeigt bei kaputtem Zeitstempel einen Platzhalter', () => {
    expect(formatCombatHistoryTime('kaputt')).toBe('--:--');
  });
});

describe('readCombatHistory', () => {
  it('liest die Historie aus den Systemdaten', () => {
    const history = appendCombatHistory(appendCombatHistory([], hitA), hitB);
    const character = {systemData: {combatHistory: history}} as unknown as GenericCharacter;

    expect(readCombatHistory(character).length).toBe(2);
  });

  it('liefert bei altem Charakter ohne Feld eine leere Liste', () => {
    const character = {systemData: {}} as unknown as GenericCharacter;

    expect(readCombatHistory(character)).toEqual([]);
  });

  it('liefert bei kaputten Systemdaten eine leere Liste', () => {
    const character = {systemData: {combatHistory: 'kaputt'}} as unknown as GenericCharacter;

    expect(readCombatHistory(character)).toEqual([]);
  });

  it('erhält Krit und Status im Eintrag', () => {
    const history = appendCombatHistory(appendCombatHistory([], hitA), hitB);

    expect([history[0].critical, history[0].status]).toEqual([true, 'blutend']);
  });
});
