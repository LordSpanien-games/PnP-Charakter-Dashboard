import {describe, expect, it} from 'vitest';
import {
  buildAttackProfile,
  buildAttackSequence,
  computeRowDamage,
  formatRollPlan,
  getTwoWeaponPenalties,
  rollValueKey,
} from '../pathfinderAttackProfile';
import {InventoryItem} from '../../../core/types';

const attrs = {ST: 16, GE: 14, KO: 14, IN: 10, WE: 10, CH: 8};

const ctxBase = {
  attributes: attrs,
  level: 5,
  classId: 'rogue',
  raceId: 'human',
  sizeMod: {attackAndAc: 0, cmbAndCmd: 0},
  sneakAttackActive: false,
  twoWeaponFighting: false,
  attackAttribute: 'GE' as const,
  characterModifiers: [],
  activeConditions: [] as string[],
  activeWeapons: [] as InventoryItem[],
  inventory: [] as InventoryItem[],
};

// ── Waffen für die Tests ────────────────────────────────────
const swordPlus2: InventoryItem = {
  id: 'w1',
  name: 'Kurzschwert +2',
  category: 'weapon',
  location: 'equipped',
  isActiveWeapon: true,
  weaponData: {
    isMelee: true,
    weaponSlot: 'primary',
    enhancement: 2,
    criticalThreshold: 20,
    damageAttribute: 'ST',
    supportsOneHanded: true,
    supportsTwoHanded: false,
    damageComponents: [
      {id: 'c-native', label: 'Nativ', kind: 'native', dice: '1W6', criticalApplies: true},
    ],
  },
};

const magicSword: InventoryItem = {
  ...swordPlus2,
  id: 'w2',
  name: 'Kurzschwert +1 (magisch)',
  weaponData: {
    ...swordPlus2.weaponData!,
    enhancement: 1,
    damageComponents: [
      {id: 'c-n', label: 'Nativ', kind: 'native', dice: '1W6', criticalApplies: true},
      {id: 'c-m', label: 'Magisch', kind: 'magic', dice: '1W6', criticalApplies: true},
    ],
  },
};

const plainSword: InventoryItem = {
  id: 'w6',
  name: 'Kurzschwert',
  category: 'weapon',
  location: 'equipped',
  weaponData: {
    isMelee: true,
    weaponSlot: 'primary',
    damageAttribute: 'ST',
    supportsOneHanded: true,
    damageComponents: [
      {id: 'c-n', label: 'Nativ', kind: 'native', dice: '1W6', criticalApplies: true},
    ],
  },
};

describe('Angriffsprofil', () => {
  it('rechnet Enhancement in Angriff und Schaden ein', () => {
    const profile = buildAttackProfile(swordPlus2, ctxBase);

    // BAB 3 + GE 2 + ENH 2
    expect(profile.attackRolls[0]).toBe(7);
    expect(profile.damageSummary).toBe('1W6+5'); // ST 3 + ENH 2
  });

  it('behandelt Krit als Zusatzwurf und verdoppelt nicht', () => {
    const profile = buildAttackProfile(swordPlus2, ctxBase);

    expect(profile.criticalSummary).toBe('1W6+5');
    expect(profile.criticalThreshold).toBe(20);
  });

  it('erhöht Enhancement um +2 gleichzeitig in Angriff und Schaden', () => {
    const without = buildAttackProfile(plainSword, ctxBase);
    const withPlus2 = buildAttackProfile(
      {...plainSword, id: 'w7', weaponData: {...plainSword.weaponData!, enhancement: 2}},
      ctxBase,
    );

    expect([
      withPlus2.attackRolls[0] - without.attackRolls[0],
      withPlus2.fixed.native - without.fixed.native,
    ]).toEqual([2, 2]);
  });
});

describe('Magischer Schaden', () => {
  it('stellt native und magische Würfel getrennt dar', () => {
    const profile = buildAttackProfile(magicSword, ctxBase);

    expect(formatRollPlan(profile)).toBe('1W6+4 · 1W6 (Magisch)');
    expect([profile.fixed.native, profile.fixed.magic]).toEqual([4, 0]);
  });

  it('nimmt beide Würfelgruppen in den Krit-Zusatzwurf auf', () => {
    const profile = buildAttackProfile(magicSword, ctxBase);

    expect(profile.criticalSummary).toBe('1W6+4 1W6');
  });
});

