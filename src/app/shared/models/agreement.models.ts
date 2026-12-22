import { Customer } from './customer.models';
import { Property } from './property.models';

export type AgreementStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'commenced'
  | 'on_hold'
  | 'expired'
  | 'terminated'
  | 'cancelled';

export type AgreementAction =
  | 'submit'
  | 'approve'
  | 'commence'
  | 'hold'
  | 'resume'
  | 'expire'
  | 'terminate'
  | 'cancel'
  | 'extend'
  | 'renew';

export type PaymentMode = 'cash' | 'cheque' | 'bank_transfer';
export type UtilitiesPaidBy = 'owner' | 'tenant';

export type AgreementPurpose =
  | 'family_accommodation'
  | 'staff_accommodation'
  | 'ladies_accommodation'
  | 'bachelor_accommodation'
  | 'labour_accommodation'
  | 'residential_other'
  | 'office'
  | 'shop'
  | 'store'
  | 'warehouse'
  | 'garage'
  | 'restaurant'
  | 'cafeteria'
  | 'kitchen'
  | 'supermarket'
  | 'grocery'
  | 'commercial_other';

export interface AgreementPurposeGroup {
  label: string;
  options: ReadonlyArray<{ value: AgreementPurpose; label: string }>;
}

export const AGREEMENT_PURPOSE_GROUPS: readonly AgreementPurposeGroup[] = [
  {
    label: 'Residential',
    options: [
      { value: 'family_accommodation', label: 'Family Accommodation' },
      { value: 'staff_accommodation', label: 'Staff Accommodation' },
      { value: 'ladies_accommodation', label: 'Ladies Accommodation' },
      { value: 'bachelor_accommodation', label: 'Bachelor Accommodation' },
      { value: 'labour_accommodation', label: 'Labour Accommodation' },
      { value: 'residential_other', label: 'Other' },
    ],
  },
  {
    label: 'Commercial',
    options: [
      { value: 'office', label: 'Office' },
      { value: 'shop', label: 'Shop' },
      { value: 'store', label: 'Store' },
      { value: 'warehouse', label: 'Warehouse' },
      { value: 'garage', label: 'Garage' },
      { value: 'restaurant', label: 'Restaurant' },
      { value: 'cafeteria', label: 'Cafeteria' },
      { value: 'kitchen', label: 'Kitchen' },
      { value: 'supermarket', label: 'Supermarket' },
      { value: 'grocery', label: 'Grocery' },
      { value: 'commercial_other', label: 'Other' },
    ],
  },
];

export function formatAgreementPurpose(value?: string | null): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    return '';
  }
  for (const group of AGREEMENT_PURPOSE_GROUPS) {
    const match = group.options.find((opt) => opt.value === trimmed);
    if (match) {
      return match.label === 'Other' ? `${group.label} · ${match.label}` : match.label;
    }
  }
  return trimmed;
}

export type AgreementInstallmentCategory =
  | 'rent'
  | 'security'
  | 'commission'
  | 'office_charges'
  | 'sewage_charges';

export function resolveAgreementPaymentDirection(
  agreementType: 'owner' | 'tenant',
  category?: string | null
): 'inward' | 'outward' {
  if (category === 'sewage_charges') {
    return 'outward';
  }
  if (category === 'office_charges') {
    return 'inward';
  }
  return agreementType === 'owner' ? 'outward' : 'inward';
}

