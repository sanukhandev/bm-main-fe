import { Property } from '../../models/property.models';
import { UtilitiesPaidBy } from '../../models/agreement.models';

export type PrintableProperty = Partial<Property> & {
  property?: Partial<Property> | null;
  property_id?: number | null;
  room_ids?: number[];
};

export interface PrintableUnit {
  number: string;
  type: string;
  extraDetails: string;
  extraUtilities: string;
}

export interface PrintableUnitGroup {
  label: string;
  count: number;
  numbers: string;
  payer: string;
  notes: string;
  unavailable: boolean;
  sharedDetails: string;
  sharedUtilities: string;
  units: PrintableUnit[];
}

export function buildPrintableUnits(
  properties: PrintableProperty[],
  isOwnerAgreement: boolean,
  utilitiesPaidBy?: UtilitiesPaidBy | null,
): PrintableUnitGroup[] {
  return properties.map((item) => {
    const property = item.property || item;
    const allRooms = property.rooms || [];
    const selected = [...new Set((item.room_ids || []).map(Number))];
    const rooms = isOwnerAgreement
      ? allRooms
      : selected.flatMap((id) => allRooms.filter((room) => room.id != null && Number(room.id) === id));
    const missing = isOwnerAgreement ? [] : selected.filter((id) => !rooms.some((room) => Number(room.id) === id));
    const unavailable = !isOwnerAgreement && selected.length === 0;
    const details = rooms.map((room) => (room.details || '').trim());
    const utilities = rooms.map((room) => (room.utilities || '').trim());
    const common = (values: string[]) =>
      missing.length === 0 && values.length > 0 && values[0] && values.every((value) => value === values[0])
        ? values[0] : '';
    const sharedDetails = common(details);
    const sharedUtilities = common(utilities);
    const units: PrintableUnit[] = rooms.map((room, index) => ({
      number: room.room_number || (room.id != null ? `#${room.id}` : '—'),
      type: room.unit_type ? room.unit_type.charAt(0).toUpperCase() + room.unit_type.slice(1) : '',
      extraDetails: sharedDetails ? '' : details[index],
      extraUtilities: sharedUtilities ? '' : utilities[index],
    }));
    for (const id of missing) {
      units.push({ number: `#${id}`, type: '', extraDetails: 'Unit details unavailable', extraUtilities: '' });
    }
    return {
      label: [property.building_name || property.name || property.property_code || 'Property', property.unit_number]
        .filter(Boolean).join(' · '),
      count: units.length,
      numbers: units.map((unit) => unit.type ? `${unit.number} (${unit.type})` : unit.number).join(', '),
      payer: utilitiesPaidBy || property.utilities_paid_by || '',
      notes: property.notes?.trim() || '',
      unavailable: unavailable || units.length === 0,
      sharedDetails,
      sharedUtilities,
      units,
    };
  });
}