describe('Hinterhalt', () => {
  const ctxSneak = {...ctxBase, sneakAttackActive: true};

  it('hängt die Klassen-Hinterhaltwürfel nur beim Hinterhalt an', () => {
    const profile = buildAttackProfile(magicSword, ctxSneak);

    expect(formatRollPlan(profile)).toBe('1W6+4 · 1W6 (Magisch) · 3W6 (Hinterhalt (Klasse))');
    expect(profile.criticalSummary).toBe('1W6+4 1W6');
  });

  it('aktiviert situative Flachanteile nur bei Hinterhalt', () => {
    const rogueBlade: InventoryItem = {
      ...magicSword,
      id: 'w3',
      name: 'Schurkenzahn',
      weaponData: {
        ...magicSword.weaponData!,
        enhancement: 0,
        damageComponents: [
          {id: 'c-n', label: 'Nativ', kind: 'native', dice: '1W6', criticalApplies: true},
          {
            id: 'c-s',
            label: 'Hinterhalt',
            kind: 'situational',
            flat: 2,
            condition: 'sneakAttack',
            criticalApplies: false,
          },
        ],
      },
    };

    const withSneak = buildAttackProfile(rogueBlade, ctxSneak);
    const withoutSneak = buildAttackProfile(rogueBlade, ctxBase);

    expect([withSneak.fixed.native, withSneak.fixed.situational]).toEqual([3, 2]);
    expect([withoutSneak.fixed.native, withoutSneak.fixed.situational]).toEqual([3, 0]);
    // criticalApplies false -> nicht im Krit-Zusatzwurf
    expect(withSneak.criticalSummary).toBe('1W6+3');
  });
});

describe('Munition', () => {
  const poisonArrows: InventoryItem = {
    id: 'a1',
    name: 'Giftpfeile',
    category: 'ammo',
    location: 'equipped',
    quantity: 20,
    ammoData: {
      damageComponents: [
        {id: 'ac-gift', label: 'Gift', kind: 'situational', dice: '1W6', condition: 'always', criticalApplies: false},
      ],
    },
  };

  const bow: InventoryItem = {
    id: 'w4',
    name: 'Kurzbow',
    category: 'weapon',
    location: 'equipped',
    isActiveWeapon: true,
    weaponData: {
      isMelee: false,
      weaponSlot: 'primary',
      damageAttribute: 'NONE',
      ammoItemId: 'a1',
      supportsOneHanded: true,
      supportsTwoHanded: false,
      damageComponents: [
        {id: 'c-n', label: 'Nativ', kind: 'native', dice: '1W6', criticalApplies: true},
      ],
    },
  };

  it('hängt situative Munitionsschäden ans Ende des Wurfplans', () => {
    const profile = buildAttackProfile(bow, {...ctxBase, inventory: [poisonArrows]});

    expect(formatRollPlan(profile)).toBe('1W6 · 1W6 (Giftpfeile – Gift)');
    // Fernkampfwaffe hat keinen Attributbonus
    expect(profile.fixed.native).toBe(0);
  });

  it('ersetzt den Waffenschaden durch eine native Munitionskomponente', () => {
    const boltAmmo: InventoryItem = {
      id: 'a2',
      name: 'Blasrohrpfeile',
      category: 'ammo',
      location: 'equipped',
      quantity: 10,
      ammoData: {
        damageComponents: [
          {id: 'ac-n', label: 'Nativ', kind: 'native', dice: '1W4', criticalApplies: true},
        ],
      },
    };
    const blowgun: InventoryItem = {
      ...bow,
      id: 'w5',
      name: 'Blasrohr',
      weaponData: {...bow.weaponData!, ammoItemId: 'a2', damageComponents: []},
    };

    const profile = buildAttackProfile(blowgun, {...ctxBase, inventory: [boltAmmo]});

    expect(formatRollPlan(profile)).toBe('1W4 (Blasrohrpfeile – Nativ)');
  });
});

describe('Zweiwaffenkampf', () => {
  it('wechselt bei Iterativen die Hand', () => {
    const ctxHigh = {...ctxBase, level: 9};
    const mainHand: InventoryItem = {...swordPlus2, id: 'm1', name: 'Haupthandwaffe'};
    const offHand: InventoryItem = {
      ...swordPlus2,
      id: 'o1',
      name: 'Nebenhandwaffe',
      weaponData: {...swordPlus2.weaponData!, weaponSlot: 'offHand', isLight: true},
    };
    const ctxTWF = {...ctxHigh, twoWeaponFighting: true};
    const penalties = getTwoWeaponPenalties(true, true);

    const profMain = buildAttackProfile(mainHand, ctxTWF, {penalty: penalties.primary});
    const profOff = buildAttackProfile(offHand, ctxTWF, {isOffHand: true, penalty: penalties.offHand});
    const seq = buildAttackSequence([profMain, profOff], profMain.attackRolls.length, true);

    expect(seq.map(s => `${s.index}.${s.handLabel}`)).toEqual([
      '1.Haupthand',
      '2.Nebenhand',
      '3.Haupthand',
      '4.Nebenhand',
    ]);
    expect(seq.every(s => typeof s.attack === 'number')).toBe(true);
    // Iteratives fallen ab (BAB 6 -> +6/+1 in beiden Händen)
    expect(profMain.attackRolls.map(r => r - profMain.attackRolls[0])).toEqual([0, -5]);
  });
});