export interface OwnerAgreement {
  id: number;
  branch_id: number;
  agreement_no: string;
  file_no?: string | null;
  owner_customer_id: number;
  owner?: { data: Customer } | Customer;
  properties?: Property[] | { data: Property[] };
  property_ids?: number[];
  start_date: string;
  end_date: string;
  total_amount: string | number;
  currency_code: string;
  payment_count: number;
  payment_frequency: string;
  payment_mode: PaymentMode;
  utilities_paid_by?: UtilitiesPaidBy | null;
  electricity_water_payer?: 'owner' | 'tenant' | null;
  sewage_payer?: 'owner' | 'tenant' | null;
  air_conditioning?: 'included' | 'excluded' | null;
  furnishing_status?: 'furnished' | 'unfurnished' | null;
  cheque_type?: 'dated' | 'undated' | null;
  electricity_account_no?: string | null;
  premise_id?: string | null;
  parking_no?: string | null;
  purpose?: AgreementPurpose | null;
  furniture_provided?: string | null;
  terms_text?: string | null;
  notes?: string | null;
  status: AgreementStatus;
  available_actions?: AgreementAction[];
  lock_version?: number;
  terminated_at?: string | null;
  termination_reason?: string | null;
  created_at?: string;
  updated_at?: string;
  installments?: AgreementInstallment[];
  disputes?: Array<{
    id: number;
    subject: string;
    description: string;
    status: string;
    comments?: Array<{ comment: string; created_at?: string }>;
  }>;
  additional_payments?: Array<{
    category: string;
    particulars: string;
    transaction_reference?: string;
    direction: string;
    amount: string | number;
    due_date: string;
    payment_mode: string;
    terms?: string;
  }>;
}

export interface TenantAgreementPropertyItem {
  property_id: number;
  source_owner_agreement_id?: number | null;
  property?: Property;
  room_ids?: number[];
}

export interface TenantAgreement {
  id: number;
  branch_id: number;
  agreement_no: string;
  file_no?: string | null;
  tenant_customer_id: number;
  tenant?: { data: Customer } | Customer;
  properties?: TenantAgreementPropertyItem[];
  start_date: string;
  end_date: string;
  total_amount: string | number;
  currency_code: string;
  payment_count: number;
  payment_frequency: string;
  payment_mode: PaymentMode;
  utilities_paid_by?: UtilitiesPaidBy | null;
  electricity_water_payer?: 'owner' | 'tenant' | null;
  sewage_payer?: 'owner' | 'tenant' | null;
  air_conditioning?: 'included' | 'excluded' | null;
  furnishing_status?: 'furnished' | 'unfurnished' | null;
  cheque_type?: 'dated' | 'undated' | null;
  electricity_account_no?: string | null;
  premise_id?: string | null;
  parking_no?: string | null;
  purpose?: AgreementPurpose | null;
  furniture_provided?: string | null;
  terms_text?: string | null;
  notes?: string | null;
  status: AgreementStatus;
  available_actions?: AgreementAction[];
  lock_version?: number;
  terminated_at?: string | null;
  termination_reason?: string | null;
  created_at?: string;
  updated_at?: string;
  installments?: AgreementInstallment[];
  disputes?: Array<{
    id: number;
    subject: string;
    description: string;
    status: string;
    comments?: Array<{ comment: string; created_at?: string }>;
  }>;
  additional_payments?: Array<{
    category: string;
    particulars: string;
    direction: string;
    amount: string | number;
    due_date: string;
    payment_mode: string;
    terms?: string;
  }>;
}

export interface InstallmentItem {
  installment_number: number;
  due_date: string;
  amount: number;
  category: AgreementInstallmentCategory;
  particulars: string;
  payment_mode?: PaymentMode;
  status?: string;
}

import type { PaymentReceipt } from './payment.models';

export interface AgreementInstallment {
  id: number | string;
  installment_no: number | string;
  due_date: string;
  amount: string | number;
  paid_amount: string | number;
  balance: string | number;
  payment_mode: PaymentMode;
  category: AgreementInstallmentCategory;
  particulars: string;
  transaction_reference?: string;
  direction: 'inward' | 'outward';
  status: string;
  notes?: string | null;
  is_extra?: boolean;
  receipt?: PaymentReceipt | null;
  receipts?: PaymentReceipt[];
}

export interface AgreementScheduleInput {
  installment_no: number;
  due_date?: string;
  amount?: number;
  category: AgreementInstallmentCategory;
  particulars: string;
  payment_mode?: PaymentMode;
}
