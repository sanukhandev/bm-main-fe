import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, combineLatest, of, startWith, switchMap } from 'rxjs';
import { ApiResponse } from '../../core/api/api.models';
import { BillingApiService } from '../../core/api/billing-api.service';
import { BillingPayment, Invoice, Quotation } from '../../shared/models/billing.models';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import {
  BmRecordCardAccent,
  BmRecordCardComponent,
} from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { formatUaeDate } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-billing-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    BmPageHeaderComponent,
    BmStatusBadgeComponent,
    BmMoneyComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmRecordCardComponent,
  ],
  template: `
    <div
      class="max-w-[1400px] w-full mx-auto space-y-4 font-sans text-slate-900 pb-12 px-4 sm:px-6"
    >
      @if (loading()) {
        <bm-loading-state type="detail"></bm-loading-state>
      } @else if (error() && !record()) {
        <bm-error-state [message]="error()!" (retry)="reload()"></bm-error-state>
      } @else if (record(); as item) {
        <!-- TOP NAVIGATION & ACTION BAR -->
        <bm-page-header
          [title]="item.title || number(item)"
          [breadcrumbs]="[
            { label: 'Billing', url: '/app/billing/' + type() },
            { label: type() === 'quotations' ? 'Quotations' : 'Invoices', url: '/app/billing/' + type() },
            { label: number(item) },
          ]"
        >
          <div class="flex items-center gap-2 flex-wrap print:hidden">
            <button
              type="button"
              (click)="printDocument()"
              class="bm-btn bm-btn-secondary text-xs flex items-center gap-1.5"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4 text-slate-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                />
              </svg>
              <span>Print / Export PDF</span>
            </button>

            @if (item.status === 'draft') {
              <a
                [routerLink]="['/app/billing', type(), item.id, 'edit']"
                class="bm-btn bm-btn-secondary text-xs flex items-center gap-1.5"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 text-slate-600"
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
                <span>Edit Draft</span>
              </a>
            }

            @if (type() === 'quotations' && item.status !== 'converted') {
              <button
                type="button"
                class="bm-btn bm-btn-primary text-xs flex items-center gap-1.5"
                [disabled]="converting()"
                (click)="convert()"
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
                    d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                  />
                </svg>
                <span>{{ converting() ? 'Converting…' : 'Convert to Invoice' }}</span>
              </button>
            }
          </div>
        </bm-page-header>

        <div class="flex flex-wrap items-center gap-2 -mt-2">
          <span
            class="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-xs font-mono font-semibold text-slate-700 tabular-nums"
          >
            {{ number(item) }}
          </span>
          <bm-status-badge [status]="item.status"></bm-status-badge>
          @if (sourceQuotation(item); as srcQuotation) {
            <a
              [routerLink]="['/app/billing/quotations', srcQuotation.id]"
              class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-xs font-semibold text-emerald-800 transition"
            >
              <span>From Quotation</span>
              <span class="font-mono">{{ srcQuotation.quotation_no || ('#' + srcQuotation.id) }}</span>
            </a>
          }
        </div>

        <!-- FINANCIAL METRICS CARDS -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="bm-card p-5">
            <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Subtotal
            </span>
            <div class="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              <bm-money [amount]="item.subtotal" size="0.85em" />
            </div>
            <p class="text-xs text-slate-600 mt-1">Sum of line items before tax</p>
          </div>

          <div class="bm-card p-5">
            <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Tax / VAT
            </span>
            <div class="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              <bm-money [amount]="item.tax_amount" size="0.85em" />
            </div>
            <p class="text-xs text-slate-600 mt-1">Applicable tax adjustments</p>
          </div>

          <div
            class="bm-card p-5 !border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-emerald-50/60 to-white"
          >
            <span class="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider block">
              Grand Total
            </span>
            <div class="text-2xl font-extrabold text-emerald-800 tabular-nums mt-1">
              <bm-money [amount]="item.total_amount" size="0.85em" symbolClass="text-emerald-600" />
            </div>
            <p class="text-xs text-emerald-700 font-medium mt-1">Total document amount</p>
          </div>
        </div>

        <!-- DOCUMENT METADATA CARD -->
        <div class="bm-card p-5 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                {{ type() === 'quotations' ? 'Quotation Date' : 'Invoice Date' }}
              </span>
              <span class="text-sm font-semibold text-slate-900 mt-1 block tabular-nums">
                {{ formatDate(date(item)) }}
              </span>
            </div>

            <div>
              <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                {{ type() === 'quotations' ? 'Valid Until' : 'Due Date' }}
              </span>
              <span class="text-sm font-semibold text-slate-900 mt-1 block tabular-nums">
                {{ formatDate(secondaryDate(item)) }}
              </span>
            </div>

            <div>
              <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Work Order
              </span>
              <div class="mt-1">
                @if (item.work_order_id || item.work_order?.id) {
                  <a
                    [routerLink]="['/app/maintenance/work-orders', item.work_order_id || item.work_order?.id]"
                    class="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline transition"
                  >
                    <span
                      class="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200/70 font-mono text-[11px] text-emerald-800"
                    >
                      {{ item.work_order?.work_order_no || ('WO #' + item.work_order_id) }}
                    </span>
                    @if (item.work_order?.title) {
                      <span class="text-slate-800">{{ item.work_order?.title }}</span>
                    }
                  </a>
                } @else {
                  <span class="text-sm text-slate-500">None</span>
                }
              </div>
            </div>

            <div>
              <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Vendor
              </span>
              <span class="text-sm font-semibold text-slate-900 mt-1 block">
                {{ item.vendor?.name || '—' }}
              </span>
            </div>
          </div>

          @if (item.description) {
            <div class="pt-3 border-t border-slate-100">
              <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Description / Scope Notes
              </span>
              <p class="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {{ item.description }}
              </p>
            </div>
          }
        </div>

        <!-- LINE ITEMS CARD LIST -->
        <div class="bm-card p-5 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 class="text-sm font-bold text-slate-900">Line Particulars</h2>
            <span
              class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700"
            >
              {{ item.lines?.length || 0 }} Items
            </span>
          </div>

          <div class="space-y-3">
            @for (line of item.lines || []; track line.id ?? $index) {
              <bm-record-card [compact]="true" accent="slate">
                <div card-header class="space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-xs tabular-nums"
                    >
                      #{{ $index + 1 }}
                    </span>
                    <span class="text-sm font-bold text-slate-900">
                      {{ line.particulars || line.transaction_reference }}
                    </span>
                  </div>
                  @if (line.transaction_reference && line.particulars) {
                    <div class="text-[11px] font-mono text-slate-500 break-all">
                      {{ line.transaction_reference }}
                    </div>
                  }
                </div>

                <div card-actions class="flex items-center gap-2">
                  <div class="text-base font-extrabold text-slate-900 tabular-nums">
                    <bm-money [amount]="line.line_total" size="0.85em" />
                  </div>
                </div>

                <div class="text-xs">
                  <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Quantity &times; Unit Price
                  </div>
                  <div class="mt-0.5 font-semibold text-slate-800 tabular-nums">
                    {{ line.quantity }} &times;
                    <bm-money [amount]="line.unit_price" size="0.85em" />
                  </div>
                </div>
              </bm-record-card>
            } @empty {
              <div
                class="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-600 font-medium"
              >
                No line items attached to this document.
              </div>
            }
          </div>
        </div>

        <!-- PAYMENT LINES & SETTLEMENT SECTION -->
        @defer (on viewport; on idle) {
          <div class="bm-card p-5 space-y-4">
            <div
              class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100"
            >
              <div>
                <h2 class="text-sm font-bold text-slate-900">Payment &amp; Settlement Lines</h2>
                <p class="text-xs text-slate-600 mt-0.5">
                  Posted payment lines generate Accounts inward/outward receipts or vouchers.
                </p>
              </div>
              <button
                type="button"
                class="bm-btn bm-btn-secondary text-xs flex items-center gap-1.5 print:hidden"
                (click)="togglePaymentForm()"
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
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                <span>{{ showPaymentForm() ? 'Close Form' : 'Add Payment Line' }}</span>
              </button>
            </div>

            <!-- ADD PAYMENT LINE INLINE FORM -->
            @if (showPaymentForm()) {
              <form
                (ngSubmit)="addPayment()"
                class="grid grid-cols-1 md:grid-cols-3 gap-3 items-start p-4 rounded-xl bg-slate-50 border border-slate-200/80 print:hidden"
              >
                @if (paymentValidationError()) {
                  <div
                    role="alert"
                    class="md:col-span-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                  >
                    {{ paymentValidationError() }}
                  </div>
                }

                <div>
                  <label
                    for="bp-direction"
                    class="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Direction <span class="text-rose-600">*</span>
                  </label>
                  <select
                    id="bp-direction"
                    class="bm-input h-10 w-full text-xs"
                    [(ngModel)]="payment.direction"
                    name="direction"
                  >
                    <option value="inward">Inward (Receipt from Customer/Tenant)</option>
                    <option value="outward">Outward (Payment to Vendor/Owner)</option>
                  </select>
                </div>

                <div>
                  <label
                    for="bp-particulars"
                    class="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Particulars <span class="text-rose-600">*</span>
                  </label>
                  <input
                    id="bp-particulars"
                    class="bm-input h-10 w-full text-xs"
                    [(ngModel)]="payment.particulars"
                    name="particulars"
                    placeholder="e.g. Initial Deposit Payment"
                    required
                  />
                  <div class="mt-1 text-[10px] font-mono text-slate-500 break-all">
                    Ref: {{ generatedPaymentReference() }}
                  </div>
                </div>

                <div>
                  <label
                    for="bp-amount"
                    class="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Amount (AED) <span class="text-rose-600">*</span>
                  </label>
                  <input
                    id="bp-amount"
                    class="bm-input h-10 w-full text-xs text-right tabular-nums"
                    type="number"
                    min="0.01"
                    step="0.01"
                    [(ngModel)]="payment.amount"
                    name="amount"
                    placeholder="0.00"
                    required
                  />
                </div>

                <div>
                  <label
                    for="bp-due-date"
                    class="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Due Date
                  </label>
                  <input
                    id="bp-due-date"
                    class="bm-input h-10 w-full text-xs"
                    type="date"
                    [(ngModel)]="payment.due_date"
                    name="due_date"
                  />
                </div>

                <div class="md:col-span-2">
                  <label
                    for="bp-payment-mode"
                    class="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Payment Mode <span class="text-rose-600">*</span>
                  </label>
                  <select
                    id="bp-payment-mode"
                    class="bm-input h-10 w-full text-xs"
                    [(ngModel)]="payment.payment_mode"
                    name="payment_mode"
                    (ngModelChange)="onPaymentModeChange()"
                  >
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>

                @if (payment.payment_mode === 'cheque') {
                  <div class="md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                    <div>
                      <label
                        for="bp-cheque-no"
                        class="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Cheque Number <span class="text-rose-600">*</span>
                      </label>
                      <input
                        id="bp-cheque-no"
                        class="bm-input h-10 w-full text-xs"
                        [(ngModel)]="payment.cheque_no"
                        name="cheque_no"
                        placeholder="Cheque No"
                        required
                      />
                    </div>
                    <div>
                      <label
                        for="bp-cheque-date"
                        class="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Cheque Date <span class="text-rose-600">*</span>
                      </label>
                      <input
                        id="bp-cheque-date"
                        class="bm-input h-10 w-full text-xs"
                        type="date"
                        [(ngModel)]="payment.cheque_date"
                        name="cheque_date"
                        required
                      />
                    </div>
                    <div>
                      <label
                        for="bp-cheque-bank"
                        class="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Drawn Bank Name
                      </label>
                      <input
                        id="bp-cheque-bank"
                        class="bm-input h-10 w-full text-xs"
                        [(ngModel)]="payment.bank_name"
                        name="bank_name"
                        placeholder="Bank Name"
                      />
                    </div>
                  </div>
                }

                @if (payment.payment_mode === 'bank_transfer') {
                  <div class="md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                    <div>
                      <label
                        for="bp-bank-ref"
                        class="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Bank Reference <span class="text-rose-600">*</span>
                      </label>
                      <input
                        id="bp-bank-ref"
                        class="bm-input h-10 w-full text-xs"
                        [(ngModel)]="payment.bank_reference"
                        name="bank_reference"
                        placeholder="Ref No"
                        required
                      />
                    </div>
                    <div>
                      <label
                        for="bp-transfer-date"
                        class="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Transfer Date <span class="text-rose-600">*</span>
                      </label>
                      <input
                        id="bp-transfer-date"
                        class="bm-input h-10 w-full text-xs"
                        type="date"
                        [(ngModel)]="payment.transfer_date"
                        name="transfer_date"
                        required
                      />
                    </div>
                    <div>
                      <label
                        for="bp-transfer-bank"
                        class="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Bank Name
                      </label>
                      <input
                        id="bp-transfer-bank"
                        class="bm-input h-10 w-full text-xs"
                        [(ngModel)]="payment.bank_name"
                        name="bank_name"
                        placeholder="Bank Name"
                      />
                    </div>
                  </div>
                }

                <div class="md:col-span-3">
                  <label
                    for="bp-remarks"
                    class="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Remarks
                  </label>
                  <textarea
                    id="bp-remarks"
                    class="bm-input w-full !h-auto p-3 text-xs"
                    rows="2"
                    [(ngModel)]="payment.remarks"
                    name="remarks"
                    placeholder="Optional settlement remarks..."
                  ></textarea>
                </div>

                <div class="md:col-span-3 flex justify-end gap-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    class="bm-btn bm-btn-secondary text-xs"
                    [disabled]="savingPayment()"
                    (click)="togglePaymentForm()"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    [disabled]="savingPayment()"
                    class="bm-btn bm-btn-primary text-xs"
                  >
                    {{ savingPayment() ? 'Saving…' : 'Save Payment Line' }}
                  </button>
                </div>
              </form>
            }

            <!-- PAYMENT LINES CARD LIST -->
            <div class="space-y-3">
              @for (line of item.payments || []; track line.id) {
                <bm-record-card [compact]="true" [accent]="paymentStatusAccent(line.status)">
                  <div card-header class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span
                        class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-xs tabular-nums"
                      >
                        #{{ $index + 1 }}
                      </span>
                      <bm-status-badge [status]="line.direction"></bm-status-badge>
                      <bm-status-badge [status]="line.status"></bm-status-badge>
                    </div>
                    <div class="text-sm font-bold text-slate-900">
                      {{ line.particulars || line.transaction_reference }}
                    </div>
                    @if (line.transaction_reference && line.particulars) {
                      <div class="text-[11px] font-mono text-slate-500 break-all">
                        {{ line.transaction_reference }}
                      </div>
                    }
                  </div>

                  <div card-actions class="flex flex-wrap items-center gap-2">
                    <div class="text-base font-extrabold text-slate-900 tabular-nums mr-1">
                      <bm-money [amount]="line.amount" size="0.85em" />
                    </div>
                    <div class="flex flex-wrap items-center gap-2 print:hidden">
                      @if (line.receipt) {
                        <a
                          [routerLink]="receiptRoute(line.receipt.direction)"
                          [queryParams]="{ search: line.receipt.document_no }"
                          class="min-h-9 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 inline-flex items-center gap-1.5 text-xs font-semibold transition"
                          [attr.aria-label]="'Open receipt ' + line.receipt.document_no"
                        >
                          <span>View Receipt</span>
                          <span class="font-mono text-[11px]">{{ line.receipt.document_no }}</span>
                        </a>
                      }
                      <button
                        type="button"
                        class="min-h-9 px-3 rounded-lg text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed inline-flex items-center"
                        [class.bg-emerald-700]="line.status !== 'paid'"
                        [class.text-white]="line.status !== 'paid'"
                        [class.hover:bg-emerald-800]="line.status !== 'paid'"
                        [class.bg-slate-100]="line.status === 'paid'"
                        [class.text-slate-600]="line.status === 'paid'"
                        [disabled]="line.status === 'paid' || posting()"
                        (click)="postPayment(line)"
                      >
                        {{ line.status === 'paid' ? 'Paid ✓' : 'Mark Paid' }}
                      </button>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Due Date
                      </div>
                      <div class="mt-0.5 font-semibold text-slate-800 tabular-nums">
                        {{ line.due_date ? formatDate(line.due_date) : '—' }}
                      </div>
                    </div>
                    <div>
                      <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Mode &amp; Instrument
                      </div>
                      <div class="mt-0.5 space-y-1">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <bm-status-badge [status]="line.payment_mode"></bm-status-badge>
                          @if (line.cheque_no || line.bank_reference) {
                            <span class="font-mono text-[11px] text-slate-700 break-all">
                              {{ line.cheque_no || line.bank_reference }}
                            </span>
                          }
                        </div>
                        @if (line.bank_name || line.cheque_date || line.transfer_date) {
                          <div class="text-[11px] text-slate-600 tabular-nums">
                            @if (line.bank_name) {
                              <span>{{ line.bank_name }}</span>
                            }
                            @if (line.bank_name && (line.cheque_date || line.transfer_date)) {
                              <span> · </span>
                            }
                            @if (line.cheque_date) {
                              <span>Cheque date: {{ formatDate(line.cheque_date) }}</span>
                            } @else if (line.transfer_date) {
                              <span>Transfer date: {{ formatDate(line.transfer_date) }}</span>
                            }
                          </div>
                        }
                      </div>
                    </div>
                    <div>
                      <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Remarks &amp; Terms
                      </div>
                      <div class="mt-0.5 space-y-1 text-slate-700">
                        @if (line.remarks) {
                          <div class="break-words">{{ line.remarks }}</div>
                        }
                        @if (line.terms) {
                          <div class="text-[11px] text-slate-600 break-words">
                            <span class="font-semibold text-slate-700">Terms:</span>
                            {{ line.terms }}
                          </div>
                        }
                        @if (!line.remarks && !line.terms) {
                          <span>—</span>
                        }
                      </div>
                    </div>
                  </div>
                </bm-record-card>
              } @empty {
                <div
                  class="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-600 font-medium"
                >
                  No payment settlement lines attached. Click "+ Add Payment Line" to record payments.
                </div>
              }
            </div>
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }
      }
    </div>
  `,
})
export class BillingDetailComponent {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(BillingApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly confirm = inject(BmConfirmService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly type = signal<'quotations' | 'invoices'>('quotations');
  readonly record = signal<Quotation | Invoice | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly showPaymentForm = signal(false);
  readonly savingPayment = signal(false);
  readonly paymentValidationError = signal<string | null>(null);
  readonly posting = signal(false);
  readonly converting = signal(false);

  payment: {
    direction: 'inward' | 'outward';
    particulars: string;
    amount: number;
    due_date: string;
    payment_mode: 'cash' | 'cheque' | 'bank_transfer';
    remarks: string;
    cheque_no: string;
    cheque_date: string;
    bank_name: string;
    bank_reference: string;
    transfer_date: string;
  } = this.emptyPayment();

  constructor() {
    combineLatest([
      this.route.data,
      this.route.paramMap,
      this.reload$.pipe(startWith(null)),
    ])
      .pipe(
        switchMap(([data, params]) => {
          const docType: 'quotations' | 'invoices' =
            data['type'] === 'invoices' ? 'invoices' : 'quotations';
          this.type.set(docType);
          const id = Number(params.get('id'));
          if (!id) {
            this.loading.set(false);
            return of(null);
          }
          this.loading.set(true);
          this.error.set(null);
          const req$: Observable<ApiResponse<Quotation | Invoice>> =
            docType === 'quotations' ? this.api.quotation(id) : this.api.invoice(id);
          return req$.pipe(
            catchError((err) => {
              this.error.set(err.message || 'Unable to load document.');
              this.loading.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res) {
          this.record.set(res.data);
          this.loading.set(false);
        }
      });
  }

  reload(): void {
    this.reload$.next();
  }

  printDocument(): void {
    window.print();
  }

  togglePaymentForm(): void {
    this.paymentValidationError.set(null);
    this.showPaymentForm.update((v) => !v);
  }

  receiptRoute(direction: 'inward' | 'outward'): string {
    return direction === 'inward' ? '/app/accounts/inward' : '/app/accounts/outward';
  }

  number(row: Quotation | Invoice): string {
    return 'quotation_no' in row ? row.quotation_no : row.invoice_no;
  }

  date(row: Quotation | Invoice): string {
    return 'quotation_date' in row ? row.quotation_date : row.invoice_date;
  }

  secondaryDate(row: Quotation | Invoice): string {
    if ('valid_until' in row) {
      return row.valid_until || '';
    }
    return (row as Invoice).due_date || '';
  }

  sourceQuotation(row: Quotation | Invoice): { id: number; quotation_no?: string } | null {
    if (!('invoice_no' in row) || !row.quotation_id) {
      return null;
    }
    return {
      id: row.quotation_id,
      quotation_no: row.quotation?.quotation_no,
    };
  }

  async convert(): Promise<void> {
    const row = this.record();
    if (!row || !('quotation_no' in row) || this.converting()) return;
    const accepted = await this.confirm.confirm({
      title: 'Convert Quotation to Invoice',
      message: `Convert quotation ${row.quotation_no} into an official tax invoice?`,
      confirmLabel: 'Convert to Invoice',
    });
    if (!accepted) return;

    this.converting.set(true);
    this.api
      .convertQuotation(row.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.converting.set(false);
          this.toast.success('Quotation converted to invoice');
          this.reload();
        },
        error: (err) => {
          this.converting.set(false);
          this.toast.error('Conversion failed', err.message || 'Unable to convert quotation.');
        },
      });
  }

  addPayment(): void {
    const row = this.record();
    if (!row || this.savingPayment()) return;

    if (!this.payment.particulars.trim()) {
      this.paymentValidationError.set('Please enter payment particulars.');
      return;
    }
    if (!this.payment.amount || Number(this.payment.amount) <= 0) {
      this.paymentValidationError.set('Amount must be greater than 0.');
      return;
    }

    this.paymentValidationError.set(null);
    this.savingPayment.set(true);

    const payload = {
      ...this.payment,
      particulars: this.payment.particulars.trim(),
      remarks: this.payment.remarks.trim(),
      amount: Number(this.payment.amount),
    };

    const req$ =
      'quotation_no' in row
        ? this.api.addQuotationPayment(row.id, payload)
        : this.api.addInvoicePayment(row.id, payload);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.savingPayment.set(false);
        this.showPaymentForm.set(false);
        this.payment = this.emptyPayment();
        this.toast.success('Payment line added');
        this.reload();
      },
      error: (err) => {
        this.savingPayment.set(false);
        this.paymentValidationError.set(
          err.error?.message || err.message || 'Unable to add payment line.',
        );
      },
    });
  }

