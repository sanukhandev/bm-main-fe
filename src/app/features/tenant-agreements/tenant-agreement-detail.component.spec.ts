import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { DestroyRef, Injector, runInInjectionContext } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { TenantAgreementsApiService } from '../../core/api/tenant-agreements-api.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { TenantAgreement } from '../../shared/models/agreement.models';
import { TenantAgreementDetailComponent } from './tenant-agreement-detail.component';

const MOCK_TENANT_AGREEMENT: TenantAgreement = {
  id: 88,
  branch_id: 1,
  agreement_no: 'TA-2026-0088',
  tenant_customer_id: 15,
  tenant: {
    id: 15,
    branch_id: 1,
    customer_code: 'TEN-015',
    display_name: 'Fatima Al Zaabi',
    role: 'tenant',
    customer_type: 'individual',
    status: 'active',
  } as any,
  properties: [
    {
      property_id: 10,
      room_ids: [101, 102],
      property: {
        id: 10,
        property_code: 'PROP-010',
        name: 'Al Noor Tower',
        unit_number: '401',
        property_type: 'apartment',
        status: 'occupied',
        rooms: [
          { id: 101, room_number: 'A1' },
          { id: 102, room_number: 'A2' },
        ],
      } as any,
    },
    {
      property_id: 11,
      room_ids: [201],
      property: {
        id: 11,
        property_code: 'PROP-011',
        name: 'Marina Residence',
        unit_number: '702',
        property_type: 'apartment',
        status: 'occupied',
        rooms: [{ id: 201, room_number: 'B1' }],
      } as any,
    },
  ],
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  total_amount: '96000.00',
  currency_code: 'AED',
  payment_count: 1,
  payment_frequency: 'annually',
  payment_mode: 'cash',
  status: 'commenced',
  installments: [
    {
      id: 301,
      installment_no: 1,
      due_date: '2026-01-01',
      amount: '96000.00',
      paid_amount: '0.00',
      balance: '96000.00',
      payment_mode: 'cash',
      category: 'rent',
      particulars: 'Installment 1 of 1',
      direction: 'inward',
      status: 'due',
    },
  ],
};

describe('TenantAgreementDetailComponent', () => {
  it('delegates printing to the shared standalone print sheet', () => {
    const injector = Injector.create({
      providers: [
        { provide: TenantAgreementsApiService, useValue: {} },
        {
          provide: BranchContextService,
          useValue: { activeBranch: () => null, branchChanged$: of(null) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({})),
            snapshot: { paramMap: convertToParamMap({}), queryParamMap: convertToParamMap({}) },
          },
        },
        { provide: Router, useValue: {} },
        { provide: BmToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: BmConfirmService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
        { provide: DestroyRef, useValue: { onDestroy: vi.fn() } },
      ],
    });
    const component = runInInjectionContext(injector, () => new TenantAgreementDetailComponent());
    const openPrintWindow = vi.fn();
    (component as any).printSheet = { openPrintWindow };

    component.printAgreement();

    expect(openPrintWindow).toHaveBeenCalledOnce();
  });

  it('keeps the detail screen mounted and displays modalError on failed submitPayment', async () => {
    const apiMock = {
      getAgreement: vi.fn().mockReturnValue(of({ data: MOCK_TENANT_AGREEMENT })),
      postPayment: vi.fn().mockReturnValue(throwError(() => new Error('Insufficient balance'))),
    };

    await TestBed.configureTestingModule({
      imports: [TenantAgreementDetailComponent],
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
      providers: [
        { provide: TenantAgreementsApiService, useValue: apiMock },
        {
          provide: BranchContextService,
          useValue: { activeBranch: () => null, branchChanged$: of(null) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '88' })),
            snapshot: {
              paramMap: convertToParamMap({ id: '88' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TenantAgreementDetailComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.openPaymentModal(301);
    fixture.detectChanges();

    component.submitPayment();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.modalError()).toBe('Insufficient balance');
    expect(component.paymentModalOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('bm-error-state')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('TA-2026-0088');
    expect(fixture.nativeElement.textContent).toContain('Insufficient balance');
  });

  it('displays all leased properties and room numbers when agreement has multiple properties', async () => {
    const apiMock = {
      getAgreement: vi.fn().mockReturnValue(of({ data: MOCK_TENANT_AGREEMENT })),
    };

    await TestBed.configureTestingModule({
      imports: [TenantAgreementDetailComponent],
      providers: [
        { provide: TenantAgreementsApiService, useValue: apiMock },
        {
          provide: BranchContextService,
          useValue: { activeBranch: () => null, branchChanged$: of(null) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '88' })),
            snapshot: {
              paramMap: convertToParamMap({ id: '88' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TenantAgreementDetailComponent);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Al Noor Tower');
    expect(text).toContain('Marina Residence');
    expect(text).toContain('Room A1');
    expect(text).toContain('Room A2');
    expect(text).toContain('Room B1');
    expect(text).toContain('2 Properties Leased');
  });

  it('renders purpose and furniture_provided and syncs payment line direction by category', async () => {
    const agreementWithDetails: TenantAgreement = {
      ...MOCK_TENANT_AGREEMENT,
      purpose: 'office',
      furniture_provided: '3 desks, 6 chairs, conference table',
      installments: [
        ...(MOCK_TENANT_AGREEMENT.installments || []),
        {
          id: 302,
          installment_no: 2,
          due_date: '2026-01-10',
          amount: '450.00',
          paid_amount: '0.00',
          balance: '450.00',
          payment_mode: 'cash',
          category: 'sewage_charges',
          particulars: 'Tenant sewage charge',
          direction: 'outward',
          status: 'pending',
        },
      ],
    };
    const apiMock = {
      getAgreement: vi.fn().mockReturnValue(of({ data: agreementWithDetails })),
    };

    await TestBed.configureTestingModule({
      imports: [TenantAgreementDetailComponent],
      providers: [
        { provide: TenantAgreementsApiService, useValue: apiMock },
        {
          provide: BranchContextService,
          useValue: { activeBranch: () => null, branchChanged$: of(null) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '88' })),
            snapshot: {
              paramMap: convertToParamMap({ id: '88' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TenantAgreementDetailComponent);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Purpose:');
    expect(text).toContain('Office');
    expect(text).toContain('Furniture Provided');
    expect(text).toContain('3 desks, 6 chairs, conference table');

    const cardBadges = Array.from(
      fixture.nativeElement.querySelectorAll('bm-record-card bm-status-badge'),
    ).map((el: any) => el.textContent?.trim().toLowerCase());
    expect(cardBadges).toContain('inward');
    expect(cardBadges).toContain('outward');

    const component = fixture.componentInstance;
    component.addExtraPayment();
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    expect(component.paymentLine.direction).toBe('inward');

    component.onPaymentLineCategoryChange('sewage_charges');
    expect(component.paymentLine.direction).toBe('outward');

    component.onPaymentLineCategoryChange('office_charges');
    expect(component.paymentLine.direction).toBe('inward');

    component.onPaymentLineCategoryChange('security_deposit');
    expect(component.paymentLine.direction).toBe('inward');

    const directionSelect = fixture.nativeElement.querySelector('#tenantPlDirection') as HTMLSelectElement | null;
    expect(directionSelect?.disabled).toBe(true);
    const sewageOption = fixture.nativeElement.querySelector('#tenantPlCategory option[value="sewage_charges"]');
    expect(sewageOption?.textContent?.trim()).toBe('Sewage Charges');
  });
});
