import { signal } from '@angular/core';
import { DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AccountsApiService } from '../../core/api/accounts-api.service';
import { DashboardApiService, DashboardMetrics } from '../../core/api/dashboard-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { DashboardComponent } from './dashboard.component';

const metrics: DashboardMetrics = {
  total_owners: 12,
  total_tenants: 34,
  total_properties: 56,
  total_owner_agreements: 7,
  total_tenant_agreements: 18,
  summary: {
    owners: 12,
    tenants: 34,
    properties: 56,
    owner_agreements_active: 7,
    tenant_agreements_active: 18,
  },
  occupancy: { available_properties: 20, occupied_properties: 36 },
  agreements: { owner_expiring_30_days: 2, tenant_expiring_30_days: 3 },
  financial_attention: {
    tenant_receivables: '12500.00',
    owner_payables: '8400.00',
    overdue_tenant_installments: { count: 4, amount: '2300.00' },
    pending_cheques: { count: 2, value: '5000.00' },
  },
  maintenance: {
    open_work_orders: 6,
    items: [
      {
        id: 9,
        work_order_no: 'WO-009',
        title: 'Repair',
        priority: 'high',
        status: 'open',
        property_name: 'Flat 101',
        vendor_name: null,
        created_at: '2026-09-23T00:00:00Z',
      },
    ],
  },
  expiring_agreements: [
    {
      id: 11,
      agreement_no: 'OA-011',
      agreement_type: 'owner',
      customer: 'Ahmed Owner',
      end_date: '2026-10-01',
      days_remaining: 8,
      status: 'commenced',
    },
    {
      id: 12,
      agreement_no: 'TA-012',
      agreement_type: 'tenant',
      customer: 'Sara Tenant',
      end_date: '2026-10-03',
      days_remaining: 10,
      status: 'approved',
    },
  ],
};

const accounts = {
  data: {
    today_inward: '1000.00',
    today_outward: '500.00',
    today_net_movement: '500.00',
    month_inward: '12000.00',
    month_outward: '4000.00',
    month_net_movement: '8000.00',
    petty_cash_balance: '2500.00',
    tenant_outstanding_receivable: '12500.00',
    owner_outstanding_payable: '8400.00',
    pending_cheque_inward: '5000.00',
    pending_cheque_outward: '2000.00',
    recent_transactions: [],
  },
};

