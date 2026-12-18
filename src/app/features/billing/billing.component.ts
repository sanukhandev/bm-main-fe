import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, merge, of, switchMap } from 'rxjs';
import { PaginatedResponse, PaginationMeta } from '../../core/api/api.models';
import { BillingApiService } from '../../core/api/billing-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { Invoice, Quotation } from '../../shared/models/billing.models';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmEmptyStateComponent } from '../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmSearchInputComponent } from '../../shared/components/bm-search-input/bm-search-input.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import {
  BmRecordCardAccent,
  BmRecordCardComponent,
} from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { formatUaeDate } from '../../shared/utils/uae-formatters';

interface StatusOption {
  value: string;
  label: string;
}

const QUOTATION_STATUS_OPTIONS: StatusOption[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'converted', label: 'Converted' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'void', label: 'Void' },
];

const INVOICE_STATUS_OPTIONS: StatusOption[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'void', label: 'Void' },
];

const NON_VOIDABLE_STATUSES = new Set(['void', 'voided', 'paid', 'converted']);

@Component({
  selector: 'bm-billing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmEmptyStateComponent,
    BmStatusBadgeComponent,
    BmSearchInputComponent,
    BmPaginationComponent,
    BmMoneyComponent,
    BmRecordCardComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-6 font-sans text-slate-900">
      <bm-page-header
        [title]="type() === 'quotations' ? 'Quotations' : 'Invoices'"
        [subtitle]="
          'Branch-scoped ' +
          (type() === 'quotations' ? 'price estimates' : 'tax invoices') +
          ' and payment line settlements'
        "
        [breadcrumbs]="[
          { label: 'Billing' },
          { label: type() === 'quotations' ? 'Quotations' : 'Invoices' },
        ]"
      >
        <a
          class="bm-btn bm-btn-primary text-xs flex items-center gap-2 px-4 py-2.5 shadow-md hover:shadow-lg transition"
          [routerLink]="['/app/billing', type(), 'new']"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 4v16m8-8H4"
            />
          </svg>
          <span>Create {{ type() === 'quotations' ? 'Quotation' : 'Invoice' }}</span>
        </a>
      </bm-page-header>

      <!-- BENTO SUMMARY METRICS CARDS -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider block">
              Total {{ type() === 'quotations' ? 'Quotations' : 'Invoices' }}
            </span>
            <div
              class="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"
              aria-hidden="true"
            >
              <svg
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
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
          </div>
          <div class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-2">
            {{ rows().length }}
          </div>
          <p class="text-xs text-slate-600 mt-1">Total documents in active branch</p>
        </div>

        <div
          class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-emerald-800 uppercase tracking-wider block">
              Gross Volume
            </span>
            <div
              class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs"
              aria-hidden="true"
            >
              AED
            </div>
          </div>
          <div class="text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums mt-2">
            <bm-money [amount]="totalAmount()" size="0.8em" symbolClass="text-emerald-600" />
          </div>
          <p class="text-xs text-slate-600 mt-1">Cumulative document total</p>
        </div>

        <div
          class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-blue-800 uppercase tracking-wider block">
              {{ type() === 'quotations' ? 'Issued / Sent' : 'Paid' }}
            </span>
            <div
              class="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center"
              aria-hidden="true"
            >
              <svg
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
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>
          <div class="text-2xl sm:text-3xl font-extrabold text-blue-700 tabular-nums mt-2">
            {{ type() === 'quotations' ? statusCounts().sent + statusCounts().issued : statusCounts().paid }}
          </div>
          <p class="text-xs text-slate-600 mt-1">
            {{
              type() === 'quotations'
                ? 'Quotations active for acceptance'
                : 'Invoices fully settled'
            }}
          </p>
        </div>

        <div
          class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-amber-800 uppercase tracking-wider block">
              {{ type() === 'quotations' ? 'Converted' : 'Draft / Pending' }}
            </span>
            <div
              class="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center"
              aria-hidden="true"
            >
              <svg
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
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>
          <div class="text-2xl sm:text-3xl font-extrabold text-amber-700 tabular-nums mt-2">
            {{
              type() === 'quotations'
                ? statusCounts().converted
                : statusCounts().draft + statusCounts().unpaid + statusCounts().partially_paid
            }}
          </div>
          <p class="text-xs text-slate-600 mt-1">
            {{
              type() === 'quotations'
                ? 'Converted into official invoices'
                : 'Unpaid or draft documents'
            }}
          </p>
        </div>
      </div>

      <!-- FILTER TOOLBAR -->
      <div
        class="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4"
      >
        <div class="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <bm-search-input
            class="w-full sm:w-80"
            [value]="searchQuery()"
            placeholder="Search document no, title, work order..."
            (searchChange)="onSearchChange($event)"
          ></bm-search-input>

          <select
            [value]="selectedStatus()"
            (change)="onStatusChange($event)"
            aria-label="Filter by status"
            class="w-full sm:w-auto h-10 px-3 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition"
          >
            <option value="all">All Statuses</option>
            @for (opt of statusOptions(); track opt.value) {
              <option [value]="opt.value">{{ opt.label }}</option>
            }
          </select>
        </div>

        <div class="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <span class="text-xs text-slate-600 font-medium">
            Showing <strong class="text-slate-900">{{ filteredRows().length }}</strong> records
          </span>
          @if (hasActiveFilters()) {
            <button
              type="button"
              (click)="clearFilters()"
              class="text-xs text-emerald-700 hover:text-emerald-800 font-bold px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200/60 transition cursor-pointer"
            >
              Clear Filters
            </button>
          }
        </div>
      </div>

      @if (loading()) {
        <bm-loading-state type="table"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
      } @else if (filteredRows().length === 0) {
        <bm-empty-state
          [title]="'No ' + type() + ' found'"
          [description]="
            hasActiveFilters()
              ? 'No records match your active search or status filter.'
              : 'Create your first ' + (type() === 'quotations' ? 'quotation' : 'invoice') + ' to get started.'
          "
          [actionLabel]="hasActiveFilters() ? 'Clear Filters' : undefined"
          (action)="clearFilters()"
        ></bm-empty-state>
      } @else {
        <!-- CARD-BASED DATA LIST -->
        <div class="space-y-3">
          @for (row of paginatedRows(); track row.id) {
            <bm-record-card [accent]="getCardAccent(row.status)">
              <div card-header>
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[11px] font-mono font-semibold text-slate-700 tabular-nums"
                  >
                    {{ number(row) }}
                  </span>
                  <a
                    [routerLink]="['/app/billing', type(), row.id]"
                    class="text-sm sm:text-[15px] font-bold text-[#0F172A] hover:text-[#047857] transition-colors break-words"
                  >
                    {{ row.title }}
                  </a>
                  <bm-status-badge [status]="row.status"></bm-status-badge>
                </div>
              </div>

              <div card-actions class="flex flex-wrap items-center gap-2">
                <bm-money
                  [amount]="row.total_amount"
                  class="text-base font-extrabold text-[#0F172A] mr-2 tabular-nums"
                />
                <a
                  class="min-h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs"
                  [routerLink]="['/app/billing', type(), row.id]"
                  title="View Details"
                  [attr.aria-label]="'View ' + number(row)"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                    />
                  </svg>
                  <span>View</span>
                </a>
                @if (row.status === 'draft') {
                  <a
                    class="min-h-9 px-3 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs"
                    [routerLink]="['/app/billing', type(), row.id, 'edit']"
                    title="Edit Draft"
                    [attr.aria-label]="'Edit draft ' + number(row)"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-3.5 w-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      />
                    </svg>
                    <span>Edit</span>
                  </a>
                }
                @if (type() === 'quotations' && canConvert(row)) {
                  <button
                    type="button"
                    class="min-h-9 px-3 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    [disabled]="busyId() === row.id"
                    (click)="convert(row)"
                    title="Convert to Invoice"
                    [attr.aria-label]="'Convert ' + number(row) + ' to invoice'"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-3.5 w-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                      />
                    </svg>
                    <span>Convert to Invoice</span>
                  </button>
                }
                @if (canVoid(row)) {
                  <button
                    type="button"
                    class="min-h-9 px-3 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    [disabled]="busyId() === row.id"
                    (click)="remove(row)"
                    title="Void Document"
                    [attr.aria-label]="'Void ' + number(row)"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-3.5 w-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                    <span>Void</span>
                  </button>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <div
                    class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1"
                  >
                    Vendor / Party
                  </div>
                  <div class="font-semibold text-[#0F172A] break-words">
                    {{ row.vendor?.name || '—' }}
                  </div>
                </div>

                <div>
                  <div
                    class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1"
                  >
                    {{ type() === 'quotations' ? 'Issue & Valid Until' : 'Issue & Due Date' }}
                  </div>
                  <div class="font-medium text-slate-700 tabular-nums">
                    <span>{{ formatDate(date(row)) }}</span>
                    @if (dueDate(row)) {
                      <span class="text-slate-500"> · {{ formatDate(dueDate(row)!) }}</span>
                    }
                  </div>
                </div>

                <div>
                  <div
                    class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1"
                  >
                    Work Order Ref
                  </div>
                  <div>
                    @if (row.work_order?.work_order_no) {
                      <span
                        class="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200/70 font-mono text-[11px] font-semibold text-slate-700"
                      >
                        {{ row.work_order?.work_order_no }}
                      </span>
                    } @else {
                      <span class="text-slate-500">—</span>
                    }
                  </div>
                </div>

                <div>
                  <div
                    class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1"
                  >
                    Subtotal / Tax
                  </div>
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700 font-medium tabular-nums">
                    <span>Sub: <bm-money [amount]="row.subtotal" size="0.85em" /></span>
                    <span class="text-slate-400">·</span>
                    <span>Tax: <bm-money [amount]="row.tax_amount" size="0.85em" /></span>
                  </div>
                </div>
              </div>
            </bm-record-card>
          }
        </div>

        <div class="mt-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
          @defer (on viewport) {
            <bm-pagination
              [meta]="paginationMeta()"
              (pageChange)="currentPage.set($event)"
            ></bm-pagination>
          } @placeholder {
            <div aria-hidden="true"></div>
          }
        </div>
      }
    </div>
  `,
})
export class BillingComponent {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(BillingApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly branchContext = inject(BranchContextService);
  private readonly confirm = inject(BmConfirmService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly type = signal<'quotations' | 'invoices'>('quotations');
  readonly rows = signal<(Quotation | Invoice)[]>([]);
  readonly searchQuery = signal('');
  readonly selectedStatus = signal<string>('all');
  readonly currentPage = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly busyId = signal<number | null>(null);

  readonly statusOptions = computed<StatusOption[]>(() =>
    this.type() === 'quotations' ? QUOTATION_STATUS_OPTIONS : INVOICE_STATUS_OPTIONS,
  );

  readonly totalAmount = computed(() =>
    this.rows().reduce((acc, row) => acc + Number(row.total_amount || 0), 0),
  );

  readonly statusCounts = computed(() => {
    const counts = {
      draft: 0,
      issued: 0,
      sent: 0,
      unpaid: 0,
      paid: 0,
      partially_paid: 0,
      overdue: 0,
      converted: 0,
      cancelled: 0,
      void: 0,
      voided: 0,
    };
    for (const row of this.rows()) {
      const st = (row.status || '').toLowerCase() as keyof typeof counts;
      if (st in counts) counts[st]++;
    }
    return counts;
  });

  readonly filteredRows = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const st = this.selectedStatus();
    return this.rows().filter((row) => {
      const rowStatus = (row.status || '').toLowerCase();
      if (st !== 'all') {
        if (st === 'void' && rowStatus !== 'void' && rowStatus !== 'voided') return false;
        if (st !== 'void' && rowStatus !== st) return false;
      }
      if (!q) return true;
      const num = this.number(row).toLowerCase();
      const title = (row.title || '').toLowerCase();
      const workOrder = (row.work_order?.work_order_no || '').toLowerCase();
      const dt = this.date(row).toLowerCase();
      const total = String(row.total_amount || '');
      return (
        num.includes(q) ||
        title.includes(q) ||
        workOrder.includes(q) ||
        dt.includes(q) ||
        total.includes(q) ||
        rowStatus.includes(q)
      );
    });
  });

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const total = this.filteredRows().length;
    const page = this.currentPage();
    const size = this.pageSize();
    const lastPage = Math.max(1, Math.ceil(total / size));
    const from = total === 0 ? 0 : (page - 1) * size + 1;
    const to = Math.min(total, page * size);
    return { current_page: page, per_page: size, total, last_page: lastPage, from, to };
  });

  readonly paginatedRows = computed(() => {
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredRows().slice(start, start + size);
  });

  readonly hasActiveFilters = computed(
    () => !!this.searchQuery() || this.selectedStatus() !== 'all',
  );

  constructor() {
    merge(this.reload$, this.branchContext.branchChanged$)
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);
          const req$: Observable<PaginatedResponse<Quotation | Invoice>> =
            this.type() === 'quotations' ? this.api.quotations() : this.api.invoices();
          return req$.pipe(
            catchError((err) => {
              this.error.set(err.message || 'Unable to load billing records.');
              this.loading.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res) {
          this.rows.set(res.data);
          this.loading.set(false);
        }
      });

    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.type.set(data['type'] || 'quotations');
      this.selectedStatus.set('all');
      this.currentPage.set(1);
      this.load();
    });
  }

  load(): void {
    this.reload$.next();
  }

  onSearchChange(q: string): void {
    this.searchQuery.set(q);
    this.currentPage.set(1);
  }

  onStatusChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedStatus.set(val);
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedStatus.set('all');
    this.currentPage.set(1);
  }

  canConvert(row: Quotation | Invoice): boolean {
    const st = (row.status || '').toLowerCase();
    return st !== 'converted' && st !== 'void' && st !== 'voided' && st !== 'cancelled';
  }

  canVoid(row: Quotation | Invoice): boolean {
    return !NON_VOIDABLE_STATUSES.has((row.status || '').toLowerCase());
  }

  async convert(row: Quotation | Invoice): Promise<void> {
    if (this.busyId() !== null) return;
    const accepted = await this.confirm.confirm({
      title: 'Convert Quotation to Invoice',
      message: `Convert quotation ${this.number(row)} into an official tax invoice?`,
      confirmLabel: 'Convert to Invoice',
    });
    if (!accepted) return;

    this.busyId.set(row.id);
    this.api
      .convertQuotation(row.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.toast.success('Quotation converted to invoice');
          this.load();
        },
        error: (err) => {
          this.busyId.set(null);
          this.toast.error('Conversion failed', err.message || 'Unable to convert quotation.');
        },
      });
  }

  async remove(row: Quotation | Invoice): Promise<void> {
    if (this.busyId() !== null) return;
    const docLabel = this.type() === 'quotations' ? 'quotation' : 'invoice';
    const accepted = await this.confirm.confirm({
      title: `Void ${docLabel}`,
      message: `Are you sure you want to void ${docLabel} ${this.number(row)}? This action cannot be undone.`,
      confirmLabel: 'Void Document',
      isDanger: true,
    });
    if (!accepted) return;

    this.busyId.set(row.id);
    const request =
      this.type() === 'quotations'
        ? this.api.deleteQuotation(row.id)
        : this.api.deleteInvoice(row.id);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(
          `${this.type() === 'quotations' ? 'Quotation' : 'Invoice'} voided`,
        );
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.toast.error('Void failed', err.message || 'Unable to void document.');
      },
    });
  }

  getCardAccent(status: string): BmRecordCardAccent {
    const st = (status || '').toLowerCase();
    if (st === 'paid' || st === 'converted') return 'emerald';
    if (st === 'overdue' || st === 'void' || st === 'voided' || st === 'cancelled') return 'rose';
    return 'amber';
  }

  number(row: Quotation | Invoice): string {
    return 'quotation_no' in row ? row.quotation_no : row.invoice_no;
  }

  date(row: Quotation | Invoice): string {
    return 'quotation_no' in row ? row.quotation_date : row.invoice_date;
  }

  dueDate(row: Quotation | Invoice): string | null {
    return ('quotation_no' in row ? row.valid_until : row.due_date) || null;
  }
}
