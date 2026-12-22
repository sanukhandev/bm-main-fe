import { AGREEMENT_SHEET_OPTIONS, AGREEMENT_SHEET_INPUTS } from '../../shared/models/agreement-sheet-fields';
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
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { OwnerAgreementsApiService } from '../../core/api/owner-agreements-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { PropertiesApiService } from '../../core/api/properties-api.service';
import { Customer } from '../../shared/models/customer.models';
import { Property, unitNumberTypeLabel } from '../../shared/models/property.models';
import {
  AGREEMENT_PURPOSE_GROUPS,
  AgreementInstallmentCategory,
  AgreementPurpose,
  InstallmentItem,
  PaymentMode,
  resolveAgreementPaymentDirection,
} from '../../shared/models/agreement.models';
import { uaeDateInput } from '../../shared/utils/uae-formatters';
import { formatPaymentFrequency, generateInstallmentSchedule } from '../../shared/utils/installment-generator';
import {
  BmComboboxComponent,
  ComboboxOption,
} from '../../shared/components/bm-combobox/bm-combobox.component';

interface ManualOwnerAgreementPaymentLine {
  id: number;
  category: InstallmentItem['category'];
  particulars: string;
  due_date: string;
  amount: number;
  payment_mode: PaymentMode;
}

type OwnerAgreementScheduleLine = InstallmentItem & { manualLineId?: number };

const dateRangeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const start = control.get('start_date')?.value;
  const end = control.get('end_date')?.value;
  if (start && end && end < start) {
    return { dateRangeInvalid: true };
  }
  return null;
};

