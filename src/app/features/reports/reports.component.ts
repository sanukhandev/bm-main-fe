import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, merge, of, switchMap } from 'rxjs';
import {
  ReportsApiService,
  ReportFilters,
  ReportResponse,
  ReportRow,
  ReportType,
} from '../../core/api/reports-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { PaginationMeta } from '../../core/api/api.models';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmRecordCardComponent } from '../../shared/components/bm-record-card/bm-record-card.component';
import { formatMoney, formatUaeDate, uaeDateInput } from '../../shared/utils/uae-formatters';

const REPORT_TITLES: Record<ReportType, string> = {
  'owner-agreements': 'Owner Agreement Report',
  'tenant-agreements': 'Tenant Agreement Report',
  'agreement-expiry': 'Agreement Expiry Report',
  'tenant-outstanding': 'Tenant Outstanding Report',
  'owner-payables': 'Owner Payable Report',
  'inward-receipts': 'Inward Receipt Report',
  'outward-vouchers': 'Outward Voucher Report',
  'daily-cash-movement': 'Daily Cash Movement Report',
  'petty-cash': 'Petty Cash Report',
};

const REPORT_LINKS: Array<{ type: ReportType; label: string }> = [
  { type: 'owner-agreements', label: 'Owner Agreements' },
  { type: 'tenant-agreements', label: 'Tenant Agreements' },
  { type: 'agreement-expiry', label: 'Expiry' },
  { type: 'tenant-outstanding', label: 'Tenant Outstanding' },
  { type: 'owner-payables', label: 'Owner Payables' },
  { type: 'inward-receipts', label: 'Inward Receipts' },
  { type: 'outward-vouchers', label: 'Outward Vouchers' },
  { type: 'daily-cash-movement', label: 'Daily Cash' },
  { type: 'petty-cash', label: 'Petty Cash' },
];

const STATUS_OPTIONS_BY_REPORT: Record<ReportType, string[]> = {
  'owner-agreements': [
    'draft',
    'pending_approval',
    'approved',
    'commenced',
    'on_hold',
    'expired',
    'terminated',
    'cancelled',
  ],
  'tenant-agreements': [
    'draft',
    'pending_approval',
    'approved',
    'commenced',
    'on_hold',
    'expired',
    'terminated',
    'cancelled',
  ],
  'agreement-expiry': ['commenced', 'on_hold', 'expired'],
  'tenant-outstanding': ['pending', 'partially_paid', 'overdue', 'paid'],
  'owner-payables': ['pending', 'partially_paid', 'overdue', 'paid'],
  'inward-receipts': ['draft', 'posted', 'void'],
  'outward-vouchers': ['draft', 'posted', 'void'],
  'daily-cash-movement': ['posted', 'void'],
  'petty-cash': ['draft', 'posted', 'void'],
};

