import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, switchMap, tap } from 'rxjs';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmRecordCardComponent } from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { DashboardApiService, DashboardMetrics } from '../../core/api/dashboard-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { AccountsApiService, AccountsDashboardSnapshot } from '../../core/api/accounts-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { formatUaeDate, formatMoney } from '../../shared/utils/uae-formatters';
import { DashboardFinancialHeroComponent } from './components/dashboard-financial-hero.component';
import { DashboardBentoGridComponent } from './components/dashboard-bento-grid.component';

@Component({
  selector: 'bm-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmMoneyComponent,
    BmRecordCardComponent,
    BmStatusBadgeComponent,
    DashboardFinancialHeroComponent,
    DashboardBentoGridComponent,
  ],
  template: `
    <!-- DASHBOARD CONTAINER (Neutral Slate Canvas, Max Width 1740px) -->
    <div class="max-w-[1740px] mx-auto space-y-5 text-[#0F172A]">
      <!-- TOP PAGE HEADER & EXECUTIVE SUMMARY STRIP -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
              Executive Overview
            </h1>
            <span
              class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] uppercase tracking-wider"
            >
              {{ activeBranch()?.name || 'All Branches' }}
            </span>
          </div>
          <p class="text-xs text-slate-600 mt-0.5">
            Real-time operational &amp; financial snapshot for Baithul Madeena Real Estate ERP.
          </p>
        </div>

        <!-- Executive Quick Action Buttons -->
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <a
            routerLink="/app/customers/owners/new"
            class="h-9 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-[#334155] hover:text-[#0F172A] hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs"
          >
            <span aria-hidden="true" class="text-base leading-none font-light">+</span> Owner
          </a>
          <a
            routerLink="/app/properties/new"
            class="h-9 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-[#334155] hover:text-[#0F172A] hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs"
          >
            <span aria-hidden="true" class="text-base leading-none font-light">+</span> Property
          </a>
          <a
            routerLink="/app/tenant-agreements/new"
            class="h-9 px-4 rounded-xl bg-[#0F172A] text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 transition shadow-xs"
          >
            <span aria-hidden="true" class="text-base leading-none font-light">+</span> New Lease
            Contract
          </a>
        </div>
      </div>

      <!-- EXPIRING CONTRACTS URGENT BANNER ALERT -->
      @if (metrics()?.expiring_soon_agreements && metrics()!.expiring_soon_agreements! > 0) {
        <div
          class="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#0F172A] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-medium shadow-[0_4px_16px_rgba(245,158,11,0.08)]"
        >
          <div class="flex items-center gap-3">
            <div
              class="w-8 h-8 rounded-xl bg-[#F59E0B]/20 text-[#D97706] flex items-center justify-center shrink-0"
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>
            <div>
              <span class="font-bold text-[#0F172A]">Contract Renewal Notice:</span>
              {{ metrics()?.expiring_soon_agreements }} tenant lease agreement(s) are expiring
              within the next 30 days.
            </div>
          </div>
          <a
            routerLink="/app/tenant-agreements"
            class="font-semibold text-[#047857] hover:underline flex items-center gap-1 shrink-0"
          >
            Review Contracts →
          </a>
        </div>
      }

      @if (isLoading()) {
        <bm-loading-state type="kpi"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state
          title="Failed to load dashboard metrics"
          [message]="error()!"
          (retry)="loadData()"
        ></bm-error-state>
      } @else {
        <!-- 1. HERO SECTION (Financial Hero or Operational Portfolio Hero) -->
        <bm-dashboard-financial-hero
          [canViewAccounts]="canViewAccounts()"
          [accountsSnapshot]="accountsSnapshot()"
          [isAccountsLoading]="isAccountsLoading()"
          [accountsError]="accountsError()"
          [metrics]="metrics()"
          [branchName]="activeBranch()?.name || 'All Branches'"
          [occupancyRate]="occupancyRate()"
          [inwardRatio]="inwardRatio()"
          [outwardRatio]="outwardRatio()"
          [isNetMovementPositive]="isNetMovementPositive()"
          [isNetMovementNegative]="isNetMovementNegative()"
          [isNetMovementZero]="isNetMovementZero()"
          [isLoading]="isLoading()"
          (refresh)="refreshAllData()"
          (retryAccounts)="loadAccounts()"
        />

        <!-- 2. ASYMMETRIC BENTO GRID -->
        @defer (on viewport; prefetch on idle) {
          <bm-dashboard-bento-grid
            [canViewAccounts]="canViewAccounts()"
            [accountsSnapshot]="accountsSnapshot()"
            [accountsError]="accountsError()"
            [metrics]="metrics()"
            [occupancyRate]="occupancyRate()"
            (retryAccounts)="loadAccounts()"
          />
        } @placeholder {
          <div aria-hidden="true"></div>
        }

        <!-- 3. LOWER INFORMATION GRID (65% / 35% Split) -->
        @defer (on viewport) {
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch pt-1">
          <!-- LEFT COLUMN (Col 8): Recent Financial Transactions -->
          <div
            class="lg:col-span-8 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-slate-50/70 to-slate-100/40 border border-slate-200/80 p-5 sm:p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_18px_36px_rgba(15,23,42,0.10)] transition-all duration-300 space-y-4"
          >
            <div
              class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80"
            >
              <div>
                <h3 class="text-sm font-bold text-[#0F172A]">Recent Financial Transactions</h3>
                <p class="text-xs text-slate-600">Latest 5 inward &amp; outward vouchers processed</p>
              </div>
              @if (canViewAccounts()) {
                <a
                  routerLink="/app/accounts/dashboard"
                  class="text-xs font-semibold text-[#047857] hover:underline flex items-center gap-1"
                >
                  Full Financial Ledger →
                </a>
              }
            </div>

            @if (!canViewAccounts()) {
              <div class="py-8 text-center text-xs text-slate-600 space-y-1">
                <div class="font-semibold text-[#0F172A]">Financial Ledger Restricted</div>
                <p>Recent voucher transactions are visible only to Accounts-permitted roles.</p>
              </div>
            } @else if (accountsError()) {
              <div
                role="alert"
                class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <span>{{ accountsError() }}</span>
                <button
                  type="button"
                  (click)="loadAccounts()"
                  class="font-semibold text-rose-900 underline self-start sm:self-auto cursor-pointer"
                >
                  Retry
                </button>
              </div>
            } @else if (accountsSnapshot()?.recent_transactions?.length) {
              <div class="space-y-2.5">
                @for (tx of accountsSnapshot()!.recent_transactions.slice(0, 5); track tx.id) {
                  <bm-record-card
                    [compact]="true"
                    [accent]="tx.direction === 'inward' ? 'emerald' : 'rose'"
                  >
                    <div card-header class="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        class="px-2 py-0.5 rounded-md bg-slate-100 text-[#0F172A] border border-slate-200/80 font-mono text-[11px] font-bold tabular-nums"
                      >
                        {{ tx.document_no }}
                      </span>
                      <span class="text-xs font-bold text-[#0F172A] truncate">
                        {{ tx.party || 'Miscellaneous' }}
                      </span>
                      <bm-status-badge [status]="tx.direction" />
                      @if (tx.status) {
                        <bm-status-badge [status]="tx.status" />
                      }
                    </div>

                    <div card-actions class="flex items-center gap-3">
                      <span
                        class="text-sm font-extrabold tabular-nums"
                        [class.text-[#047857]]="tx.direction === 'inward'"
                        [class.text-[#DC2626]]="tx.direction === 'outward'"
                      >
                        <bm-money
                          [amount]="tx.amount"
                          [sign]="tx.direction === 'inward' ? 'plus' : 'minus'"
                          size="0.9em"
                        />
                      </span>
                      <a
                        [routerLink]="
                          tx.direction === 'inward'
                            ? '/app/accounts/inward'
                            : '/app/accounts/outward'
                        "
                        [queryParams]="{ search: tx.document_no }"
                        class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition inline-flex items-center"
                      >
                        Open
                      </a>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div class="min-w-0">
                        <span
                          class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                        >
                          Date
                        </span>
                        <span class="font-medium text-slate-700 tabular-nums">
                          {{ formatDate(tx.transaction_date) }}
                        </span>
                      </div>
                      <div class="min-w-0">
                        <span
                          class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                        >
                          Payment Mode
                        </span>
                        <span class="font-medium text-slate-700 capitalize">
                          {{ tx.payment_mode.replace('_', ' ') }}
                        </span>
                      </div>
                      <div class="min-w-0">
                        <span
                          class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                        >
                          Remarks / Reference
                        </span>
                        <span
                          class="font-medium text-slate-600 block truncate"
                          [title]="tx.particulars || ''"
                        >
                          {{ tx.particulars || '—' }}
                        </span>
                      </div>
                    </div>
                  </bm-record-card>
                }
              </div>
            } @else {
              <div class="py-8 text-center text-xs text-slate-600">
                No recent transactions logged for this branch.
              </div>
            }
          </div>

          <!-- RIGHT COLUMN (Col 4): System Alerts & Feed -->
          <div
            class="lg:col-span-4 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-slate-50/70 to-slate-100/40 border border-slate-200/80 p-5 sm:p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_18px_36px_rgba(15,23,42,0.10)] transition-all duration-300 space-y-4"
          >
            <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <div>
                <h3 class="text-sm font-bold text-[#0F172A]">System Alerts &amp; Feed</h3>
                <p class="text-xs text-slate-600">Important operational reminders</p>
              </div>
              <span aria-hidden="true" class="w-2.5 h-2.5 rounded-full bg-[#047857]"></span>
            </div>

            <div class="space-y-3">
              <!-- Alert Item 1: Lease Expiring -->
              @if (
                metrics()?.expiring_soon_agreements && metrics()!.expiring_soon_agreements! > 0
              ) {
                <div
                  class="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3 text-xs shadow-2xs"
                >
                  <div
                    aria-hidden="true"
                    class="w-6 h-6 rounded-lg bg-[#D97706] text-white flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs"
                  >
                    !
                  </div>
                  <div>
                    <div class="font-bold text-[#0F172A]">Lease Renewal Needed</div>
                    <div class="text-[11px] text-[#334155] mt-0.5">
                      {{ metrics()?.expiring_soon_agreements }} tenant agreement(s) are approaching
                      expiry date within 30 days.
                    </div>
                  </div>
                </div>
              }

              @if (canViewAccounts() && !accountsError() && accountsSnapshot()) {
                <!-- Alert Item 2: Pending Cheque Deposit -->
                <div
                  class="p-3 rounded-xl bg-white/90 border border-slate-200/80 flex items-start gap-3 text-xs shadow-2xs"
                >
                  <div
                    class="w-6 h-6 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5"
                  >
                    <svg
                      aria-hidden="true"
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-3.5 w-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="font-bold text-[#0F172A]">Pending Cheque Clearance</div>
                    <div class="text-[11px] text-slate-600 mt-0.5">
                      Cheques totaling
                      <bm-money
                        [amount]="accountsSnapshot()?.pending_cheque_inward"
                        size="0.95em"
                      />
                      awaiting bank deposit verification.
                    </div>
                  </div>
                </div>

                <!-- Alert Item 3: Petty Cash Audit -->
                <div
                  class="p-3 rounded-xl bg-white/90 border border-slate-200/80 flex items-start gap-3 text-xs shadow-2xs"
                >
                  <div
                    class="w-6 h-6 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5"
                  >
                    <svg
                      aria-hidden="true"
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-3.5 w-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="font-bold text-[#0F172A]">Daily Petty Cash Balance</div>
                    <div class="text-[11px] text-slate-600 mt-0.5">
                      Closing petty cash stands at
                      <bm-money
                        [amount]="accountsSnapshot()?.petty_cash_balance"
                        size="0.95em"
                      />.
                    </div>
                  </div>
                </div>
              }

              <!-- Alert Item 4: Zaakiy AI Assistant Tip (Truthful Live Branch Intelligence) -->
              <div
                class="p-3 rounded-xl bg-[#ECFDF5]/90 border border-[#A7F3D0]/80 flex items-start gap-3 text-xs shadow-2xs"
              >
                <div
                  class="w-6 h-6 rounded-lg bg-[#047857] text-white flex items-center justify-center shrink-0 mt-0.5"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
                    />
                  </svg>
                </div>
                <div>
                  <div class="font-bold text-[#047857]">
                    <span class="font-zaakiy">Zaakiy</span> Insights
                  </div>
                  <div class="text-[11px] text-[#065F46] mt-0.5">
                    Ask <span class="font-zaakiy font-semibold">Zaakiy</span> for real-time
                    collection, occupancy, and expiring lease insights for
                    {{ activeBranch()?.name || 'your branch' }}.
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }
      }
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  readonly formatMoney = formatMoney;

  private readonly dashboardApi = inject(DashboardApiService);
  private readonly accountsApi = inject(AccountsApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly metricsTrigger$ = new Subject<void>();
  private readonly accountsTrigger$ = new Subject<void>();

  readonly activeBranch = this.branchContext.activeBranch;
  readonly canViewAccounts = computed(() => this.authService.hasPermission('accounts.view'));

  readonly metrics = signal<DashboardMetrics | null>(null);
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);

  readonly accountsSnapshot = signal<AccountsDashboardSnapshot | null>(null);
  readonly isAccountsLoading = signal(false);
  readonly accountsError = signal<string | null>(null);

  readonly inwardRatio = computed(() => {
    const inward = Number(this.accountsSnapshot()?.today_inward || 0);
    const outward = Number(this.accountsSnapshot()?.today_outward || 0);
    const total = inward + outward;
    if (total <= 0) return 50;
    return Math.round((inward / total) * 100);
  });

  readonly outwardRatio = computed(() => {
    const inward = Number(this.accountsSnapshot()?.today_inward || 0);
    const outward = Number(this.accountsSnapshot()?.today_outward || 0);
    const total = inward + outward;
    if (total <= 0) return 50;
    return 100 - this.inwardRatio();
  });

  readonly occupancyRate = computed(() => {
    const occ = this.metrics()?.occupancy;
    const occupied = Number(occ?.occupied_properties || 0);
    const available = Number(occ?.available_properties || 0);
    const total = occupied + available;
    if (total <= 0) return 0;
    return Math.round((occupied / total) * 100);
  });

  readonly isNetMovementNegative = computed(() => {
    const val = Number(this.accountsSnapshot()?.today_net_movement || 0);
    return val < 0;
  });

  readonly isNetMovementPositive = computed(() => {
    const val = Number(this.accountsSnapshot()?.today_net_movement || 0);
    return val > 0;
  });

  readonly isNetMovementZero = computed(() => {
    const val = Number(this.accountsSnapshot()?.today_net_movement || 0);
    return val === 0;
  });

  constructor() {
    this.metricsTrigger$
      .pipe(
        tap(() => {
          this.isLoading.set(true);
          this.error.set(null);
        }),
        switchMap(() =>
          this.dashboardApi.getMetrics().pipe(
            tap((data) => {
              this.metrics.set(data);
              this.isLoading.set(false);
            }),
            catchError((err) => {
              this.error.set(err?.message || 'Unable to load dashboard metrics.');
              this.isLoading.set(false);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();

    this.accountsTrigger$
      .pipe(
        tap(() => {
          this.isAccountsLoading.set(true);
          this.accountsError.set(null);
        }),
        switchMap(() =>
          this.accountsApi.getDashboard().pipe(
            tap((res) => {
              this.accountsSnapshot.set(res.data);
              this.isAccountsLoading.set(false);
            }),
            catchError((err) => {
              this.accountsError.set(err?.message || 'Unable to load accounts snapshot.');
              this.isAccountsLoading.set(false);
              this.accountsSnapshot.set(null);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();

    this.branchContext.branchChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.metrics.set(null);
        this.accountsSnapshot.set(null);
        this.refreshAllData();
      });
  }

  ngOnInit(): void {
    this.refreshAllData();
  }

  refreshAllData(): void {
    this.loadData();
    this.loadAccounts();
  }

  loadData(): void {
    this.metricsTrigger$.next();
  }

  loadAccounts(): void {
    if (!this.canViewAccounts()) {
      this.isAccountsLoading.set(false);
      this.accountsSnapshot.set(null);
      this.accountsError.set(null);
      return;
    }
    this.accountsTrigger$.next();
  }
}
