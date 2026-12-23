import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Branch } from '../../../core/branch-context/branch.models';
import { Customer } from '../../models/customer.models';
import { OwnerAgreement, TenantAgreement } from '../../models/agreement.models';
import { Property } from '../../models/property.models';
import { BmAgreementPrintSheetComponent } from './bm-agreement-print-sheet.component';

describe('BmAgreementPrintSheetComponent', () => {
  let fixture: ComponentFixture<BmAgreementPrintSheetComponent>;

  const branch: Branch = {
    id: 7,
    code: 'DXB',
    name: 'Dubai Branch',
    legal_name: 'Baithul Madeena Real Estate Dubai',
    phone: '+971 4 000 0000',
    email: 'dubai@example.test',
    address_line_1: 'Business Bay',
    address_line_2: null,
    city: 'Dubai',
    state_or_emirate: 'Dubai',
    timezone: 'Asia/Dubai',
    currency_code: 'AED',
    status: 'active',
  };

  const property: Property = {
    id: 10,
    branch_id: 7,
    owner_customer_id: 2,
    property_code: 'V-20M',
    unit_number: '3 Rooms Villa',
    property_type: 'villa',
    name: '20M - Ali Juma Villa',
    building_name: 'Lulu Manager Villa',
    address_line_1: 'Faseel',
    address_line_2: null,
    city: 'Fujairah',
    state_or_emirate: 'Fujairah',
    country_code: 'AE',
    area: 'Faseel',
    status: 'active',
    notes: 'Family accommodation',
  };

  const customer: Customer = {
    id: 2,
    branch_id: 7,
    customer_code: 'CUS-2',
    customer_type: 'individual',
    display_name: 'Gurpreet Singh Surinder Singh',
    legal_name: null,
    phone: '0504484347',
    phone_numbers: null,
    representative: null,
    email: 'tenant@example.test',
    tax_registration_no: null,
    identity_no: '784-1975-3063538-8',
    identity_verified: true,
    company_registration_no: null,
    address_line_1: 'Faseel',
    address_line_2: null,
    city: 'Fujairah',
    state_or_emirate: 'Fujairah',
    country_code: 'AE',
    status: 'active',
    notes: null,
  };

  const agreement: TenantAgreement = {
    id: 20,
    branch_id: 7,
    agreement_no: 'T-20',
    file_no: '20M',
    tenant_customer_id: 2,
    tenant: customer,
    properties: [{ property_id: 10, property }],
    start_date: '2026-04-20',
    end_date: '2027-04-19',
    total_amount: 55000,
    currency_code: 'AED',
    payment_count: 4,
    payment_frequency: 'monthly',
    payment_mode: 'cheque',
    terms_text: 'Payments: 3150/- (4 Cheques)',
    notes: 'Electricity and water included.',
    status: 'approved',
    installments: [
      {
        id: 1,
        installment_no: 1,
        due_date: '2026-05-01',
        amount: 13750,
        paid_amount: 0,
        balance: 13750,
        payment_mode: 'cheque',
        category: 'rent',
        particulars: 'First rent cheque',
        direction: 'inward',
        status: 'pending',
      },
    ],
    additional_payments: [
      {
        category: 'security',
        particulars: 'Deposit',
        direction: 'inward',
        amount: 0,
        due_date: '2026-04-20',
        payment_mode: 'cash',
        terms: 'Nil',
      },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BmAgreementPrintSheetComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(BmAgreementPrintSheetComponent);
  });

  it('allocates space to every property and payment print column', () => {
    const component = fixture.componentInstance;
    component.agreement = agreement;
    component.branch = branch;
    component.properties = [property];
    fixture.detectChanges();

    for (const [selector, count] of [['.property-table', 9], ['.payment-table', 6]] as const) {
      const table = (fixture.nativeElement as HTMLElement).querySelector<HTMLTableElement>(selector)!;
      const columns = Array.from(table.querySelectorAll<HTMLTableColElement>('colgroup col'));
      expect(columns).toHaveLength(count);
      expect(table.querySelectorAll('thead th')).toHaveLength(count);
      expect(columns.reduce((total, col) => total + parseFloat(col.style.width), 0)).toBe(100);
    }
  });

  it('renders branch, party, property utility, payment, and notes data for a tenant agreement', () => {
    const component = fixture.componentInstance as any;
    component.agreement = agreement;
    component.branch = branch;
    component.isOwnerAgreement = false;
    component.firstPartyName = 'BAITHUL MADEENA REAL ESTATE';
    component.firstPartyRole = 'Lessor / المؤجر';
    component.secondPartyName = customer.display_name;
    component.secondPartyRole = 'Tenant / المستأجر';
    component.properties = [
      {
        ...property,
        plot_number: 'PLOT-101',
        usage: 'residential',
        landmark: 'Near Central Park',
      },
    ];
    component.firstParty = { name: component.firstPartyName, role: component.firstPartyRole };
    component.secondParty = {
      name: customer.display_name,
      role: component.secondPartyRole,
      customer,
    };

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('TENANCY AGREEMENT');
    expect(text).toContain('اتفاقية إيجار');
    expect(text).not.toContain('TENANT CONTRACT');
    expect(text).toContain('Agreement No:');
    expect(text).toContain('T-20');
    expect(fixture.nativeElement.querySelector('.print-header')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.print-logo')).toBeNull();
    expect(text).not.toContain('Status / الحالة:');
    expect(text).toContain('1014157');
    expect(text).toContain('+971 4 000 0000');
    expect(text).not.toContain('CUSTOMER COPY / نسخة العميل');
    expect(text).not.toContain('This document is computer-generated');
    expect(text).toContain('LESSOR DETAILS / بيانات المؤجر');
    expect(text).not.toContain('OWNER DETAILS / بيانات المالك');
    expect(text).toContain('Leaser Name / اسم المؤجر');
    expect(text).not.toContain('Owner Name / اسم المالك');
    expect(text).not.toContain('Dubai Branch');
    expect(text).toContain('Baithul Madeena Real Estate Dubai');
    expect(text).toContain('Gurpreet Singh Surinder Singh');
    expect(fixture.nativeElement.querySelector('.property-table')).not.toBeNull();
    expect(text).toContain('Number of Units / Room');
    expect(text).toContain('Unit No / Makkani No');
    expect(text).toContain('Business Bay, Dubai, Dubai');
    expect(text).toContain('If the lease contract includes electricity and water');
    expect(text).toContain('Unit No / Makkani No');
    expect(text).toContain('FILE NO');
    expect(text).toContain('PLOT NO');
    expect(text).toContain('Usage');
    expect(text).toContain('LAND MARK');
    expect(text).toContain('PLOT-101');
    expect(text).toContain('Residential');
    expect(text).toContain('Near Central Park');
    expect(text).toContain('3 Rooms Villa');
    expect(text).toContain('Email Id');
    expect(text).not.toContain('GMAIL ID');
    expect(fixture.nativeElement.querySelectorAll('.print-signatures td').length).toBe(3);
    expect(text).toContain('Lessor Signature / Stamp');
    expect(text).toContain('Tenant Signature / Stamp');
    expect(text).not.toContain('Leaser’s Signature & Stamp');
    expect(text).toContain('PLOT NO');
    expect(text).toContain('LAND MARK');
    expect(text).toContain('Usage');
    expect(text).toContain('Area / المساحة');
    expect(text).toContain('Faseel, Fujairah, Fujairah');
    expect(text).not.toContain('Cheques No');
    expect(text).toContain('Mode of Pay');
    expect(text).not.toContain('Mode of payment / طريقة الدفع');
  });

  it('renders the owner party and owner-specific terms for an owner agreement', () => {
    const ownerAgreement = {
      ...agreement,
      agreement_no: 'L-3',
      owner_customer_id: 2,
      owner: customer,
    } as OwnerAgreement;
    const component = fixture.componentInstance as any;
    component.agreement = ownerAgreement;
    component.branch = branch;
    component.isOwnerAgreement = true;
    component.firstPartyName = customer.display_name;
    component.firstPartyRole = 'Owner / المالك';
    component.secondPartyName = 'BAITHUL MADEENA REAL ESTATE';
    component.secondPartyRole = 'Tenant / المستأجر';
    component.properties = [property];
    component.firstParty = {
      name: customer.display_name,
      role: component.firstPartyRole,
      customer,
    };
    component.secondParty = { name: component.secondPartyName, role: component.secondPartyRole };

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('LEASE AGREEMENT /');
    expect(text).not.toContain('OWNER AGREEMENT');
    expect(text).not.toContain('TENANT AGREEMENT');
    expect(text).toContain('Agreement No:');
    expect(text).toContain('L-3');
    expect(fixture.nativeElement.querySelector('.print-header')).not.toBeNull();
    expect(text).not.toContain('Status / الحالة:');
    expect(text).toContain('1014157');
    expect(text).toContain('+971 4 000 0000');
    expect(text).not.toContain('CUSTOMER COPY / نسخة العميل');
    expect(text).toContain('OWNER DETAILS / بيانات المالك');
    expect(text).toContain('Gurpreet Singh Surinder Singh');
    expect(text).toContain('Baithul Madeena Real Estate Dubai');
    expect(fixture.nativeElement.querySelector('.property-table')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.tenant-services-table')).toBeNull();
    expect(text).toContain(
      'The tenant has the right to lease the property without referring to the lessor.',
    );
    expect(text).toContain(
      'The lessor does not have the right to cancel the lease without the consent of the tenant.',
    );
  });

  it('keeps the shared print layout ready for letterhead and omits removed detail sections', () => {
    const ownerAgreement = {
      ...agreement,
      agreement_no: 'L-3',
      owner_customer_id: 2,
      owner: customer,
    } as OwnerAgreement;
    const component = fixture.componentInstance as any;
    component.agreement = ownerAgreement;
    component.branch = branch;
    component.isOwnerAgreement = true;
    component.firstPartyName = customer.display_name;
    component.firstPartyRole = 'Owner / المالك';
    component.secondPartyName = 'BAITHUL MADEENA REAL ESTATE';
    component.secondPartyRole = 'Tenant / المستأجر';
    component.properties = [property];
    component.firstParty = {
      name: customer.display_name,
      role: component.firstPartyRole,
      customer,
    };
    component.secondParty = { name: component.secondPartyName, role: component.secondPartyRole };

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(fixture.nativeElement.querySelector('.print-letterhead-space')).toBeNull();
    expect(fixture.nativeElement.querySelector('.print-header')).not.toBeNull();
    expect(text).toContain('PLOT NO');
    expect(text).toContain('File no');
    expect(text).toContain('LAND MARK');
    expect(text).toContain('Usage');
    expect(text).toContain('Area / المساحة');
    expect(text).toContain('Faseel, Fujairah, Fujairah');
    expect(text).toContain('Mode of Pay');
    expect(text).not.toContain('Cheques No');
  });

  it('renders safe placeholders when optional branch, party, and property data is missing', () => {
    const component = fixture.componentInstance as any;
    component.agreement = {
      ...agreement,
      properties: undefined,
      installments: undefined,
      additional_payments: undefined,
    };
    component.branch = null;
    component.isOwnerAgreement = false;
    component.firstPartyName = 'First fallback party';
    component.firstPartyRole = 'First role';
    component.secondPartyName = 'Second fallback party';
    component.secondPartyRole = 'Second role';
    component.properties = [];
    component.firstParty = null;
    component.secondParty = null;

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).not.toContain('BAITHUL MADEENA REAL ESTATE');
    expect(text).toContain('Second fallback party');
    expect(text).toContain('—');
  });

  it('formats the inclusive agreement duration as calendar units', () => {
    const component = fixture.componentInstance as any;
    component.agreement = {
      ...agreement,
      start_date: '2025-06-01',
      end_date: '2026-07-01',
    };

    expect(component.duration).toBe('1 year 1 month 1 day');
  });

  it('falls back to the agreement branch id and omits an empty amenities section', () => {
    const component = fixture.componentInstance as any;
    component.agreement = agreement;
    component.branch = null;
    component.isOwnerAgreement = false;
    component.firstPartyName = 'BAITHUL MADEENA REAL ESTATE';
    component.firstPartyRole = 'Lessor / المؤجر';
    component.secondPartyName = customer.display_name;
    component.secondPartyRole = 'Tenant / المستأجر';
    component.properties = [
      {
        ...property,
        rooms: [],
        notes: null,
      },
    ];
    component.firstParty = { name: component.firstPartyName, role: component.firstPartyRole };
    component.secondParty = {
      name: customer.display_name,
      role: component.secondPartyRole,
      customer,
    };

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).not.toContain('Branch #7');
    expect(text).not.toContain('AMENITIES AND SERVICES');
  });

  it('opens a standalone bilingual A4 document and prints after it loads', () => {
    const component = fixture.componentInstance as any;
    component.agreement = agreement;
    component.branch = branch;
    component.isOwnerAgreement = false;
    component.firstPartyName = 'BAITHUL MADEENA REAL ESTATE';
    component.firstPartyRole = 'Lessor / المؤجر';
    component.secondPartyName = customer.display_name;
    component.secondPartyRole = 'Tenant / المستأجر';
    component.properties = agreement.properties;
    component.firstParty = { name: component.firstPartyName, role: component.firstPartyRole };
    component.secondParty = {
      name: customer.display_name,
      role: component.secondPartyRole,
      customer,
    };
    fixture.detectChanges();

    let html = '';
    const print = vi.fn();
    const printWindow = {
      document: {
        open: vi.fn(),
        write: vi.fn((value: string) => {
          html = value;
        }),
        close: vi.fn(),
      },
      addEventListener: vi.fn((_event: string, callback: EventListener) =>
        callback(new Event('load')),
      ),
      focus: vi.fn(),
      print,
    } as unknown as Window;
    const open = vi.spyOn(window, 'open').mockReturnValue(printWindow);

    const prepare = vi.spyOn(component, 'preparePrintWindow').mockImplementation(async () => {
      print();
    });
    component.openPrintWindow();

    expect(open).toHaveBeenCalledOnce();
    expect(html).toContain('@page { size: A4');
    expect(html).toContain('Noto+Sans+Arabic');
    expect(html).not.toContain('/bm-logo-black.png');
    expect(html).not.toContain('Status / الحالة:');
    expect(html).toContain('TENANCY AGREEMENT');
    expect(html).not.toContain('CUSTOMER COPY');
    expect(html).toContain('T-20');
    expect(html).not.toContain('Cheques No');
    expect(html).toContain('3 Rooms Villa');
    expect(html).toContain('Unit No / Makkani No');
    expect(html).toContain('If the lease contract includes electricity and water');
    expect(html).toContain('Lessor Signature / Stamp');
    expect(print).toHaveBeenCalledOnce();

    prepare.mockRestore();
    open.mockRestore();
  });

  it('warns when the browser blocks the print popup', () => {
    const component = fixture.componentInstance as any;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const printSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    expect(() => component.openPrintWindow()).not.toThrow();
    expect(open).toHaveBeenCalledOnce();
    expect(printSpy).toHaveBeenCalledOnce();

    open.mockRestore();
    printSpy.mockRestore();
  });

  it('renders room details for multiple rooms and omits role/branch from tenant details', () => {
    const room1 = {
      ...property,
      id: 11,
      property_code: 'RM-101',
      unit_number: 'Room 101',
      utilities_paid_by: 'tenant' as const,
      rooms: [{ id: 101, room_number: '101', details: 'Furnished', utilities: 'E-101, G-101' }],
      room_ids: [101],
      notes: null,
    };
    const room2 = {
      ...property,
      id: 12,
      property_code: 'RM-102',
      unit_number: 'Room 102',
      utilities_paid_by: 'owner' as const,
      rooms: [{ id: 102, room_number: '102', details: 'Standard', utilities: 'E-102, G-102' }],
      room_ids: [102],
      notes: null,
    };
    const component = fixture.componentInstance as any;
    component.agreement = {
      ...agreement,
      file_no: 'F-99',
      notes: 'Electricity and water included.',
    };
    component.branch = branch;
    component.isOwnerAgreement = false;
    component.firstPartyName = 'BAITHUL MADEENA REAL ESTATE';
    component.secondPartyName = customer.display_name;
    component.properties = [room1, room2];
    component.firstParty = { name: component.firstPartyName, role: 'Lessor' };
    component.secondParty = { name: customer.display_name, role: 'Tenant', customer };

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    const tenantTableText = fixture.nativeElement.querySelector('.tenant-table')?.textContent || '';

    // Tenant details has no role or branch
    expect(tenantTableText).not.toContain('Role / الصفة');
    expect(tenantTableText).not.toContain('Branch / الفرع');
    expect(tenantTableText).toContain('Gurpreet Singh Surinder Singh');

    // Leased property follows the eight-column row and includes file no
    expect(text).toContain('Category');
    expect(text).toContain('Unit No / Makkani No');
    expect(text).toContain('PLOT NO');
    expect(text).toContain('LAND MARK');
    expect(text).toContain('Area / المساحة');
    expect(text).toContain('FILE NO');
    expect(text).toContain('F-99');

    // Room details and legacy property-level utilities payer for multiple rooms
    expect(text).toContain('E-101, G-101');
    expect(text).toContain('E-102, G-102');
    expect(component.utilityPayerDetails).toContain('Tenant / المستأجر');
    expect(component.utilityPayerDetails).toContain('Lessor / المؤجر');
    expect(component.premiseIds()).toContain('Furnished');
    expect(component.premiseIds()).toContain('Standard');
    fixture.componentRef.setInput('agreement', { ...component.agreement, utilities_paid_by: 'tenant' });
    fixture.detectChanges();
    expect(component.effectiveElectricityPayer).toBe('tenant');
    expect(component.utilityPayerDetails).toBe('');
    expect(text).toContain('Unit No / Makkani No');
  });

  it('prints only the property number and agreement fields for both agreement types', () => {
    const component = fixture.componentInstance as any;
    component.agreement = {
      ...agreement,
      electricity_water_payer: 'tenant',
      sewage_payer: 'owner',
      air_conditioning: 'included',
      furnishing_status: 'furnished',
      electricity_account_no: 'AC-123',
      premise_id: 'P-456',
      cheque_type: 'dated',
    };
    component.properties = [{
      ...property,
      unit_number: 'MKK-456789',
      unit_number_type: 'makkani',
      area: 120,
      area_unit: 'sqm',
      rooms: [{ id: 1, room_number: '101' }, { id: 2, room_number: '102' }],
      room_ids: [2],
    }];
    component.isOwnerAgreement = false;
    fixture.detectChanges();
    const numberCell = fixture.nativeElement.querySelector('.property-table tbody td:nth-child(3)').textContent.trim();
    expect(numberCell).toBe('MKK-456789');
    expect(numberCell).not.toContain('101');
    expect(numberCell).not.toContain('102');
    expect(fixture.nativeElement.querySelector('.property-table tbody').textContent).toContain('120 SQM');
    expect(fixture.nativeElement.textContent).toContain('AC-123');
    expect(fixture.nativeElement.textContent).toContain('P-456');
    expect(fixture.nativeElement.textContent).toContain('Included / شامل');
    expect(fixture.nativeElement.textContent).toContain('Dated');

    fixture.componentRef.setInput('isOwnerAgreement', true);
    fixture.detectChanges();
    const ownerNumber = fixture.nativeElement.querySelector('.property-table tbody td:nth-child(3)').textContent.trim();
    expect(ownerNumber).toBe('MKK-456789');
    expect(ownerNumber).not.toContain('101');
    expect(ownerNumber).not.toContain('102');
    expect(fixture.nativeElement.textContent).toContain('Furnished / مفروش');
  });

  it('uses the property input for wrapped properties and displays a dash when it is empty', () => {
    const component = fixture.componentInstance as any;
    const wrapped = {
      property: { ...property, unit_number: 'U-204', unit_number_type: 'unit' },
      rooms: [{ id: 1, room_number: '101' }],
    };
    expect(component.propertyUnitNumbers(wrapped)).toBe('U-204');
    wrapped.property.unit_number = '   ';
    expect(component.propertyUnitNumbers(wrapped)).toBe('—');
  });

  it('renders formatted purpose and furniture_provided when provided on the agreement', () => {
    const component = fixture.componentInstance as any;
    component.agreement = {
      ...agreement,
      purpose: 'family_accommodation',
      furniture_provided: 'Sofa set, 2 AC units, dining table',
    };
    component.branch = branch;
    component.isOwnerAgreement = false;
    component.firstPartyName = 'BAITHUL MADEENA REAL ESTATE';
    component.firstPartyRole = 'Lessor / المؤجر';
    component.secondPartyName = customer.display_name;
    component.secondPartyRole = 'Tenant / المستأجر';
    component.properties = [property];
    component.firstParty = { name: component.firstPartyName, role: component.firstPartyRole };
    component.secondParty = {
      name: customer.display_name,
      role: component.secondPartyRole,
      customer,
    };

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Purpose / الغرض');
    expect(text).toContain('Family Accommodation');
    expect(text).toContain('Furniture Provided / الأثاث المقدم');
    expect(text).toContain('Sofa set, 2 AC units, dining table');
  });
  it('does not double count additional deposits included in the installment response', () => {
    const component = fixture.componentInstance;
    component.agreement = {
      ...agreement,
      installments: [{ id: 'extra-1', installment_no: 'extra-1', category: 'security', amount: 500, is_extra: true }],
      additional_payments: [{ category: 'security', amount: 500 }],
    } as unknown as TenantAgreement;
    expect(component.depositAmount).toBe('AED 500.00');
  });

  it('does not print automatically when content exceeds A4', async () => {
    const component = fixture.componentInstance as any;
    const fonts = vi.spyOn(component, 'waitForPrintFonts').mockResolvedValue(true);
    const doc = document.implementation.createHTMLDocument('preview');
    Object.defineProperty(doc, 'readyState', { value: 'complete' });
    doc.body.innerHTML = '<article class="agreement-print-sheet"></article>';
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { height: this.classList.contains('agreement-print-sheet') ? 1200 : 1000 } as DOMRect;
    });
    const popup = { document: doc, closed: false, focus: vi.fn(), print: vi.fn(), close: vi.fn() };
    await (fixture.componentInstance as any).preparePrintWindow(popup);
    expect(doc.body.classList.contains('compact')).toBe(true);
    expect(doc.querySelector('[role="alert"]')).not.toBeNull();
    expect(popup.print).not.toHaveBeenCalled();
    (doc.querySelector('button') as HTMLButtonElement).click();
    expect(popup.print).toHaveBeenCalledOnce();
    rect.mockRestore();
    fonts.mockRestore();
  });

  it('keeps internal property notes off the agreement print', () => {
    const component = fixture.componentInstance as any;
    component.agreement = agreement;
    component.isOwnerAgreement = true;
    component.properties = [{ ...property, notes: 'Property access via reception' }];
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Property access via reception');
  });

  it('prints parking and deposit payment modes for both agreement types', () => {
    const component = fixture.componentInstance as any;
    component.agreement = {
      ...agreement,
      parking_no: 'PARK-14',
      installments: [
        { category: 'security', amount: 300, payment_mode: 'cash' },
        { category: 'security', amount: 200, payment_mode: 'cheque' },
      ],
      additional_payments: [],
    };
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('PARK-14');
    expect(component.depositAmount).toBe('AED 500.00');
    expect(component.depositPaymentMode).toBe('Cash, Cheque');
    fixture.componentRef.setInput('isOwnerAgreement', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('PARK-14');
    expect(component.depositPaymentMode).toBe('Cash, Cheque');
  });

  it('prints the owner company registration when no personal identity is available', () => {
    const component = fixture.componentInstance;
    component.firstParty = {
      customer: { ...customer, customer_type: 'organization', identity_no: null, company_registration_no: 'LIC-123' },
    };
    expect(component.ownerRepresentativeIdentity()).toContain('LIC-123');
  });

  it('aligns party values with the reference column order', () => {
    const component = fixture.componentInstance as any;
    component.agreement = agreement;
    component.branch = branch;
    component.isOwnerAgreement = true;
    component.firstParty = { name: customer.display_name, customer };
    fixture.detectChanges();
    const cells = Array.from(fixture.nativeElement.querySelector('.owner-party-table tbody tr').children) as HTMLElement[];
    expect(cells[0].textContent).toContain(customer.display_name);
    expect(cells[2].textContent).toContain(customer.identity_no);
    expect(cells[3].textContent).toContain(customer.phone);
    expect(cells[4].textContent).toContain(customer.email);
    expect(cells[5].textContent).toContain('Faseel');
  });

  it('warns before printing when font readiness cannot be confirmed', async () => {
    const component = fixture.componentInstance as any;
    const fonts = vi.spyOn(component, 'waitForPrintFonts').mockResolvedValue(false);
    const doc = document.implementation.createHTMLDocument('preview');
    doc.body.innerHTML = '<article class="agreement-print-sheet"></article>';
    const popup = { document: doc, closed: false, focus: vi.fn(), print: vi.fn(), close: vi.fn() };
    await component.preparePrintWindow(popup);
    expect(popup.print).not.toHaveBeenCalled();
    expect(doc.querySelector('[role="alert"]')?.textContent).toContain('fonts could not be confirmed');
    expect(Array.from(doc.querySelectorAll('button'), (button) => button.textContent))
      .toContain('Use fallback fonts');
    fonts.mockRestore();
  });

  it('times out font loading instead of treating it as ready', async () => {
    fixture.componentRef.setInput('agreement', agreement);
    fixture.detectChanges();
    vi.useFakeTimers();
    const doc = document.implementation.createHTMLDocument('preview');
    const link = doc.createElement('link');
    link.setAttribute('data-agreement-fonts', '');
    Object.defineProperty(link, 'sheet', { value: {} });
    doc.head.append(link);
    Object.defineProperty(doc, 'fonts', {
      value: { load: () => new Promise(() => {}), ready: Promise.resolve() },
    });
    const pending = (fixture.componentInstance as any).waitForPrintFonts(doc);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await pending).toBe(false);
    vi.useRealTimers();
  });

  it('blocks printing when content still exceeds the printable width', async () => {
    const component = fixture.componentInstance as any;
    const fonts = vi.spyOn(component, 'waitForPrintFonts').mockResolvedValue(true);
    const doc = document.implementation.createHTMLDocument('preview');
    doc.body.innerHTML = '<article class="agreement-print-sheet"></article>';
    const sheet = doc.querySelector('.agreement-print-sheet') as HTMLElement;
    Object.defineProperties(sheet, { scrollWidth: { value: 1000 }, clientWidth: { value: 794 } });
    const popup = { document: doc, closed: false, focus: vi.fn(), print: vi.fn(), close: vi.fn() };
    await component.preparePrintWindow(popup);
    expect(popup.print).not.toHaveBeenCalled();
    expect(doc.querySelector('[role="alert"]')?.textContent).toContain('printable width');
    expect(Array.from(doc.querySelectorAll('button'), (button) => button.textContent))
      .not.toContain('Print all pages');
    fonts.mockRestore();
  });

});