describe('DashboardComponent', () => {
  async function createComponent(
    options: {
      dashboardApi?: any;
      accountsApi?: any;
      activeBranch?: any;
      canViewAccounts?: boolean;
    } = {},
  ) {
    const dashboardApi = options.dashboardApi || { getMetrics: vi.fn(() => of(metrics)) };
    const accountsApi = options.accountsApi || { getDashboard: vi.fn(() => of(accounts)) };
    const canViewAccounts = options.canViewAccounts ?? true;
    const authService = {
      hasPermission: vi.fn((perm: string) => perm === 'accounts.view' && canViewAccounts),
    };
    const branchContext = {
      activeBranch: signal(
        options.activeBranch === undefined ? { id: 1, name: 'Dubai' } : options.activeBranch,
      ),
      branchChanged$: new Subject<null>(),
    };

    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: DashboardApiService, useValue: dashboardApi },
        { provide: AccountsApiService, useValue: accountsApi },
        { provide: AuthService, useValue: authService },
        { provide: BranchContextService, useValue: branchContext },
      ],
    });
    await TestBed.compileComponents();

    const fixture = TestBed.createComponent(DashboardComponent);

    return {
      fixture,
      component: fixture.componentInstance,
      dashboardApi,
      accountsApi,
      authService,
      branchContext,
    };
  }

  it('loads operational metrics and accounts snapshot on init', async () => {
    const { fixture, component } = await createComponent();
    fixture.detectChanges();

    expect(component.isLoading()).toBe(false);
    expect(component.error()).toBeNull();
    expect(component.metrics()?.total_owners).toBe(12);
    expect(component.metrics()?.total_tenants).toBe(34);
    expect(component.accountsSnapshot()?.petty_cash_balance).toBe('2500.00');
  });

  it('handles net cash movement calculations', async () => {
    const { fixture, component } = await createComponent();
    fixture.detectChanges();
    expect(component.isNetMovementNegative()).toBe(false);
    expect(component.isNetMovementPositive()).toBe(true);
    expect(component.isNetMovementZero()).toBe(false);
    expect(component.formatMoney('12500')).toBe('12,500.00');
  });

  it('shows loading state when API request is pending', async () => {
    const dashboardApi = { getMetrics: vi.fn(() => NEVER) };
    const { fixture, component } = await createComponent({ dashboardApi });
    fixture.detectChanges();

    expect(component.isLoading()).toBe(true);
    expect(component.metrics()).toBeNull();
  });

  it('captures API error message when metrics request fails', async () => {
    const dashboardApi = {
      getMetrics: vi.fn(() => throwError(() => new Error('Dashboard unavailable'))),
    };
    const { fixture, component } = await createComponent({ dashboardApi });
    fixture.detectChanges();

    expect(component.isLoading()).toBe(false);
    expect(component.error()).toBe('Dashboard unavailable');
    expect(component.metrics()).toBeNull();
  });

  it('handles empty branch data without throwing an error', async () => {
    const emptyMetrics = {
      total_owners: 0,
      total_tenants: 0,
      total_properties: 0,
      total_owner_agreements: 0,
      total_tenant_agreements: 0,
    };
    const dashboardApi = { getMetrics: vi.fn(() => of(emptyMetrics)) };
    const { fixture, component } = await createComponent({ dashboardApi, activeBranch: null });
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.metrics()?.total_owners).toBe(0);
  });

  it('handles restricted financial values safely', async () => {
    const dashboardApi = { getMetrics: vi.fn(() => of({ ...metrics, financial_attention: null })) };
    const { fixture, component } = await createComponent({ dashboardApi });
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.metrics()?.financial_attention).toBeNull();
  });

  it('renders real occupancyRate, real work orders, and zero hardcoded dummy strings (92%, 78%, 8.2%)', async () => {
    const { fixture } = await createComponent();
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    const occupancyEl = fixture.nativeElement.querySelector(
      '[data-testid="portfolio-occupancy-rate"]',
    );
    const workOrdersEl = fixture.nativeElement.querySelector(
      '[data-testid="open-work-orders-count"]',
    );
    const collectionEl = fixture.nativeElement.querySelector(
      '[data-testid="collection-progress-pct"]',
    );

    // 36 / (36 + 20) = 64%
    expect(occupancyEl?.textContent.trim()).toBe('64%');
    // Real open_work_orders = 6 (not hardcoded 4)
    expect(workOrdersEl?.textContent.trim()).toBe('6');
    // Real collection: month_inward 12000 + cheques 5000 / (12000+5000+12500=29500) = 41% + 17% = 58%
    expect(collectionEl?.textContent.trim()).toBe('58%');

    expect(text).not.toContain('92%');
    expect(text).not.toContain('78%');
    expect(text).not.toContain('8.2%');
    expect(text).toContain('Ask Zaakiy for real-time collection, occupancy, and expiring lease insights for Dubai');
  });

  it('does not call accountsApi.getDashboard and hides 0.00 financial metrics when user lacks accounts.view', async () => {
    const { fixture, accountsApi } = await createComponent({ canViewAccounts: false });
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    expect(accountsApi.getDashboard).not.toHaveBeenCalled();

    const operationalHero = fixture.nativeElement.querySelector(
      '[data-testid="operational-portfolio-hero"]',
    );
    const financialHero = fixture.nativeElement.querySelector('[data-testid="financial-hero"]');
    const restrictedCard = fixture.nativeElement.querySelector(
      '[data-testid="accounts-restricted-card"]',
    );

    expect(operationalHero).toBeTruthy();
    expect(financialHero).toBeNull();
    expect(restrictedCard).toBeTruthy();
    expect(fixture.nativeElement.textContent).not.toContain('0.00');
  });

  it('displays inline rose error alert instead of 0.00 when accounts API fails', async () => {
    const accountsApi = {
      getDashboard: vi.fn(() => throwError(() => new Error('Accounts service offline'))),
    };
    const { fixture } = await createComponent({ accountsApi, canViewAccounts: true });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const errorAlert = fixture.nativeElement.querySelector('[data-testid="accounts-error-alert"]');
    expect(errorAlert).toBeTruthy();
    expect(errorAlert.textContent).toContain('Accounts service offline');
    expect(fixture.nativeElement.textContent).not.toContain('0.00');
  });
});
