import {describe, expect, it} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {DiceOverview, DiceRowState} from '../PathfinderDiceOverview';
import {
  AttackSequenceEntry,
  buildAttackProfile,
  rollValueKey,
} from '../pathfinderAttackProfile';
import {InventoryItem} from '../../../core/types';

const sword: InventoryItem = {
  id: 'w2',
  name: 'Kurzschwert +1 (magisch)',
  category: 'weapon',
  location: 'equipped',
  isActiveWeapon: true,
  weaponData: {
    isMelee: true,
    weaponSlot: 'primary',
    enhancement: 1,
    criticalThreshold: 20,
    damageAttribute: 'ST',
    supportsOneHanded: true,
    supportsTwoHanded: false,
    damageComponents: [
      {id: 'c-n', label: 'Nativ', kind: 'native', dice: '1W6', criticalApplies: true},
      {id: 'c-m', label: 'Magisch', kind: 'magic', dice: '1W6', criticalApplies: true},
    ],
  },
};

const ctxBase = {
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
  activeWeapons: [] as InventoryItem[],
  inventory: [] as InventoryItem[],
};

const profile = buildAttackProfile(sword, ctxBase);
const entry: AttackSequenceEntry = {
  key: 'w2::0',
  index: 1,
  handLabel: 'Haupthand',
  attack: 7,
  profile,
};

const emptyState: DiceRowState = {rolled: {}, critical: false, status: ''};

/** Kontrollierter Harness: hält den Zeilenzustand wie die echte Kampfansicht. */
const Harness = () => {
  const [states, setStates] = useState<Record<string, DiceRowState>>({
    [entry.key]: emptyState,
  });

  return (
    <DiceOverview
      entries={[entry]}
      states={states}
      onChange={(key, patch) =>
        setStates(prev => ({
          ...prev,
          [key]: {...(prev[key] || emptyState), ...patch},
        }))
      }
      mode="einzeln"
      onModeChange={() => {}}
    />
  );
};

const numberInputs = (container: HTMLElement): HTMLInputElement[] =>
  Array.from(container.querySelectorAll('input[type=number]'));

describe('DiceOverview – Krit-Zusatzwurf', () => {
  it('zeigt ohne Krit nur die Normalwurf-Felder', () => {
    const {container} = render(<Harness />);

    expect(numberInputs(container).length).toBe(2);
    expect(screen.queryByText('Krit-Zusatzwurf')).not.toBeInTheDocument();
  });

  it('zeigt bei Krit den Zusatzwurf und lässt den Normalwurf-Eingabewert bestehen', () => {
    const {container} = render(<Harness />);

    // Normalwurf eintragen
    const normalInput = numberInputs(container)[0];
    fireEvent.change(normalInput, {target: {value: '4'}});
    expect(normalInput).toHaveValue(4);

    // Krit aktivieren
    fireEvent.click(screen.getByLabelText('Krit'));

    expect(screen.getByText('Krit-Zusatzwurf')).toBeInTheDocument();
    // Normalwurf-Feld ist weiterhin da und behält seinen Wert
    expect(numberInputs(container)[0]).toHaveValue(4);
    // Normalwurf (2 Felder) + Zusatzwurf (2 Felder)
    expect(numberInputs(container).length).toBe(4);
  });

  it('summiert Normalwurf und Zusatzwurf', () => {
    const {container} = render(<Harness />);

    const inputs = numberInputs(container);
    fireEvent.change(inputs[0], {target: {value: '4'}}); // nativ
    fireEvent.change(inputs[1], {target: {value: '3'}}); // magisch

    fireEvent.click(screen.getByLabelText('Krit'));

    const withCrit = numberInputs(container);
    fireEvent.change(withCrit[2], {target: {value: '5'}}); // Krit nativ
    fireEvent.change(withCrit[3], {target: {value: '2'}}); // Krit magisch

    // Zeilensumme und Gesamtsumme: Fest 4 + Normalwurf 7 + Krit-Fest 4 + Zusatzwurf 7 = 22
    const sums = Array.from(container.querySelectorAll('.text-emerald-400')).map(n => n.textContent);
    expect(sums).toEqual(['22', '22']);
  });
});
