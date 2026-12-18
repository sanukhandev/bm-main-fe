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
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, merge, of, startWith, switchMap } from 'rxjs';
import {
  AccountsApiService,
  DailyMovement,
  PaymentModeSummary,
} from '../../core/api/accounts-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmRecordCardComponent } from '../../shared/components/bm-record-card/bm-record-card.component';
import { formatUaeDate, uaeDateInput } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-accounts-reports',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmStatusBadgeComponent,
    BmMoneyComponent,
    BmRecordCardComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-6 font-sans text-[#0F172A]">
      <bm-page-header
        title="Accounts Reports"
        subtitle="Backend-calculated branch financial summaries & daily cashflow positions"
      >
        @if (!loading() && !error()) {
          <button
            type="button"
            (click)="exportCsv()"
            class="bm-btn bm-btn-secondary text-xs print:hidden"
          >
            Export CSV
          </button>
          <button
            type="button"
            (click)="printReport()"
            class="bm-btn bm-btn-secondary text-xs print:hidden"
          >
            Print
          </button>
        }
        <a routerLink="/app/accounts/dashboard" class="bm-btn bm-btn-secondary text-xs print:hidden">
          Accounts Dashboard
        </a>
      </bm-page-header>

      <!-- Date Range Filter Bar -->
      <div class="bm-card p-4 flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div class="flex flex-wrap items-end gap-3">
          <div>
            <label for="ar-date-from" class="block text-xs font-semibold text-slate-700 mb-1">
              Date From
            </label>
            <input
              id="ar-date-from"
              type="date"
              [value]="dateFrom()"
              (change)="dateFrom.set($any($event.target).value)"
              class="bm-input !w-auto text-xs font-medium"
            />
          </div>
          <div>
            <label for="ar-date-to" class="block text-xs font-semibold text-slate-700 mb-1">
              Date To
            </label>
            <input
              id="ar-date-to"
              type="date"
              [value]="dateTo()"
              (change)="dateTo.set($any($event.target).value)"
              class="bm-input !w-auto text-xs font-medium"
            />
          </div>
          @if (dateFrom() || dateTo()) {
            <button
              type="button"
              (click)="clearDates()"
              class="h-10 px-3 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              Reset Dates
            </button>
          }
        </div>
        <div class="text-xs text-slate-600 font-medium">
          Showing {{ filteredMovement().length }} of {{ movement().length }} days
        </div>
      </div>

      @if (loading()) {
        <bm-loading-state type="table"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
      } @else {
        <!-- TOP BENTO SUMMARY STRIP -->
        <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div
            class="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 md:divide-x md:divide-slate-100"
          >
            <div class="space-y-1">
              <div
                class="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 uppercase tracking-wider"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 text-emerald-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M7 11l5-5m0 0l5 5m-5-5v12"
                  />
                </svg>
                <span>Total Inward</span>
              </div>
              <div class="text-2xl font-extrabold text-emerald-700 tabular-nums">
                <bm-money [amount]="totalInward()" size="0.85em" symbolClass="text-emerald-600" />
              </div>
            </div>

            <div class="space-y-1 md:pl-6">
              <div
                class="flex items-center gap-1.5 text-xs font-semibold text-rose-700 uppercase tracking-wider"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 text-rose-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M17 13l-5 5m0 0l-5-5m5 5V6"
                  />
                </svg>
                <span>Total Outward</span>
              </div>
              <div class="text-2xl font-extrabold text-rose-700 tabular-nums">
                <bm-money [amount]="totalOutward()" size="0.85em" symbolClass="text-rose-600" />
              </div>
            </div>

            <div class="space-y-1 md:pl-6">
              <div
                class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase tracking-wider"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 text-emerald-700"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                  />
                </svg>
                <span>Net Cashflow</span>
              </div>
              <div
                class="text-2xl font-extrabold tabular-nums"
                [class.text-emerald-700]="netCashflow() > 0"
                [class.text-rose-700]="netCashflow() < 0"
                [class.text-slate-900]="netCashflow() === 0"
              >
                <bm-money [amount]="netCashflow()" size="0.85em" />
              </div>
            </div>

            <div class="space-y-1 md:pl-6">
              <div
                class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 text-emerald-700"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
                <span>Total Transactions</span>
              </div>
              <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
                {{ totalTransactionCount() }}
              </div>
            </div>
          </div>
        </div>

        <!-- BENTO MODULES GRID -->
        @defer (on viewport; on idle) {
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- BENTO MODULE 1: Daily Cash Movement -->
          <section
            class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              <div class="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                <div class="flex items-center gap-3">
                  <div
                    class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h2 class="text-base font-bold text-slate-900">Daily Cash Movement</h2>
                    <p class="text-xs text-slate-600">Day-by-day cash inflow &amp; outflow positions</p>
                  </div>
                </div>
                <span
                  class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700"
                >
                  {{ filteredMovement().length }} Days
                </span>
              </div>

              <div class="space-y-3">
                @for (row of filteredMovement(); track row.date) {
                  <bm-record-card
                    [compact]="true"
                    [accent]="
                      asNumber(row.net) > 0
                        ? 'emerald'
                        : asNumber(row.net) < 0
                          ? 'rose'
                          : 'slate'
                    "
                  >
                    <div card-header class="flex flex-wrap items-center gap-2">
                      <span class="text-sm font-bold text-slate-900 tabular-nums">
                        {{ formatDate(row.date) }}
                      </span>
                      <span
                        class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                        [class.bg-emerald-50]="asNumber(row.net) > 0"
                        [class.text-emerald-700]="asNumber(row.net) > 0"
                        [class.border-emerald-200]="asNumber(row.net) > 0"
                        [class.bg-rose-50]="asNumber(row.net) < 0"
                        [class.text-rose-700]="asNumber(row.net) < 0"
                        [class.border-rose-200]="asNumber(row.net) < 0"
                        [class.bg-slate-100]="asNumber(row.net) === 0"
                        [class.text-slate-600]="asNumber(row.net) === 0"
                        [class.border-slate-200]="asNumber(row.net) === 0"
                      >
                        {{
                          asNumber(row.net) > 0
                            ? 'Net Surplus'
                            : asNumber(row.net) < 0
                              ? 'Net Outflow'
                              : 'Balanced'
                        }}
                      </span>
                    </div>

                    <div card-actions class="text-right">
                      <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Net Position
                      </div>
                      <div
                        class="text-base font-extrabold tabular-nums"
                        [class.text-emerald-700]="asNumber(row.net) > 0"
                        [class.text-rose-700]="asNumber(row.net) < 0"
                        [class.text-slate-900]="asNumber(row.net) === 0"
                      >
                        <bm-money [amount]="row.net" size="0.85em" />
                      </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Inward
                        </div>
                        <div class="mt-0.5 font-bold text-emerald-700 tabular-nums">
                          <bm-money [amount]="row.inward" size="0.85em" />
                        </div>
                      </div>
                      <div>
                        <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Outward
                        </div>
                        <div class="mt-0.5 font-bold text-rose-700 tabular-nums">
                          <bm-money [amount]="row.outward" size="0.85em" />
                        </div>
                      </div>
                    </div>
                  </bm-record-card>
                } @empty {
                  <div
                    class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-8 text-center text-xs text-slate-600 font-medium"
                  >
                    No cash movement records available.
                  </div>
                }
              </div>
            </div>
          </section>

          <!-- BENTO MODULE 2: Payment Mode Summary -->
          <section
            class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              <div class="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                <div class="flex items-center gap-3">
                  <div
                    class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h2 class="text-base font-bold text-slate-900">Payment Mode Breakdown</h2>
                    <p class="text-xs text-slate-600">
                      Summary grouped by payment instrument &amp; direction
                    </p>
                  </div>
                </div>
                <span
                  class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200/60"
                >
                  {{ modes().length }} Categories
                </span>
              </div>

              <div class="space-y-3">
                @for (row of modes(); track row.payment_mode + row.direction) {
                  <bm-record-card
                    [compact]="true"
                    [accent]="
                      row.direction === 'inward'
                        ? 'emerald'
                        : row.direction === 'outward'
                          ? 'rose'
                          : 'slate'
                    "
                  >
                    <div card-header class="flex flex-wrap items-center gap-2">
                      <bm-status-badge [status]="row.payment_mode"></bm-status-badge>
                      <bm-status-badge [status]="row.direction"></bm-status-badge>
                    </div>

                    <div card-actions class="text-right">
                      <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Total Volume
                      </div>
                      <div class="text-base font-extrabold text-slate-900 tabular-nums">
                        <bm-money [amount]="row.amount" size="0.85em" />
                      </div>
                    </div>

                    <div class="flex items-center justify-between text-xs">
                      <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Transaction Count
                      </span>
                      <span class="font-semibold text-slate-800 tabular-nums">
                        {{ row.count }} transactions
                      </span>
                    </div>
                  </bm-record-card>
                } @empty {
                  <div
                    class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-8 text-center text-xs text-slate-600 font-medium"
                  >
                    No payment mode breakdown available.
                  </div>
                }
              </div>
            </div>
          </section>
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }
      }
    </div>
  `,
})
export class AccountsReportsComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(AccountsApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly movement = signal<DailyMovement[]>([]);
  readonly modes = signal<PaymentModeSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly dateFrom = signal('');
  readonly dateTo = signal('');

  readonly filteredMovement = computed(() => {
    const from = this.dateFrom();
    const to = this.dateTo();
    return this.movement().filter((row) => {
      const d = (row.date || '').slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
  });

  readonly totalInward = computed(() =>
    this.filteredMovement().reduce((acc, row) => acc + (Number(row.inward) || 0), 0),
  );
  readonly totalOutward = computed(() =>
    this.filteredMovement().reduce((acc, row) => acc + (Number(row.outward) || 0), 0),
  );
  readonly netCashflow = computed(() => this.totalInward() - this.totalOutward());
  readonly totalTransactionCount = computed(() =>
    this.modes().reduce((acc, row) => acc + (Number(row.count) || 0), 0),
  );

  ngOnInit(): void {
    merge(this.reload$, this.branchContext.branchChanged$)
      .pipe(
        startWith(null),
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);
          return forkJoin({
            movement: this.api.getDailyMovement(),
            summary: this.api.getPaymentModeSummary(),
          }).pipe(
            catchError((err) => {
              this.error.set(err.message || 'Unable to load accounts reports.');
              this.loading.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res) {
          this.movement.set(res.movement.data);
          this.modes.set(res.summary.data);
          this.loading.set(false);
        }
      });
  }

  load(): void {
    this.reload$.next();
  }

  clearDates(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
  }

  asNumber(val: unknown): number {
    return Number(val) || 0;
  }

  printReport(): void {
    window.print();
  }

  exportCsv(): void {
    const headers = ['Date', 'Inward (AED)', 'Outward (AED)', 'Net Position (AED)'];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escape).join(','),
      ...this.filteredMovement().map((r) =>
        [this.formatDate(r.date), r.inward, r.outward, r.net].map(escape).join(','),
      ),
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accounts-daily-movement-${uaeDateInput()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