@Component({
  selector: 'bm-reports',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmStatusBadgeComponent,
    BmMoneyComponent,
    BmPaginationComponent,
    BmRecordCardComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-6 font-sans text-[#0F172A]">
      <bm-page-header
        [title]="title()"
        subtitle="Branch-scoped, backend-calculated financial & operational report"
      >
        <div
          class="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 print:hidden"
          role="group"
          aria-label="Display mode"
        >
          <button
            type="button"
            (click)="viewMode.set('cards')"
            [attr.aria-pressed]="viewMode() === 'cards'"
            [class.bg-white]="viewMode() === 'cards'"
            [class.text-slate-900]="viewMode() === 'cards'"
            [class.shadow-2xs]="viewMode() === 'cards'"
            [class.text-slate-600]="viewMode() !== 'cards'"
            [class.hover:text-slate-900]="viewMode() !== 'cards'"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            Cards
          </button>
          <button
            type="button"
            (click)="viewMode.set('table')"
            [attr.aria-pressed]="viewMode() === 'table'"
            [class.bg-white]="viewMode() === 'table'"
            [class.text-slate-900]="viewMode() === 'table'"
            [class.shadow-2xs]="viewMode() === 'table'"
            [class.text-slate-600]="viewMode() !== 'table'"
            [class.hover:text-slate-900]="viewMode() !== 'table'"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            Table
          </button>
        </div>
        @if (response()?.data?.length) {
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
        <a routerLink="/app/dashboard" class="bm-btn bm-btn-secondary text-xs print:hidden">
          Dashboard
        </a>
      </bm-page-header>

      <!-- Report Navigation Pill Bar -->
      <nav
        class="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xs flex flex-wrap gap-2 items-center print:hidden"
        aria-label="Reports Directory"
      >
        <a
          routerLink="/app/reports/intelligent"
          class="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-xs hover:opacity-90 transition flex items-center gap-1.5"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4 text-emerald-300"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M13 10V3L4 14h7v7l9-11h-7z"
            />
          </svg>
          <span>Intelligent Report</span>
        </a>

        @for (report of visibleReportLinks(); track report.type) {
          <a
            [routerLink]="['/app/reports', report.type]"
            [class.bg-slate-900]="type() === report.type"
            [class.text-white]="type() === report.type"
            [class.shadow-2xs]="type() === report.type"
            [class.bg-slate-100/80]="type() !== report.type"
            [class.text-slate-700]="type() !== report.type"
            [class.hover:bg-slate-200]="type() !== report.type"
            class="px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            {{ report.label }}
          </a>
        }
      </nav>

      <!-- Summary Metric Cards -->
      @if (!loading() && !error() && summaryEntries().length) {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          @for (entry of summaryEntries(); track entry[0]) {
            <div
              class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs hover:shadow-md transition"
            >
              <div class="text-xs font-bold text-slate-600 uppercase tracking-wider">
                {{ summaryLabel(entry[0]) }}
              </div>
              <div class="text-2xl font-extrabold text-slate-900 tabular-nums mt-1.5">
                @if (isMoney(entry[0])) {
                  <bm-money [amount]="entry[1]" size="0.85em" />
                } @else {
                  <span>{{ entry[1] }}</span>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- Filter Form Container -->
      <form
        (ngSubmit)="load(1)"
        class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end print:hidden"
      >
        <div>
          <label
            for="rep-date-from"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            From Date
          </label>
          <input
            id="rep-date-from"
            name="date_from"
            class="bm-input"
            type="date"
            [ngModel]="filterValue('date_from')"
            (ngModelChange)="setFilter('date_from', $event)"
          />
        </div>
        <div>
          <label
            for="rep-date-to"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            To Date
          </label>
          <input
            id="rep-date-to"
            name="date_to"
            class="bm-input"
            type="date"
            [ngModel]="filterValue('date_to')"
            (ngModelChange)="setFilter('date_to', $event)"
          />
        </div>
        <div>
          <label
            for="rep-search"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            Keyword Search
          </label>
          <input
            id="rep-search"
            name="search"
            class="bm-input"
            [ngModel]="filterValue('search')"
            (ngModelChange)="setFilter('search', $event)"
            placeholder="Search records..."
          />
        </div>
        <div>
          <label
            for="rep-status"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            Record Status
          </label>
          <select
            id="rep-status"
            name="status"
            class="bm-input"
            [ngModel]="filterValue('status')"
            (ngModelChange)="setFilter('status', $event)"
          >
            <option value="">All Statuses</option>
            @for (status of availableStatuses(); track status) {
              <option [value]="status">{{ statusLabel(status) }}</option>
            }
          </select>
        </div>
        <div class="flex gap-2">
          <button class="bm-btn bm-btn-primary text-xs flex-1 cursor-pointer" type="submit">
            Apply
          </button>
          <button
            class="bm-btn bm-btn-secondary text-xs cursor-pointer"
            type="button"
            (click)="reset()"
          >
            Reset
          </button>
        </div>
      </form>

      @if (loading()) {
        <bm-loading-state type="table"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load(page())"></bm-error-state>
      } @else {
        <!-- Report Records: Cards (Default) or Table -->
        @if (viewMode() === 'cards') {
          <div class="space-y-3">
            @for (
              row of response()?.data || [];
              track row['id'] ??
                row['agreement_id'] ??
                row['installment_id'] ??
                row['document_no'] ??
                row['date'] ??
                $index
            ) {
              <bm-record-card [compact]="true">
                <div card-header class="flex flex-wrap items-center gap-2">
                  @if (primaryColumn(); as firstCol) {
                    @if (firstCol.key === 'agreement_no' && rowLink(row)) {
                      <a
                        class="text-sm font-extrabold text-emerald-700 hover:underline tabular-nums"
                        [routerLink]="rowLink(row)"
                      >
                        {{ display(row, firstCol.key) }}
                      </a>
                    } @else {
                      <span class="text-sm font-extrabold text-slate-900 tabular-nums">
                        {{ display(row, firstCol.key) }}
                      </span>
                    }
                  }
                  @if (row['status'] !== undefined && row['status'] !== null && row['status'] !== '') {
                    <bm-status-badge [status]="value(row, 'status')"></bm-status-badge>
                  }
                  @if (
                    row['direction'] !== undefined &&
                    row['direction'] !== null &&
                    row['direction'] !== ''
                  ) {
                    <bm-status-badge [status]="value(row, 'direction')"></bm-status-badge>
                  }
                </div>

                <div card-actions class="text-right">
                  @if (primaryMoneyColumn(); as moneyCol) {
                    <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {{ moneyCol.label }}
                    </div>
                    <div class="text-base font-extrabold text-slate-900 tabular-nums">
                      <bm-money [amount]="scalar(row[moneyCol.key])" size="0.85em" />
                    </div>
                  }
                </div>

                @if (detailColumns().length) {
                  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    @for (column of detailColumns(); track column.key) {
                      <div class="min-w-0">
                        <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {{ column.label }}
                        </div>
                        <div class="mt-0.5 font-semibold text-slate-800 tabular-nums break-words">
                          @if (column.key === 'agreement_no' && rowLink(row)) {
                            <a
                              class="text-emerald-700 font-semibold hover:underline"
                              [routerLink]="rowLink(row)"
                            >
                              {{ value(row, column.key) }}
                            </a>
                          } @else if (isMoney(column.key)) {
                            <bm-money [amount]="scalar(row[column.key])" size="0.85em" />
                          } @else {
                            {{ display(row, column.key) }}
                          }
                        </div>
                      </div>
                    }
                  </div>
                }
              </bm-record-card>
            } @empty {
              <div
                class="rounded-2xl border border-slate-200/90 bg-white p-8 text-center text-xs text-slate-600 font-medium shadow-xs"
              >
                No report records match the selected filter criteria.
              </div>
            }

            <div class="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
              @defer (on viewport) {
                <bm-pagination
                  [meta]="paginationMeta()"
                  (pageChange)="load($event)"
                ></bm-pagination>
              } @placeholder {
                <div aria-hidden="true"></div>
              }
            </div>
          </div>
        } @else {
          <div class="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs border-collapse">
                <thead>
                  <tr
                    class="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]"
                  >
                    @for (column of columns(); track column.key) {
                      <th scope="col" class="p-4 whitespace-nowrap">{{ column.label }}</th>
                    }
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (
                    row of response()?.data || [];
                    track row['id'] ??
                      row['agreement_id'] ??
                      row['installment_id'] ??
                      row['document_no'] ??
                      row['date'] ??
                      $index
                  ) {
                    <tr class="hover:bg-slate-50/60 transition-colors">
                      @for (column of columns(); track column.key) {
                        <td class="p-4 whitespace-nowrap tabular-nums">
                          @if (column.key === 'status') {
                            <bm-status-badge [status]="value(row, column.key)"></bm-status-badge>
                          } @else if (column.key === 'agreement_no' && rowLink(row)) {
                            <a
                              class="text-emerald-700 font-semibold hover:underline"
                              [routerLink]="rowLink(row)"
                            >
                              {{ value(row, column.key) }}
                            </a>
                          } @else if (isMoney(column.key)) {
                            <bm-money [amount]="scalar(row[column.key])" size="0.85em" />
                          } @else {
                            {{ display(row, column.key) }}
                          }
                        </td>
                      }
                    </tr>
                  } @empty {
                    <tr>
                      <td
                        class="p-8 text-center text-slate-600 font-medium"
                        [attr.colspan]="columns().length"
                      >
                        No report records match the selected filter criteria.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @defer (on viewport) {
              <bm-pagination
                [meta]="paginationMeta()"
                (pageChange)="load($event)"
              ></bm-pagination>
            } @placeholder {
              <div aria-hidden="true"></div>
            }
          </div>
        }
      }
    </div>
  `,
})
export class ReportsComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(ReportsApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly branchContext = inject(BranchContextService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loadTrigger$ = new Subject<number>();

  readonly viewMode = signal<'cards' | 'table'>('cards');
  readonly type = signal<ReportType>('owner-agreements');
  readonly response = signal<ReportResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly lastPage = signal(1);

  filters: ReportFilters = { date_from: '', date_to: '', search: '', status: '' };

  readonly title = computed(() => REPORT_TITLES[this.type()]);

  readonly visibleReportLinks = computed(() =>
    this.auth.hasPermission('accounts.view') ? REPORT_LINKS : REPORT_LINKS.slice(0, 3),
  );

  readonly availableStatuses = computed(() => STATUS_OPTIONS_BY_REPORT[this.type()] || []);

  readonly columns = computed<Array<{ key: string; label: string }>>(() => {
    const type = this.type();
    if (type === 'agreement-expiry')
      return [
        { key: 'agreement_type', label: 'Type' },
        { key: 'agreement_no', label: 'Agreement' },
        { key: 'customer', label: 'Customer' },
        { key: 'end_date', label: 'End Date' },
        { key: 'days_remaining', label: 'Days Remaining' },
        { key: 'status', label: 'Status' },
      ];
    if (type === 'tenant-outstanding' || type === 'owner-payables')
      return [
        { key: 'party_name', label: type === 'tenant-outstanding' ? 'Tenant' : 'Owner' },
        { key: 'agreement_no', label: 'Agreement' },
        { key: 'installment_no', label: 'Installment' },
        { key: 'due_date', label: 'Due Date' },
        { key: 'amount', label: 'Amount' },
        { key: 'paid_amount', label: 'Paid' },
        { key: 'outstanding_amount', label: 'Outstanding' },
        { key: 'days_overdue', label: 'Days Overdue' },
      ];
    if (type === 'inward-receipts' || type === 'outward-vouchers')
      return [
        { key: 'document_no', label: type === 'inward-receipts' ? 'Receipt No' : 'Voucher No' },
        { key: 'transaction_date', label: 'Date' },
        { key: 'party', label: 'Party' },
        { key: 'payment_mode', label: 'Mode' },
        { key: 'amount', label: 'Amount' },
        { key: 'status', label: 'Status' },
        { key: 'remarks', label: 'Remarks' },
      ];
    if (type === 'daily-cash-movement')
      return [
        { key: 'date', label: 'Date' },
        { key: 'cash_in', label: 'Cash In' },
        { key: 'cash_out', label: 'Cash Out' },
        { key: 'net', label: 'Net' },
        { key: 'transaction_count', label: 'Transactions' },
      ];
    if (type === 'petty-cash')
      return [
        { key: 'date', label: 'Date' },
        { key: 'document_no', label: 'Document' },
        { key: 'particulars', label: 'Particulars' },
        { key: 'cash_in', label: 'Cash In' },
        { key: 'cash_out', label: 'Cash Out' },
        { key: 'running_balance', label: 'Balance' },
      ];
    return [
      { key: 'agreement_no', label: 'Agreement No' },
      { key: 'owner_name', label: type === 'owner-agreements' ? 'Owner' : 'Tenant' },
      { key: 'start_date', label: 'Start Date' },
      { key: 'end_date', label: 'End Date' },
      { key: 'status', label: 'Status' },
      { key: 'agreement_amount', label: 'Value' },
      { key: 'outstanding_amount', label: 'Outstanding' },
    ];
  });

  readonly primaryColumn = computed(() => this.columns()[0] ?? null);

  readonly primaryMoneyColumn = computed(() => {
    const priority = ['amount', 'total_amount', 'outstanding_amount', 'net', 'running_balance'];
    const cols = this.columns();
    for (const key of priority) {
      const match = cols.find((c) => c.key === key);
      if (match) return match;
    }
    return null;
  });

  readonly detailColumns = computed(() => {
    const firstKey = this.primaryColumn()?.key;
    const moneyKey = this.primaryMoneyColumn()?.key;
    return this.columns().filter(
      (c) =>
        c.key !== firstKey &&
        c.key !== moneyKey &&
        c.key !== 'status' &&
        c.key !== 'direction',
    );
  });

  readonly summaryEntries = computed<[string, string | number | null][]>(() => {
    const summary = this.response()?.meta?.summary || this.response()?.summary || {};
    return Object.entries(summary).filter(([, value]) => value !== null) as [
      string,
      string | number | null,
    ][];
  });

  readonly paginationMeta = computed<PaginationMeta | undefined>(() => {
    const meta = this.response()?.meta;
    const rows = this.response()?.data || [];
    if (!meta || !meta.total) return undefined;
    const current = meta.current_page || this.page();
    const perPage = meta.per_page || 25;
    const total = meta.total;
    return {
      current_page: current,
      last_page: meta.last_page || 1,
      per_page: perPage,
      total,
      from: total > 0 ? (current - 1) * perPage + 1 : 0,
      to: Math.min(total, (current - 1) * perPage + rows.length),
    };
  });

  ngOnInit(): void {
    merge(
      this.loadTrigger$,
      this.branchContext.branchChanged$.pipe(map(() => 1)),
    )
      .pipe(
        switchMap((targetPage) => {
          this.loading.set(true);
          this.error.set(null);
          this.page.set(targetPage);
          return this.api.get(this.type(), { ...this.filters, page: targetPage, per_page: 25 }).pipe(
            catchError((err) => {
              this.response.set(null);
              this.error.set(err?.error?.message || err?.message || 'Unable to load report.');
              this.loading.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if (result) {
          this.response.set(result);
          this.lastPage.set(result.meta?.last_page || 1);
          this.loading.set(false);
        }
      });

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const nextType = (params.get('type') as ReportType) || 'owner-agreements';
      this.type.set(nextType);
      this.filters = { ...this.filters, status: '' };
      this.load(1);
    });
  }

  load(page = this.page()): void {
    this.loadTrigger$.next(page);
  }

  reset(): void {
    this.filters = { date_from: '', date_to: '', search: '', status: '' };
    this.load(1);
  }

  printReport(): void {
    window.print();
  }

  exportCsv(): void {
    const cols = this.columns();
    const rows = this.response()?.data || [];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      cols.map((c) => escape(c.label)).join(','),
      ...rows.map((row) =>
        cols
          .map((c) => {
            if (this.isMoney(c.key)) {
              return escape(formatMoney(this.scalar(row[c.key])));
            }
            return escape(this.display(row, c.key));
          })
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.type()}-report-${uaeDateInput()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  summaryLabel(key: string): string {
    return key.replaceAll('_', ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  }

  statusLabel(status: string): string {
    return this.summaryLabel(status);
  }

  value(row: ReportRow, key: string): string {
    return String(row[key] ?? '—');
  }

  display(row: ReportRow, key: string): string {
    const val = row[key];
    if (['date', 'start_date', 'end_date', 'due_date', 'transaction_date'].includes(key)) {
      return this.formatDate(String(val || ''));
    }
    if (this.isMoney(key)) {
      return `AED ${formatMoney(this.scalar(val))}`;
    }
    return this.value(row, key);
  }

  isMoney(key: string): boolean {
    if (key.includes('count') || key.includes('days')) return false;
    return (
      key.includes('amount') ||
      key.includes('cash') ||
      key.includes('total') ||
      key.includes('outstanding') ||
      key.includes('payable') ||
      key.includes('receivable') ||
      key === 'net' ||
      key === 'running_balance' ||
      key.includes('balance')
    );
  }

  rowLink(row: ReportRow): string[] | null {
    if (row['agreement_type'] === 'owner')
      return ['/app/owner-agreements', String(row['agreement_id'])];
    if (row['agreement_type'] === 'tenant' || row['agreement_id'])
      return ['/app/tenant-agreements', String(row['agreement_id'])];
    return null;
  }

  filterValue(key: string): string | number | boolean | undefined {
    return this.filters[key];
  }

  setFilter(key: string, value: string): void {
    this.filters[key] = value;
  }

  scalar(value: string | number | null | ReportRow[]): string | number | null {
    return Array.isArray(value) ? null : value;
  }
}
