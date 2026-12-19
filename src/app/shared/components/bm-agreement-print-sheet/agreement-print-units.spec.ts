import { describe, expect, it } from 'vitest';
import { buildPrintableUnits, PrintableProperty } from './agreement-print-units';

const property: PrintableProperty = {
  building_name: 'Test Villa',
  unit_number: 'V1',
  utilities_paid_by: 'owner',
  rooms: [
    { id: 1, room_number: '101', details: 'Furnished', utilities: 'Account A' },
    { id: 2, room_number: '102', details: 'Furnished', utilities: 'Account B' },
    { id: 3, room_number: '103', details: 'Unfurnished' },
  ],
};

describe('buildPrintableUnits', () => {
  it('prints all owner units and keeps differing details attached to the unit', () => {
    const [group] = buildPrintableUnits([property], true);
    expect(group.numbers).toBe('101, 102, 103');
    expect(group.count).toBe(3);
    expect(group.units[0].extraUtilities).toBe('Account A');
    expect(group.units[2].extraDetails).toBe('Unfurnished');
    expect(group.payer).toBe('owner');
  });

  it('prints only selected tenant units and groups shared values', () => {
    const [group] = buildPrintableUnits([{ property, room_ids: [2, 1, 2] }], false, 'tenant');
    expect(group.numbers).toBe('102, 101');
    expect(group.count).toBe(2);
    expect(group.sharedDetails).toBe('Furnished');
    expect(group.sharedUtilities).toBe('');
    expect(group.payer).toBe('tenant');
  });

  it('does not expose unselected units when selection data is absent', () => {
    const [group] = buildPrintableUnits([{ property }], false);
    expect(group.unavailable).toBe(true);
    expect(group.numbers).toBe('');
  });

  it('retains unknown selected IDs without substituting other units', () => {
    const [group] = buildPrintableUnits([{ property, room_ids: [1, 99] }], false);
    expect(group.numbers).toBe('101, #99');
    expect(group.units[1].extraDetails).toBe('Unit details unavailable');
  });
});
