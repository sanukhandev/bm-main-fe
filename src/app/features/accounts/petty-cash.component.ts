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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, merge, of, startWith, switchMap } from 'rxjs';
import {
  AccountsApiService,
  AccountTransaction,
  PettyCashDaybookResponse,
  PettyCashRequest,
} from '../../core/api/accounts-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmReceiptChequeModalComponent } from '../../shared/components/bm-receipt-cheque-modal/bm-receipt-cheque-modal.component';
import { BmSearchInputComponent } from '../../shared/components/bm-search-input/bm-search-input.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmEmptyStateComponent } from '../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmRecordCardComponent } from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { PaginationMeta } from '../../core/api/api.models';
import { formatUaeDate, uaeDateInput } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-petty-cash',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmReceiptChequeModalComponent,
    BmSearchInputComponent,
    BmPaginationComponent,
    BmMoneyComponent,
    BmStatusBadgeComponent,
    BmEmptyStateComponent,
    BmRecordCardComponent,
  ],
  template: `
    <bm-page-header title="Petty Cash Daybook" subtitle="Daily cash income and expenses">
      @if (filteredRows().length > 0) {
        <button
          type="button"
          (click)="exportCsv()"
          class="bm-btn bm-btn-secondary text-xs"
        >
          Export CSV
        </button>
      }
      @if (canPost()) {
        <button
          type="button"
          (click)="toggleEntryForm()"
          class="bm-btn bm-btn-primary text-xs"
        >
          {{ entryOpen() ? 'Close Entry' : '+ New Entry' }}
        </button>
      }
      <a routerLink="/app/accounts/dashboard" class="bm-btn bm-btn-secondary text-xs">
        Accounts Dashboard
      </a>
    </bm-page-header>

    @if (canPost() && entryOpen()) {
      <form
        [formGroup]="entryForm"
        (ngSubmit)="save()"
        class="bm-card p-5 mb-5 space-y-4"
      >
        @if (formError()) {
          <div
            role="alert"
            class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
          >
            {{ formError() }}
          </div>
        }

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-start">
          <div>
            <label for="pc-date" class="block text-xs font-semibold text-slate-700 mb-1">
              Date <span class="text-rose-600">*</span>
            </label>
            <input
              id="pc-date"
              type="date"
              formControlName="transaction_date"
              class="bm-input"
            />
            @if (entryForm.controls.transaction_date.touched && entryForm.controls.transaction_date.invalid) {
              <p class="mt-1 text-[11px] font-medium text-rose-700">Date is required.</p>
            }
          </div>

          <div>
            <label for="pc-direction" class="block text-xs font-semibold text-slate-700 mb-1">
              Type <span class="text-rose-600">*</span>
            </label>
            <select id="pc-direction" formControlName="direction" class="bm-input">
              <option value="outward">Cash Out</option>
              <option value="inward">Cash In</option>
            </select>
          </div>

          <div>
            <label for="pc-amount" class="block text-xs font-semibold text-slate-700 mb-1">
              Amount (AED) <span class="text-rose-600">*</span>
            </label>
            <input
              id="pc-amount"
              type="number"
              min="0.01"
              step="0.01"
              formControlName="amount"
              class="bm-input"
            />
            @if (entryForm.controls.amount.touched && entryForm.controls.amount.invalid) {
              <p class="mt-1 text-[11px] font-medium text-rose-700">Enter an amount greater than 0.</p>
            }
          </div>

          <div>
            <label for="pc-particulars" class="block text-xs font-semibold text-slate-700 mb-1">
              Particulars <span class="text-rose-600">*</span>
            </label>
            <input
              id="pc-particulars"
              formControlName="particulars"
              class="bm-input"
              placeholder="Stationery, replenishment..."
            />
            @if (entryForm.controls.particulars.touched && entryForm.controls.particulars.invalid) {
              <p class="mt-1 text-[11px] font-medium text-rose-700">Particulars are required.</p>
            }
          </div>

          <div class="sm:col-span-2 lg:col-span-1 lg:pt-6">
            <button
              type="submit"
              class="bm-btn bm-btn-primary text-xs w-full"
              [disabled]="saving()"
            >
              {{ saving() ? 'Saving…' : 'Add Entry' }}
            </button>
          </div>
        </div>
      </form>
    }

    @if (loading()) {
      <bm-loading-state type="table"></bm-loading-state>
    } @else if (error()) {
      <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
    } @else {
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <div class="bm-card p-4">
          <div class="text-xs font-semibold text-slate-600">Opening Balance</div>
          <div class="mt-1 text-lg font-bold text-slate-900 tabular-nums">
            <bm-money [amount]="book()?.meta?.opening_balance" />
          </div>
        </div>
        <div class="bm-card p-4">
          <div class="text-xs font-semibold text-slate-600">Cash In</div>
          <div class="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
            <bm-money [amount]="book()?.meta?.total_in" />
          </div>
        </div>
        <div class="bm-card p-4">
          <div class="text-xs font-semibold text-slate-600">Cash Out</div>
          <div class="mt-1 text-lg font-bold text-rose-700 tabular-nums">
            <bm-money [amount]="book()?.meta?.total_out" />
          </div>
        </div>
        <div class="bm-card p-4">
          <div class="text-xs font-semibold text-slate-600">Closing Balance</div>
          <div class="mt-1 text-lg font-bold text-slate-900 tabular-nums">
            <bm-money [amount]="book()?.meta?.closing_balance" />
          </div>
        </div>
      </div>

      <!-- Toolbar Filters -->
      <div class="bm-card p-4 mb-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div class="flex flex-col sm:flex-row flex-wrap items-center gap-3 w-full lg:w-auto">
          <bm-search-input
            [value]="searchQuery()"
            placeholder="Search date, voucher, particulars, amount..."
            (searchChange)="onSearchChange($event)"
          ></bm-search-input>

          <select
            [value]="selectedDirection()"
            (change)="onDirectionChange($event)"
            aria-label="Filter by direction"
            class="bm-input !w-auto text-xs font-medium"
          >
            <option value="all">All Directions</option>
            <option value="inward">Cash In</option>
            <option value="outward">Cash Out</option>
          </select>

          <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <label for="pc-filter-from" class="sr-only">Date from</label>
            <input
              id="pc-filter-from"
              type="date"
              [value]="dateFrom()"
              (change)="onDateFromChange($event)"
              aria-label="Date from"
              class="bm-input w-full sm:!w-auto text-xs font-medium"
            />
            <span class="text-xs text-slate-600">to</span>
            <label for="pc-filter-to" class="sr-only">Date to</label>
            <input
              id="pc-filter-to"
              type="date"
              [value]="dateTo()"
              (change)="onDateToChange($event)"
              aria-label="Date to"
              class="bm-input w-full sm:!w-auto text-xs font-medium"
            />
          </div>
        </div>

        @if (hasActiveFilters()) {
          <button
            type="button"
            (click)="clearFilters()"
            class="text-xs text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer self-end lg:self-center shrink-0"
          >
            Clear Filters
          </button>
        }
      </div>

      @if (filteredRows().length === 0) {
        <bm-empty-state
          title="No petty cash transactions found"
          description="No petty cash transactions found matching your filters."
          [actionLabel]="hasActiveFilters() ? 'Clear Filters' : undefined"
          (action)="clearFilters()"
        ></bm-empty-state>
      } @else {
        <div class="space-y-3">
          @for (row of paginatedRows(); track row.id) {
            <bm-record-card [accent]="row.direction === 'inward' ? 'emerald' : 'rose'">
              <div card-header>
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[11px] font-semibold text-slate-700 tabular-nums"
                  >
                    {{ formatDate(row.transaction_date) }}
                  </span>
                  <span class="text-sm sm:text-[15px] font-bold text-[#0F172A] break-words">
                    {{ row.remarks || 'Petty cash entry' }}
                  </span>
                  <bm-status-badge [status]="row.direction"></bm-status-badge>
                </div>
              </div>

              <div card-actions class="flex flex-wrap items-center gap-2">
                <bm-money
                  [amount]="row.amount"
                  [sign]="row.direction === 'inward' ? 'plus' : 'minus'"
                  [class]="
                    row.direction === 'inward'
                      ? 'text-base font-extrabold text-emerald-700 mr-2 tabular-nums'
                      : 'text-base font-extrabold text-rose-700 mr-2 tabular-nums'
                  "
                />
                <button
                  type="button"
                  (click)="selectedVoucherRow.set(row)"
                  class="min-h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 transition font-semibold text-xs inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  aria-label="View Cash Voucher"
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
                  <span>Voucher</span>
                </button>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <div
                    class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1"
                  >
                    Document No
                  </div>
                  <div class="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {{ row.document_no || '—' }}
                  </div>
                </div>

                <div>
                  <div
                    class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1"
                  >
                    Direction
                  </div>
                  <div
                    class="font-semibold"
                    [class.text-emerald-700]="row.direction === 'inward'"
                    [class.text-rose-700]="row.direction === 'outward'"
                  >
                    {{ row.direction === 'inward' ? 'Inward (Cash In)' : 'Outward (Cash Out)' }}
                  </div>
                </div>

                <div>
                  <div
                    class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1"
                  >
                    Running Balance
                  </div>
                  <div class="font-bold text-slate-900 tabular-nums">
                    <bm-money [amount]="runningBalanceFor(row)" class="font-bold text-slate-900" />
                  </div>
                </div>
              </div>
            </bm-record-card>
          }
        </div>

        <div class="mt-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
          <bm-pagination
            [meta]="paginationMeta()"
            (pageChange)="currentPage.set($event)"
          ></bm-pagination>
        </div>
      }
    }

    @defer (when selectedVoucherRow() !== null) {
      <bm-receipt-cheque-modal
        [isOpen]="selectedVoucherRow() !== null"
        [transaction]="selectedVoucherRow()"
        (close)="selectedVoucherRow.set(null)"
      ></bm-receipt-cheque-modal>
    }
  `,
})
export class PettyCashComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(AccountsApiService);
  private readonly auth = inject(AuthService);
  private readonly branchContext = inject(BranchContextService);
  private readonly toast = inject(BmToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly book = signal<PettyCashDaybookResponse | null>(null);
  readonly rows = signal<AccountTransaction[]>([]);
  readonly selectedVoucherRow = signal<AccountTransaction | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly entryOpen = signal(false);
  readonly error = signal<string | null>(null);
  readonly formError = signal<string | null>(null);

  readonly searchQuery = signal('');
  readonly selectedDirection = signal<'all' | 'inward' | 'outward'>('all');
  readonly dateFrom = signal('');
  readonly dateTo = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(10);

  readonly canPost = () => this.auth.hasPermission('accounts.post');

  readonly filteredRows = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const dir = this.selectedDirection();
    const from = this.dateFrom();
    const to = this.dateTo();
    return this.rows().filter((r) => {
      if (dir !== 'all' && r.direction !== dir) return false;
      const txDate = (r.transaction_date || '').slice(0, 10);
      if (from && txDate < from) return false;
      if (to && txDate > to) return false;
      if (!q) return true;
      const date = (r.transaction_date || '').toLowerCase();
      const doc = (r.document_no || '').toLowerCase();
      const remarks = (r.remarks || '').toLowerCase();
      const amt = String(r.amount || '');
      return date.includes(q) || doc.includes(q) || remarks.includes(q) || amt.includes(q);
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

  readonly runningBalanceById = computed(() => {
    const map = new Map<number, number>();
    let balance = Number(this.book()?.meta?.opening_balance || 0);
    const ordered = [...this.rows()].sort((a, b) => {
      const dateCmp = (a.transaction_date || '').localeCompare(b.transaction_date || '');
      return dateCmp !== 0 ? dateCmp : a.id - b.id;
    });
    for (const r of ordered) {
      const amt = Number(r.amount || 0);
      balance += r.direction === 'inward' ? amt : -amt;
      map.set(r.id, balance);
    }
    return map;
  });

  runningBalanceFor(row: AccountTransaction): number | string {
    const raw = (row as AccountTransaction & { running_balance?: string | number }).running_balance;
    if (raw !== undefined && raw !== null && raw !== '') return raw;
    return this.runningBalanceById().get(row.id) ?? 0;
  }

  readonly hasActiveFilters = computed(
    () =>
      !!this.searchQuery() ||
      this.selectedDirection() !== 'all' ||
      !!this.dateFrom() ||
      !!this.dateTo(),
  );

  readonly entryForm = this.fb.nonNullable.group({
    transaction_date: [uaeDateInput(), Validators.required],
    direction: ['outward' as 'inward' | 'outward', Validators.required],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    particulars: ['', Validators.required],
  });

  ngOnInit(): void {
    merge(this.reload$, this.branchContext.branchChanged$)
      .pipe(
        startWith(null),
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);
          return this.api.getPettyCash().pipe(
            catchError((err) => {
              this.error.set(err.message || 'Unable to load petty cash.');
              this.loading.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res) {
          this.book.set(res);
          this.rows.set(res.data);
          this.loading.set(false);
        }
      });
  }

  load(): void {
    this.reload$.next();
  }

  toggleEntryForm(): void {
    this.formError.set(null);
    this.entryOpen.update((open) => !open);
  }

  save(): void {
    if (!this.canPost()) return;
    if (this.entryForm.invalid) {
      this.entryForm.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.formError.set(null);
    this.api
      .createPettyCash(this.entryForm.getRawValue() as PettyCashRequest)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.entryForm.reset({
            transaction_date: uaeDateInput(),
            direction: 'outward',
            amount: 0,
            particulars: '',
          });
          this.saving.set(false);
          this.entryOpen.set(false);
          this.toast.success('Petty cash entry recorded');
          this.load();
        },
        error: (err) => {
          this.formError.set(err.error?.message || err.message || 'Unable to save petty cash entry.');
          this.saving.set(false);
        },
      });
  }

  onSearchChange(q: string): void {
    this.searchQuery.set(q);
    this.currentPage.set(1);
  }

  onDirectionChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as 'all' | 'inward' | 'outward';
    this.selectedDirection.set(val);
    this.currentPage.set(1);
  }

  onDateFromChange(event: Event): void {
    this.dateFrom.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  onDateToChange(event: Event): void {
    this.dateTo.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedDirection.set('all');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.currentPage.set(1);
  }

  exportCsv(): void {
    const headers = ['Date', 'Voucher', 'Particulars', 'Direction', 'Cash In (AED)', 'Cash Out (AED)'];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escape).join(','),
      ...this.filteredRows().map((r) =>
        [
          this.formatDate(r.transaction_date),
          r.document_no,
          r.remarks || '',
          r.direction,
          r.direction === 'inward' ? r.amount : '',
          r.direction === 'outward' ? r.amount : '',
        ]
          .map(escape)
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petty-cash-daybook-${uaeDateInput()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
