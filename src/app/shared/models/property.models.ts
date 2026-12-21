import { Customer } from './customer.models';

export type PropertyType =
  'apartment' | 'building' | 'flats' | 'villa' | 'shop' | 'store' | 'office' | 'bedspace' | 'labor_camp' | 'warehouse' | 'workshop' | 'land' | 'garage';
export type UnitNumberType = 'makkani' | 'title_deed' | 'property' | 'unit';
export const UNIT_NUMBER_TYPE_OPTIONS: { value: UnitNumberType; label: string }[] = [
  { value: 'makkani', label: 'Makkani No' },
  { value: 'title_deed', label: 'Title Deed No' },
  { value: 'property', label: 'Property No' },
  { value: 'unit', label: 'Unit No' },
];
export const unitNumberTypeLabel = (type?: UnitNumberType | null): string =>
  UNIT_NUMBER_TYPE_OPTIONS.find((option) => option.value === type)?.label || 'Unit No';

export type PropertyStatus = 'active' | 'inactive' | 'archived';
export type PropertyUsage = 'residential' | 'commercial' | 'residential_commercial' | 'others';
export type PropertyUnitType = 'flat' | 'room' | 'land' | 'villa' | 'shop' | 'garage' | 'space' | 'others';
export const PROPERTY_UNIT_TYPE_OPTIONS: { value: PropertyUnitType; label: string }[] = [
  { value: 'flat', label: 'Flat' },
  { value: 'room', label: 'Room' },
  { value: 'land', label: 'Land' },
  { value: 'villa', label: 'Villa' },
  { value: 'shop', label: 'Shop' },
  { value: 'garage', label: 'Garage' },
  { value: 'space', label: 'Space' },
  { value: 'others', label: 'Others' },
];
export const propertyUnitTypeLabel = (type?: PropertyUnitType | null): string =>
  PROPERTY_UNIT_TYPE_OPTIONS.find((option) => option.value === type)?.label || 'Others';
export type PropertyOccupancyStatus = 'vacant' | 'partially_occupied' | 'occupied';
export interface ActivePropertyTenantAgreement {
  id: number;
  agreement_no: string;
  tenant_name: string;
  start_date: string;
  end_date: string;
  room_count: number;
}
export interface PropertyRoom {
  id?: number;
  room_number: string;
  unit_type?: PropertyUnitType;
  details?: string | null;
  utilities?: string | null;
}

export interface Property {
  id: number;
  branch_id: number;
  owner_customer_id: number;
  owner?: { data: Customer } | Customer;
  property_code: string;
  unit_number: string;
  unit_number_type?: UnitNumberType;
  plot_number?: string | null;
  usage?: PropertyUsage | null;
  property_type: PropertyType;
  name: string;
  building_name?: string | null;
  landmark?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state_or_emirate?: string | null;
  country_code?: string | null;
  area?: string | number | null;
  area_unit?: 'sqm' | 'sqft' | null;
  utilities_paid_by?: 'owner' | 'tenant' | null;
  rooms?: PropertyRoom[];
  rooms_count?: number;
  available_room_ids?: number[];
  occupancy_status?: PropertyOccupancyStatus;
  occupied_rooms_count?: number;
  active_tenant_agreements?: ActivePropertyTenantAgreement[];
  status: PropertyStatus;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreatePropertyDto {
  owner_customer_id: number;
  property_code?: string;
  unit_number: string;
  unit_number_type?: UnitNumberType;
  plot_number?: string | null;
  usage?: PropertyUsage | null;
  property_type: PropertyType;
  name: string;
  building_name?: string | null;
  landmark?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state_or_emirate?: string | null;
  country_code?: string | null;
  area?: string | number | null;
  area_unit?: 'sqm' | 'sqft' | null;
  rooms: PropertyRoom[];
  notes?: string | null;
}

export type UpdatePropertyDto = Partial<CreatePropertyDto>;

export interface PropertyReceipt {
  id: number;
  document_no: string;
  direction: 'inward' | 'outward';
}

export interface PropertyPaymentLine {
  id: number;
  line_type: 'scheduled' | 'additional';
  line_no: number | string;
  particulars?: string | null;
  due_date?: string | null;
  amount: string;
  paid_amount: string;
  balance: string;
  direction: 'inward' | 'outward';
  payment_mode?: string | null;
  status: string;
  receipt?: PropertyReceipt | null;
}

export interface PropertyAgreementSummary {
  id: number;
  agreement_no: string;
  customer: { id: number; customer_code: string; display_name: string } | null;
  start_date: string;
  end_date: string;
  status: string;
  total_amount?: string | null;
  payment_lines: PropertyPaymentLine[];
}

export interface PropertyWorkOrderSummary {
  id: number;
  work_order_no: string;
  title: string;
  priority: string;
  status: string;
  vendor: { id: number; customer_code: string; display_name: string } | null;
  service_charge?: string | null;
  opened_at?: string | null;
  completed_at?: string | null;
  payments: PropertyPaymentLine[];
}

export interface PropertyProfile {
  owner_agreements: PropertyAgreementSummary[];
  tenant_agreements: PropertyAgreementSummary[];
  work_orders: PropertyWorkOrderSummary[];
  actions: {
    can_create_owner_agreement: boolean;
    can_create_tenant_agreement: boolean;
    default_owner_agreement_id?: number | null;
  };
  financial_restricted: boolean;
}
