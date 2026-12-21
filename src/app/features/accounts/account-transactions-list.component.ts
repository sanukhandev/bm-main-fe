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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, merge, of, switchMap } from 'rxjs';
import {
  AccountsApiService,
  AccountDirection,
  AccountTransaction,
  ManualAccountTransactionRequest,
} from '../../core/api/accounts-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { Customer } from '../../shared/models/customer.models';
import { AuthService } from '../../core/auth/auth.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { BmSearchInputComponent } from '../../shared/components/bm-search-input/bm-search-input.component';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmEmptyStateComponent } from '../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmConfirmDialogComponent } from '../../shared/components/bm-confirm-dialog/bm-confirm-dialog.component';
import { BmReceiptChequeModalComponent } from '../../shared/components/bm-receipt-cheque-modal/bm-receipt-cheque-modal.component';
import { BmComboboxComponent, ComboboxOption } from '../../shared/components/bm-combobox/bm-combobox.component';
import { BmModalComponent } from '../../shared/components/bm-modal/bm-modal.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import {
  BmRecordCardAccent,
  BmRecordCardComponent,
} from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { ChequeAction, chequeActions, InFlightGuard } from '../../shared/models/payment.models';
import { PaginationMeta } from '../../core/api/api.models';
import { formatUaeDate, uaeDateInput } from '../../shared/utils/uae-formatters';

type ManualTransactionForm = ManualAccountTransactionRequest & {
  cheque_no: string;
  cheque_date: string;
  bank_name: string;
  bank_reference: string;
  transfer_date: string;
};

