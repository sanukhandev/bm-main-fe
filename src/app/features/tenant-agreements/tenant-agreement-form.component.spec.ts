import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { TenantAgreementsApiService } from '../../core/api/tenant-agreements-api.service';
import { OwnerAgreementsApiService } from '../../core/api/owner-agreements-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { PropertiesApiService } from '../../core/api/properties-api.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { OwnerAgreement } from '../../shared/models/agreement.models';
import { TenantAgreementFormComponent } from './tenant-agreement-form.component';

const OWNER_AGREEMENTS: OwnerAgreement[] = [
  {
    id: 10,
    branch_id: 1,
    agreement_no: 'OA-2026-0010',
    owner_customer_id: 1,
    start_date: '2026-01-01',
    end_date: '2026-12-31',
    total_amount: '120000.00',
    currency_code: 'AED',
    payment_count: 1,
    payment_frequency: 'four_per_year',
    payment_mode: 'bank_transfer',
    purpose: 'office',
    status: 'commenced',
    properties: [],
  },
  {
    id: 11,
    branch_id: 1,
    agreement_no: 'OA-2026-0011',
    owner_customer_id: 2,
    start_date: '2026-01-01',
    end_date: '2026-12-31',
    total_amount: '180000.00',
    currency_code: 'AED',
    payment_count: 1,
    payment_frequency: 'four_per_year',
    payment_mode: 'bank_transfer',
    purpose: 'warehouse',
    status: 'commenced',
    properties: [],
  },
];

describe('TenantAgreementFormComponent', () => {
  it('inherits purpose from selected source owner agreement, keeps it editable, and preserves manual edits when switching owner agreements', async () => {
    const ownerAgreementsApi = {
      getAgreements: vi.fn().mockReturnValue(of({ data: OWNER_AGREEMENTS })),
      getAgreement: vi.fn((id: number) =>
        of({ data: OWNER_AGREEMENTS.find((oa) => oa.id === id) || OWNER_AGREEMENTS[0] }),
      ),
    };
    const propertiesApi = {
      getAvailableProperties: vi.fn().mockReturnValue(of({ data: [] })),
    };

    await TestBed.configureTestingModule({
      imports: [TenantAgreementFormComponent],
      providers: [
        { provide: TenantAgreementsApiService, useValue: {} },
        { provide: OwnerAgreementsApiService, useValue: ownerAgreementsApi },
        {
          provide: CustomersApiService,
          useValue: { getCustomers: vi.fn().mockReturnValue(of({ data: [] })) },
        },
        { provide: PropertiesApiService, useValue: propertiesApi },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: BmToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TenantAgreementFormComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    // Select first source owner agreement -> inherits 'office'
    component.agreementForm.patchValue({ source_owner_agreement_id: '10' });
    component.onSourceOwnerAgreementChange();
    fixture.detectChanges();

    const purposeSelect = fixture.nativeElement.querySelector(
      '#tenantPurpose',
    ) as HTMLSelectElement | null;
    expect(purposeSelect).not.toBeNull();
    expect(purposeSelect?.disabled).toBe(false);
    expect(component.agreementForm.value.purpose).toBe('office');
    expect(purposeSelect?.value).toBe('office');

    // Switch to second owner agreement before manual edit -> inherits 'warehouse'
    component.agreementForm.patchValue({ source_owner_agreement_id: '11' });
    component.onSourceOwnerAgreementChange();
    fixture.detectChanges();
    expect(component.agreementForm.value.purpose).toBe('warehouse');

    // Manually edit purpose via the select control
    purposeSelect!.value = 'shop';
    purposeSelect!.dispatchEvent(new Event('change'));
    component.agreementForm.patchValue({ purpose: 'shop' });
    fixture.detectChanges();
    expect(component.agreementForm.value.purpose).toBe('shop');

    // Switch back to first owner agreement -> manual 'shop' selection is NOT overwritten
    component.agreementForm.patchValue({ source_owner_agreement_id: '10' });
    component.onSourceOwnerAgreementChange();
    fixture.detectChanges();
    expect(component.agreementForm.value.purpose).toBe('shop');
  });
});
