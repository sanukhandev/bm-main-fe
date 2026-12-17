export type CustomerType = 'individual' | 'organization';
export type CustomerStatus = 'active' | 'inactive' | 'archived';
export type CustomerRole = 'owner' | 'tenant' | 'vendor';
export type CustomerPhoneType = 'contact' | 'whatsapp' | 'landline' | 'other';

export interface CustomerPhoneNumber {
  type: CustomerPhoneType;
  number: string;
}

export interface CustomerRepresentative {
  name: string;
  type?: CustomerType;
  relationship?: string | null;
  phone?: string | null;
  email?: string | null;
  identity_no: string;
}

export interface Customer {
  id: number;
  branch_id: number;
  customer_code: string;
  customer_type: CustomerType;
  display_name: string;
  legal_name?: string | null;
  phone?: string | null;
  phone_numbers?: CustomerPhoneNumber[] | null;
  representative?: CustomerRepresentative | null;
  email?: string | null;
  tax_registration_no?: string | null;
  identity_no?: string | null;
  identity_verified?: boolean;
  company_registration_no?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state_or_emirate?: string | null;
  country_code?: string | null;
  status: CustomerStatus;
  notes?: string | null;
  roles?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerProfile {
  properties: CustomerProperty[];
  agreements: { owner: CustomerAgreement[]; tenant: CustomerAgreement[] };
  transactions: { data: CustomerTransaction[]; total: number; truncated: boolean };
  financial_restricted: boolean;
}

export interface CustomerProperty {
  id: number;
  property_code: string;
  name?: string | null;
  building_name?: string | null;
  unit_number?: string | null;
  unit_number_type?: 'makkani' | 'title_deed' | 'property' | 'unit';
  property_type?: string | null;
  status?: string | null;
}

export interface CustomerAgreement {
  id: number;
  agreement_no: string;
  start_date: string;
  end_date: string;
  status: string;
  total_amount: string;
  properties: CustomerProperty[];
  payment_lines: CustomerPaymentLine[];
}

export interface CustomerPaymentLine {
  id: number;
  line_type: 'scheduled' | 'additional';
  line_no: number | string;
  particulars?: string | null;
  category?: string | null;
  due_date: string;
  amount: string;
  paid_amount: string;
  balance: string;
  direction: 'inward' | 'outward';
  payment_mode: string;
  status: string;
  receipt?: { id: number; document_no: string; direction: 'inward' | 'outward' } | null;
}

export interface CustomerTransaction {
  id: number;
  document_no: string;
  transaction_date: string;
  direction: string;
  payment_mode: string;
  amount: string;
  status: string;
  remarks?: string | null;
  agreement_numbers: string[];
}

export interface CreateCustomerDto {
  customer_code?: string;
  customer_type: CustomerType;
  display_name: string;
  legal_name?: string | null;
  phone?: string | null;
  phone_numbers?: CustomerPhoneNumber[] | null;
  representative?: CustomerRepresentative | null;
  email?: string | null;
  tax_registration_no?: string | null;
  identity_no?: string | null;
  identity_verification_token?: string | null;
  company_registration_no?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  state_or_emirate?: string | null;
  country_code?: string | null;
  notes?: string | null;
  roles?: CustomerRole[];
}
