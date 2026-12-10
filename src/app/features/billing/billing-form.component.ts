import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, combineLatest, forkJoin, of, switchMap } from 'rxjs';
import { ApiResponse } from '../../core/api/api.models';
import { BillingApiService } from '../../core/api/billing-api.service';
import { MaintenanceApiService } from '../../core/api/maintenance-api.service';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { Invoice, Quotation } from '../../shared/models/billing.models';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import {
  BmComboboxComponent,
  ComboboxOption,
} from '../../shared/components/bm-combobox/bm-combobox.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { uaeDateInput } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-billing-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    BmLoadingStateComponent,
    BmComboboxComponent,
    BmMoneyComponent,
  ],
  template: `
    <div class="max-w-5xl mx-auto space-y-6 font-sans text-slate-900">
      <!-- NAVIGATION & HEADER -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <a
            [routerLink]="['/app/billing', type() === 'quotations' ? 'quotations' : 'invoices']"
            class="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 transition mb-2"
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
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
              />
            </svg>
            <span>Back to {{ type() === 'quotations' ? 'Quotations' : 'Invoices' }}</span>
          </a>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {{ editingId() ? 'Edit' : 'Create' }}
            {{ type() === 'quotations' ? 'Quotation' : 'Invoice' }}
          </h1>
          <p class="text-xs sm:text-sm text-slate-600 mt-0.5">
            Fill in header details, work order reference, and line items with tax adjustments
          </p>
        </div>
      </div>

      @if (error()) {
        <div
          role="alert"
          class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 font-medium"
        >
          {{ error() }}
        </div>
      }

      @if (loadingRecord()) {
        <bm-loading-state type="form"></bm-loading-state>
      } @else {
        <form [formGroup]="form" (ngSubmit)="save()" class="space-y-6">
          <!-- 1. HEADER & BASIC DETAILS CARD -->
          <div class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-5">
            <div class="flex items-center gap-2 pb-3 border-b border-slate-100">
              <div
                class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs"
                aria-hidden="true"
              >
                01
              </div>
              <h2 class="text-base font-extrabold text-slate-900">Document Information</h2>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="md:col-span-2">
                <label
                  for="bf-title"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Title / Subject <span class="text-rose-600">*</span>
                </label>
                <input
                  id="bf-title"
                  class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition"
                  placeholder="e.g. Annual HVAC Maintenance Service"
                  formControlName="title"
                />
                @if (form.controls.title.touched && form.controls.title.invalid) {
                  <p class="mt-1 text-xs font-medium text-rose-700">Title is required.</p>
                }
              </div>

              <div>
                <label
                  for="bf-work-order"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Work Order Reference
                </label>
                <bm-combobox
                  inputId="bf-work-order"
                  formControlName="work_order_id"
                  [options]="workOrderOptions()"
                  placeholder="Optional (None selected)"
                  searchPlaceholder="Search work order number or title..."
                  ariaLabel="Work Order Reference"
                  [clearable]="true"
                ></bm-combobox>
              </div>

              <div>
                <label
                  for="bf-vendor"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  Associated Vendor
                </label>
                <bm-combobox
                  inputId="bf-vendor"
                  formControlName="vendor_id"
                  [options]="vendorOptions()"
                  placeholder="Optional (None selected)"
                  searchPlaceholder="Search vendor name..."
                  ariaLabel="Associated Vendor"
                  [clearable]="true"
                ></bm-combobox>
              </div>

              <div>
                <label
                  for="bf-primary-date"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  {{ type() === 'quotations' ? 'Quotation Date' : 'Invoice Date' }}
                  <span class="text-rose-600">*</span>
                </label>
                <input
                  id="bf-primary-date"
                  type="date"
                  class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition"
                  [formControlName]="type() === 'quotations' ? 'quotation_date' : 'invoice_date'"
                />
                @if (
                  (type() === 'quotations' && form.controls.quotation_date.touched && form.controls.quotation_date.invalid) ||
                  (type() === 'invoices' && form.controls.invoice_date.touched && form.controls.invoice_date.invalid)
                ) {
                  <p class="mt-1 text-xs font-medium text-rose-700">Document date is required.</p>
                }
              </div>

              <div>
                <label
                  for="bf-secondary-date"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
                >
                  {{ type() === 'quotations' ? 'Valid Until' : 'Due Date' }}
                </label>
                <input
                  id="bf-secondary-date"
                  type="date"
                  class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition"
                  [formControlName]="type() === 'quotations' ? 'valid_until' : 'due_date'"
                />
              </div>
            </div>

            <div>
              <label
                for="bf-description"
                class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1"
              >
                Description / Notes
              </label>
              <textarea
                id="bf-description"
                rows="3"
                class="w-full p-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition"
                placeholder="Additional scope details, payment terms, or remarks..."
                formControlName="description"
              ></textarea>
            </div>
          </div>

          <!-- 2. LINE ITEMS CARD -->
          <div class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-5">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <div
                  class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs"
                  aria-hidden="true"
                >
                  02
                </div>
                <div>
                  <h2 class="text-base font-extrabold text-slate-900">Line Items &amp; Particulars</h2>
                  <p class="text-xs text-slate-600">Specify items, quantity, and unit prices</p>
                </div>
              </div>
              <button
                type="button"
                class="bm-btn bm-btn-secondary text-xs flex items-center gap-1.5 px-3.5 py-2"
                (click)="addLine()"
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
                <span>Add Particular Line</span>
              </button>
            </div>

            <div formArrayName="lines" class="space-y-3">
              <div
                class="hidden md:grid grid-cols-[1fr_120px_140px_140px_40px] gap-3 text-xs font-bold text-slate-600 uppercase tracking-wider px-2"
              >
                <div>Particulars / Service</div>
                <div class="text-right">Qty</div>
                <div class="text-right">Unit Price</div>
                <div class="text-right">Line Total</div>
                <div></div>
              </div>

              @for (lineControl of lines.controls; track $index) {
                <div
                  [formGroupName]="$index"
                  class="grid grid-cols-1 md:grid-cols-[1fr_120px_140px_140px_40px] gap-3 items-start p-3 rounded-xl bg-slate-50/80 border border-slate-200/70"
                >
                  <div>
                    <label
                      [for]="'line-particulars-' + $index"
                      class="block md:hidden text-[10px] font-bold text-slate-600 uppercase mb-1"
                    >
                      Particulars
                    </label>
                    <input
                      [id]="'line-particulars-' + $index"
                      [attr.aria-label]="'Line ' + ($index + 1) + ' particulars'"
                      class="w-full h-10 px-3 rounded-lg border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
                      placeholder="Item description or service scope..."
                      formControlName="particulars"
                    />
                    @if (lineControl.get('particulars')?.touched && lineControl.get('particulars')?.invalid) {
                      <p class="mt-1 text-[11px] font-medium text-rose-700">Required</p>
                    }
                  </div>

                  <div>
                    <label
                      [for]="'line-qty-' + $index"
                      class="block md:hidden text-[10px] font-bold text-slate-600 uppercase mb-1"
                    >
                      Quantity
                    </label>
                    <input
                      [id]="'line-qty-' + $index"
                      [attr.aria-label]="'Line ' + ($index + 1) + ' quantity'"
                      type="number"
                      min="0.01"
                      step="0.01"
                      class="w-full h-10 px-3 rounded-lg border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs text-right tabular-nums focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
                      placeholder="1"
                      formControlName="quantity"
                    />
                    @if (lineControl.get('quantity')?.touched && lineControl.get('quantity')?.invalid) {
                      <p class="mt-1 text-[11px] font-medium text-rose-700">&gt; 0</p>
                    }
                  </div>

                  <div>
                    <label
                      [for]="'line-price-' + $index"
                      class="block md:hidden text-[10px] font-bold text-slate-600 uppercase mb-1"
                    >
                      Unit Price
                    </label>
                    <input
                      [id]="'line-price-' + $index"
                      [attr.aria-label]="'Line ' + ($index + 1) + ' unit price'"
                      type="number"
                      min="0"
                      step="0.01"
                      class="w-full h-10 px-3 rounded-lg border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs text-right tabular-nums focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
                      placeholder="0.00"
                      formControlName="unit_price"
                    />
                    @if (lineControl.get('unit_price')?.touched && lineControl.get('unit_price')?.invalid) {
                      <p class="mt-1 text-[11px] font-medium text-rose-700">&gt;= 0</p>
                    }
                  </div>

                  <div
                    class="text-right font-extrabold text-slate-900 text-xs tabular-nums pt-2.5"
                  >
                    <span class="md:hidden text-slate-600 font-normal mr-2">Line Total:</span>
                    <bm-money [amount]="calculateLineTotal($index)" size="0.85em" />
                  </div>

                  <div class="flex justify-end pt-1">
                    <button
                      type="button"
                      [disabled]="lines.length <= 1"
                      class="min-w-8 min-h-8 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/60 inline-flex items-center justify-center transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      (click)="removeLine($index)"
                      title="Remove line"
                      [attr.aria-label]="'Remove line ' + ($index + 1)"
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
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- 3. FINANCIAL SUMMARY & GRAND TOTAL CARD -->
          <div class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4">
            <div class="flex items-center gap-2 pb-3 border-b border-slate-100">
              <div
                class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs"
                aria-hidden="true"
              >
                03
              </div>
              <h2 class="text-base font-extrabold text-slate-900">Financial Calculation Summary</h2>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <!-- Left Side: Tax Amount Input + 5% UAE VAT helper -->
              <div class="md:col-span-6 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <label
                    for="bf-tax-amount"
                    class="block text-xs font-bold text-slate-700 uppercase tracking-wider"
                  >
                    Tax Amount (VAT / Fees)
                  </label>
                  <button
                    type="button"
                    (click)="applyFivePercentVat()"
                    class="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2.5 py-1 rounded-lg transition cursor-pointer"
                  >
                    Apply 5% UAE VAT
                  </button>
                </div>
                <input
                  id="bf-tax-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  class="w-full h-11 px-3.5 rounded-xl border border-slate-300/90 bg-white text-slate-900 text-xs font-semibold shadow-2xs focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition"
                  placeholder="0.00"
                  formControlName="tax_amount"
                />
                @if (form.controls.tax_amount.touched && form.controls.tax_amount.invalid) {
                  <p class="text-xs font-medium text-rose-700">Tax amount cannot be negative.</p>
                }
                <p class="text-[11px] text-slate-600">
                  Enter total tax amount applicable to this
                  {{ type() === 'quotations' ? 'quotation' : 'invoice' }}
                </p>
              </div>

              <!-- Right Side: Subtotal, Tax, Grand Total Box -->
              <div
                class="md:col-span-6 rounded-2xl bg-slate-50 p-4 border border-slate-200/80 space-y-3"
              >
                <div class="flex justify-between items-center text-xs font-semibold text-slate-600">
                  <span>Items Subtotal</span>
                  <div class="text-slate-900 font-bold tabular-nums">
                    <bm-money [amount]="calculatedSubtotal()" size="0.85em" />
                  </div>
                </div>

                <div class="flex justify-between items-center text-xs font-semibold text-slate-600">
                  <span>Tax / VAT</span>
                  <div class="text-slate-900 font-bold tabular-nums">
                    <bm-money [amount]="form.value.tax_amount || 0" size="0.85em" />
                  </div>
                </div>

                <div class="pt-3 border-t border-slate-200/80 flex justify-between items-center">
                  <span class="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                    Grand Total
                  </span>
                  <div class="text-2xl font-extrabold text-emerald-700 tabular-nums">
                    <bm-money
                      [amount]="calculatedGrandTotal()"
                      size="0.85em"
                      symbolClass="text-emerald-600"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- FORM ACTION BAR -->
          <div class="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              class="bm-btn bm-btn-secondary px-5 py-2.5 text-xs font-bold"
              (click)="back()"
            >
              Cancel
            </button>

            <button
              type="submit"
              class="bm-btn bm-btn-primary px-6 py-2.5 text-xs font-bold flex items-center gap-2 shadow-md hover:shadow-lg transition"
              [disabled]="saving()"
            >
              @if (saving()) {
                <svg
                  class="animate-spin h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    class="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    stroke-width="4"
                  ></circle>
                  <path
                    class="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                <span>Saving Document...</span>
              } @else {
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
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <span>Save {{ type() === 'quotations' ? 'Quotation' : 'Invoice' }}</span>
              }
            </button>
          </div>
        </form>
      }
    </div>
  `,
})
export class BillingFormComponent implements HasUnsavedChanges {
  private readonly api = inject(BillingApiService);
  private readonly maintenance = inject(MaintenanceApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly type = signal<'quotations' | 'invoices'>('quotations');
  readonly editingId = signal<number | null>(null);
  readonly loadingRecord = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly workOrders = signal<Array<{ id: number; work_order_no: string; title: string }>>([]);
  readonly vendors = signal<Array<{ id: number; name: string }>>([]);

  private savedSuccessfully = false;

  readonly workOrderOptions = computed<ComboboxOption[]>(() =>
    this.workOrders().map((order) => ({
      id: order.id,
      code: order.work_order_no,
      label: order.title,
    })),
  );

  readonly vendorOptions = computed<ComboboxOption[]>(() =>
    this.vendors().map((vendor) => ({
      id: vendor.id,
      label: vendor.name,
    })),
  );

  readonly form = this.fb.nonNullable.group({
    title: ['', Validators.required],
    description: [''],
    work_order_id: [null as number | null],
    vendor_id: [null as number | null],
    quotation_date: [uaeDateInput(), Validators.required],
    valid_until: [''],
    invoice_date: [uaeDateInput(), Validators.required],
    due_date: [''],
    tax_amount: [0, [Validators.required, Validators.min(0)]],
    lines: this.fb.array([this.line()]),
  });

  constructor() {
    forkJoin({
      workOrders: this.maintenance.workOrders().pipe(catchError(() => of({ data: [] }))),
      vendors: this.maintenance.vendors().pipe(catchError(() => of({ data: [] }))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ workOrders, vendors }) => {
        this.workOrders.set(
          workOrders.data.map((order) => ({
            id: order.id,
            work_order_no: order.work_order_no,
            title: order.title,
          })),
        );
        this.vendors.set(vendors.data.map((vendor) => ({ id: vendor.id, name: vendor.name })));
      });

    combineLatest([this.route.data, this.route.paramMap])
      .pipe(
        switchMap(([data, params]) => {
          const docType: 'quotations' | 'invoices' =
            data['type'] === 'invoices' ? 'invoices' : 'quotations';
          this.type.set(docType);
          const id = Number(params.get('id'));
          if (!id) {
            this.editingId.set(null);
            this.loadingRecord.set(false);
            return of(null);
          }
          this.editingId.set(id);
          this.loadingRecord.set(true);
          this.error.set(null);
          const req$: Observable<ApiResponse<Quotation | Invoice>> =
            docType === 'quotations' ? this.api.quotation(id) : this.api.invoice(id);
          return req$.pipe(
            catchError((err) => {
              this.error.set(err.message || 'Unable to load document.');
              this.loadingRecord.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res) {
          this.patchRecord(res.data);
          this.loadingRecord.set(false);
        }
      });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.savedSuccessfully;
  }

  get lines(): FormArray {
    return this.form.controls.lines;
  }

  line(value?: { particulars: string; quantity: number | string; unit_price: number | string }) {
    return this.fb.nonNullable.group({
      particulars: [value?.particulars || '', Validators.required],
      quantity: [Number(value?.quantity || 1), [Validators.required, Validators.min(0.01)]],
      unit_price: [Number(value?.unit_price || 0), [Validators.required, Validators.min(0)]],
    });
  }

  calculateLineTotal(index: number): number {
    const group = this.lines.at(index);
    if (!group) return 0;
    const qty = Number(group.get('quantity')?.value || 0);
    const price = Number(group.get('unit_price')?.value || 0);
    return qty * price;
  }

  calculatedSubtotal(): number {
    let sum = 0;
    for (let i = 0; i < this.lines.length; i++) {
      sum += this.calculateLineTotal(i);
    }
    return sum;
  }

  calculatedGrandTotal(): number {
    const tax = Number(this.form.value.tax_amount || 0);
    return this.calculatedSubtotal() + tax;
  }

  applyFivePercentVat(): void {
    const vat = Number((this.calculatedSubtotal() * 0.05).toFixed(2));
    this.form.controls.tax_amount.setValue(vat);
    this.form.markAsDirty();
  }

  private patchRecord(record: Quotation | Invoice): void {
    this.form.patchValue({
      title: record.title,
      description: record.description || '',
      work_order_id: record.work_order_id ? Number(record.work_order_id) : null,
      vendor_id: record.vendor?.id ? Number(record.vendor.id) : null,
      quotation_date: 'quotation_date' in record ? record.quotation_date : uaeDateInput(),
      valid_until: 'quotation_date' in record ? record.valid_until || '' : '',
      invoice_date: 'invoice_date' in record ? record.invoice_date : uaeDateInput(),
      due_date: 'invoice_date' in record ? record.due_date || '' : '',
      tax_amount: Number(record.tax_amount),
    });
    while (this.lines.length) this.lines.removeAt(0);
    for (const line of record.lines || []) this.lines.push(this.line(line));
    if (this.lines.length === 0) this.lines.push(this.line());
    this.form.markAsPristine();
  }

  addLine(): void {
    this.lines.push(this.line());
    this.form.markAsDirty();
  }

  removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
      this.form.markAsDirty();
    }
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const value = this.form.getRawValue();
    const common = {
      title: value.title,
      description: value.description,
      work_order_id: value.work_order_id ? Number(value.work_order_id) : null,
      vendor_id: value.vendor_id ? Number(value.vendor_id) : null,
      tax_amount: Number(value.tax_amount),
      lines: value.lines.map((line) => ({
        particulars: line.particulars,
        quantity: Number(line.quantity),
        unit_price: Number(line.unit_price),
      })),
    };
    const success = () => {
      this.savedSuccessfully = true;
      this.toast.success(
        `${this.type() === 'quotations' ? 'Quotation' : 'Invoice'} ${this.editingId() ? 'updated' : 'created'}`,
      );
      this.back();
    };
    const failure = (err: { message?: string }) => {
      this.error.set(err.message || 'Unable to save document.');
      this.saving.set(false);
    };
    if (this.type() === 'quotations') {
      const payload = {
        ...common,
        quotation_date: value.quotation_date,
        valid_until: value.valid_until || null,
      };
      (this.editingId()
        ? this.api.updateQuotation(this.editingId()!, payload)
        : this.api.createQuotation(payload)
      )
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: success, error: failure });
    } else {
      const payload = {
        ...common,
        invoice_date: value.invoice_date,
        due_date: value.due_date || null,
      };
      (this.editingId()
        ? this.api.updateInvoice(this.editingId()!, payload)
        : this.api.createInvoice(payload)
      )
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: success, error: failure });
    }
  }

  back(): void {
    this.router.navigate(['/app/billing', this.type()]);
  }
}
