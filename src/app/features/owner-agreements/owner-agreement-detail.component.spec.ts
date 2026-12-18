import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { DestroyRef, Injector, runInInjectionContext } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { OwnerAgreementsApiService } from '../../core/api/owner-agreements-api.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { OwnerAgreement } from '../../shared/models/agreement.models';
import { OwnerAgreementDetailComponent } from './owner-agreement-detail.component';

const MOCK_OWNER_AGREEMENT: OwnerAgreement = {
  id: 42,
  branch_id: 1,
  agreement_no: 'OA-2026-0042',
  owner_customer_id: 7,
  owner: {
    id: 7,
    branch_id: 1,
    customer_code: 'OWN-007',
    display_name: 'Ahmed Al Mansoori',
    role: 'owner',
    customer_type: 'individual',
    status: 'active',
  } as any,
  properties: [],
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  total_amount: '120000.00',
  currency_code: 'AED',
  payment_count: 1,
  payment_frequency: 'annually',
  payment_mode: 'cash',
  status: 'commenced',
  installments: [
    {
      id: 101,
      installment_no: 1,
      due_date: '2026-01-01',
      amount: '120000.00',
      paid_amount: '0.00',
      balance: '120000.00',
      payment_mode: 'cash',
      category: 'rent',
      particulars: 'Installment 1 of 1',
      direction: 'outward',
      status: 'due',
    },
  ],
};

describe('OwnerAgreementDetailComponent', () => {
  it('delegates printing to the shared standalone print sheet', () => {
    const injector = Injector.create({
      providers: [
        { provide: OwnerAgreementsApiService, useValue: {} },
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
    const component = runInInjectionContext(injector, () => new OwnerAgreementDetailComponent());
    const openPrintWindow = vi.fn();
    (component as any).printSheet = { openPrintWindow };

    component.printAgreement();

    expect(openPrintWindow).toHaveBeenCalledOnce();
  });

  it('keeps the detail screen mounted and displays modalError on failed submitPayment', async () => {
    const apiMock = {
      getAgreement: vi.fn().mockReturnValue(of({ data: MOCK_OWNER_AGREEMENT })),
      postPayment: vi.fn().mockReturnValue(throwError(() => new Error('Payment exceeds balance'))),
    };

    await TestBed.configureTestingModule({
      imports: [OwnerAgreementDetailComponent],
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
      providers: [
        { provide: OwnerAgreementsApiService, useValue: apiMock },
        {
          provide: BranchContextService,
          useValue: { activeBranch: () => null, branchChanged$: of(null) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '42' })),
            snapshot: {
              paramMap: convertToParamMap({ id: '42' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(OwnerAgreementDetailComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.openPaymentModal(101);
    fixture.detectChanges();

    component.submitPayment();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.modalError()).toBe('Payment exceeds balance');
    expect(component.paymentModalOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('bm-error-state')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('OA-2026-0042');
    expect(fixture.nativeElement.textContent).toContain('Payment exceeds balance');
  });

  it('renders purpose and furniture_provided and syncs payment line direction by category', async () => {
    const agreementWithDetails: OwnerAgreement = {
      ...MOCK_OWNER_AGREEMENT,
      purpose: 'family_accommodation',
      furniture_provided: '2 beds, 1 sofa, dining table',
      installments: [
        ...(MOCK_OWNER_AGREEMENT.installments || []),
        {
          id: 102,
          installment_no: 2,
          due_date: '2026-01-10',
          amount: '350.00',
          paid_amount: '0.00',
          balance: '350.00',
          payment_mode: 'cash',
          category: 'office_charges',
          particulars: 'Owner office fee',
          direction: 'inward',
          status: 'pending',
        },
      ],
    };
    const apiMock = {
      getAgreement: vi.fn().mockReturnValue(of({ data: agreementWithDetails })),
    };

    await TestBed.configureTestingModule({
      imports: [OwnerAgreementDetailComponent],
      providers: [
        { provide: OwnerAgreementsApiService, useValue: apiMock },
        {
          provide: BranchContextService,
          useValue: { activeBranch: () => null, branchChanged$: of(null) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '42' })),
            snapshot: {
              paramMap: convertToParamMap({ id: '42' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(OwnerAgreementDetailComponent);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Purpose:');
    expect(text).toContain('Family Accommodation');
    expect(text).toContain('Furniture Provided');
    expect(text).toContain('2 beds, 1 sofa, dining table');

    const cardBadges = Array.from(
      fixture.nativeElement.querySelectorAll('bm-record-card bm-status-badge'),
    ).map((el: any) => el.textContent?.trim().toLowerCase());
    expect(cardBadges).toContain('outward');
    expect(cardBadges).toContain('inward');

    const component = fixture.componentInstance;
    component.addExtraPayment();
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    expect(component.paymentLine.direction).toBe('outward');

    component.onPaymentLineCategoryChange('sewage_charges');
    expect(component.paymentLine.direction).toBe('outward');

    component.onPaymentLineCategoryChange('office_charges');
    expect(component.paymentLine.direction).toBe('inward');

    component.onPaymentLineCategoryChange('security_deposit');
    expect(component.paymentLine.direction).toBe('outward');

    const directionSelect = fixture.nativeElement.querySelector('#ownerPlDirection') as HTMLSelectElement | null;
    expect(directionSelect?.disabled).toBe(true);
    const sewageOption = fixture.nativeElement.querySelector('#ownerPlCategory option[value="sewage_charges"]');
    expect(sewageOption?.textContent?.trim()).toBe('Sewage Charges');
  });
});
