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
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, combineLatest, startWith, switchMap } from 'rxjs';
import { MaintenanceApiService } from '../../core/api/maintenance-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { Vendor, WorkOrder, WorkOrderPayment } from '../../shared/models/maintenance.models';
import { uaeDateInput } from '../../shared/utils/uae-formatters';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmModalComponent } from '../../shared/components/bm-modal/bm-modal.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmSpinnerComponent } from '../../shared/components/bm-spinner/bm-spinner.component';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';

@Component({
  selector: 'bm-work-order-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    BmStatusBadgeComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmModalComponent,
    BmMoneyComponent,
    BmSpinnerComponent,
  ],
  template: `
    <div class="max-w-5xl mx-auto space-y-6">
      @if (isLoading()) {
        <bm-loading-state type="detail"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
      } @else if (order(); as item) {
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <a
              routerLink="/app/maintenance/work-orders"
              class="text-xs text-emerald-700 font-semibold hover:underline"
              >← Back to Work Orders</a
            >
            <h1 class="text-3xl font-bold text-slate-900 mt-2 tracking-tight">
              {{ item.work_order_no }}
            </h1>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="bm-btn bm-btn-secondary text-xs"
              (click)="openPaymentModal()"
            >
              + Add Payment
            </button>
            <button
              type="button"
              class="bm-btn bm-btn-primary text-xs"
              (click)="toggleEditing()"
            >
              {{ editing() ? 'Cancel Editing' : 'Edit Order' }}
            </button>
          </div>
        </div>

        @if (editError()) {
          <div
            role="alert"
            class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
          >
            {{ editError() }}
          </div>
        }

        @if (editing()) {
          <form [formGroup]="form" (ngSubmit)="save()" class="bm-card p-6 space-y-4">
            <div>
              <label for="wo-edit-title" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Title <span class="text-rose-600">*</span>
              </label>
              <input
                id="wo-edit-title"
                class="bm-input w-full text-sm"
                formControlName="title"
                placeholder="Work order title"
              />
            </div>

            <div>
              <label
                for="wo-edit-description"
                class="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                Description
              </label>
              <textarea
                id="wo-edit-description"
                class="bm-input w-full text-sm !h-auto p-3"
                rows="4"
                formControlName="description"
                placeholder="Issue / request details"
              ></textarea>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  for="wo-edit-priority"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Priority <span class="text-rose-600">*</span>
                </label>
                <select
                  id="wo-edit-priority"
                  class="bm-input w-full text-sm"
                  formControlName="priority"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label
                  for="wo-edit-vendor"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Vendor
                </label>
                <select
                  id="wo-edit-vendor"
                  class="bm-input w-full text-sm"
                  formControlName="vendor_id"
                >
                  <option value="">No vendor</option>
                  @for (vendor of vendors(); track vendor.id) {
                    <option [value]="vendor.id">{{ vendor.name }}</option>
                  }
                </select>
              </div>
              <div>
                <label
                  for="wo-edit-service-charge"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Service Charge (AED)
                </label>
                <input
                  id="wo-edit-service-charge"
                  class="bm-input w-full text-sm tabular-nums"
                  type="number"
                  min="0"
                  step="0.01"
                  formControlName="service_charge"
                  placeholder="0.00"
                />
              </div>
            </div>

            <div>
              <label for="wo-edit-status" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Status <span class="text-rose-600">*</span>
              </label>
              <select id="wo-edit-status" class="bm-input w-full text-sm" formControlName="status">
                <option value="open">Open</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div class="flex justify-end gap-3 pt-2">
              <button
                type="button"
                class="bm-btn bm-btn-secondary text-xs"
                (click)="toggleEditing()"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="bm-btn bm-btn-primary text-xs"
                [disabled]="form.invalid || saving()"
              >
                @if (saving()) {
                  <bm-spinner size="sm" color="white" label="Saving..."></bm-spinner>
                } @else {
                  Save Changes
                }
              </button>
            </div>
          </form>
        } @else {
          <div class="bm-card p-6 grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            <div>
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Property
              </div>
              <div class="font-semibold text-slate-900 mt-1">
                {{ item.property?.name || item.property?.property_code || '—' }}
              </div>
            </div>
            <div>
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider">Vendor</div>
              <div class="font-semibold text-slate-900 mt-1">{{ item.vendor?.name || '—' }}</div>
            </div>
            <div>
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider">Title</div>
              <div class="font-semibold text-slate-900 mt-1">{{ item.title }}</div>
            </div>
            <div>
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</div>
              <div class="mt-1"><bm-status-badge [status]="item.status"></bm-status-badge></div>
            </div>
            <div>
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Priority
              </div>
              <div class="mt-1"><bm-status-badge [status]="item.priority"></bm-status-badge></div>
            </div>
            <div>
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Service Charge
              </div>
              <div class="font-semibold text-slate-900 mt-1">
                <bm-money [amount]="item.service_charge" />
              </div>
            </div>
            <div class="md:col-span-2">
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Description
              </div>
              <p class="mt-1 text-slate-700 whitespace-pre-wrap">{{ item.description || '—' }}</p>
            </div>
          </div>
        }

        <div class="bm-card overflow-hidden">
          <div class="p-5 border-b border-slate-100 font-bold text-slate-900">Work Order Lines</div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-slate-600 uppercase text-xs">
                <tr>
                  <th scope="col" class="p-4">Type</th>
                  <th scope="col" class="p-4">Particulars</th>
                  <th scope="col" class="p-4">Inventory</th>
                  <th scope="col" class="p-4">Qty</th>
                  <th scope="col" class="p-4 text-right">Unit Cost</th>
                  <th scope="col" class="p-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (line of item.lines || []; track line.id) {
                  <tr>
                    <td class="p-4">
                      <bm-status-badge [status]="line.line_type"></bm-status-badge>
                    </td>
                    <td class="p-4">{{ line.description }}</td>
                    <td class="p-4 text-slate-600">{{ line.inventory_item?.name || '—' }}</td>
                    <td class="p-4 tabular-nums">{{ line.quantity }}</td>
                    <td class="p-4 text-right tabular-nums">
                      <bm-money [amount]="line.unit_cost" size="0.85em" />
                    </td>
                    <td class="p-4 text-right font-semibold tabular-nums">
                      <bm-money
                        [amount]="toNumber(line.quantity) * toNumber(line.unit_cost)"
                        size="0.85em"
                      />
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6" class="p-8 text-center text-slate-600 font-medium">
                      No line items.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Cost Summary Strip -->
          <div
            class="px-6 py-4 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-4 sm:gap-8 text-xs"
          >
            <div class="flex items-center justify-between sm:justify-start gap-2">
              <span class="text-slate-600 font-medium">Lines Subtotal:</span>
              <span class="font-bold text-slate-900">
                <bm-money [amount]="linesSubtotal()" size="0.85em" />
              </span>
            </div>
            <div class="flex items-center justify-between sm:justify-start gap-2">
              <span class="text-slate-600 font-medium">Service Charge:</span>
              <span class="font-bold text-slate-900">
                <bm-money [amount]="serviceChargeAmount()" size="0.85em" />
              </span>
            </div>
            <div class="flex items-center justify-between sm:justify-start gap-2 text-sm">
              <span class="text-slate-800 font-bold">Grand Total:</span>
              <span class="font-extrabold text-emerald-700">
                <bm-money [amount]="grandTotal()" size="0.9em" />
              </span>
            </div>
          </div>
        </div>

        <div class="bm-card overflow-hidden">
          <div class="p-5 border-b border-slate-100 flex flex-wrap justify-between items-center gap-2">
            <span class="font-bold text-slate-900">Payments</span>
            <span class="text-xs text-slate-600 font-normal">
              Receipts and vouchers are generated when posted
            </span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-slate-600 uppercase text-xs">
                <tr>
                  <th scope="col" class="p-4">Direction</th>
                  <th scope="col" class="p-4">Particulars</th>
                  <th scope="col" class="p-4">Category</th>
                  <th scope="col" class="p-4">Mode</th>
                  <th scope="col" class="p-4 text-right">Amount</th>
                  <th scope="col" class="p-4">Status</th>
                  <th scope="col" class="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (payment of payments(); track payment.id) {
                  <tr>
                    <td class="p-4">
                      <bm-status-badge [status]="payment.direction"></bm-status-badge>
                    </td>
                    <td class="p-4">{{ payment.transaction_reference || payment.particulars }}</td>
                    <td class="p-4 text-slate-700 capitalize">
                      {{ formatCategory(payment.category) }}
                    </td>
                    <td class="p-4">
                      <bm-status-badge [status]="payment.payment_mode"></bm-status-badge>
                    </td>
                    <td class="p-4 text-right font-semibold tabular-nums">
                      <bm-money [amount]="payment.amount" size="0.85em" />
                    </td>
                    <td class="p-4"><bm-status-badge [status]="payment.status"></bm-status-badge></td>
                    <td class="p-4 text-right whitespace-nowrap">
                      @if (payment.receipt) {
                        <a
                          [routerLink]="receiptRoute(payment.receipt.direction)"
                          [queryParams]="{ search: payment.receipt.document_no }"
                          class="text-blue-700 text-xs font-semibold mr-3 hover:underline"
                          [attr.aria-label]="'Open receipt ' + payment.receipt.document_no"
                        >
                          Receipt {{ payment.receipt.document_no }}
                        </a>
                      }
                      <button
                        type="button"
                        class="text-emerald-700 text-xs font-semibold hover:underline disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        [disabled]="payment.status === 'paid' || saving()"
                        (click)="setPaymentStatus(payment, 'paid')"
                      >
                        Mark Paid
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="p-8 text-center text-slate-600 font-medium">
                      No payments added.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Add Payment Modal -->
      <bm-modal
        [isOpen]="paymentOpen()"
        title="Add Work Order Payment"
        subtitle="Record an inward or outward payment entry for this work order."
        size="lg"
        [busy]="saving()"
        [error]="actionError()"
        (closed)="closePaymentModal()"
      >
        <form
          id="work-order-payment-form"
          [formGroup]="paymentForm"
          (ngSubmit)="savePayment()"
          class="space-y-4"
        >
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label for="pay-direction" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Direction <span class="text-rose-600">*</span>
              </label>
              <select
                id="pay-direction"
                class="bm-input w-full text-sm"
                formControlName="direction"
              >
                <option value="outward">Outward</option>
                <option value="inward">Inward</option>
              </select>
            </div>

            <div>
              <label for="pay-category" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Category <span class="text-rose-600">*</span>
              </label>
              <select id="pay-category" class="bm-input w-full text-sm" formControlName="category">
                <option value="maintenance_charges">Maintenance Charges</option>
                <option value="parts_inventory">Parts / Inventory</option>
                <option value="vendor_service">Vendor Service</option>
                <option value="others">Others</option>
              </select>
            </div>

            <div class="md:col-span-2">
              <label
                for="pay-particulars"
                class="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                Particulars <span class="text-rose-600">*</span>
              </label>
              <input
                id="pay-particulars"
                class="bm-input w-full text-sm"
                formControlName="particulars"
                placeholder="e.g. AC compressor replacement"
              />
              <div class="mt-1 text-[11px] text-slate-600 font-mono">
                Transaction reference: {{ generatedPaymentReference() }}
              </div>
            </div>

            <div>
              <label for="pay-amount" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Amount (AED) <span class="text-rose-600">*</span>
              </label>
              <input
                id="pay-amount"
                class="bm-input w-full text-sm tabular-nums"
                type="number"
                min="0.01"
                step="0.01"
                formControlName="amount"
                placeholder="0.00"
              />
            </div>

            <div>
              <label for="pay-due-date" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Due Date
              </label>
              <input
                id="pay-due-date"
                class="bm-input w-full text-sm"
                type="date"
                formControlName="due_date"
              />
            </div>

            <div class="md:col-span-2">
              <label for="pay-mode" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Payment Mode <span class="text-rose-600">*</span>
              </label>
              <select
                id="pay-mode"
                class="bm-input w-full text-sm"
                formControlName="payment_mode"
                (change)="onPaymentModeChange()"
              >
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>

            @if (paymentForm.controls.payment_mode.value === 'cheque') {
              <div>
                <label
                  for="pay-cheque-no"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Cheque Number <span class="text-rose-600">*</span>
                </label>
                <input
                  id="pay-cheque-no"
                  class="bm-input w-full text-sm"
                  formControlName="cheque_no"
                  placeholder="Cheque Number"
                />
              </div>
              <div>
                <label
                  for="pay-cheque-date"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Cheque Date <span class="text-rose-600">*</span>
                </label>
                <input
                  id="pay-cheque-date"
                  class="bm-input w-full text-sm"
                  type="date"
                  formControlName="cheque_date"
                />
              </div>
              <div class="md:col-span-2">
                <label
                  for="pay-cheque-bank"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Bank Name
                </label>
                <input
                  id="pay-cheque-bank"
                  class="bm-input w-full text-sm"
                  formControlName="bank_name"
                  placeholder="Bank Name"
                />
              </div>
            }

            @if (paymentForm.controls.payment_mode.value === 'bank_transfer') {
              <div>
                <label for="pay-bank-ref" class="block text-xs font-semibold text-slate-800 mb-1.5">
                  Bank Reference <span class="text-rose-600">*</span>
                </label>
                <input
                  id="pay-bank-ref"
                  class="bm-input w-full text-sm"
                  formControlName="bank_reference"
                  placeholder="Bank Reference"
                />
              </div>
              <div>
                <label
                  for="pay-transfer-date"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Transfer Date <span class="text-rose-600">*</span>
                </label>
                <input
                  id="pay-transfer-date"
                  class="bm-input w-full text-sm"
                  type="date"
                  formControlName="transfer_date"
                />
              </div>
              <div class="md:col-span-2">
                <label
                  for="pay-transfer-bank"
                  class="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Bank Name
                </label>
                <input
                  id="pay-transfer-bank"
                  class="bm-input w-full text-sm"
                  formControlName="bank_name"
                  placeholder="Bank Name"
                />
              </div>
            }

            <div class="md:col-span-2">
              <label for="pay-remarks" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Remarks
              </label>
              <textarea
                id="pay-remarks"
                class="bm-input w-full text-sm !h-auto p-3"
                formControlName="remarks"
                rows="2"
                placeholder="Additional remarks (optional)"
              ></textarea>
            </div>

            <div class="md:col-span-2">
              <label for="pay-terms" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Terms
              </label>
              <textarea
                id="pay-terms"
                class="bm-input w-full text-sm !h-auto p-3"
                formControlName="terms"
                rows="3"
                placeholder="Payment terms (optional)"
              ></textarea>
            </div>
          </div>
        </form>

        <div modal-footer class="flex items-center gap-3">
          <button
            type="button"
            class="bm-btn bm-btn-secondary text-xs"
            [disabled]="saving()"
            (click)="closePaymentModal()"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="work-order-payment-form"
            class="bm-btn bm-btn-primary text-xs"
            [disabled]="paymentForm.invalid || saving()"
          >
            @if (saving()) {
              <bm-spinner size="sm" color="white" label="Saving..."></bm-spinner>
            } @else {
              Save Payment
            }
          </button>
        </div>
      </bm-modal>
    </div>
  `,
})
export class WorkOrderDetailComponent implements OnInit {
  private readonly api = inject(MaintenanceApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly branchContext = inject(BranchContextService);
  private readonly confirmService = inject(BmConfirmService);
  private readonly toast = inject(BmToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new Subject<void>();

  isLoading = signal(true);
  order = signal<WorkOrder | null>(null);
  payments = signal<WorkOrderPayment[]>([]);
  vendors = signal<Vendor[]>([]);
  editing = signal(false);
  paymentOpen = signal(false);
  saving = signal(false);
  error = signal<string | null>(null);
  editError = signal<string | null>(null);
  actionError = signal<string | null>(null);

  readonly linesSubtotal = computed(() =>
    (this.order()?.lines || []).reduce(
      (sum, line) => sum + this.toNumber(line.quantity) * this.toNumber(line.unit_cost),
      0,
    ),
  );

  readonly serviceChargeAmount = computed(() => this.toNumber(this.order()?.service_charge ?? 0));

  readonly grandTotal = computed(() => this.linesSubtotal() + this.serviceChargeAmount());

  form = this.fb.nonNullable.group({
    title: ['', Validators.required],
    description: [''],
    priority: ['normal', Validators.required],
    vendor_id: [''],
    service_charge: [0, [Validators.required, Validators.min(0)]],
    status: ['open', Validators.required],
  });

  paymentForm = this.fb.nonNullable.group({
    direction: ['outward', Validators.required],
    category: ['maintenance_charges', Validators.required],
    particulars: ['', Validators.required],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    due_date: [uaeDateInput()],
    payment_mode: ['cash', Validators.required],
    terms: [''],
    remarks: [''],
    cheque_no: [''],
    cheque_date: [''],
    bank_name: [''],
    bank_reference: [''],
    transfer_date: [''],
  });

  ngOnInit(): void {
    this.api
      .vendors()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (response) => this.vendors.set(response.data) });

    combineLatest([
      this.route.paramMap,
      this.branchContext.branchChanged$.pipe(startWith(null)),
      this.reload$.pipe(startWith(null)),
    ])
      .pipe(
        switchMap(([params]) => {
          const id = Number(params.get('id'));
          if (!id) {
            this.error.set('Invalid work order ID.');
            this.isLoading.set(false);
            return EMPTY;
          }
          if (!this.order() || this.order()?.id !== id) {
            this.isLoading.set(true);
          }
          this.error.set(null);
          return this.api.workOrder(id).pipe(
            catchError((err) => {
              this.error.set(err.message || 'Unable to load work order.');
              this.isLoading.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        this.order.set(response.data);
        this.payments.set((response.data.payments || []) as WorkOrderPayment[]);
        this.form.patchValue({
          title: response.data.title,
          description: response.data.description || '',
          priority: response.data.priority,
          vendor_id: response.data.vendor?.id ? String(response.data.vendor.id) : '',
          service_charge: Number(response.data.service_charge),
          status: response.data.status,
        });
        this.isLoading.set(false);
      });
  }

  load(): void {
    this.reload$.next();
  }

  receiptRoute(direction: 'inward' | 'outward'): string {
    return direction === 'inward' ? '/app/accounts/inward' : '/app/accounts/outward';
  }

  formatCategory(cat: string): string {
    return (cat || '').replace(/_/g, ' ');
  }

  toggleEditing(): void {
    this.editError.set(null);
    this.editing.update((v) => !v);
  }

  openPaymentModal(): void {
    this.actionError.set(null);
    this.paymentOpen.set(true);
  }

  closePaymentModal(): void {
    if (this.saving()) return;
    this.paymentOpen.set(false);
    this.actionError.set(null);
  }

  private resetPaymentForm(): void {
    this.paymentForm.reset({
      direction: 'outward',
      category: 'maintenance_charges',
      particulars: '',
      amount: 0,
      due_date: uaeDateInput(),
      payment_mode: 'cash',
      terms: '',
      remarks: '',
      cheque_no: '',
      cheque_date: '',
      bank_name: '',
      bank_reference: '',
      transfer_date: '',
    });
    this.onPaymentModeChange();
  }

  save(): void {
    const id = this.order()?.id;
    if (!id || this.form.invalid) return;
    this.saving.set(true);
    this.editError.set(null);
    const value = this.form.getRawValue();
    this.api
      .updateWorkOrder(id, {
        ...value,
        vendor_id: value.vendor_id ? Number(value.vendor_id) : null,
        service_charge: Number(value.service_charge),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.order.set(response.data);
          this.editing.set(false);
          this.saving.set(false);
          this.toast.success('Work order updated');
        },
        error: (err) => {
          const msg = err.error?.message || err.message || 'Unable to update work order.';
          this.editError.set(msg);
          this.toast.error('Update failed', msg);
          this.saving.set(false);
        },
      });
  }

  toNumber(value: string | number): number {
    return Number(value) || 0;
  }

  savePayment(): void {
    const id = this.order()?.id;
    if (!id || this.paymentForm.invalid) return;
    this.saving.set(true);
    this.actionError.set(null);
    const payload = this.paymentForm.getRawValue();
    this.api
      .addWorkOrderPayment(id, {
        ...payload,
        particulars: payload.particulars.trim(),
        remarks: payload.remarks.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.paymentOpen.set(false);
          this.saving.set(false);
          this.resetPaymentForm();
          this.toast.success('Payment added');
          this.load();
        },
        error: (err) => {
          const msg = err.error?.message || err.message || 'Unable to add payment.';
          this.actionError.set(msg);
          this.toast.error('Payment failed', msg);
          this.saving.set(false);
        },
      });
  }

  generatedPaymentReference(): string {
    const order = this.order();
    const value = this.paymentForm.getRawValue();
    return `${order?.vendor?.customer_code || 'CUSTOMER'}/${order?.work_order_no || 'WORKORDER'}/${value.direction.toUpperCase()}/${value.category.toUpperCase() || 'CATEGORY'}/${value.particulars.trim() || '[particulars]'}`;
  }

  onPaymentModeChange(): void {
    const mode = this.paymentForm.controls.payment_mode.value;
    const required = mode === 'cheque' ? [Validators.required] : [];
    this.paymentForm.controls.cheque_no.setValidators(required);
    this.paymentForm.controls.cheque_date.setValidators(required);
    const bankRequired = mode === 'bank_transfer' ? [Validators.required] : [];
    this.paymentForm.controls.bank_reference.setValidators(bankRequired);
    this.paymentForm.controls.transfer_date.setValidators(bankRequired);
    [
      this.paymentForm.controls.cheque_no,
      this.paymentForm.controls.cheque_date,
      this.paymentForm.controls.bank_reference,
      this.paymentForm.controls.transfer_date,
    ].forEach((control) => control.updateValueAndValidity({ emitEvent: false }));
    if (mode !== 'cheque') this.paymentForm.patchValue({ cheque_no: '', cheque_date: '' });
    if (mode !== 'bank_transfer')
      this.paymentForm.patchValue({ bank_reference: '', transfer_date: '' });
    if (mode === 'cash') this.paymentForm.patchValue({ bank_name: '' });
  }

  async setPaymentStatus(payment: WorkOrderPayment, status: 'paid' | 'defaulted'): Promise<void> {
    const id = this.order()?.id;
    if (!id || this.saving()) return;

    const confirmed = await this.confirmService.confirm({
      title: 'Mark payment as paid?',
      message: `This will post the payment for "${payment.particulars || payment.transaction_reference || 'this entry'}" and generate the corresponding receipt or voucher.`,
      confirmLabel: 'Mark Paid',
    });
    if (!confirmed) return;

    this.saving.set(true);
    this.api
      .updateWorkOrderPaymentStatus(
        id,
        payment.id,
        status,
        `work-order-${id}-${payment.id}-${Date.now()}`,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success('Payment marked as paid');
          this.load();
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error('Status update failed', err.error?.message || err.message || 'Unable to post payment.');
        },
      });
  }
}