@Component({
  selector: 'bm-account-transactions-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BmPageHeaderComponent,
    BmSearchInputComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmEmptyStateComponent,
    BmStatusBadgeComponent,
    BmPaginationComponent,
    BmConfirmDialogComponent,
    BmReceiptChequeModalComponent,
    BmComboboxComponent,
    BmModalComponent,
    BmMoneyComponent,
    BmRecordCardComponent,
  ],
  template: `
    <bm-page-header
      [title]="direction() === 'inward' ? 'Receipt Vouchers' : 'Payment Vouchers'"
      subtitle="Branch-scoped financial documents"
    >
      @if (rows().length > 0) {
        <button
          type="button"
          class="bm-btn bm-btn-secondary text-xs"
          (click)="exportCsv()"
        >
          Export CSV
        </button>
      }
      @if (canPost()) {
        <button
          type="button"
          class="bm-btn bm-btn-primary text-xs"
          (click)="openManualForm()"
        >
          + Add New {{ direction() === 'inward' ? 'Receipt' : 'Payment' }} Voucher
        </button>
      }
      <a routerLink="/app/accounts/dashboard" class="bm-btn bm-btn-secondary text-xs">
        Accounts Dashboard
      </a>
    </bm-page-header>

    <div class="bm-card p-4 mb-4 flex flex-col md:flex-row items-center justify-between gap-4">
      <div class="flex flex-col sm:flex-row flex-wrap items-center gap-3 w-full md:w-auto">
        <bm-search-input
          [value]="searchQuery()"
          placeholder="Search document no, party, remarks, cheque no..."
          (searchChange)="onSearchChange($event)"
        ></bm-search-input>
        <select
          class="bm-input max-w-xs text-xs font-medium"
          [ngModel]="paymentMode"
          (ngModelChange)="onPaymentModeChange($event)"
          aria-label="Payment mode filter"
        >
          <option value="">All payment modes</option>
          <option value="cash">Cash</option>
          <option value="cheque">Cheque</option>
          <option value="bank_transfer">Bank Transfer</option>
        </select>
        @if (!paymentMode || paymentMode === 'cheque') {
          <select
            class="bm-input max-w-xs text-xs font-medium"
            [ngModel]="chequeStatus"
            (ngModelChange)="onChequeStatusChange($event)"
            aria-label="Cheque status filter"
          >
            <option value="">All cheque statuses</option>
            <option value="received">Received</option>
            <option value="deposited">Deposited</option>
            <option value="cleared">Cleared</option>
            <option value="bounced">Bounced</option>
            <option value="cancelled">Cancelled</option>
          </select>
        }
        <select
          class="bm-input max-w-xs text-xs font-medium"
          [value]="selectedDocStatus()"
          (change)="onDocStatusChange($any($event.target).value)"
          aria-label="Document status filter"
        >
          <option value="">All Document Statuses</option>
          <option value="posted">Posted</option>
          <option value="draft">Draft</option>
          <option value="voided">Voided</option>
        </select>
      </div>

      @if (hasActiveFilters()) {
        <button
          type="button"
          (click)="clearFilters()"
          class="text-xs text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer shrink-0"
        >
          Clear Filters
        </button>
      }
    </div>

    @if (loading()) {
      <bm-loading-state type="table"></bm-loading-state>
    } @else if (error()) {
      <bm-error-state [message]="error()!" (retry)="load(currentPage())"></bm-error-state>
    } @else if (!rows().length) {
      <bm-empty-state
        title="No transactions found"
        description="No financial documents match these search filters."
      ></bm-empty-state>
    } @else {
      <div class="space-y-3">
        @for (row of rows(); track row.id) {
          <bm-record-card [accent]="getCardAccent(row)">
            <div card-header>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[11px] font-mono font-semibold text-slate-700 tabular-nums"
                >
                  {{ row.document_no }}
                </span>
                <span class="text-sm sm:text-[15px] font-bold text-[#0F172A] break-words">
                  {{ partyDisplayName(row) }}
                </span>
                <bm-status-badge [status]="row.status"></bm-status-badge>
                @if (row.payment_mode === 'cheque') {
                  <bm-status-badge [status]="row.cheque_status || 'received'"></bm-status-badge>
                }
              </div>
            </div>

            <div card-actions class="flex flex-wrap items-center gap-2">
              <bm-money
                [amount]="row.amount"
                [class]="
                  direction() === 'inward'
                    ? 'text-base font-extrabold text-emerald-700 mr-2 tabular-nums'
                    : 'text-base font-extrabold text-rose-700 mr-2 tabular-nums'
                "
              />
              <button
                type="button"
                class="min-h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                aria-label="View Receipt / Cheque Voucher"
                (click)="selectedVoucherRow.set(row)"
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
              @for (action of actionsFor(row); track action) {
                <button
                  type="button"
                  [class]="chequeActionClass(action)"
                  [disabled]="actionBusy()"
                  [attr.aria-label]="actionLabel(action) + ' cheque ' + row.cheque_no"
                  (click)="openChequeAction(row, action)"
                >
                  {{ actionLabel(action) }}
                </button>
              }
              @if (canVoid() && row.status === 'posted') {
                <button
                  type="button"
                  class="min-h-9 px-3 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                  aria-label="Void financial document"
                  (click)="openVoid(row.id)"
                >
                  <span>Void</span>
                </button>
              }
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Transaction Date
                </div>
                <div class="font-semibold text-[#0F172A] tabular-nums">
                  {{ formatDate(row.transaction_date) }}
                </div>
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payment Mode &amp; Instrument
                </div>
                <div class="space-y-1">
                  <bm-status-badge [status]="row.payment_mode"></bm-status-badge>
                  @if (row.payment_mode === 'cheque') {
                    <div class="text-slate-700 font-medium break-words">
                      Cheque {{ row.cheque_no || '—' }} · {{ chequeLabel(row.cheque_status) }}
                    </div>
                    <div class="text-slate-600 tabular-nums break-words">
                      {{ formatDate(row.cheque_date) }} · {{ row.bank_name || '—' }}
                    </div>
                  } @else if (row.payment_mode === 'bank_transfer') {
                    <div class="text-slate-700 font-medium break-words">
                      Ref: {{ row.bank_reference || '—' }}
                    </div>
                    <div class="text-slate-600 tabular-nums break-words">
                      {{ formatDate(row.transfer_date) }}
                      @if (row.bank_name) {
                        · {{ row.bank_name }}
                      }
                    </div>
                  }
                </div>
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Party / Reference
                </div>
                <div class="font-medium text-slate-700 break-words">
                  @if (row.party?.customer_code) {
                    <span class="font-mono text-[11px] text-slate-700">
                      {{ row.party?.customer_code }}
                    </span>
                  } @else if (row.bank_reference) {
                    <span class="font-mono text-[11px] text-slate-700">
                      {{ row.bank_reference }}
                    </span>
                  } @else {
                    <span>—</span>
                  }
                </div>
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Particulars / Remarks
                </div>
                <div class="text-slate-700 font-medium break-words">
                  {{ row.remarks || '—' }}
                </div>
                @if ((row.status === 'void' || row.status === 'voided') && row.void_reason) {
                  <div
                    class="mt-1.5 px-2 py-1 rounded-md bg-rose-50 border border-rose-200/70 text-[11px] font-medium text-rose-700 break-words"
                  >
                    Void reason: {{ row.void_reason }}
                  </div>
                }
              </div>
            </div>
          </bm-record-card>
        }
      </div>

      <div class="mt-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
        <bm-pagination
          [meta]="paginationMeta()"
          (pageChange)="onPageChange($event)"
        ></bm-pagination>
      </div>
    }

    @defer (when confirmAction() !== null) {
      <bm-confirm-dialog
        [isOpen]="confirmAction() !== null"
        [title]="confirmTitle()"
        [message]="confirmMessage()"
        [confirmLabel]="confirmActionLabel()"
        [isDanger]="confirmAction() === 'bounce' || confirmAction() === 'cancel'"
        [isSubmitting]="actionBusy()"
        (confirm)="submitChequeAction()"
        (cancel)="closeConfirmation()"
      ></bm-confirm-dialog>
    }

    @defer (when selectedVoucherRow() !== null) {
      <bm-receipt-cheque-modal
        [isOpen]="selectedVoucherRow() !== null"
        [transaction]="selectedVoucherRow()"
        (close)="selectedVoucherRow.set(null)"
      ></bm-receipt-cheque-modal>
    }

    @defer (when voidId() !== null) {
      <bm-modal
        [isOpen]="voidId() !== null"
        title="Void Financial Document"
        subtitle="The original document number and audit history will be permanently preserved."
        size="sm"
        [busy]="voiding()"
        [error]="voidError()"
        (closed)="closeVoid()"
      >
      <form id="void-voucher-form" (ngSubmit)="submitVoid()" class="space-y-4 text-xs">
        <div>
          <label for="void-reason-input" class="block font-semibold text-slate-700 mb-1.5">
            Reason for Voiding <span class="text-rose-600">*</span>
          </label>
          <textarea
            id="void-reason-input"
            [(ngModel)]="voidReason"
            name="voidReason"
            required
            rows="3"
            class="bm-input !h-auto p-3"
            placeholder="Explain why this transaction document is being voided..."
          ></textarea>
        </div>
      </form>
      <ng-container modal-footer>
        <button
          type="button"
          class="bm-btn bm-btn-secondary text-xs rounded-xl"
          [disabled]="voiding()"
          (click)="closeVoid()"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="void-voucher-form"
          class="bm-btn bm-btn-danger text-xs rounded-xl shadow-2xs"
          [disabled]="!voidReason.trim() || voiding()"
        >
          {{ voiding() ? 'Voiding…' : 'Void Document' }}
        </button>
      </ng-container>
      </bm-modal>
    }

    @defer (when manualFormOpen()) {
      <bm-modal
        [isOpen]="manualFormOpen()"
        [title]="'Add New ' + (direction() === 'inward' ? 'Receipt' : 'Payment') + ' Voucher'"
        subtitle="Post a manual transaction to this branch ledger."
        size="lg"
        [busy]="postingManual()"
        [error]="manualError()"
        (closed)="closeManualForm()"
      >
      <form id="manual-voucher-form" (ngSubmit)="submitManualTransaction()" class="space-y-4 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label for="manual-tx-date" class="block font-semibold text-slate-700 mb-1">
              Date <span class="text-rose-600">*</span>
            </label>
            <input
              id="manual-tx-date"
              type="date"
              name="transaction_date"
              [(ngModel)]="manualForm.transaction_date"
              required
              class="bm-input"
            />
          </div>
          <div>
            <label for="manual-party" class="block font-semibold text-slate-700 mb-1">
              Party <span class="text-slate-600 font-normal">(optional)</span>
            </label>
            <bm-combobox
              inputId="manual-party"
              name="party_customer_id"
              [(ngModel)]="manualForm.party_customer_id"
              [options]="manualCustomerOptions()"
              placeholder="Select a party..."
              ariaLabel="Party"
              [clearable]="true"
            ></bm-combobox>
          </div>
          <div>
            <label for="manual-payment-mode" class="block font-semibold text-slate-700 mb-1">
              Payment Mode <span class="text-rose-600">*</span>
            </label>
            <select
              id="manual-payment-mode"
              name="payment_mode"
              [(ngModel)]="manualForm.payment_mode"
              required
              class="bm-input"
            >
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
          <div>
            <label for="manual-amount" class="block font-semibold text-slate-700 mb-1">
              Amount (AED) <span class="text-rose-600">*</span>
            </label>
            <input
              id="manual-amount"
              type="number"
              name="amount"
              [(ngModel)]="manualForm.amount"
              min="0.01"
              step="0.01"
              required
              class="bm-input"
            />
          </div>
          <div class="sm:col-span-2">
            <label for="manual-remarks" class="block font-semibold text-slate-700 mb-1">
              Particulars / Remarks <span class="text-rose-600">*</span>
            </label>
            <textarea
              id="manual-remarks"
              name="remarks"
              [(ngModel)]="manualForm.remarks"
              rows="2"
              required
              maxlength="2000"
              class="bm-input !h-auto p-3"
              placeholder="Describe this payment..."
            ></textarea>
          </div>
          @if (manualForm.payment_mode === 'cheque') {
            <div>
              <label for="manual-cheque-no" class="block font-semibold text-slate-700 mb-1">
                Cheque Number <span class="text-rose-600">*</span>
              </label>
              <input
                id="manual-cheque-no"
                name="cheque_no"
                [(ngModel)]="manualForm.cheque_no"
                required
                maxlength="100"
                class="bm-input"
              />
            </div>
            <div>
              <label for="manual-cheque-date" class="block font-semibold text-slate-700 mb-1">
                Cheque Date <span class="text-rose-600">*</span>
              </label>
              <input
                id="manual-cheque-date"
                type="date"
                name="cheque_date"
                [(ngModel)]="manualForm.cheque_date"
                required
                class="bm-input"
              />
            </div>
            <div class="sm:col-span-2">
              <label for="manual-cheque-bank" class="block font-semibold text-slate-700 mb-1">
                Bank Name
              </label>
              <input
                id="manual-cheque-bank"
                name="bank_name"
                [(ngModel)]="manualForm.bank_name"
                class="bm-input"
              />
            </div>
          }
          @if (manualForm.payment_mode === 'bank_transfer') {
            <div>
              <label for="manual-bank-ref" class="block font-semibold text-slate-700 mb-1">
                Bank Reference <span class="text-rose-600">*</span>
              </label>
              <input
                id="manual-bank-ref"
                name="bank_reference"
                [(ngModel)]="manualForm.bank_reference"
                required
                maxlength="255"
                class="bm-input"
              />
            </div>
            <div>
              <label for="manual-transfer-date" class="block font-semibold text-slate-700 mb-1">
                Transfer Date <span class="text-rose-600">*</span>
              </label>
              <input
                id="manual-transfer-date"
                type="date"
                name="transfer_date"
                [(ngModel)]="manualForm.transfer_date"
                required
                class="bm-input"
              />
            </div>
            <div class="sm:col-span-2">
              <label for="manual-transfer-bank" class="block font-semibold text-slate-700 mb-1">
                Bank Name
              </label>
              <input
                id="manual-transfer-bank"
                name="bank_name"
                [(ngModel)]="manualForm.bank_name"
                class="bm-input"
              />
            </div>
          }
        </div>
      </form>
      <ng-container modal-footer>
        <button
          type="button"
          class="bm-btn bm-btn-secondary text-xs rounded-xl"
          [disabled]="postingManual()"
          (click)="closeManualForm()"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="manual-voucher-form"
          class="bm-btn bm-btn-primary text-xs rounded-xl"
          [disabled]="postingManual()"
        >
          {{ postingManual() ? 'Posting…' : 'Post Voucher' }}
        </button>
      </ng-container>
      </bm-modal>
    }
  `,
})
export class AccountTransactionsListComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(AccountsApiService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly branchContext = inject(BranchContextService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly loadTrigger$ = new Subject<number>();

  readonly direction = signal<AccountDirection>('inward');
  readonly rows = signal<AccountTransaction[]>([]);
  readonly serverMeta = signal<PaginationMeta | undefined>(undefined);
  readonly selectedVoucherRow = signal<AccountTransaction | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly searchQuery = signal('');
  paymentMode = '';
  chequeStatus = '';
  readonly selectedDocStatus = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(25);

  readonly voidId = signal<number | null>(null);
  voidReason = '';
  readonly voiding = signal(false);
  readonly voidError = signal<string | null>(null);

  readonly actionBusy = signal(false);
  readonly confirmAction = signal<ChequeAction | null>(null);
  readonly confirmRow = signal<AccountTransaction | null>(null);
  private readonly requestGuard = new InFlightGuard();

  readonly manualFormOpen = signal(false);
  readonly manualError = signal<string | null>(null);
  readonly postingManual = signal(false);
  readonly manualCustomers = signal<Customer[]>([]);
  readonly manualCustomerOptions = computed<ComboboxOption[]>(() =>
    this.manualCustomers().map((customer) => ({
      id: customer.id,
      label: customer.display_name,
      code: customer.customer_code,
      subtitle: customer.phone || customer.email || '',
    })),
  );
  manualForm: ManualTransactionForm = this.emptyManualForm();
  private manualCustomersLoaded = false;
  private manualIdempotencyKey = '';

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const meta = this.serverMeta();
    if (meta) return meta;
    const total = this.rows().length;
    const page = this.currentPage();
    const perPage = this.pageSize();
    return {
      current_page: page,
      last_page: Math.max(1, Math.ceil(total / perPage)),
      per_page: perPage,
      total,
      from: total > 0 ? (page - 1) * perPage + 1 : 0,
      to: Math.min(total, page * perPage),
    };
  });

  readonly canPost = () => this.auth.hasPermission('accounts.post');
  readonly canVoid = () => this.auth.hasPermission('accounts.void');

  ngOnInit(): void {
    this.searchQuery.set(this.route.snapshot.queryParamMap.get('search') || '');
    const initialMode = this.route.snapshot.queryParamMap.get('payment_mode');
    if (initialMode) {
      this.paymentMode = initialMode;
    }

    merge(
      this.loadTrigger$,
      this.branchContext.branchChanged$.pipe(map(() => 1)),
    )
      .pipe(
        switchMap((page) => {
          this.currentPage.set(page);
          this.loading.set(true);
          this.error.set(null);
          return this.api
            .getTransactions(this.direction(), {
              page,
              per_page: this.pageSize(),
              search: this.searchQuery(),
              payment_mode: this.paymentMode,
              cheque_status: this.chequeStatus,
              status: this.selectedDocStatus(),
            })
            .pipe(
              catchError((err) => {
                this.error.set(err.message || 'Unable to load transactions.');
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
          this.serverMeta.set(res.meta);
          this.loading.set(false);
        }
      });

    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.direction.set(data['direction'] === 'outward' ? 'outward' : 'inward');
      this.load(1);
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (params.get('new') === '1') {
        this.openManualForm();
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { new: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });
  }

  onSearchChange(val: string): void {
    this.searchQuery.set(val);
    this.load(1);
  }

  onPaymentModeChange(mode: string): void {
    this.paymentMode = mode;
    if (mode && mode !== 'cheque') {
      this.chequeStatus = '';
    }
    this.load(1);
  }

  onChequeStatusChange(status: string): void {
    this.chequeStatus = status;
    if (status) {
      this.paymentMode = 'cheque';
    }
    this.load(1);
  }

  onDocStatusChange(status: string): void {
    this.selectedDocStatus.set(status);
    this.load(1);
  }

  onPageChange(page: number): void {
    this.load(page);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.paymentMode = '';
    this.chequeStatus = '';
    this.selectedDocStatus.set('');
    this.load(1);
  }

  hasActiveFilters(): boolean {
    return !!(
      this.searchQuery() ||
      this.paymentMode ||
      this.chequeStatus ||
      this.selectedDocStatus()
    );
  }

  load(page = this.currentPage()): void {
    this.loadTrigger$.next(page);
  }

  exportCsv(): void {
    const headers = ['Document No', 'Date', 'Party', 'Particulars', 'Payment Mode', 'Cheque Status', 'Amount (AED)', 'Status'];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escape).join(','),
      ...this.rows().map((r) =>
        [
          r.document_no,
          this.formatDate(r.transaction_date),
          r.party?.display_name || 'Miscellaneous',
          r.remarks || '',
          r.payment_mode,
          r.cheque_status || '',
          r.amount,
          r.status,
        ]
          .map(escape)
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.direction()}-vouchers-${uaeDateInput()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  openManualForm(): void {
    if (!this.canPost()) return;
    this.manualForm = this.emptyManualForm();
    this.manualForm.direction = this.direction();
    this.manualIdempotencyKey =
      globalThis.crypto?.randomUUID?.() || `manual-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.manualError.set(null);
    this.manualFormOpen.set(true);
    if (!this.manualCustomersLoaded) {
      this.customersApi
        .getCustomers({ per_page: 100, status: 'active' })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.manualCustomers.set(res.data);
            this.manualCustomersLoaded = true;
          },
          error: () =>
            this.manualError.set(
              'Parties could not be loaded. You can still post this voucher without selecting a party.',
            ),
        });
    }
  }

  closeManualForm(): void {
    if (!this.postingManual()) {
      this.manualFormOpen.set(false);
      this.manualError.set(null);
    }
  }

  submitManualTransaction(): void {
    if (
      !this.canPost() ||
      this.postingManual() ||
      !this.manualForm.remarks.trim() ||
      Number(this.manualForm.amount) <= 0
    ) {
      return;
    }
    this.postingManual.set(true);
    this.manualError.set(null);
    const payload: ManualAccountTransactionRequest = {
      ...this.manualForm,
      direction: this.direction(),
      party_customer_id: this.manualForm.party_customer_id || null,
      amount: Number(this.manualForm.amount),
      remarks: this.manualForm.remarks.trim(),
    };
    this.api
      .postManualTransaction(payload, this.manualIdempotencyKey)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.postingManual.set(false);
          this.manualFormOpen.set(false);
          this.toast.success(
            `${this.direction() === 'inward' ? 'Receipt' : 'Payment'} voucher posted`,
          );
          this.load(1);
        },
        error: (err) => {
          this.postingManual.set(false);
          this.manualError.set(err.error?.message || err.message || 'Unable to post voucher.');
        },
      });
  }

  private emptyManualForm(): ManualTransactionForm {
    return {
      direction: 'inward',
      transaction_date: uaeDateInput(),
      party_customer_id: null,
      payment_mode: 'cash',
      amount: 0,
      remarks: '',
      cheque_no: '',
      cheque_date: '',
      bank_name: '',
      bank_reference: '',
      transfer_date: '',
    };
  }

  getCardAccent(row: AccountTransaction): BmRecordCardAccent {
    if (row.status === 'void' || row.status === 'voided') return 'rose';
    return this.direction() === 'inward' ? 'emerald' : 'amber';
  }

  partyDisplayName(row: AccountTransaction): string {
    return row.party?.display_name || 'Miscellaneous';
  }

  chequeActionClass(action: ChequeAction): string {
    const base =
      'min-h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
    if (action === 'bounce' || action === 'cancel') {
      return `${base} bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/70`;
    }
    return `${base} bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70`;
  }

  actionsFor(row: AccountTransaction): ChequeAction[] {
    return row.payment_mode === 'cheque'
      ? chequeActions(row.cheque_status || 'received', this.canPost())
      : [];
  }

  chequeLabel(status: AccountTransaction['cheque_status']): string {
    return (status || 'received').replace('_', ' ').replace(/^./, (letter) => letter.toUpperCase());
  }

  actionLabel(action: ChequeAction): string {
    return action.charAt(0).toUpperCase() + action.slice(1);
  }

  confirmTitle(): string {
    return this.confirmAction()
      ? `${this.actionLabel(this.confirmAction()!)} cheque`
      : 'Confirm cheque action';
  }

  confirmMessage(): string {
    const row = this.confirmRow();
    return row && this.confirmAction()
      ? `Mark cheque ${row.cheque_no || row.document_no} as ${this.confirmAction()}?`
      : '';
  }

  confirmActionLabel(): string {
    return this.confirmAction() ? this.actionLabel(this.confirmAction()!) : 'Confirm';
  }

  openChequeAction(row: AccountTransaction, action: ChequeAction): void {
    if (!this.canPost() || this.actionBusy()) return;
    this.confirmRow.set(row);
    this.confirmAction.set(action);
  }

  closeConfirmation(): void {
    if (!this.actionBusy()) {
      this.confirmAction.set(null);
      this.confirmRow.set(null);
    }
  }

  submitChequeAction(): void {
    const row = this.confirmRow();
    const action = this.confirmAction();
    if (!row || !action || this.actionBusy() || !this.requestGuard.begin()) return;
    this.actionBusy.set(true);
    this.api
      .chequeAction(row.id, action)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.requestGuard.end();
          this.actionBusy.set(false);
          this.closeConfirmation();
          this.toast.success(`Cheque marked as ${action}`);
          this.load(this.currentPage());
        },
        error: (err) => {
          this.requestGuard.end();
          this.actionBusy.set(false);
          this.closeConfirmation();
          this.toast.error('Cheque action failed', err.message || 'Unable to update cheque status.');
        },
      });
  }

  openVoid(id: number): void {
    this.voidReason = '';
    this.voidError.set(null);
    this.voidId.set(id);
  }

  closeVoid(): void {
    if (!this.voiding()) {
      this.voidId.set(null);
      this.voidError.set(null);
    }
  }

  submitVoid(): void {
    const id = this.voidId();
    if (!id || !this.voidReason.trim() || this.voiding()) return;
    this.voiding.set(true);
    this.voidError.set(null);
    this.api
      .voidTransaction(id, this.voidReason.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.voiding.set(false);
          this.voidId.set(null);
          this.toast.success('Financial document voided');
          this.load(this.currentPage());
        },
        error: (err) => {
          this.voiding.set(false);
          this.voidError.set(err.error?.message || err.message || 'Unable to void document.');
        },
      });
  }
}