@Component({
  selector: 'bm-owner-agreement-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmMoneyComponent,
    BmStatusBadgeComponent,
    BmComboboxComponent,
  ],
  template: `
    <div
      class="max-w-[1400px] w-full mx-auto space-y-4 font-sans text-slate-900 pb-12 px-4 sm:px-6"
    >
      <bm-page-header
        [title]="isEditMode() ? 'Edit Owner Agreement' : 'Draft Owner Agreement'"
        [subtitle]="
          isEditMode()
            ? 'Update agreement contract details and covered assets'
            : 'Create new property owner management contract in draft state'
        "
      >
        <a routerLink="/app/owner-agreements" class="bm-btn bm-btn-secondary text-xs">
          Cancel
        </a>
      </bm-page-header>

      @if (isLoading()) {
        <bm-loading-state type="form"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="loadAgreement()"></bm-error-state>
      } @else {
        <form [formGroup]="agreementForm" (ngSubmit)="onSubmit()" class="space-y-4">
          <!-- Server Error Alert -->
          @if (serverError()) {
            <div
              role="alert"
              class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-start gap-2.5 shadow-2xs"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4 text-rose-600 shrink-0 mt-0.5"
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
                <div class="font-bold text-rose-900">Submission Error</div>
                <div>{{ serverError() }}</div>
              </div>
            </div>
          }

          <!-- GRID ROW 1: IDENTITY & VALIDITY PERIOD (2 COLUMNS) -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
            <!-- CARD 1: IDENTITY, PARTY & PURPOSE (6 COLS) -->
            <div class="lg:col-span-6 bm-card p-5 space-y-3">
              <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
                <div
                  class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                >
                  01
                </div>
                <h2 class="text-sm font-extrabold text-slate-900">Contract Identity & Owner</h2>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label
                    for="ownerAgreementNo"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1 flex items-center justify-between"
                  >
                    <span>Agreement #</span>
                    <span class="text-[10px] text-slate-600 font-normal">Auto</span>
                  </label>
                  <input
                    id="ownerAgreementNo"
                    type="text"
                    formControlName="agreement_no"
                    placeholder="Auto-generated on save"
                    readonly
                    class="bm-input bg-slate-50 text-slate-600 font-semibold tabular-nums cursor-not-allowed select-none"
                  />
                </div>

                <div>
                  <label
                    for="ownerFileNo"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    File No.
                  </label>
                  <input
                    id="ownerFileNo"
                    type="text"
                    formControlName="file_no"
                    maxlength="100"
                    placeholder="Optional manual file #"
                    class="bm-input"
                  />
                </div>

                <div class="sm:col-span-2">
                  <label
                    for="ownerCustomerId"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Property Owner <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <bm-combobox
                    inputId="ownerCustomerId"
                    ariaLabel="Property Owner"
                    formControlName="owner_customer_id"
                    [options]="ownerOptions()"
                    [locked]="ownerPrefilled()"
                    placeholder="Search or select property owner..."
                    searchPlaceholder="Search owner by name, code, phone..."
                    (searchChange)="onOwnerSearch($event)"
                    (change)="onOwnerChange()"
                    [invalid]="isFieldInvalid('owner_customer_id')"
                  ></bm-combobox>
                  @if (isFieldInvalid('owner_customer_id')) {
                    <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                      Property owner selection is required.
                    </span>
                  }
                  @if (ownerLookupError()) {
                    <div role="alert" class="mt-1 flex items-center gap-2 text-[11px] text-rose-700">
                      <span>{{ ownerLookupError() }}</span>
                      <button type="button" (click)="retryOwnerLookup()" class="font-bold underline">Retry</button>
                    </div>
                  }
                </div>

                <div class="sm:col-span-2">
                  <label
                    for="ownerPurpose"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Purpose of Use
                  </label>
                  <select
                    id="ownerPurpose"
                    formControlName="purpose"
                    class="bm-input"
                  >
                    <option value="">Choose Purpose</option>
                    @for (group of purposeGroups; track group.label) {
                      <optgroup [label]="group.label">
                        @for (opt of group.options; track opt.value) {
                          <option [value]="opt.value">{{ opt.label }}</option>
                        }
                      </optgroup>
                    }
                  </select>
                </div>
              </div>
            </div>

            <!-- CARD 2: CONTRACT VALIDITY & TERM (6 COLS) -->
            <div class="lg:col-span-6 bm-card p-5 flex flex-col justify-between space-y-3">
              <div class="space-y-3">
                <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <div
                    class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                  >
                    02
                  </div>
                  <h2 class="text-sm font-extrabold text-slate-900">Contract Term & Validity</h2>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label
                      for="ownerStartDate"
                      class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                    >
                      Commencement Date <span class="text-rose-600 ml-0.5">*</span>
                    </label>
                    <input
                      id="ownerStartDate"
                      type="date"
                      formControlName="start_date"
                      class="bm-input"
                    />
                    @if (isFieldInvalid('start_date')) {
                      <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                        Start date is required.
                      </span>
                    }
                  </div>

                  <div>
                    <label
                      for="ownerEndDate"
                      class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                    >
                      Expiration Date <span class="text-rose-600 ml-0.5">*</span>
                    </label>
                    <input
                      id="ownerEndDate"
                      type="date"
                      formControlName="end_date"
                      class="bm-input"
                    />
                    @if (isFieldInvalid('end_date')) {
                      <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                        End date is required.
                      </span>
                    } @else if (hasDateRangeError()) {
                      <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                        Expiration date must be on or after the commencement date.
                      </span>
                    }
                  </div>
                </div>
              </div>

              <div
                class="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs"
              >
                <span class="text-slate-600 font-medium">Contract Duration</span>
                <span
                  class="font-bold px-2.5 py-0.5 rounded-lg border text-[11px] tabular-nums"
                  [class.bg-emerald-50]="contractDurationLabel() !== 'Select start & end dates'"
                  [class.text-emerald-800]="contractDurationLabel() !== 'Select start & end dates'"
                  [class.border-emerald-200]="contractDurationLabel() !== 'Select start & end dates'"
                  [class.bg-white]="contractDurationLabel() === 'Select start & end dates'"
                  [class.text-slate-500]="contractDurationLabel() === 'Select start & end dates'"
                  [class.border-slate-200]="contractDurationLabel() === 'Select start & end dates'"
                >
                  {{ contractDurationLabel() }}
                </span>
              </div>
            </div>
          </div>

          <!-- GRID ROW 2: COVERED PROPERTIES & COMMERCIAL TERMS -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start">
            <!-- CARD 3: MANAGED PROPERTY ASSETS (5 COLS) -->
            <div class="lg:col-span-5 bm-card p-5 space-y-3">
              <div class="flex items-center justify-between pb-2 border-b border-slate-100">
                <div class="flex items-center gap-2">
                  <div
                    class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                  >
                    03
                  </div>
                  <h2 class="text-sm font-extrabold text-slate-900">Covered Assets</h2>
                </div>
                <span
                  class="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200"
                >
                  {{ selectedPropertyIds().length }} Selected
                </span>
              </div>

              @if (!selectedOwnerId()) {
                <div
                  class="py-5 text-center text-xs text-slate-600 italic bg-slate-50 rounded-xl border border-slate-100"
                >
                  Select a property owner above to view available assets.
                </div>
              } @else if (loadingProperties()) {
                <div
                  class="py-5 text-center text-xs text-slate-600 bg-slate-50 rounded-xl border border-slate-100"
                >
                  Loading owner property assets…
                </div>
              } @else if (availableProperties().length === 0) {
                <div
                  class="py-5 text-center text-xs text-amber-800 font-medium bg-amber-50/50 rounded-xl border border-amber-200/60"
                >
                  No property assets registered under this owner in current branch.
                </div>
              } @else {
                <div class="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  @for (prop of availableProperties(); track prop.id) {
                    <label
                      class="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-white hover:border-emerald-600 cursor-pointer transition text-xs"
                      [class.border-emerald-600]="isPropertySelected(prop.id)"
                      [class.bg-emerald-50/30]="isPropertySelected(prop.id)"
                    >
                      <input
                        type="checkbox"
                        [checked]="isPropertySelected(prop.id)"
                        (change)="toggleProperty(prop.id, $event)"
                        class="rounded text-emerald-700 focus:ring-emerald-600 h-4 w-4 border-slate-300"
                      />
                      <div class="overflow-hidden">
                        <div class="font-bold text-slate-900 truncate">
                          [{{ prop.property_code }}] {{ prop.name }}
                        </div>
                        <div class="text-slate-600 text-[10px] truncate">
                          {{ unitNumberTypeLabel(prop.unit_number_type) }}
                          {{ prop.unit_number }} · {{ prop.property_type }} · Rooms:
                          {{ prop.rooms_count ?? 0 }}
                        </div>
                      </div>
                    </label>
                  }
                </div>
                @if (selectedPropertyIds().length === 0 && agreementForm.touched) {
                  <span class="text-[11px] font-semibold text-rose-600 block">
                    Please select at least one property asset.
                  </span>
                }
              }
            </div>

            <!-- CARD 4: COMMERCIAL & FINANCIAL TERMS (7 COLS) -->
            <div class="lg:col-span-7 bm-card p-5 space-y-3">
              <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
                <div
                  class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                >
                  04
                </div>
                <h2 class="text-sm font-extrabold text-slate-900">Commercial & Financial Terms</h2>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label
                    for="ownerTotalAmount"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Total Rent <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <input
                    id="ownerTotalAmount"
                    type="number"
                    step="0.01"
                    formControlName="total_amount"
                    placeholder="0.00"
                    class="bm-input font-bold tabular-nums"
                  />
                  @if (isFieldInvalid('total_amount')) {
                    <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                      Valid amount required.
                    </span>
                  }
                </div>

                <div>
                  <label
                    for="ownerPaymentCount"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Rent Payment Count <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <input
                    id="ownerPaymentCount"
                    type="number"
                    min="1"
                    max="36"
                    formControlName="payment_count"
                    class="bm-input tabular-nums"
                  />
                  @if (isFieldInvalid('payment_count')) {
                    <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                      Count required (1–36).
                    </span>
                  }
                </div>

                <div>
                  <label
                    for="ownerPaymentFrequency"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Payment Frequency
                  </label>
                  <select
                    id="ownerPaymentFrequency"
                    formControlName="payment_frequency"
                    class="bm-input"
                  >
                    <option value="every_two_months">Every 2 months</option>
                    <option value="three_per_year">3 payments per year</option>
                    <option value="four_per_year">4 payments per year</option>
                    @if (isEditMode() && legacyPaymentFrequency()) {
                      <option [value]="legacyPaymentFrequency()">{{ formatFrequency(legacyPaymentFrequency()) }} (existing)</option>
                    }
                  </select>
                </div>

                <div>
                  <label
                    for="ownerPaymentMode"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Payment Mode <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <select id="ownerPaymentMode" formControlName="payment_mode" class="bm-input">
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>

                <div>
                  <label
                    for="owner-cheque_type"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    {{ chequeTypeOption.label }}
                  </label>
                  <select
                    id="owner-cheque_type"
                    formControlName="cheque_type"
                    class="bm-input"
                  >
                    <option value="">Not specified</option>
                    @for (option of chequeTypeOption.options; track option.value) {
                      <option [value]="option.value">{{ option.label }}</option>
                    }
                  </select>
                </div>
              </div>
            </div>
          </div>

          <!-- CARD 5: UTILITIES, FACILITIES & FURNISHING (FULL WIDTH) -->
          <div class="bm-card p-5 space-y-4">
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div
                class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
              >
                05
              </div>
              <div>
                <h2 class="text-sm font-extrabold text-slate-900">Utilities, Facilities & Furnishing</h2>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label
                  for="ownerUtilitiesPaidBy"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Utilities Paid By
                </label>
                <select
                  id="ownerUtilitiesPaidBy"
                  formControlName="utilities_paid_by"
                  class="bm-input"
                >
                  <option value="">Select payer</option>
                  <option value="owner">Owner</option>
                  <option value="tenant">Tenant</option>
                </select>
              </div>

              @for (field of utilitySheetOptions; track field.key) {
                <div>
                  <label [for]="'owner-' + field.key" class="block text-[11px] font-bold uppercase text-slate-600 mb-1">{{ field.label }}</label>
                  <select [id]="'owner-' + field.key" [formControlName]="field.key" class="bm-input">
                    <option value="">Not specified</option>
                    @for (option of field.options; track option.value) {
                      <option [value]="option.value">{{ option.label }}</option>
                    }
                  </select>
                </div>
              }

              @for (field of sheetInputs; track field.key) {
                <div>
                  <label [for]="'owner-' + field.key" class="block text-[11px] font-bold uppercase text-slate-600 mb-1">{{ field.label }}</label>
                  <input [id]="'owner-' + field.key" [formControlName]="field.key" maxlength="100" placeholder="Optional" class="bm-input" />
                </div>
              }

              <div class="sm:col-span-2 lg:col-span-4 pt-1">
                <label
                  for="ownerFurnitureProvided"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Furniture Provided
                </label>
                <textarea
                  id="ownerFurnitureProvided"
                  formControlName="furniture_provided"
                  rows="3"
                  maxlength="5000"
                  placeholder="List furniture, appliances, or fixtures included with the property..."
                  class="bm-input resize-y"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- CARD 6: INSTALLMENT SCHEDULE PREVIEW (FULL WIDTH) -->
          @defer (on viewport) {
            <div class="bm-card p-5 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
                <div class="flex items-center gap-2">
                  <div
                    class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                  >
                    06
                  </div>
                  <div>
                    <h2 class="text-sm font-extrabold text-slate-900">
                      Installment Schedule Breakdown
                    </h2>
                  </div>
                </div>

                @if (installmentPreview().length > 0) {
                  <div class="flex flex-wrap items-center justify-end gap-2">
                    <div class="text-xs flex items-center gap-2">
                      <span class="text-slate-600">Rent Total:</span>
                      <span
                        class="font-extrabold tabular-nums px-2.5 py-0.5 rounded text-[11px] border inline-flex items-center gap-1"
                        [class.bg-emerald-50]="scheduleMatchesTotal()"
                        [class.text-emerald-800]="scheduleMatchesTotal()"
                        [class.border-emerald-200]="scheduleMatchesTotal()"
                        [class.bg-rose-50]="!scheduleMatchesTotal()"
                        [class.text-rose-800]="!scheduleMatchesTotal()"
                        [class.border-rose-200]="!scheduleMatchesTotal()"
                      >
                        <bm-money [amount]="scheduleTotal()"></bm-money>
                        <span>/</span>
                        <bm-money [amount]="agreementForm.value.total_amount || 0"></bm-money>
                      </span>
                    </div>
                    @if (!scheduleMatchesTotal()) {
                      <button
                        type="button"
                        (click)="distributeRemainder()"
                        class="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold transition"
                      >
                        Distribute Remainder
                      </button>
                    }
                    <button
                      type="button"
                      (click)="addPaymentLine()"
                      class="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60 text-[11px] font-semibold transition"
                    >
                      + Add payment line
                    </button>
                  </div>
                }
              </div>

              @if (scheduleCustomizedNotice()) {
                <div
                  class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900"
                >
                  <span>
                    Schedule dates/amounts customized — click Recalculate to reset to contract defaults.
                  </span>
                  <button
                    type="button"
                    (click)="recalculateSchedule()"
                    class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 transition text-[11px]"
                  >
                    Recalculate
                  </button>
                </div>
              }

              @if (installmentPreview().length > 0) {
                <div class="space-y-3">
                  @for (item of installmentPreview(); track item.installment_number) {
                    <div
                      class="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3.5 sm:p-4 hover:border-emerald-300/70 transition space-y-3"
                    >
                      <div
                        class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70"
                      >
                        <div class="flex flex-wrap items-center gap-2 min-w-0">
                          <span
                            class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-bold tabular-nums shrink-0"
                          >
                            #{{ $index + 1 }}
                          </span>
                          <span class="text-xs font-bold text-slate-800 shrink-0">
                            Inst. {{ item.installment_number }}
                          </span>
                          <bm-status-badge [status]="lineDirection(item.category)"></bm-status-badge>
                          <span class="text-[11px] text-slate-600 font-mono truncate">
                            {{ scheduleReference(item) }}
                          </span>
                        </div>

                        @if (item.manualLineId) {
                          <button
                            type="button"
                            (click)="removeManualPaymentLine(item.manualLineId)"
                            [attr.aria-label]="'Remove payment line ' + ($index + 1)"
                            title="Remove payment line"
                            class="inline-flex min-h-9 px-2.5 items-center gap-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800 border border-rose-200/60 text-xs font-semibold transition cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              class="h-3.5 w-3.5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              stroke-width="1.75"
                              aria-hidden="true"
                            >
                              <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M6 7h12m-10 0V5h8v2m-7 0 1 13h4l1-13M10 11v5m4-5v5"
                              />
                            </svg>
                            <span>Remove</span>
                          </button>
                        }
                      </div>

                      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 text-xs">
                        <div>
                          <label
                            [for]="'oa-inst-date-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Due Date
                          </label>
                          <input
                            [id]="'oa-inst-date-' + item.installment_number"
                            [value]="item.due_date"
                            [attr.aria-label]="'Due date for installment ' + item.installment_number"
                            (input)="
                              item.manualLineId
                                ? updateManualPaymentLine(item.manualLineId, {
                                    due_date: $any($event.target).value,
                                  })
                                : updateScheduleDate(item.installment_number, $event)
                            "
                            type="date"
                            [min]="
                              item.category === 'rent' ? agreementForm.value.start_date || null : null
                            "
                            [max]="
                              item.category === 'rent' ? agreementForm.value.end_date || null : null
                            "
                            class="bm-input bg-white text-xs tabular-nums"
                            required
                          />
                        </div>

                        <div>
                          <label
                            [for]="'oa-inst-category-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Category
                          </label>
                          @if (item.manualLineId) {
                            <select
                              [id]="'oa-inst-category-' + item.installment_number"
                              [value]="item.category"
                              [attr.aria-label]="
                                'Category for installment ' + item.installment_number
                              "
                              (change)="updateManualPaymentCategory(item.manualLineId, $event)"
                              class="bm-input bg-white text-xs"
                            >
                              <option
                                value="rent"
                                [disabled]="
                                  item.category !== 'rent' &&
                                  (agreementForm.value.payment_count || 0) >= 36
                                "
                              >
                                Rent
                              </option>
                              <option value="security">Security</option>
                              <option value="commission">Commission</option>
                              <option value="office_charges">Office Charges</option>
                              <option value="sewage_charges">Sewage Charges</option>
                            </select>
                          } @else {
                            <input
                              [id]="'oa-inst-category-' + item.installment_number"
                              type="text"
                              value="Rent"
                              readonly
                              class="bm-input bg-slate-100/80 text-slate-700 font-semibold text-xs cursor-default"
                            />
                          }
                        </div>

                        <div>
                          <label
                            [for]="'oa-inst-particulars-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Particulars
                          </label>
                          <input
                            [id]="'oa-inst-particulars-' + item.installment_number"
                            [value]="item.particulars"
                            [attr.aria-label]="
                              'Particulars for installment ' + item.installment_number
                            "
                            (input)="
                              item.manualLineId
                                ? updateManualPaymentLine(item.manualLineId, {
                                    particulars: $any($event.target).value,
                                  })
                                : updateScheduleParticulars(item.installment_number, $event)
                            "
                            placeholder="Enter particulars..."
                            required
                            class="bm-input bg-white text-xs"
                          />
                        </div>

                        <div>
                          <label
                            [for]="'oa-inst-amount-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Amount (AED)
                          </label>
                          <input
                            [id]="'oa-inst-amount-' + item.installment_number"
                            [value]="item.amount"
                            [attr.aria-label]="'Amount for installment ' + item.installment_number"
                            (input)="
                              item.manualLineId
                                ? updateManualPaymentLine(item.manualLineId, {
                                    amount: +$any($event.target).value || 0,
                                  })
                                : updateScheduleAmount(item.installment_number, $event)
                            "
                            type="number"
                            min="0.01"
                            step="0.01"
                            class="bm-input bg-white text-right text-xs tabular-nums font-bold"
                            required
                          />
                        </div>

                        <div>
                          <label
                            [for]="'oa-inst-mode-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Payment Mode
                          </label>
                          <select
                            [id]="'oa-inst-mode-' + item.installment_number"
                            [value]="item.payment_mode || agreementForm.value.payment_mode || 'bank_transfer'"
                            [attr.aria-label]="'Payment mode for installment ' + item.installment_number"
                            (change)="item.manualLineId
                              ? updateManualPaymentLine(item.manualLineId, { payment_mode: $any($event.target).value })
                              : updateSchedulePaymentMode(item.installment_number, $event)"
                            class="bm-input bg-white text-xs"
                          >
                            <option value="cash">Cash</option>
                            <option value="cheque">Cheque</option>
                            <option value="bank_transfer">Bank Transfer</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <div
                  class="py-6 text-center text-xs text-slate-600 italic bg-slate-50/50 rounded-xl border border-slate-100"
                >
                  Enter total contract amount, validity dates, and installment count to generate
                  schedule breakdown.
                </div>
              }
            </div>
          } @placeholder {
            <div aria-hidden="true"></div>
          }

          <!-- CARD 7: TERMS & INTERNAL NOTES (FULL WIDTH) -->
          <div class="bm-card p-5 space-y-3">
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div
                class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
              >
                07
              </div>
              <h2 class="text-sm font-extrabold text-slate-900">Additional Terms & Internal Notes</h2>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div>
                <label
                  for="owner-terms-text"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Additional Terms (Printed on Agreement)
                </label>
                <textarea
                  id="owner-terms-text"
                  formControlName="terms_text"
                  rows="3"
                  placeholder="Contract clauses or special terms included on the printed sheet..."
                  class="bm-input resize-y"
                ></textarea>
              </div>

              <div>
                <label
                  for="ownerNotes"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Internal Notes & Special Conditions
                </label>
                <textarea
                  id="ownerNotes"
                  formControlName="notes"
                  rows="3"
                  placeholder="Internal remarks or office reminders..."
                  class="bm-input resize-y"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- STICKY ACTION BAR -->
          <div
            class="sticky bottom-3 z-10 bg-white/95 backdrop-blur-md p-3 rounded-2xl border border-slate-200/90 shadow-md flex items-center justify-between mt-6"
          >
            <div class="text-xs text-slate-600 font-medium hidden sm:block">
              <span class="text-slate-600 font-semibold">Status:</span>
              {{
                isEditMode()
                  ? 'Editing draft owner agreement'
                  : 'Creating new owner agreement in draft state'
              }}
            </div>
            <div class="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <a routerLink="/app/owner-agreements" class="bm-btn bm-btn-secondary text-xs">
                Cancel
              </a>
              <button
                type="submit"
                [disabled]="isSubmitting()"
                class="bm-btn bm-btn-primary text-xs flex items-center gap-1.5"
              >
                @if (isSubmitting()) {
                  <svg
                    class="animate-spin -ml-1 h-3.5 w-3.5 text-white"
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
                  <span>Saving...</span>
                } @else {
                  <span>{{ isEditMode() ? 'Update Agreement' : 'Save Agreement' }}</span>
                }
              </button>
            </div>
          </div>
        </form>
      }
    </div>
  `,
})
export class OwnerAgreementFormComponent implements OnInit, HasUnsavedChanges {
  readonly unitNumberTypeLabel = unitNumberTypeLabel;
  readonly purposeGroups = AGREEMENT_PURPOSE_GROUPS;
  readonly sheetOptions = AGREEMENT_SHEET_OPTIONS;
  readonly utilitySheetOptions = AGREEMENT_SHEET_OPTIONS.filter((f) => f.key !== 'cheque_type');
  readonly chequeTypeOption = AGREEMENT_SHEET_OPTIONS.find((f) => f.key === 'cheque_type')!;
  readonly sheetInputs = AGREEMENT_SHEET_INPUTS;
  private fb = inject(FormBuilder);
  private api = inject(OwnerAgreementsApiService);
  private customersApi = inject(CustomersApiService);
  private propertiesApi = inject(PropertiesApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(BmToastService);
  private destroyRef = inject(DestroyRef);

  private readonly ownerSearch$ = new Subject<string>();
  private ownerSearchTerm = '';
  private hydratedOwner = signal<Customer | null>(null);
  private hydratedProperties = signal<Property[]>([]);
  private savedSuccessfully = false;

  isEditMode = signal(false);
  agreementId = signal<number | null>(null);
  ownerPrefilled = signal(false);

  owners = signal<Customer[]>([]);
  ownerLookupError = signal<string | null>(null);
  allOwnerProperties = signal<Property[]>([]);
  loadingProperties = signal(false);
  selectedPropertyIds = signal<number[]>([]);
  manualPaymentLines = signal<ManualOwnerAgreementPaymentLine[]>([]);
  private nextManualPaymentLineId = 1;
  scheduleDetails = signal<
    Record<
      number,
      {
        category: InstallmentItem['category'];
        particulars?: string;
        due_date?: string;
        amount?: number;
        payment_mode?: PaymentMode;
      }
    >
  >({});
  private formVersion = signal(0);
  private scheduleInputSignature = '';
  scheduleCustomizedNotice = signal(false);

  isLoading = signal(false);
  isSubmitting = signal(false);
  error = signal<string | null>(null);
  serverError = signal<string | null>(null);

  agreementForm = this.fb.group(
    {
      agreement_no: [''],
      file_no: [''],
      owner_customer_id: ['', Validators.required],
      start_date: ['', Validators.required],
      end_date: ['', Validators.required],
      utilities_paid_by: ['' as 'owner' | 'tenant' | ''],
      electricity_water_payer: ['' as 'owner' | 'tenant' | ''],
      sewage_payer: ['' as 'owner' | 'tenant' | ''],
      air_conditioning: ['' as 'included' | 'excluded' | ''],
      furnishing_status: ['' as 'furnished' | 'unfurnished' | ''],
      cheque_type: ['' as 'dated' | 'undated' | ''],
      electricity_account_no: [''],
      premise_id: [''],
      parking_no: [''],
      terms_text: [''],
      purpose: ['' as AgreementPurpose | ''],
      furniture_provided: [''],
      total_amount: [0, [Validators.required, Validators.min(0.01)]],
      payment_count: [1, [Validators.required, Validators.min(1), Validators.max(36)]],
      payment_frequency: ['four_per_year'],
      payment_mode: ['bank_transfer' as PaymentMode, Validators.required],
      notes: [''],
    },
    { validators: dateRangeValidator },
  );

  selectedOwnerId = computed(() => {
    this.formVersion();
    return Number(this.agreementForm.value.owner_customer_id) || 0;
  });

  contractDurationLabel = computed(() => {
    this.formVersion();
    const start = this.agreementForm.value.start_date;
    const end = this.agreementForm.value.end_date;
    if (!start || !end || end < start) return 'Select start & end dates';
    const startDate = new Date(`${start}T00:00:00`);
    const endDate = new Date(`${end}T00:00:00`);
    const days = Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
    const months = Math.round(days / 30.4375);
    return months >= 1 ? `${months} mo (${days} days)` : `${days} days`;
  });

  ownerOptions = computed<ComboboxOption[]>(() => {
    const map = new Map<number, Customer>();
    const hydrated = this.hydratedOwner();
    if (hydrated) map.set(hydrated.id, hydrated);
    for (const owner of this.owners()) {
      map.set(owner.id, owner);
    }
    return Array.from(map.values()).map((owner) => ({
      id: owner.id,
      label: owner.display_name,
      code: owner.customer_code,
      subtitle: owner.phone || owner.email || '',
    }));
  });

  selectedOwnerCode = computed(() => {
    const ownerId = this.selectedOwnerId();
    if (!ownerId) return 'CUSTOMER';
    const hydrated = this.hydratedOwner();
    if (hydrated && hydrated.id === ownerId) return hydrated.customer_code || 'CUSTOMER';
    return this.owners().find((owner) => owner.id === ownerId)?.customer_code || 'CUSTOMER';
  });

  availableProperties = computed(() => {
    const ownerId = this.selectedOwnerId();
    if (!ownerId) return [];
    const map = new Map<number, Property>();
    for (const p of this.allOwnerProperties()) {
      if (Number(p.owner_customer_id) === ownerId) {
        map.set(p.id, p);
      }
    }
    for (const p of this.hydratedProperties()) {
      if (Number(p.owner_customer_id) === ownerId || this.selectedPropertyIds().includes(p.id)) {
        map.set(p.id, p);
      }
    }
    return Array.from(map.values());
  });

  hasCustomScheduleEdits = computed(() =>
    Object.values(this.scheduleDetails()).some(
      (detail) => detail.due_date !== undefined || detail.amount !== undefined,
    ),
  );

  installmentPreview = computed<OwnerAgreementScheduleLine[]>(() => {
    this.formVersion();
    const total = Number(this.agreementForm.value.total_amount) || 0;
    const count = Number(this.agreementForm.value.payment_count) || 1;
    const startDateStr = this.agreementForm.value.start_date || uaeDateInput();
    const endDateStr = this.agreementForm.value.end_date || startDateStr;
    const frequency = this.agreementForm.value.payment_frequency || 'four_per_year';

    if (total <= 0 || count <= 0) return [];

    const manualLines = this.manualPaymentLines();
    const manualRentCount = manualLines.filter((line) => line.category === 'rent').length;
    const scheduledCount = Math.max(0, count - manualRentCount);
    const generated =
      scheduledCount > 0
        ? generateInstallmentSchedule({
            totalAmount: total,
            startDate: startDateStr,
            endDate: endDateStr,
            paymentCount: scheduledCount,
            paymentFrequency: frequency,
            paymentMode: this.agreementForm.value.payment_mode || 'bank_transfer',
          })
        : [];
    const details = this.scheduleDetails();
    const schedule = generated.map((line, idx) => {
      const override = details[line.installment_no];
      const defaultParticulars = `Installment ${idx + 1} of ${scheduledCount}`;
      return {
        installment_number: line.installment_no,
        due_date: override?.due_date || line.due_date,
        amount: override?.amount ?? line.amount,
        payment_mode: override?.payment_mode || line.payment_mode,
        category: 'rent' as const,
        particulars: override?.particulars !== undefined ? override.particulars : defaultParticulars,
        status: 'pending',
      };
    });
    const manualSchedule = manualLines.map((line, index) => {
      const installmentNumber = scheduledCount + index + 1;
      return {
        installment_number: installmentNumber,
        due_date: line.due_date || startDateStr,
        amount: line.amount,
        payment_mode: line.payment_mode,
        category: line.category,
        particulars: line.particulars,
        status: 'pending' as const,
        manualLineId: line.id,
      };
    });

    return [...schedule, ...manualSchedule];
  });

  legacyPaymentFrequency(): string | null {
    const frequency = this.agreementForm.get('payment_frequency')?.value;
    return frequency && !['every_two_months', 'three_per_year', 'four_per_year'].includes(frequency)
      ? frequency
      : null;
  }

  formatFrequency(frequency?: string | null): string {
    return formatPaymentFrequency(frequency);
  }

  scheduleTotal = computed(() =>
    this.installmentPreview()
      .filter((item) => item.category === 'rent')
      .reduce((total, item) => total + Number(item.amount || 0), 0),
  );

  scheduleMatchesTotal = computed(
    () =>
      Math.round(this.scheduleTotal() * 100) ===
      Math.round(Number(this.agreementForm.value.total_amount || 0) * 100),
  );

  hasUnsavedChanges(): boolean {
    return this.agreementForm.dirty && !this.savedSuccessfully;
  }

  hasDateRangeError(): boolean {
    return !!(
      this.agreementForm.hasError('dateRangeInvalid') &&
      (this.agreementForm.get('end_date')?.dirty ||
        this.agreementForm.get('end_date')?.touched ||
        this.agreementForm.get('start_date')?.touched)
    );
  }

  lineDirection(category: InstallmentItem['category']): 'inward' | 'outward' {
    return resolveAgreementPaymentDirection('owner', category);
  }

  scheduleReference(item: InstallmentItem): string {
    const direction = resolveAgreementPaymentDirection('owner', item.category).toUpperCase();
    return `${this.selectedOwnerCode()}/${this.agreementForm.value.agreement_no || 'AGREEMENT_PENDING'}/${direction}/${item.category.toUpperCase()}/${item.particulars || '[particulars required]'}`;
  }

  updateScheduleParticulars(number: number, event: Event): void {
    const particulars = (event.target as HTMLInputElement).value;
    this.scheduleDetails.update((details) => ({
      ...details,
      [number]: { ...details[number], category: details[number]?.category || 'rent', particulars },
    }));
    this.agreementForm.markAsDirty();
  }

  updateScheduleDate(number: number, event: Event): void {
    const dueDate = (event.target as HTMLInputElement).value;
    this.scheduleDetails.update((details) => ({
      ...details,
      [number]: {
        ...details[number],
        due_date: dueDate,
        category: details[number]?.category || 'rent',
      },
    }));
    this.agreementForm.markAsDirty();
  }

  updateScheduleAmount(number: number, event: Event): void {
    const amount = Number((event.target as HTMLInputElement).value);
    this.scheduleDetails.update((details) => ({
      ...details,
      [number]: {
        ...details[number],
        amount: Number.isFinite(amount) ? amount : 0,
        category: details[number]?.category || 'rent',
      },
    }));
    this.agreementForm.markAsDirty();
  }

  updateSchedulePaymentMode(number: number, event: Event): void {
    const payment_mode = (event.target as HTMLSelectElement).value as PaymentMode;
    this.scheduleDetails.update((details) => ({ ...details, [number]: { ...details[number], payment_mode } }));
    this.agreementForm.markAsDirty();
  }

  distributeRemainder(): void {
    const target = Number(this.agreementForm.value.total_amount) || 0;
    const rentItems = this.installmentPreview().filter((item) => item.category === 'rent');
    if (target <= 0 || rentItems.length === 0) return;

    const diffCents = Math.round((target - this.scheduleTotal()) * 100);
    if (diffCents === 0) return;

    const lastRent = rentItems[rentItems.length - 1];
    const proposedLastCents = Math.round(Number(lastRent.amount || 0) * 100) + diffCents;

    if (proposedLastCents > 0) {
      const nextAmount = Number((proposedLastCents / 100).toFixed(2));
      if (lastRent.manualLineId) {
        this.updateManualPaymentLine(lastRent.manualLineId, { amount: nextAmount });
      } else {
        this.scheduleDetails.update((details) => ({
          ...details,
          [lastRent.installment_number]: {
            ...details[lastRent.installment_number],
            category: 'rent',
            amount: nextAmount,
          },
        }));
      }
    } else {
      // Split evenly across all rent installments
      const totalCents = Math.round(target * 100);
      const baseCents = Math.floor(totalCents / rentItems.length);
      const remCents = totalCents - baseCents * rentItems.length;
      rentItems.forEach((item, idx) => {
        const amt = Number(((baseCents + (idx === rentItems.length - 1 ? remCents : 0)) / 100).toFixed(2));
        if (item.manualLineId) {
          this.updateManualPaymentLine(item.manualLineId, { amount: amt });
        } else {
          this.scheduleDetails.update((details) => ({
            ...details,
            [item.installment_number]: {
              ...details[item.installment_number],
              category: 'rent',
              amount: amt,
            },
          }));
        }
      });
    }
    this.agreementForm.markAsDirty();
  }

  recalculateSchedule(): void {
    this.resetScheduleOverrides();
    this.scheduleCustomizedNotice.set(false);
  }

  private defaultParticularsForCategory(
    category: AgreementInstallmentCategory,
    nextNum: number,
  ): string {
    switch (category) {
      case 'rent':
        return `Rent Payment ${nextNum}`;
      case 'security':
        return 'Security Deposit Line';
      case 'commission':
        return 'Commission Line';
      case 'office_charges':
        return 'Office Charges Line';
      case 'sewage_charges':
        return 'Sewage charges';
    }
  }

  private isDefaultManualParticulars(particulars: string): boolean {
    const trimmed = particulars.trim();
    return (
      !trimmed ||
      /^Rent Payment \d+$/.test(trimmed) ||
      trimmed === 'Security Deposit Line' ||
      trimmed === 'Commission Line' ||
      trimmed === 'Office Charges Line' ||
      trimmed === 'Sewage charges'
    );
  }

  addPaymentLine(): void {
    const count = Number(this.agreementForm.value.payment_count) || 0;
    const category: AgreementInstallmentCategory = count >= 36 ? 'security' : 'rent';
    const nextNum = this.installmentPreview().length + 1;
    this.manualPaymentLines.update((lines) => [
      ...lines,
      {
        id: this.nextManualPaymentLineId++,
        category,
        particulars: this.defaultParticularsForCategory(category, nextNum),
        due_date: this.agreementForm.value.start_date || uaeDateInput(),
        amount: 0.01,
        payment_mode: (this.agreementForm.value.payment_mode || 'bank_transfer') as PaymentMode,
      },
    ]);
    if (category === 'rent') {
      this.agreementForm.patchValue({ payment_count: count + 1 }, { emitEvent: false });
    }
    this.scheduleInputSignature = this.scheduleSignature();
    this.formVersion.update((version) => version + 1);
    this.agreementForm.markAsDirty();
  }

  updateManualPaymentCategory(id: number, event: Event): void {
    const category = (event.target as HTMLSelectElement).value as AgreementInstallmentCategory;
    const current = this.manualPaymentLines().find((line) => line.id === id);
    if (!current || current.category === category) return;

    const paymentCount = Number(this.agreementForm.value.payment_count) || 0;
    const nextCount =
      paymentCount + Number(category === 'rent') - Number(current.category === 'rent');
    if (nextCount > 36) return;

    const changes: Partial<ManualOwnerAgreementPaymentLine> = { category };
    if (this.isDefaultManualParticulars(current.particulars)) {
      const lineIndex = this.installmentPreview().findIndex((item) => item.manualLineId === id);
      const nextNum = lineIndex >= 0 ? lineIndex + 1 : this.installmentPreview().length;
      changes.particulars = this.defaultParticularsForCategory(category, nextNum);
    }

    this.updateManualPaymentLine(id, changes);
    this.agreementForm.patchValue({ payment_count: nextCount }, { emitEvent: false });
    this.scheduleInputSignature = this.scheduleSignature();
    this.formVersion.update((version) => version + 1);
    this.agreementForm.markAsDirty();
  }

  updateManualPaymentLine(id: number, changes: Partial<ManualOwnerAgreementPaymentLine>): void {
    this.manualPaymentLines.update((lines) =>
      lines.map((line) => (line.id === id ? { ...line, ...changes } : line)),
    );
    this.agreementForm.markAsDirty();
  }

  removeManualPaymentLine(id: number): void {
    const line = this.manualPaymentLines().find((item) => item.id === id);
    if (!line) return;
    this.manualPaymentLines.update((lines) => lines.filter((item) => item.id !== id));
    if (line.category === 'rent') {
      this.agreementForm.patchValue(
        {
          payment_count: Math.max(1, (Number(this.agreementForm.value.payment_count) || 1) - 1),
        },
        { emitEvent: false },
      );
    }
    this.scheduleInputSignature = this.scheduleSignature();
    this.formVersion.update((version) => version + 1);
    this.agreementForm.markAsDirty();
  }

  private resetScheduleOverrides(): void {
    this.scheduleDetails.update((details) =>
      Object.fromEntries(
        Object.entries(details).map(([number, value]) => [
          number,
          { category: value.category, particulars: value.particulars },
        ]),
      ),
    );
  }

  private scheduleSignature(): string {
    const value = this.agreementForm.getRawValue();
    return [
      value.total_amount,
      value.payment_count,
      value.start_date,
      value.end_date,
      value.payment_frequency,
    ].join('|');
  }

  ngOnInit(): void {
    this.scheduleInputSignature = this.scheduleSignature();
    this.agreementForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const manualRentCount = this.manualPaymentLines().filter(
          (line) => line.category === 'rent',
        ).length;
        if ((Number(this.agreementForm.value.payment_count) || 0) < manualRentCount) {
          this.agreementForm.patchValue({ payment_count: manualRentCount }, { emitEvent: false });
        }
        const signature = this.scheduleSignature();
        if (signature !== this.scheduleInputSignature) {
          if (this.hasCustomScheduleEdits()) {
            this.scheduleCustomizedNotice.set(true);
          } else {
            this.resetScheduleOverrides();
          }
        }
        this.scheduleInputSignature = signature;
        this.formVersion.update((version) => version + 1);
      });

