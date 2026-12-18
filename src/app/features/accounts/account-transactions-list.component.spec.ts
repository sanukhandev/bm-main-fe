import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { AccountTransactionsListComponent } from './account-transactions-list.component';

describe('AccountTransactionsListComponent', () => {
  async function setup() {
    const getTransactions = vi.fn().mockReturnValue(
      of({
        data: [],
        links: { first: null, last: null, prev: null, next: null },
        meta: { current_page: 1, last_page: 1, per_page: 25, total: 0, from: 0, to: 0 },
      }),
    );
    const branchChanged$ = new Subject();
    const routeData$ = new BehaviorSubject({ direction: 'inward' });
    const queryParamMap$ = new BehaviorSubject(convertToParamMap({}));

    TestBed.configureTestingModule({
      imports: [AccountTransactionsListComponent],
      providers: [
        provideRouter([]),
        {
          provide: AccountsApiService,
          useValue: {
            getTransactions,
            postManualTransaction: vi.fn(),
            voidTransaction: vi.fn(),
            chequeAction: vi.fn(),
          },
        },
        {
          provide: CustomersApiService,
          useValue: { getCustomers: vi.fn().mockReturnValue(of({ data: [] })) },
        },
        {
          provide: AuthService,
          useValue: { hasPermission: () => true },
        },
        {
          provide: BranchContextService,
          useValue: { branchChanged$ },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            data: routeData$.asObservable(),
            queryParamMap: queryParamMap$.asObservable(),
            snapshot: { queryParamMap: convertToParamMap({}) },
          },
        },
      ],
    });
    await TestBed.compileComponents();

    const fixture = TestBed.createComponent(AccountTransactionsListComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, getTransactions };
  }

  it('automatically sets paymentMode to cheque and propagates cheque_status when selecting a cheque status', async () => {
    const { component, getTransactions } = await setup();
    getTransactions.mockClear();

    component.onChequeStatusChange('deposited');

    expect(component.paymentMode).toBe('cheque');
    expect(getTransactions).toHaveBeenCalledWith(
      'inward',
      expect.objectContaining({
        page: 1,
        per_page: 25,
        payment_mode: 'cheque',
        cheque_status: 'deposited',
      }),
    );
  });

  it('triggers server-side getTransactions with page 1 on search change', async () => {
    const { component, getTransactions } = await setup();
    getTransactions.mockClear();

    component.onSearchChange('RV-2026-001');

    expect(getTransactions).toHaveBeenCalledWith(
      'inward',
      expect.objectContaining({
        page: 1,
        per_page: 25,
        search: 'RV-2026-001',
      }),
    );
  });
});
