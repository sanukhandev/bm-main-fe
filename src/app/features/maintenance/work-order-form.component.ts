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
import { Router, RouterLink } from '@angular/router';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { MaintenanceApiService } from '../../core/api/maintenance-api.service';
import { PropertiesApiService } from '../../core/api/properties-api.service';
import { InventoryItem, Vendor } from '../../shared/models/maintenance.models';
import { Property } from '../../shared/models/property.models';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import {
  BmComboboxComponent,
  ComboboxOption,
} from '../../shared/components/bm-combobox/bm-combobox.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmSpinnerComponent } from '../../shared/components/bm-spinner/bm-spinner.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';

@Component({
  selector: 'bm-work-order-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmComboboxComponent,
    BmMoneyComponent,
    BmSpinnerComponent,
  ],
  template: `
    <div class="max-w-5xl w-full mx-auto pb-12">
      <bm-page-header
        title="Create Work Order"
        subtitle="Log a maintenance request, assign a vendor, and itemize service or inventory lines"
        [breadcrumbs]="[
          { label: 'Maintenance', url: '/app/maintenance/work-orders' },
          { label: 'Work Orders', url: '/app/maintenance/work-orders' },
          { label: 'New' },
        ]"
      >
        <a routerLink="/app/maintenance/work-orders" class="bm-btn bm-btn-secondary text-xs">
          Cancel
        </a>
      </bm-page-header>

      @if (isLoading()) {
        <bm-loading-state type="form"></bm-loading-state>
      } @else if (loadError()) {
        <bm-error-state [message]="loadError()!" (retry)="loadInitialData()"></bm-error-state>
      } @else {
        <form [formGroup]="form" (ngSubmit)="save()" class="space-y-6">
          @if (submitError()) {
            <div
              role="alert"
              class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-start gap-3 shadow-xs"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-5 w-5 text-rose-600 shrink-0 mt-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <div>
                <div class="font-semibold text-rose-900 mb-0.5">Submission Error</div>
                <div>{{ submitError() }}</div>
              </div>
            </div>
          }

          <!-- SECTION 1: Work Order Details -->
          <div class="bm-card p-6 lg:p-7 space-y-5">
            <div class="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div
                class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  />
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
              <div>
                <h2 class="text-lg font-semibold text-slate-900 tracking-tight">
                  Work Order Details
                </h2>
                <p class="text-xs text-slate-600">
                  Property assignment, vendor routing, and priority classification
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label
                  for="wo-property"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Property <span class="text-rose-600">*</span>
                </label>
                <bm-combobox
                  inputId="wo-property"
                  ariaLabel="Select property"
                  formControlName="property_id"
                  [options]="propertyOptions()"
                  placeholder="Search or select property..."
                  searchPlaceholder="Search property by name, code, unit..."
                  [invalid]="isFieldInvalid('property_id')"
                  (searchChange)="searchProperties($event)"
                ></bm-combobox>
                @if (isFieldInvalid('property_id')) {
                  <span class="text-xs font-medium text-rose-600 mt-1.5 block">
                    Property selection is required.
                  </span>
                }
              </div>

              <div>
                <label for="wo-vendor" class="block text-[13px] font-semibold text-slate-800 mb-2">
                  Vendor
                </label>
                <bm-combobox
                  inputId="wo-vendor"
                  ariaLabel="Select vendor"
                  formControlName="vendor_id"
                  [options]="vendorOptions()"
                  placeholder="Optional: assign maintenance vendor..."
                  searchPlaceholder="Search vendor by name or phone..."
                  (searchChange)="searchVendors($event)"
                ></bm-combobox>
              </div>

              <div>
                <label for="wo-title" class="block text-[13px] font-semibold text-slate-800 mb-2">
                  Title <span class="text-rose-600">*</span>
                </label>
                <input
                  id="wo-title"
                  type="text"
                  formControlName="title"
                  placeholder="e.g. AC Unit Cooling Failure - Flat 302"
                  [attr.aria-invalid]="isFieldInvalid('title')"
                  [class.border-rose-400]="isFieldInvalid('title')"
                  class="bm-input h-11 w-full text-sm font-medium"
                />
                @if (isFieldInvalid('title')) {
                  <span class="text-xs font-medium text-rose-600 mt-1.5 block">
                    Work order title is required.
                  </span>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    for="wo-priority"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    Priority <span class="text-rose-600">*</span>
                  </label>
                  <select
                    id="wo-priority"
                    formControlName="priority"
                    class="bm-input h-11 w-full text-sm font-medium"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label
                    for="wo-service-charge"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    Service Charge (AED)
                  </label>
                  <input
                    id="wo-service-charge"
                    type="number"
                    min="0"
                    step="0.01"
                    formControlName="service_charge"
                    [attr.aria-invalid]="isFieldInvalid('service_charge')"
                    [class.border-rose-400]="isFieldInvalid('service_charge')"
                    class="bm-input h-11 w-full text-sm font-medium tabular-nums"
                  />
                  @if (isFieldInvalid('service_charge')) {
                    <span class="text-xs font-medium text-rose-600 mt-1.5 block">
                      Must be 0 or greater.
                    </span>
                  }
                </div>
              </div>

              <div class="md:col-span-2">
                <label
                  for="wo-description"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Description
                </label>
                <textarea
                  id="wo-description"
                  rows="3"
                  formControlName="description"
                  placeholder="Describe the reported issue, access instructions, or scope of work..."
                  class="bm-input w-full !h-auto p-3.5 text-sm font-medium leading-relaxed"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- SECTION 2: Line Items & Live Cost Breakdown -->
          <div class="bm-card p-6 lg:p-7 space-y-4">
            <div class="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 class="text-lg font-semibold text-slate-900 tracking-tight">Line Items</h2>
                <p class="text-xs text-slate-600">
                  Add service labor or inventory parts consumed for this work order
                </p>
              </div>
              <button
                type="button"
                class="bm-btn bm-btn-secondary text-xs cursor-pointer"
                (click)="addLine()"
              >
                + Add Line
              </button>
            </div>

            <div formArrayName="lines" class="space-y-3">
              @for (line of lines.controls; track line; let i = $index) {
                <div
                  [formGroupName]="i"
                  class="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-3"
                >
                  <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                    <div class="md:col-span-2">
                      <label
                        [for]="'line-type-' + i"
                        class="block text-[11px] font-semibold text-slate-600 uppercase mb-1"
                      >
                        Type
                      </label>
                      <select
                        [id]="'line-type-' + i"
                        formControlName="line_type"
                        [attr.aria-label]="'Line ' + (i + 1) + ' type'"
                        (change)="onLineTypeChange(i)"
                        class="bm-input h-10 w-full text-xs font-medium"
                      >
                        <option value="service">Service</option>
                        <option value="inventory">Inventory</option>
                      </select>
                    </div>

                    @if (line.get('line_type')?.value === 'inventory') {
                      <div class="md:col-span-3">
                        <label
                          [for]="'line-inv-' + i"
                          class="block text-[11px] font-semibold text-slate-600 uppercase mb-1"
                        >
                          Inventory Item <span class="text-rose-600">*</span>
                        </label>
                        <select
                          [id]="'line-inv-' + i"
                          formControlName="inventory_item_id"
                          [attr.aria-label]="'Line ' + (i + 1) + ' inventory item'"
                          [attr.aria-invalid]="isLineFieldInvalid(i, 'inventory_item_id')"
                          [class.border-rose-400]="isLineFieldInvalid(i, 'inventory_item_id')"
                          (change)="onInventoryItemChange(i)"
                          class="bm-input h-10 w-full text-xs font-medium"
                        >
                          <option value="">Select inventory item...</option>
                          @for (item of inventory(); track item.id) {
                            <option [value]="item.id">
                              {{ item.name }} (Stock: {{ item.stock_on_hand }}
                              {{ item.unit_of_measure }})
                            </option>
                          }
                        </select>
                        @if (isLineFieldInvalid(i, 'inventory_item_id')) {
                          <span class="text-xs font-medium text-rose-600 mt-1 block">
                            Select an inventory item.
                          </span>
                        }
                      </div>
                    }

                    <div
                      [class.md:col-span-3]="line.get('line_type')?.value === 'inventory'"
                      [class.md:col-span-6]="line.get('line_type')?.value !== 'inventory'"
                    >
                      <label
                        [for]="'line-desc-' + i"
                        class="block text-[11px] font-semibold text-slate-600 uppercase mb-1"
                      >
                        Particulars <span class="text-rose-600">*</span>
                      </label>
                      <input
                        [id]="'line-desc-' + i"
                        type="text"
                        formControlName="description"
                        placeholder="Work particulars or part description"
                        [attr.aria-label]="'Line ' + (i + 1) + ' particulars'"
                        [attr.aria-invalid]="isLineFieldInvalid(i, 'description')"
                        [class.border-rose-400]="isLineFieldInvalid(i, 'description')"
                        class="bm-input h-10 w-full text-xs font-medium"
                      />
                      @if (isLineFieldInvalid(i, 'description')) {
                        <span class="text-xs font-medium text-rose-600 mt-1 block">
                          Particulars are required.
                        </span>
                      }
                    </div>

                    <div class="md:col-span-2">
                      <label
                        [for]="'line-qty-' + i"
                        class="block text-[11px] font-semibold text-slate-600 uppercase mb-1"
                      >
                        Qty <span class="text-rose-600">*</span>
                      </label>
                      <input
                        [id]="'line-qty-' + i"
                        type="number"
                        min="0.01"
                        step="0.01"
                        formControlName="quantity"
                        [attr.aria-label]="'Line ' + (i + 1) + ' quantity'"
                        [attr.aria-invalid]="isLineFieldInvalid(i, 'quantity')"
                        [class.border-rose-400]="isLineFieldInvalid(i, 'quantity')"
                        class="bm-input h-10 w-full text-xs font-medium tabular-nums"
                      />
                      @if (isLineFieldInvalid(i, 'quantity')) {
                        <span class="text-xs font-medium text-rose-600 mt-1 block">
                          Qty must be &gt; 0.
                        </span>
                      }
                    </div>

                    <div class="md:col-span-2">
                      <label
                        [for]="'line-cost-' + i"
                        class="block text-[11px] font-semibold text-slate-600 uppercase mb-1"
                      >
                        Unit Cost (AED)
                      </label>
                      <input
                        [id]="'line-cost-' + i"
                        type="number"
                        min="0"
                        step="0.01"
                        formControlName="unit_cost"
                        [attr.aria-label]="'Line ' + (i + 1) + ' unit cost'"
                        [attr.aria-invalid]="isLineFieldInvalid(i, 'unit_cost')"
                        [class.border-rose-400]="isLineFieldInvalid(i, 'unit_cost')"
                        class="bm-input h-10 w-full text-xs font-medium tabular-nums"
                      />
                      @if (isLineFieldInvalid(i, 'unit_cost')) {
                        <span class="text-xs font-medium text-rose-600 mt-1 block">
                          Must be &ge; 0.
                        </span>
                      }
                    </div>
                  </div>

                  <div class="flex items-center justify-between pt-2 border-t border-slate-200/70">
                    <div class="text-xs text-slate-600 font-medium">
                      Line Subtotal:
                      <strong class="text-slate-900 ml-1">
                        <bm-money [amount]="lineSubtotal(i)" size="0.85em" />
                      </strong>
                    </div>
                    <button
                      type="button"
                      [disabled]="lines.length <= 1"
                      [attr.aria-label]="'Remove line ' + (i + 1)"
                      (click)="removeLine(i)"
                      class="text-xs font-semibold text-rose-700 hover:text-rose-800 hover:underline disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Remove Line
                    </button>
                  </div>
                </div>
              }
            </div>

            <!-- Live Totals Summary -->
            <div
              class="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-4 sm:gap-8 text-xs"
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
                  <bm-money [amount]="serviceChargeTotal()" size="0.85em" />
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

          <!-- STICKY FOOTER -->
          <div
            class="sticky bottom-4 z-10 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200/90 shadow-lg flex items-center justify-between"
          >
            <div class="text-xs text-slate-600 font-medium hidden sm:block">
              <span class="font-semibold">Grand Total:</span>
              <span class="font-bold text-slate-900 ml-1.5">
                <bm-money [amount]="grandTotal()" size="0.85em" />
              </span>
            </div>
            <div class="flex items-center gap-3 w-full sm:w-auto justify-end">
              <button
                type="button"
                class="bm-btn bm-btn-secondary text-sm"
                (click)="back()"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="bm-btn bm-btn-primary text-sm flex items-center gap-2"
                [disabled]="saving()"
              >
                @if (saving()) {
                  <bm-spinner size="sm" color="white" label="Saving..."></bm-spinner>
                } @else {
                  <span>Create Work Order</span>
                }
              </button>
            </div>
          </div>
        </form>
      }
    </div>
  `,
})
export class WorkOrderFormComponent implements OnInit, HasUnsavedChanges {
  private readonly api = inject(MaintenanceApiService);
  private readonly propertiesApi = inject(PropertiesApiService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  private savedSuccessfully = false;
  private readonly formVersion = signal(0);

  isLoading = signal(true);
  saving = signal(false);
  loadError = signal<string | null>(null);
  submitError = signal<string | null>(null);

  properties = signal<Property[]>([]);
  vendors = signal<Vendor[]>([]);
  inventory = signal<InventoryItem[]>([]);

  readonly propertyOptions = computed<ComboboxOption[]>(() =>
    this.properties().map((p) => ({
      id: String(p.id),
      label: p.name,
      code: p.property_code,
      subtitle: p.building_name || p.unit_number || '',
    })),
  );

  readonly vendorOptions = computed<ComboboxOption[]>(() =>
    this.vendors().map((v) => ({
      id: String(v.id),
      label: v.name,
      code: v.customer_code,
      subtitle: v.phone || v.email || '',
    })),
  );

  readonly linesSubtotal = computed(() => {
    this.formVersion();
    return this.lines.controls.reduce((sum, ctrl) => {
      const qty = Number(ctrl.get('quantity')?.value) || 0;
      const cost = Number(ctrl.get('unit_cost')?.value) || 0;
      return sum + qty * cost;
    }, 0);
  });

  readonly serviceChargeTotal = computed(() => {
    this.formVersion();
    return Number(this.form.get('service_charge')?.value) || 0;
  });

  readonly grandTotal = computed(() => this.linesSubtotal() + this.serviceChargeTotal());

  form = this.fb.nonNullable.group({
    property_id: ['', Validators.required],
    vendor_id: [''],
    title: ['', Validators.required],
    description: [''],
    priority: ['normal', Validators.required],
    service_charge: [0, [Validators.required, Validators.min(0)]],
    lines: this.fb.array([this.line()]),
  });

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.savedSuccessfully;
  }