    this.ownerSearch$
      .pipe(
        switchMap((term) => {
          this.ownerLookupError.set(null);
          return this.customersApi.getCustomers({ per_page: 50, role: 'owner', search: term }).pipe(
            catchError((err) => {
              this.ownerLookupError.set(err?.message || 'Unable to search owners. Please retry.');
              return of({ data: [] as Customer[] });
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        this.owners.set(res.data);
      });

    this.loadOwners();

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEditMode.set(true);
      this.agreementId.set(Number(id));
      this.loadAgreement();
    } else {
      const ownerId = this.route.snapshot.queryParamMap.get('owner_customer_id');
      if (ownerId && /^\d+$/.test(ownerId)) {
        this.ownerPrefilled.set(true);
        this.agreementForm.patchValue({ owner_customer_id: ownerId }, { emitEvent: false });
        this.formVersion.update((v) => v + 1);
        this.loadPropertiesForOwner(Number(ownerId));
      } else {
        this.loadProperties();
      }
    }
  }

  onOwnerSearch(term: string): void {
    this.ownerSearchTerm = term;
    this.ownerLookupError.set(null);
    this.ownerSearch$.next(term);
  }

  retryOwnerLookup(): void {
    this.ownerLookupError.set(null);
    if (this.ownerSearchTerm) this.ownerSearch$.next(this.ownerSearchTerm);
    else this.loadOwners();
  }

  loadOwners(): void {
    const prefilledOwnerId = Number(this.route.snapshot.queryParamMap.get('owner_customer_id'));
    if (prefilledOwnerId > 0) {
      this.customersApi
        .getCustomer(prefilledOwnerId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.ownerLookupError.set(null);
            this.hydratedOwner.set(res.data);
            this.owners.set([res.data]);
            this.applyPrefilledOwner([res.data]);
          },
          error: (err) => this.ownerLookupError.set(err?.message || 'Unable to load the selected owner.'),
        });
      return;
    }

    this.customersApi
      .getCustomers({ per_page: 100, role: 'owner' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.ownerLookupError.set(null);
          this.owners.set(res.data);
          this.applyPrefilledOwner(res.data);
        },
        error: () => {
          this.customersApi
            .getCustomers({ per_page: 100 })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (res) => {
                this.ownerLookupError.set(null);
                this.owners.set(res.data);
                this.applyPrefilledOwner(res.data);
              },
              error: (err) => this.ownerLookupError.set(err?.message || 'Unable to load owners.'),
            });
        },
      });
  }

  private applyPrefilledOwner(owners: Customer[]): void {
    const ownerId = this.route.snapshot.queryParamMap.get('owner_customer_id');
    if (!this.isEditMode() && ownerId && owners.some((owner) => String(owner.id) === ownerId)) {
      this.ownerPrefilled.set(true);
      this.agreementForm.patchValue({ owner_customer_id: ownerId }, { emitEvent: false });
      this.formVersion.update((v) => v + 1);
    }
  }

  loadProperties(): void {
    this.loadingProperties.set(true);
    this.propertiesApi
      .getProperties({ per_page: 100, status: 'active' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.allOwnerProperties.set(res.data);
          this.loadingProperties.set(false);
          const propertyId = this.route.snapshot.queryParamMap.get('property_id');
          if (!this.isEditMode() && propertyId && /^\d+$/.test(propertyId)) {
            const id = Number(propertyId);
            if (res.data.some((property) => property.id === id)) {
              this.selectedPropertyIds.set([id]);
            }
          }
        },
        error: () => this.loadingProperties.set(false),
      });
  }

  loadPropertiesForOwner(ownerId: number): void {
    if (!ownerId) return;
    this.loadingProperties.set(true);
    this.propertiesApi
      .getProperties({ per_page: 100, owner_customer_id: ownerId })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.allOwnerProperties.set(res.data);
          this.loadingProperties.set(false);
          const propertyId = this.route.snapshot.queryParamMap.get('property_id');
          if (!this.isEditMode() && propertyId && /^\d+$/.test(propertyId)) {
            const id = Number(propertyId);
            if (res.data.some((property) => property.id === id)) {
              this.selectedPropertyIds.set([id]);
            }
          }
        },
        error: () => this.loadingProperties.set(false),
      });
  }

  loadAgreement(): void {
    const id = this.agreementId();
    if (!id) return;

    this.isLoading.set(true);
    this.error.set(null);

    this.api
      .getAgreement(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const agr = res.data;

          // Hydrate assigned owner even if outside first 100 records
          const embeddedOwner =
            agr.owner && 'data' in agr.owner
              ? agr.owner.data
              : agr.owner && 'id' in agr.owner
                ? (agr.owner as Customer)
                : null;
          if (embeddedOwner) {
            this.hydratedOwner.set(embeddedOwner);
          } else if (agr.owner_customer_id) {
            this.customersApi
              .getCustomer(agr.owner_customer_id)
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe({ next: (cRes) => this.hydratedOwner.set(cRes.data) });
          }

          const savedLines = (agr.installments || []).filter((line) => !line.is_extra);
          const rentLines = savedLines.filter((line) => line.category === 'rent');
          this.manualPaymentLines.set(
            savedLines
              .filter((line) => line.category !== 'rent')
              .map((line) => ({
                id: this.nextManualPaymentLineId++,
                category: line.category as InstallmentItem['category'],
                particulars: line.particulars || '',
                due_date: line.due_date,
                amount: Number(line.amount),
                payment_mode: line.payment_mode || agr.payment_mode || 'bank_transfer',
              })),
          );

          const embeddedProps: Property[] = [];
          if (agr.properties) {
            if (Array.isArray(agr.properties)) {
              embeddedProps.push(...agr.properties);
            } else if ('data' in agr.properties && Array.isArray(agr.properties.data)) {
              embeddedProps.push(...agr.properties.data);
            }
          }
          this.hydratedProperties.set(embeddedProps);
          this.selectedPropertyIds.set(embeddedProps.map((p) => p.id));

          this.agreementForm.patchValue(
            {
              agreement_no: agr.agreement_no,
              file_no: agr.file_no || '',
              owner_customer_id: String(agr.owner_customer_id),
              start_date: agr.start_date,
              end_date: agr.end_date,
              utilities_paid_by: agr.utilities_paid_by || '',
              electricity_water_payer: agr.electricity_water_payer || '',
              sewage_payer: agr.sewage_payer || '',
              air_conditioning: agr.air_conditioning || '',
              furnishing_status: agr.furnishing_status || '',
              cheque_type: agr.cheque_type || '',
              electricity_account_no: agr.electricity_account_no || '',
              premise_id: agr.premise_id || '',
              parking_no: agr.parking_no || '',
              terms_text: agr.terms_text || '',
              purpose: agr.purpose || '',
              furniture_provided: agr.furniture_provided || '',
              total_amount: Number(agr.total_amount),
              payment_count: rentLines.length || agr.payment_count || 1,
              payment_frequency: agr.payment_frequency || 'four_per_year',
              payment_mode: agr.payment_mode || 'bank_transfer',
              notes: agr.notes || '',
            },
            { emitEvent: false },
          );
          this.scheduleDetails.set(
            Object.fromEntries(
              rentLines.map((line) => [
                Number(line.installment_no),
                {
                  category: 'rent' as const,
                  particulars: line.particulars,
                  due_date: line.due_date,
                  amount: Number(line.amount),
                  payment_mode: line.payment_mode || agr.payment_mode || 'bank_transfer',
                },
              ]),
            ),
          );
          this.scheduleInputSignature = this.scheduleSignature();
          this.scheduleCustomizedNotice.set(false);
          this.formVersion.update((v) => v + 1);
          this.agreementForm.markAsPristine();
          this.isLoading.set(false);

          if (agr.owner_customer_id) {
            this.loadPropertiesForOwner(agr.owner_customer_id);
          }
        },
        error: (err) => {
          this.error.set(err?.message || 'Unable to load owner agreement details.');
          this.isLoading.set(false);
        },
      });
  }

  onOwnerChange(): void {
    this.selectedPropertyIds.set([]);
    const ownerId = Number(this.agreementForm.value.owner_customer_id);
    if (ownerId) {
      this.loadPropertiesForOwner(ownerId);
    }
  }

  isPropertySelected(id: number): boolean {
    return this.selectedPropertyIds().includes(id);
  }

  toggleProperty(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      if (!this.selectedPropertyIds().includes(id)) {
        this.selectedPropertyIds.update((ids) => [...ids, id]);
      }
    } else {
      this.selectedPropertyIds.update((ids) => ids.filter((pId) => pId !== id));
    }
    this.agreementForm.markAsDirty();
  }

  isFieldInvalid(field: string): boolean {
    const control = this.agreementForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.agreementForm.invalid) {
      this.agreementForm.markAllAsTouched();
      return;
    }

    if (this.selectedPropertyIds().length === 0) {
      this.serverError.set('Please select at least one property asset.');
      return;
    }
    if (this.installmentPreview().some((item) => !item.particulars.trim())) {
      this.serverError.set(
        'Particulars are required for every installment in the schedule preview.',
      );
      return;
    }
    if (this.installmentPreview().some((item) => !item.due_date || Number(item.amount) <= 0)) {
      this.serverError.set('Every payment line needs a due date and an amount above zero.');
      return;
    }
    if (!this.scheduleMatchesTotal()) {
      this.serverError.set(
        'Installment amounts must add up exactly to the total contract amount.',
      );
      return;
    }

    this.isSubmitting.set(true);
    this.serverError.set(null);

    const val = this.agreementForm.value;
    const dto = {
      owner_customer_id: Number(val.owner_customer_id),
      file_no: val.file_no?.trim() || null,
      property_ids: this.selectedPropertyIds(),
      start_date: val.start_date!,
      end_date: val.end_date!,
      utilities_paid_by: val.utilities_paid_by || null,
      electricity_water_payer: val.electricity_water_payer || null,
      sewage_payer: val.sewage_payer || null,
      air_conditioning: val.air_conditioning || null,
      furnishing_status: val.furnishing_status || null,
      cheque_type: val.cheque_type || null,
      electricity_account_no: val.electricity_account_no?.trim() || null,
      premise_id: val.premise_id?.trim() || null,
      parking_no: val.parking_no?.trim() || null,
      terms_text: val.terms_text?.trim() || null,
      purpose: (val.purpose || null) as AgreementPurpose | null,
      furniture_provided: val.furniture_provided?.trim() || null,
      total_amount: Number(val.total_amount),
      payment_count: Number(val.payment_count),
      payment_frequency: val.payment_frequency || 'four_per_year',
      payment_mode: val.payment_mode as PaymentMode,
      installments: this.installmentPreview().map((item) => ({
        installment_no: item.installment_number,
        due_date: item.due_date,
        amount: Number(item.amount.toFixed(2)),
        category: item.category,
        particulars: item.particulars.trim(),
        payment_mode: item.payment_mode || (val.payment_mode as PaymentMode),
      })),
      notes: val.notes || null,
    };

    if (this.isEditMode()) {
      this.api
        .updateAgreement(this.agreementId()!, dto)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.savedSuccessfully = true;
            this.isSubmitting.set(false);
            this.toast.success('Owner agreement updated');
            this.router.navigate(['/app/owner-agreements', this.agreementId()!]);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            if (err.error?.errors) {
              const messages = Object.values(err.error.errors).flat().join(' ');
              this.serverError.set(messages || err.message || 'Validation failed.');
            } else {
              this.serverError.set(err?.message || 'Failed to update owner agreement.');
            }
          },
        });
    } else {
      this.api
        .createAgreement(dto)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.savedSuccessfully = true;
            this.isSubmitting.set(false);
            this.toast.success('Owner agreement created');
            const target = res?.data?.id
              ? ['/app/owner-agreements', res.data.id]
              : ['/app/owner-agreements'];
            this.router.navigate(target);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            if (err.error?.errors) {
              const messages = Object.values(err.error.errors).flat().join(' ');
              this.serverError.set(messages || err.message || 'Validation failed.');
            } else {
              this.serverError.set(err?.message || 'Failed to create owner agreement.');
            }
          },
        });
    }
  }
}