  generatedPaymentReference(): string {
    const row = this.record();
    const document = row ? this.number(row) : 'DOCUMENT';
    return `CUSTOMER/${document}/${this.payment.direction.toUpperCase()}/PAYMENT/${this.payment.particulars.trim() || '[particulars]'}`;
  }

  onPaymentModeChange(): void {
    if (this.payment.payment_mode !== 'cheque') {
      this.payment.cheque_no = '';
      this.payment.cheque_date = '';
    }
    if (this.payment.payment_mode !== 'bank_transfer') {
      this.payment.bank_reference = '';
      this.payment.transfer_date = '';
    }
    if (this.payment.payment_mode === 'cash') this.payment.bank_name = '';
  }

  async postPayment(line: BillingPayment): Promise<void> {
    const row = this.record();
    if (!row || line.status === 'paid' || this.posting()) return;

    const accepted = await this.confirm.confirm({
      title: 'Post Payment Line',
      message: `Mark "${line.particulars}" (AED ${Number(line.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}) as paid and generate an Accounts voucher?`,
      confirmLabel: 'Mark Paid',
    });
    if (!accepted) return;

    this.posting.set(true);
    const key = `billing-${row.id}-${line.id}-${Date.now()}`;
    const req$ =
      'quotation_no' in row
        ? this.api.updateQuotationPayment(row.id, line.id, 'paid', key)
        : this.api.updateInvoicePayment(row.id, line.id, 'paid', key);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.posting.set(false);
        this.toast.success('Payment posted to Accounts ledger');
        this.reload();
      },
      error: (err) => {
        this.posting.set(false);
        this.toast.error('Posting failed', err.message || 'Unable to post payment.');
      },
    });
  }

  paymentStatusAccent(status?: string | null): BmRecordCardAccent {
    switch (status) {
      case 'paid':
        return 'emerald';
      case 'overdue':
      case 'defaulted':
        return 'rose';
      case 'partially_paid':
        return 'amber';
      default:
        return 'slate';
    }
  }

  private emptyPayment() {
    return {
      direction: 'inward' as 'inward' | 'outward',
      particulars: '',
      amount: 0,
      due_date: '',
      payment_mode: 'cash' as 'cash' | 'cheque' | 'bank_transfer',
      remarks: '',
      cheque_no: '',
      cheque_date: '',
      bank_name: '',
      bank_reference: '',
      transfer_date: '',
    };
  }
}
