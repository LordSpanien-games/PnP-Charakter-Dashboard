import {describe, expect, it} from 'vitest';
import {normalizeWeaponData, splitDiceAndFlat} from '../pathfinderWeaponModel';
import {buildAttackProfile, rollValueKey} from '../pathfinderAttackProfile';

const legacyCtx = {
  attributes: {ST: 16, GE: 14, KO: 14, IN: 10, WE: 10, CH: 8},
  level: 5,
  classId: 'rogue',
  raceId: 'human',
  sizeMod: {attackAndAc: 0, cmbAndCmd: 0},
  sneakAttackActive: false,
  twoWeaponFighting: false,
  attackAttribute: 'GE' as const,
  characterModifiers: [],
  activeConditions: [] as string[],
  activeWeapons: [],
  inventory: [],
};

describe('splitDiceAndFlat', () => {
  it('trennt Wuerfel und Flachanteil', () => {
    expect(splitDiceAndFlat('1W6+2')).toEqual({dice: '1W6', flat: 2});
  });

  it('verträgt reine Wuerfelangaben', () => {
    expect(splitDiceAndFlat('1W6')).toEqual({dice: '1W6', flat: 0});
  });
});

describe('normalizeWeaponData – Migration alter Felder', () => {
  it('überführt alte Felder in Schadenskomponenten', () => {
    const legacy = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W8',
      extraDamage: '+1W6',
      magicBonus: 2,
      sneakAttackBonusDamage: 3,
      sneakAttackBonusAttack: 2,
    });

    expect(
      legacy.damageComponents?.map(c => `${c.kind}:${c.label}:${c.dice ?? ''}:${c.flat ?? 0}`),
    ).toEqual(['native:Nativ:1W8:0', 'magic:Magisch:+1W6:0', 'situational:Hinterhalt::3']);
  });

  it('bildet magicBonus auf enhancement ab', () => {
    const legacy = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W8',
      magicBonus: 2,
    });

    expect(legacy.enhancement).toBe(2);
  });

  it('setzt die kritische Schwelle standardmäßig auf 20', () => {
    const legacy = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W8',
      magicBonus: 2,
    });

    expect(legacy.criticalThreshold).toBe(20);
  });

  it('behandelt "+4 bei Hinterhältig" als situativen Flachbonus', () => {
    const rogueSword = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W6',
      extraDamage: '+4 bei Hinterhältig',
      magicBonus: 1,
      damageAttribute: 'ST',
    });

    expect(
      rogueSword.damageComponents?.map(
        c => `${c.id}:${c.kind}:${c.flat ?? 0}:${c.condition ?? 'always'}`,
      ),
    ).toEqual([
      'legacy-native:native:0:always',
      'legacy-sneak-conditional:situational:4:sneakAttack',
    ]);
  });

  it('zählt bedingten Waffenbonus zum Standardschaden (criticalApplies true)', () => {
    const rogueSword = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W6',
      extraDamage: '+4 bei Hinterhältig',
      magicBonus: 1,
      damageAttribute: 'ST',
    });

    expect(rogueSword.damageComponents?.find(c => c.id === 'legacy-sneak-conditional')?.criticalApplies).toBe(
      true,
    );
  });

  it('lässt "1W6 Eis" als magischen Schaden stehen', () => {
    const iceSword = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W6',
      extraDamage: '1W6 Eis',
    });

    expect(iceSword.damageComponents?.map(c => `${c.id}:${c.kind}:${c.dice ?? ''}`)).toEqual([
      'legacy-native:native:1W6',
      'legacy-magic:magic:1W6 Eis',
    ]);
  });

  it('verwendet für beide Legacy-Zweige unterschiedliche IDs', () => {
    const rogueSword = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W6',
      extraDamage: '+4 bei Hinterhältig',
      magicBonus: 1,
      damageAttribute: 'ST',
    });
    const iceSword = normalizeWeaponData({
      isMelee: true,
      baseDice: '1W6',
      extraDamage: '1W6 Eis',
    });

    const ids = new Set(
      [...(rogueSword.damageComponents || []), ...(iceSword.damageComponents || [])].map(c => c.id),
    );
    expect(ids.size).toBe(3);
  });
});

describe('Stabilität der Legacy-IDs', () => {
  it('liefert über zwei Aufrufe identische Komponenten-IDs', () => {
    const legacyA = normalizeWeaponData({isMelee: true, baseDice: '1W8', magicBonus: 2});
    const legacyB = normalizeWeaponData({isMelee: true, baseDice: '1W8', magicBonus: 2});

    expect(legacyA.damageComponents?.map(c => c.id)).toEqual(legacyB.damageComponents?.map(c => c.id));
  });

  it('liefert über zwei Aufrufe stabile Wuerfel-Keys', () => {
    const legacyA = normalizeWeaponData({isMelee: true, baseDice: '1W8', magicBonus: 2});
    const legacyB = normalizeWeaponData({isMelee: true, baseDice: '1W8', magicBonus: 2});

    expect(rollValueKey('w1::0', legacyA.damageComponents?.[0]?.id ?? '')).toBe(
      rollValueKey('w1::0', legacyB.damageComponents?.[0]?.id ?? ''),
    );
  });

  it('behält die IDs der Schadenszeilen (Eingabefelder bleiben befüllt)', () => {
    const buildDamageLineIds = () =>
      buildAttackProfile(
        {
          id: 'w1',
          name: 'Altschwert',
          category: 'weapon',
          location: 'equipped',
          isActiveWeapon: true,
          weaponData: {isMelee: true, baseDice: '1W6', magicBonus: 2, damageAttribute: 'ST'},
        },
        legacyCtx,
      ).damageLines.map(l => l.id);

    expect(buildDamageLineIds()).toEqual(buildDamageLineIds());
  });
});