  ngOnInit(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formVersion.update((v) => v + 1);
    });
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    forkJoin({
      properties: this.propertiesApi.getProperties({ per_page: 100, status: 'active' }),
      vendors: this.api.vendors(),
      inventory: this.api.inventory(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ properties, vendors, inventory }) => {
          this.properties.set(properties.data);
          this.vendors.set(vendors.data);
          this.inventory.set(inventory.data);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.loadError.set(err.message || 'Failed to load work order dependencies.');
          this.isLoading.set(false);
        },
      });
  }

  searchProperties(term: string): void {
    this.propertiesApi
      .getProperties({ per_page: 100, status: 'active', search: term || undefined })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (res) => this.properties.set(res.data) });
  }

  searchVendors(term: string): void {
    this.api
      .vendors(term || undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (res) => this.vendors.set(res.data) });
  }

  get lines(): FormArray {
    return this.form.controls.lines;
  }

  line() {
    return this.fb.nonNullable.group({
      line_type: ['service', Validators.required],
      inventory_item_id: [''],
      description: ['', Validators.required],
      quantity: [1, [Validators.required, Validators.min(0.01)]],
      unit_cost: [0, [Validators.required, Validators.min(0)]],
    });
  }

  addLine(): void {
    this.lines.push(this.line());
    this.formVersion.update((v) => v + 1);
  }

  removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
      this.form.markAsDirty();
      this.formVersion.update((v) => v + 1);
    }
  }

  onLineTypeChange(index: number): void {
    const group = this.lines.at(index);
    const type = group.get('line_type')?.value;
    const invControl = group.get('inventory_item_id');
    if (type === 'inventory') {
      invControl?.setValidators([Validators.required]);
    } else {
      invControl?.clearValidators();
      invControl?.setValue('');
    }
    invControl?.updateValueAndValidity();
  }

  onInventoryItemChange(index: number): void {
    const group = this.lines.at(index);
    const itemId = Number(group.get('inventory_item_id')?.value);
    const item = this.inventory().find((i) => i.id === itemId);
    if (!item) return;

    const descCtrl = group.get('description');
    if (!String(descCtrl?.value || '').trim()) {
      descCtrl?.setValue(item.name);
    }
    const cost = (item as InventoryItem & { unit_cost?: string | number }).unit_cost;
    if (cost !== undefined && cost !== null) {
      group.get('unit_cost')?.setValue(Number(cost) || 0);
    }
    this.formVersion.update((v) => v + 1);
  }

  lineSubtotal(index: number): number {
    this.formVersion();
    const ctrl = this.lines.at(index);
    if (!ctrl) return 0;
    return (Number(ctrl.get('quantity')?.value) || 0) * (Number(ctrl.get('unit_cost')?.value) || 0);
  }

  isFieldInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  isLineFieldInvalid(index: number, field: string): boolean {
    const control = this.lines.at(index)?.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.submitError.set(null);
    const value = this.form.getRawValue();
    this.api
      .createWorkOrder({
        ...value,
        property_id: Number(value.property_id),
        vendor_id: value.vendor_id ? Number(value.vendor_id) : null,
        service_charge: Number(value.service_charge),
        lines: value.lines.map((line) => ({
          ...line,
          inventory_item_id: line.inventory_item_id ? Number(line.inventory_item_id) : null,
          quantity: Number(line.quantity),
          unit_cost: Number(line.unit_cost),
        })),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.saving.set(false);
          this.savedSuccessfully = true;
          this.toast.success('Work order created');
          this.router.navigate(['/app/maintenance/work-orders', res.data.id]);
        },
        error: (err) => {
          this.submitError.set(err.error?.message || err.message || 'Unable to create work order.');
          this.saving.set(false);
        },
      });
  }

  back(): void {
    this.router.navigate(['/app/maintenance/work-orders']);
  }
}