describe('Zeilenschaden', () => {
  const rowA = 'rowA';
  const rowB = 'rowB';
  const profile = buildAttackProfile(magicSword, ctxBase);

  it('summiert Festanteil und alle Würfelwerte der Zeile', () => {
    const rolled = {
      [rollValueKey(rowA, 'c-n')]: 4,
      [rollValueKey(rowA, 'c-m')]: 3,
      [rollValueKey(rowB, 'c-n')]: 5,
      [rollValueKey(rowB, 'c-m')]: 2,
    };

    expect(computeRowDamage(profile, rolled, false, rowA)).toBe(4 + 0 + 4 + 3);
  });

  it('addiert beim Krit den Zusatzwurf zum Normalwurf', () => {
    const critRolled = {
      [rollValueKey(rowA, 'c-n')]: 4,
      [rollValueKey(rowA, 'c-m')]: 3,
      [rollValueKey(rowA, 'c-n__krit')]: 5,
      [rollValueKey(rowA, 'c-m__krit')]: 2,
    };

    expect(computeRowDamage(profile, critRolled, true, rowA)).toBe(4 + 0 + 4 + 3 + 4 + 0 + 5 + 2);
  });

  it('zählt ohne Zusatzwurf-Eingaben nur den Normalwurf', () => {
    const rolled = {
      [rollValueKey(rowA, 'c-n')]: 4,
      [rollValueKey(rowA, 'c-m')]: 3,
    };

    expect(computeRowDamage(profile, rolled, true, rowA)).toBe(4 + 0 + 4 + 3 + 4 + 0);
  });

  it('mischt Werte verschiedener Zeilen nicht', () => {
    const rolled = {
      [rollValueKey(rowA, 'c-n')]: 4,
      [rollValueKey(rowA, 'c-m')]: 3,
      [rollValueKey(rowB, 'c-n')]: 5,
      [rollValueKey(rowB, 'c-m')]: 2,
    };

    expect(computeRowDamage(profile, rolled, false, rowB)).toBe(4 + 0 + 5 + 2);
  });

  it('vergibt eigene IDs für Krit-Zeilen', () => {
    expect(profile.criticalLines.map(l => l.id)).toEqual(['c-n__krit', 'c-m__krit']);
  });
});

describe('Krit-Zusatzwurf', () => {
  const rogueSwordItem: InventoryItem = {
    id: 'w-rogue',
    name: 'Schurkenschwert',
    category: 'weapon',
    location: 'equipped',
    isActiveWeapon: true,
    weaponData: {
      isMelee: true,
      baseDice: '1W6',
      extraDamage: '+4 bei Hinterhältig',
      magicBonus: 1,
      damageAttribute: 'ST',
    },
  };
  const ctxSneak = {...ctxBase, sneakAttackActive: true};

  it('nimmt bedingten Waffenbonus in den Normalwurf und Krit auf', () => {
    const withSneak = buildAttackProfile(rogueSwordItem, ctxSneak);

    expect(formatRollPlan(withSneak)).toBe('1W6+4 · +4 (Bei Hinterhältig) · 3W6 (Hinterhalt (Klasse))');
    expect(withSneak.criticalSummary).toBe('1W6+4 +4');
    expect(withSneak.criticalFixed.total).toBe(4 + 4);
  });

  it('lässt den bedingten Bonus ohne Hinterhalt weg', () => {
    const withoutSneak = buildAttackProfile(rogueSwordItem, ctxBase);

    expect(withoutSneak.criticalSummary).toBe('1W6+4');
  });

  it('hält die Wuerfel-Keys über zwei Aufrufe stabil', () => {
    const keyA = buildAttackProfile(rogueSwordItem, ctxSneak).criticalLines.map(l =>
      rollValueKey('w-rogue::0', l.id),
    );
    const keyB = buildAttackProfile(rogueSwordItem, ctxSneak).criticalLines.map(l =>
      rollValueKey('w-rogue::0', l.id),
    );

    expect(keyA).toEqual(keyB);
  });

  it('überschneidet die Krit-Keys nicht mit dem Normalwurf', () => {
    const profile = buildAttackProfile(rogueSwordItem, ctxSneak);
    const critKeys = profile.criticalLines.map(l => rollValueKey('w-rogue::0', l.id));

    expect(
      critKeys.some(k => profile.damageLines.some(l => rollValueKey('w-rogue::0', l.id) === k)),
    ).toBe(false);
  });

  it('zeigt im Wurfplan mit Krit Normalwurf und Zusatzwurf', () => {
    const profile = buildAttackProfile(magicSword, ctxBase);

    expect(formatRollPlan(profile, true)).toBe('1W6+4 · 1W6 (Magisch) + Krit: 1W6+4 · 1W6 (Magisch)');
  });
});
