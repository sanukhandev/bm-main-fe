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
import { TenantAgreementsApiService } from '../../core/api/tenant-agreements-api.service';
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
  OwnerAgreement,
  PaymentMode,
  resolveAgreementPaymentDirection,
} from '../../shared/models/agreement.models';
import { formatUaeDate, uaeDateInput } from '../../shared/utils/uae-formatters';
import { formatPaymentFrequency, generateInstallmentSchedule } from '../../shared/utils/installment-generator';
import {
  BmComboboxComponent,
  ComboboxOption,
} from '../../shared/components/bm-combobox/bm-combobox.component';

interface ManualTenantAgreementPaymentLine {
  id: number;
  category: InstallmentItem['category'];
  particulars: string;
  due_date: string;
  amount: number;
  payment_mode: PaymentMode;
}

type TenantAgreementScheduleLine = InstallmentItem & { manualLineId?: number };

const ELIGIBLE_SOURCE_OA_STATUSES = new Set(['active', 'approved', 'commenced']);

const dateRangeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const start = control.get('start_date')?.value;
  const end = control.get('end_date')?.value;
  if (start && end && end < start) {
    return { dateRangeInvalid: true };
  }
  return null;
};

@Component({
  selector: 'bm-tenant-agreement-form',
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
        [title]="isEditMode() ? 'Edit Tenant Lease' : 'Create Tenant Lease'"
        [subtitle]="
          isEditMode()
            ? 'Update agreement lease details and commercial schedule'
            : 'Draft a new tenant lease contract for a property asset'
        "
      >
        <a routerLink="/app/tenant-agreements" class="bm-btn bm-btn-secondary text-xs">
          Cancel
        </a>
      </bm-page-header>

      @if (isLoading()) {
        <bm-loading-state type="form"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="loadAgreement()"></bm-error-state>
      } @else {
        <form [formGroup]="agreementForm" (ngSubmit)="onSubmit()" class="space-y-4">
          <!-- Top Server Error Alert -->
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

          <!-- GRID ROW 1: IDENTITY & LEASE PERIOD -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
            <!-- SECTION 1: Agreement Identity, Tenant & Purpose -->
            <div class="lg:col-span-6 bm-card p-5 space-y-3">
              <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
                <div
                  class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                >
                  01
                </div>
                <h2 class="text-sm font-extrabold text-slate-900">Agreement Identity & Tenant</h2>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label
                    for="tenantAgreementNo"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1 flex items-center justify-between"
                  >
                    <span>Agreement #</span>
                    <span class="text-[10px] text-slate-600 font-normal">Auto</span>
                  </label>
                  <input
                    id="tenantAgreementNo"
                    type="text"
                    formControlName="agreement_no"
                    placeholder="Auto-generated on save"
                    readonly
                    class="bm-input bg-slate-50 text-slate-600 font-semibold tabular-nums cursor-not-allowed select-none"
                  />
                </div>

                <div>
                  <label
                    for="tenantFileNo"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    File No.
                  </label>
                  <input
                    id="tenantFileNo"
                    type="text"
                    formControlName="file_no"
                    maxlength="100"
                    placeholder="Optional manual file #"
                    class="bm-input"
                  />
                </div>

                <div class="sm:col-span-2">
                  <label
                    for="tenantCustomerId"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Tenant Customer <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <bm-combobox
                    inputId="tenantCustomerId"
                    ariaLabel="Tenant Customer"
                    formControlName="tenant_customer_id"
                    [options]="tenantOptions()"
                    [locked]="tenantPrefilled()"
                    placeholder="Search or select tenant..."
                    searchPlaceholder="Search tenant by name, customer code, phone..."
                    (searchChange)="onTenantSearch($event)"
                    [invalid]="isFieldInvalid('tenant_customer_id')"
                  ></bm-combobox>
                  @if (isFieldInvalid('tenant_customer_id')) {
                    <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                      Tenant customer selection is required.
                    </span>
                  }
                  @if (tenantLookupError()) {
                    <div role="alert" class="mt-1 flex items-center gap-2 text-[11px] text-rose-700">
                      <span>{{ tenantLookupError() }}</span>
                      <button type="button" (click)="retryTenantLookup()" class="font-bold underline">Retry</button>
                    </div>
                  }
                </div>

                <div class="sm:col-span-2">
                  <label
                    for="tenantPurpose"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1 flex items-center justify-between gap-2"
                  >
                    <span>Purpose of Use</span>
                    @if (purposeInheritedFromOwner()) {
                      <span class="text-[10px] font-semibold normal-case text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                        Inherited from owner agreement
                      </span>
                    }
                  </label>
                  <select
                    id="tenantPurpose"
                    formControlName="purpose"
                    (change)="onPurposeChange()"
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

            <!-- SECTION 2: Lease Period -->
            <div class="lg:col-span-6 bm-card p-5 flex flex-col justify-between space-y-3">
              <div class="space-y-3">
                <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <div
                    class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                  >
                    02
                  </div>
                  <h2 class="text-sm font-extrabold text-slate-900">Lease Term & Period</h2>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label
                      for="tenantStartDate"
                      class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                    >
                      Lease Start Date <span class="text-rose-600 ml-0.5">*</span>
                    </label>
                    <input
                      id="tenantStartDate"
                      type="date"
                      formControlName="start_date"
                      (change)="onDateChange()"
                      class="bm-input"
                    />
                    @if (isFieldInvalid('start_date')) {
                      <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                        Lease start date is required.
                      </span>
                    }
                  </div>

                  <div>
                    <label
                      for="tenantEndDate"
                      class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                    >
                      Lease End Date <span class="text-rose-600 ml-0.5">*</span>
                    </label>
                    <input
                      id="tenantEndDate"
                      type="date"
                      formControlName="end_date"
                      (change)="onDateChange()"
                      class="bm-input"
                    />
                    @if (isFieldInvalid('end_date')) {
                      <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                        Lease end date is required.
                      </span>
                    } @else if (hasDateRangeError()) {
                      <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                        Lease end date must be on or after the start date.
                      </span>
                    }
                  </div>
                </div>
              </div>

              <div
                class="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs"
              >
                <span class="text-slate-600 font-medium">Lease Duration</span>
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

          <!-- SECTION 3: Source Owner Agreement & Leased Assets -->
          <div class="bm-card p-5 space-y-4">
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div
                class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
              >
                03
              </div>
              <div>
                <h2 class="text-sm font-extrabold text-slate-900">
                  Source Owner Agreement & Leased Assets
                </h2>
              </div>
            </div>

            <div>
              <label
                for="sourceOwnerAgreementId"
                class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
              >
                Source Owner Agreement <span class="text-rose-600 ml-0.5">*</span>
              </label>
              <bm-combobox
                inputId="sourceOwnerAgreementId"
                ariaLabel="Source Owner Agreement"
                formControlName="source_owner_agreement_id"
                [options]="sourceOwnerAgreementOptions()"
                placeholder="Search or select source owner agreement..."
                searchPlaceholder="Search agreement by reference number, owner name or dates..."
                (searchChange)="onOwnerAgreementSearch($event)"
                (change)="onSourceOwnerAgreementChange()"
                [invalid]="isFieldInvalid('source_owner_agreement_id')"
              ></bm-combobox>
              @if (isFieldInvalid('source_owner_agreement_id')) {
                <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                  Source owner agreement is required.
                </span>
              }
              @if (ownerAgreementLookupError()) {
                <div role="alert" class="mt-1 flex items-center gap-2 text-[11px] text-rose-700">
                  <span>{{ ownerAgreementLookupError() }}</span>
                  <button type="button" (click)="retryOwnerAgreementLookup()" class="font-bold underline">Retry</button>
                </div>
              }
            </div>

            <!-- Selected Source Owner Agreement Summary Banner -->
            @if (selectedOwnerAgreement()) {
              <div
                class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4"
              >
                <div class="space-y-0.5">
                  <div class="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    Source Owner Contract
                  </div>
                  <div class="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <span>{{ selectedOwnerAgreement()?.agreement_no }}</span>
                    <bm-status-badge
                      [status]="selectedOwnerAgreement()?.status || 'active'"
                    ></bm-status-badge>
                  </div>
                  <div class="text-xs text-slate-600">
                    Owner:
                    <strong class="text-slate-900">{{
                      ownerName(selectedOwnerAgreement())
                    }}</strong>
                    · Contract period: {{ formatDate(selectedOwnerAgreement()?.start_date) }} to
                    {{ formatDate(selectedOwnerAgreement()?.end_date) }}
                  </div>
                </div>
              </div>
            }

            <!-- Property Asset Selection Cards Grid -->
            @if (!selectedSourceOwnerAgreementId()) {
              <div
                class="py-6 text-center text-xs text-slate-600 italic bg-slate-50/60 rounded-xl border border-slate-100"
              >
                Please select a source owner agreement above to view and select available
                properties.
              </div>
            } @else if (loadingProperties()) {
              <div
                class="py-6 text-center text-xs text-slate-600 bg-slate-50/60 rounded-xl border border-slate-100 flex items-center justify-center gap-2"
              >
                <svg
                  class="animate-spin h-4 w-4 text-emerald-600"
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
                <span>Checking available properties for selected dates…</span>
              </div>
            } @else if (availableProperties().length === 0) {
              <div
                class="py-6 text-center text-xs text-amber-800 font-medium bg-amber-50/60 rounded-xl border border-amber-200/60"
              >
                No available property assets found for the selected source owner agreement and lease
                dates.
              </div>
            } @else {
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-3">
                  <span class="block text-xs font-bold text-slate-800">
                    Select Covered Property Asset(s)
                    <span class="text-rose-600 ml-0.5">*</span>
                  </span>
                  <span class="text-xs font-semibold text-slate-600">
                    Selected:
                    <strong class="text-emerald-700 font-bold">{{
                      selectedPropertyIds().length
                    }}</strong>
                    property(ies)
                  </span>
                </div>

                <!-- Quick Filter Search Input -->
                <div class="relative">
                  <input
                    type="search"
                    aria-label="Filter available properties"
                    [value]="propertySearch()"
                    (input)="onPropertySearch($event)"
                    placeholder="Filter properties by code, unit number or building..."
                    class="bm-input pl-9 text-xs"
                  />
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-4 w-4 text-slate-500 absolute left-3 top-3 pointer-events-none"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>

                <!-- Property Cards Grid -->
                <div
                  class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto p-1"
                >
                  @for (prop of filteredAvailableProperties(); track prop.id) {
                    <div
                      class="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-emerald-600 transition-all"
                      [class.border-emerald-600]="isPropertySelected(prop.id)"
                      [class.bg-emerald-50/30]="isPropertySelected(prop.id)"
                    >
                      <label class="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          [checked]="isPropertySelected(prop.id)"
                          (change)="toggleProperty(prop.id, $event)"
                          class="rounded-md text-emerald-700 focus:ring-emerald-600 h-4 w-4 border-slate-300 mt-0.5 shrink-0 cursor-pointer"
                        />
                        <div class="text-xs overflow-hidden flex-1">
                          <div class="flex items-center justify-between gap-1 mb-0.5">
                            <span class="font-extrabold text-slate-900 truncate"
                              >{{ unitNumberTypeLabel(prop.unit_number_type) }} {{ prop.unit_number }}</span
                            >
                            <span
                              class="font-mono text-[11px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded shrink-0"
                              >{{ prop.property_code }}</span
                            >
                          </div>
                          <div class="text-slate-700 font-semibold truncate">{{ prop.name }}</div>
                          <div class="text-slate-600 text-[11px] truncate mt-0.5">
                            {{ prop.building_name || 'Building Asset' }} ·
                            <span class="capitalize">{{ prop.property_type }}</span>
                          </div>
                        </div>
                      </label>
                      @if (isPropertySelected(prop.id) && prop.rooms?.length) {
                        <div class="mt-3 pt-3 border-t border-slate-100 space-y-2">
                          <div class="text-[11px] font-semibold text-slate-600">
                            Available rooms · select one or more
                          </div>
                          <div class="flex flex-wrap gap-2">
                            @for (room of prop.rooms; track room.id) {
                              @if (isRoomAvailable(prop, room.id!)) {
                                <label
                                  class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-700 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    [checked]="isRoomSelected(prop.id, room.id!)"
                                    (change)="toggleRoom(prop.id, room.id!, $event)"
                                    class="rounded text-emerald-700 focus:ring-emerald-600 h-3.5 w-3.5 border-slate-300"
                                  />
                                  Room {{ room.room_number }}
                                </label>
                              }
                            }
                          </div>
                          @if (isPropertySelected(prop.id) && !selectedRoomIds()[prop.id]?.length) {
                            <div class="text-[11px] text-rose-600">
                              Select at least one available room.
                            </div>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>

                @if (isFieldInvalid('selected_property_ids')) {
                  <span class="text-xs font-medium text-rose-600 mt-1.5 block">
                    Please select at least one property asset for this tenancy contract.
                  </span>
                }
              </div>
            }
          </div>

          <!-- SECTION 4: Commercial Terms -->
          <div class="bm-card p-5 space-y-3">
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div
                class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
              >
                04
              </div>
              <h2 class="text-sm font-extrabold text-slate-900">Commercial & Rent Terms</h2>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label
                  for="tenantTotalAmount"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Total Rent Amount <span class="text-rose-600 ml-0.5">*</span>
                </label>
                <input
                  id="tenantTotalAmount"
                  type="number"
                  step="0.01"
                  formControlName="total_amount"
                  placeholder="0.00"
                  class="bm-input font-bold tabular-nums"
                />
                @if (isFieldInvalid('total_amount')) {
                  <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                    Valid rent amount is required.
                  </span>
                }
              </div>

              <div>
                <label
                  for="tenantPaymentCount"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Number of Payments <span class="text-rose-600 ml-0.5">*</span>
                </label>
                <input
                  id="tenantPaymentCount"
                  type="number"
                  min="1"
                  max="36"
                  formControlName="payment_count"
                  class="bm-input tabular-nums"
                />
                @if (isFieldInvalid('payment_count')) {
                  <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                    Number of payments is required (1–36).
                  </span>
                }
              </div>

              <div>
                <label
                  for="tenantPaymentFrequency"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Payment Frequency
                </label>
                <select
                  id="tenantPaymentFrequency"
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
                  for="tenantPaymentMode"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Payment Mode <span class="text-rose-600 ml-0.5">*</span>
                </label>
                <select id="tenantPaymentMode" formControlName="payment_mode" class="bm-input">
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label
                  for="tenant-cheque_type"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  {{ chequeTypeOption.label }}
                </label>
                <select
                  id="tenant-cheque_type"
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

          <!-- SECTION 5: Utilities, Facilities & Furnishing -->
          <div class="bm-card p-5 space-y-4">
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div
                class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
              >
                05
              </div>
              <h2 class="text-sm font-extrabold text-slate-900">Utilities, Facilities & Furnishing</h2>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label
                  for="tenantUtilitiesPaidBy"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Utilities Paid By
                </label>
                <select
                  id="tenantUtilitiesPaidBy"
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
                  <label [for]="'tenant-' + field.key" class="block text-[11px] font-bold uppercase text-slate-600 mb-1">{{ field.label }}</label>
                  <select [id]="'tenant-' + field.key" [formControlName]="field.key" class="bm-input">
                    <option value="">Not specified</option>
                    @for (option of field.options; track option.value) {
                      <option [value]="option.value">{{ option.label }}</option>
                    }
                  </select>
                </div>
              }

              @for (field of sheetInputs; track field.key) {
                <div>
                  <label [for]="'tenant-' + field.key" class="block text-[11px] font-bold uppercase text-slate-600 mb-1">{{ field.label }}</label>
                  <input [id]="'tenant-' + field.key" [formControlName]="field.key" maxlength="100" placeholder="Optional" class="bm-input" />
                </div>
              }

              <div class="sm:col-span-2 lg:col-span-4 pt-1">
                <label
                  for="tenantFurnitureProvided"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Furniture Provided
                </label>
                <textarea
                  id="tenantFurnitureProvided"
                  formControlName="furniture_provided"
                  rows="3"
                  maxlength="5000"
                  placeholder="List furniture, appliances, or fixtures included with the property..."
                  class="bm-input resize-y"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- SECTION 6: Rent Schedule Preview -->
          @defer (on viewport) {
            <div class="bm-card p-5 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100">
                <div class="flex items-center gap-2">
                  <div
                    class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                  >
                    06
                  </div>
                  <h2 class="text-sm font-extrabold text-slate-900">
                    Rent Installment Schedule Preview
                  </h2>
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
                            [for]="'ta-inst-date-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Due Date
                          </label>
                          <input
                            [id]="'ta-inst-date-' + item.installment_number"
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
                            [for]="'ta-inst-category-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Category
                          </label>
                          @if (item.manualLineId) {
                            <select
                              [id]="'ta-inst-category-' + item.installment_number"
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
                              [id]="'ta-inst-category-' + item.installment_number"
                              type="text"
                              value="Rent"
                              readonly
                              class="bm-input bg-slate-100/80 text-slate-700 font-semibold text-xs cursor-default"
                            />
                          }
                        </div>

                        <div>
                          <label
                            [for]="'ta-inst-particulars-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Particulars
                          </label>
                          <input
                            [id]="'ta-inst-particulars-' + item.installment_number"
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
                            [for]="'ta-inst-amount-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Amount (AED)
                          </label>
                          <input
                            [id]="'ta-inst-amount-' + item.installment_number"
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
                            [for]="'ta-inst-mode-' + item.installment_number"
                            class="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                          >
                            Payment Mode
                          </label>
                          <select
                            [id]="'ta-inst-mode-' + item.installment_number"
                            [value]="item.payment_mode || agreementForm.value.payment_mode || 'cheque'"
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
                  Enter total rent amount, dates, and payment count above to preview schedule.
                </div>
              }
            </div>
          } @placeholder {
            <div aria-hidden="true"></div>
          }

          <!-- SECTION 7: Additional Terms & Internal Notes -->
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
                  for="tenant-terms-text"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Additional Terms (Printed on Agreement)
                </label>
                <textarea
                  id="tenant-terms-text"
                  formControlName="terms_text"
                  rows="3"
                  placeholder="Contract clauses or special terms included on the printed sheet..."
                  class="bm-input resize-y"
                ></textarea>
              </div>

              <div>
                <label
                  for="tenantNotes"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Internal Notes & Special Conditions
                </label>
                <textarea
                  id="tenantNotes"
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
                  ? 'Editing tenant agreement lease'
                  : 'Creating new tenant agreement draft'
              }}
            </div>
            <div class="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <a routerLink="/app/tenant-agreements" class="bm-btn bm-btn-secondary text-xs">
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
                  <span>Saving Agreement...</span>
                } @else {
                  <span>{{ isEditMode() ? 'Update Tenant Agreement' : 'Save Tenant Draft' }}</span>
                }
              </button>
            </div>
          </div>
        </form>
      }
    </div>
  `,
})
export class TenantAgreementFormComponent implements OnInit, HasUnsavedChanges {
  formatDate = formatUaeDate;
  readonly unitNumberTypeLabel = unitNumberTypeLabel;
  readonly purposeGroups = AGREEMENT_PURPOSE_GROUPS;
  readonly sheetOptions = AGREEMENT_SHEET_OPTIONS;
  readonly utilitySheetOptions = AGREEMENT_SHEET_OPTIONS.filter((f) => f.key !== 'cheque_type');
  readonly chequeTypeOption = AGREEMENT_SHEET_OPTIONS.find((f) => f.key === 'cheque_type')!;
  readonly sheetInputs = AGREEMENT_SHEET_INPUTS;
  private fb = inject(FormBuilder);
  private api = inject(TenantAgreementsApiService);
  private ownerAgreementsApi = inject(OwnerAgreementsApiService);
  private customersApi = inject(CustomersApiService);
  private propertiesApi = inject(PropertiesApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(BmToastService);
  private destroyRef = inject(DestroyRef);

  private readonly tenantSearch$ = new Subject<string>();
  private readonly ownerAgreementSearch$ = new Subject<string>();
  private tenantSearchTerm = '';
  private ownerAgreementSearchTerm = '';
  private hydratedTenant = signal<Customer | null>(null);
  private hydratedSourceOwnerAgreement = signal<OwnerAgreement | null>(null);
  private hydratedAssignedProperties = signal<Property[]>([]);
  private savedSuccessfully = false;
  private purposeManuallyEdited = false;

  isEditMode = signal(false);
  agreementId = signal<number | null>(null);
  tenantPrefilled = signal(false);

  tenants = signal<Customer[]>([]);
  ownerAgreements = signal<OwnerAgreement[]>([]);
  availableProperties = signal<Property[]>([]);
  loadingProperties = signal(false);
  selectedRoomIds = signal<Record<number, number[]>>({});
  propertySearch = signal('');

  isLoading = signal(false);
  isSubmitting = signal(false);
  error = signal<string | null>(null);
  serverError = signal<string | null>(null);
  manualPaymentLines = signal<ManualTenantAgreementPaymentLine[]>([]);
  tenantLookupError = signal<string | null>(null);
  ownerAgreementLookupError = signal<string | null>(null);
  private nextManualPaymentLineId = 1;
  private availabilityRequest = 0;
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

  agreementForm = this.fb.group(
    {
      agreement_no: [''],
      file_no: [''],
      tenant_customer_id: ['', Validators.required],
      source_owner_agreement_id: ['', Validators.required],
      selected_property_ids: this.fb.nonNullable.control<number[]>([], Validators.required),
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
      payment_mode: ['cheque' as PaymentMode, Validators.required],
      notes: [''],
    },
    { validators: dateRangeValidator },
  );

  selectedTenantId = computed(() => {
    this.formVersion();
    return Number(this.agreementForm.value.tenant_customer_id) || 0;
  });

  selectedSourceOwnerAgreementId = computed(() => {
    this.formVersion();
    return Number(this.agreementForm.value.source_owner_agreement_id) || 0;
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

  purposeInheritedFromOwner = computed(() => {
    this.formVersion();
    if (this.isEditMode() || this.purposeManuallyEdited) return false;
    const ownerPurpose = this.selectedOwnerAgreement()?.purpose;
    return Boolean(ownerPurpose && this.agreementForm.value.purpose === ownerPurpose);
  });

  filteredAvailableProperties = computed(() => {
    const query = this.propertySearch().trim().toLowerCase();
    if (!query) return this.availableProperties();
    return this.availableProperties().filter((property) =>
      [property.property_code, property.name, property.building_name, property.unit_number]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  });

  selectedPropertyIds = computed<number[]>(() => {
    this.formVersion();
    const val = this.agreementForm.get('selected_property_ids')?.value || [];
    return (val as Array<number | string>).map(Number);
  });

  selectedOwnerAgreement = computed<OwnerAgreement | null>(() => {
    const id = this.selectedSourceOwnerAgreementId();
    if (!id) return null;
    const hydrated = this.hydratedSourceOwnerAgreement();
    if (hydrated && hydrated.id === id) return hydrated;
    return this.ownerAgreements().find((oa) => oa.id === id) || null;
  });

  tenantOptions = computed<ComboboxOption[]>(() => {
    const map = new Map<number, Customer>();
    const hydrated = this.hydratedTenant();
    if (hydrated) map.set(hydrated.id, hydrated);
    for (const tenant of this.tenants()) {
      map.set(tenant.id, tenant);
    }
    return Array.from(map.values()).map((tenant) => ({
      id: tenant.id,
      label: tenant.display_name,
      code: tenant.customer_code,
      subtitle: tenant.phone || tenant.email || '',
    }));
  });

  selectedTenantCode = computed(() => {
    const tenantId = this.selectedTenantId();
    if (!tenantId) return 'CUSTOMER';
    const hydrated = this.hydratedTenant();
    if (hydrated && hydrated.id === tenantId) return hydrated.customer_code || 'CUSTOMER';
    return this.tenants().find((t) => t.id === tenantId)?.customer_code || 'CUSTOMER';
  });

  ownerName(oa: OwnerAgreement | null | undefined): string {
    if (!oa || !oa.owner) return 'Owner';
    if ('data' in oa.owner && oa.owner.data) return oa.owner.data.display_name;
    if ('display_name' in oa.owner) return oa.owner.display_name;
    return 'Owner';
  }

  sourceOwnerAgreementOptions = computed<ComboboxOption[]>(() => {
    const map = new Map<number, OwnerAgreement>();
    const hydrated = this.hydratedSourceOwnerAgreement();
    if (hydrated) map.set(hydrated.id, hydrated);
    for (const oa of this.ownerAgreements()) {
      if (ELIGIBLE_SOURCE_OA_STATUSES.has(oa.status)) {
        map.set(oa.id, oa);
      }
    }
    return Array.from(map.values()).map((oa) => ({
      id: oa.id,
      label: `${oa.agreement_no} (${this.ownerName(oa)} · ${this.formatDate(oa.start_date)} – ${this.formatDate(oa.end_date)})`,
      code: oa.agreement_no,
      subtitle: `Contract period ${this.formatDate(oa.start_date)} to ${this.formatDate(oa.end_date)}`,
    }));
  });

  hasCustomScheduleEdits = computed(() =>
    Object.values(this.scheduleDetails()).some(
      (detail) => detail.due_date !== undefined || detail.amount !== undefined,
    ),
  );

  installmentPreview = computed<TenantAgreementScheduleLine[]>(() => {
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
            paymentMode: this.agreementForm.value.payment_mode || 'cheque',
          })
        : [];
    const details = this.scheduleDetails();
    const scheduledLines = generated.map((line, idx) => {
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
    const manualSchedule = manualLines.map((line, index) => ({
      installment_number: scheduledCount + index + 1,
      due_date: line.due_date || startDateStr,
      amount: line.amount,
      payment_mode: line.payment_mode,
      category: line.category,
      particulars: line.particulars,
      status: 'pending',
      manualLineId: line.id,
    }));
    return [...scheduledLines, ...manualSchedule];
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
    return resolveAgreementPaymentDirection('tenant', category);
  }

  scheduleReference(item: InstallmentItem): string {
    const direction = resolveAgreementPaymentDirection('tenant', item.category).toUpperCase();
    return `${this.selectedTenantCode()}/${this.agreementForm.value.agreement_no || 'AGREEMENT_PENDING'}/${direction}/${item.category.toUpperCase()}/${item.particulars || '[particulars required]'}`;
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
        payment_mode: (this.agreementForm.value.payment_mode || 'cheque') as PaymentMode,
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
    const count = Number(this.agreementForm.value.payment_count) || 0;
    const nextCount = count + Number(category === 'rent') - Number(current.category === 'rent');
    if (nextCount > 36) return;

    const changes: Partial<ManualTenantAgreementPaymentLine> = { category };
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

  updateManualPaymentLine(id: number, changes: Partial<ManualTenantAgreementPaymentLine>): void {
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
        { payment_count: Math.max(1, (Number(this.agreementForm.value.payment_count) || 1) - 1) },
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

    this.tenantSearch$
      .pipe(
        switchMap((term) => {
          this.tenantLookupError.set(null);
          return this.customersApi.getCustomers({ per_page: 50, role: 'tenant', search: term }).pipe(
            catchError((err) => {
              this.tenantLookupError.set(err?.message || 'Unable to search tenants. Please retry.');
              return of({ data: [] as Customer[] });
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => this.tenants.set(res.data));

    this.ownerAgreementSearch$
      .pipe(
        switchMap((term) => {
          this.ownerAgreementLookupError.set(null);
          return this.ownerAgreementsApi.getAgreements({ per_page: 50, search: term }).pipe(
            catchError((err) => {
              this.ownerAgreementLookupError.set(err?.message || 'Unable to search owner agreements. Please retry.');
              return of({ data: [] as OwnerAgreement[] });
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => this.ownerAgreements.set(res.data));

    this.loadTenants();
    this.loadOwnerAgreements();

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEditMode.set(true);
      this.agreementId.set(Number(id));
      this.loadAgreement();
    } else {
      const tenantId = this.route.snapshot.queryParamMap.get('tenant_customer_id');
      const sourceOwnerAgreementId = this.route.snapshot.queryParamMap.get(
        'source_owner_agreement_id',
      );
      if (tenantId && /^\d+$/.test(tenantId)) {
        this.tenantPrefilled.set(true);
        this.agreementForm.patchValue({ tenant_customer_id: tenantId }, { emitEvent: false });
      }
      if (sourceOwnerAgreementId && /^\d+$/.test(sourceOwnerAgreementId)) {
        this.agreementForm.patchValue(
          { source_owner_agreement_id: sourceOwnerAgreementId },
          { emitEvent: false },
        );
      }
      this.formVersion.update((v) => v + 1);
      this.loadPrefilledOwnerAgreementProperties();
    }
  }

  onTenantSearch(term: string): void {
    this.tenantSearchTerm = term;
    this.tenantLookupError.set(null);
    this.tenantSearch$.next(term);
  }

  onOwnerAgreementSearch(term: string): void {
    this.ownerAgreementSearchTerm = term;
    this.ownerAgreementLookupError.set(null);
    this.ownerAgreementSearch$.next(term);
  }

  retryTenantLookup(): void {
    this.tenantLookupError.set(null);
    if (this.tenantSearchTerm) this.tenantSearch$.next(this.tenantSearchTerm);
    else this.loadTenants();
  }

  retryOwnerAgreementLookup(): void {
    this.ownerAgreementLookupError.set(null);
    if (this.ownerAgreementSearchTerm) this.ownerAgreementSearch$.next(this.ownerAgreementSearchTerm);
    else this.loadOwnerAgreements();
  }

  private loadPrefilledOwnerAgreementProperties(): void {
    const agreementId = Number(this.route.snapshot.queryParamMap.get('source_owner_agreement_id'));
    if (!agreementId || this.isEditMode()) return;

    this.loadingProperties.set(true);
    this.ownerAgreementsApi
      .getAgreement(agreementId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const oa = res.data;
          this.hydratedSourceOwnerAgreement.set(oa);
          this.inheritPurposeFromOwnerAgreement(oa);
          const properties = this.normalizeOwnerAgreementProperties(oa.properties);
          this.availableProperties.set(properties);
          if (oa.start_date && !this.agreementForm.value.start_date) {
            this.agreementForm.patchValue(
              {
                start_date: oa.start_date,
                end_date: oa.end_date,
              },
              { emitEvent: false },
            );
          }
          const prefilledPropId = Number(this.route.snapshot.queryParamMap.get('property_id'));
          if (prefilledPropId && properties.some((p) => p.id === prefilledPropId)) {
            this.agreementForm
              .get('selected_property_ids')
              ?.setValue([prefilledPropId], { emitEvent: false });
          } else if (properties.length === 1) {
            this.agreementForm
              .get('selected_property_ids')
              ?.setValue([properties[0].id], { emitEvent: false });
          }
          this.formVersion.update((v) => v + 1);
          this.loadAvailableProperties();
        },
        error: () => this.loadingProperties.set(false),
      });
  }

  private normalizeOwnerAgreementProperties(properties: OwnerAgreement['properties']): Property[] {
    if (Array.isArray(properties)) return properties;
    return properties?.data || [];
  }

  loadTenants(): void {
    const prefilledTenantId = Number(this.route.snapshot.queryParamMap.get('tenant_customer_id'));
    if (prefilledTenantId > 0) {
      this.customersApi
        .getCustomer(prefilledTenantId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.tenantLookupError.set(null);
            this.hydratedTenant.set(res.data);
            this.tenants.set([res.data]);
            this.applyPrefilledTenant([res.data]);
          },
          error: (err) => this.tenantLookupError.set(err?.message || 'Unable to load the selected tenant.'),
        });
      return;
    }

    this.customersApi
      .getCustomers({ per_page: 100, role: 'tenant' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.tenantLookupError.set(null);
          this.tenants.set(res.data);
          this.applyPrefilledTenant(res.data);
        },
        error: () => {
          this.customersApi
            .getCustomers({ per_page: 100 })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (res) => {
                this.tenantLookupError.set(null);
                this.tenants.set(res.data);
                this.applyPrefilledTenant(res.data);
              },
              error: (err) => this.tenantLookupError.set(err?.message || 'Unable to load tenants.'),
            });
        },
      });
  }

  private applyPrefilledTenant(tenants: Customer[]): void {
    const tenantId = this.route.snapshot.queryParamMap.get('tenant_customer_id');
    if (
      !this.isEditMode() &&
      tenantId &&
      tenants.some((tenant) => String(tenant.id) === tenantId)
    ) {
      this.tenantPrefilled.set(true);
      this.agreementForm.patchValue({ tenant_customer_id: tenantId }, { emitEvent: false });
      this.formVersion.update((v) => v + 1);
    }
  }

  loadOwnerAgreements(): void {
    this.ownerAgreementsApi
      .getAgreements({ per_page: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.ownerAgreementLookupError.set(null);
          this.ownerAgreements.set(res.data);
          this.inheritPurposeFromOwnerAgreement();
        },
        error: (err) => this.ownerAgreementLookupError.set(err?.message || 'Unable to load owner agreements.'),
      });
  }

  loadAvailableProperties(): void {
    const request = ++this.availabilityRequest;
    const value = this.agreementForm.getRawValue();
    const oaId = Number(value.source_owner_agreement_id);

    if (oaId && (!value.start_date || !value.end_date)) {
      this.loadingProperties.set(true);
      this.ownerAgreementsApi
        .getAgreement(oaId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            if (request !== this.availabilityRequest) return;
            this.inheritPurposeFromOwnerAgreement(res.data);
            const props = this.normalizeOwnerAgreementProperties(res.data.properties);
            this.availableProperties.set(props);
            this.loadingProperties.set(false);
            if (res.data.start_date && !this.agreementForm.value.start_date) {
              this.agreementForm.patchValue({
                start_date: res.data.start_date,
                end_date: res.data.end_date,
              });
            }
          },
          error: () => {
            if (request === this.availabilityRequest) this.loadingProperties.set(false);
          },
        });
      return;
    }

    if (!value.start_date || !value.end_date || value.start_date > value.end_date) {
      this.availableProperties.set([]);
      this.loadingProperties.set(false);
      return;
    }

    this.loadingProperties.set(true);
    this.propertiesApi
      .getAvailableProperties({
        per_page: 100,
        start_date: value.start_date,
        end_date: value.end_date,
        source_owner_agreement_id: value.source_owner_agreement_id || undefined,
        exclude_tenant_agreement_id: this.agreementId() || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (request !== this.availabilityRequest) return;

          // Merge hydrated assigned properties in Edit mode if API excluded them
          const mergedMap = new Map<number, Property>();
          for (const p of res.data) mergedMap.set(p.id, p);
          if (this.isEditMode()) {
            for (const p of this.hydratedAssignedProperties()) {
              if (!mergedMap.has(p.id)) mergedMap.set(p.id, p);
            }
          }
          const merged = Array.from(mergedMap.values());
          this.availableProperties.set(merged);
          this.loadingProperties.set(false);

          // Preserve still-available selected properties & rooms
          const prevSelected = (
            (this.agreementForm.get('selected_property_ids')?.value || []) as Array<number | string>
          ).map(Number);
          const stillAvailableIds = prevSelected.filter((id) => mergedMap.has(id));
          this.agreementForm
            .get('selected_property_ids')
            ?.setValue(stillAvailableIds, { emitEvent: false });

          this.selectedRoomIds.update((currentRooms) => {
            const nextRooms: Record<number, number[]> = {};
            for (const propId of stillAvailableIds) {
              const prop = mergedMap.get(propId);
              const existing = currentRooms[propId] || [];
              if (prop?.available_room_ids) {
                const availSet = new Set(prop.available_room_ids.map(Number));
                nextRooms[propId] = existing.filter((rid) => availSet.has(Number(rid)));
              } else {
                nextRooms[propId] = existing;
              }
            }
            return nextRooms;
          });
          this.formVersion.update((v) => v + 1);
        },
        error: () => {
          if (request === this.availabilityRequest) {
            this.availableProperties.set([]);
            this.loadingProperties.set(false);
          }
        },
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

          // Hydrate assigned tenant even if outside first 100 records
          const embeddedTenant =
            agr.tenant && 'data' in agr.tenant
              ? agr.tenant.data
              : agr.tenant && 'id' in agr.tenant
                ? (agr.tenant as Customer)
                : null;
          if (embeddedTenant) {
            this.hydratedTenant.set(embeddedTenant);
          } else if (agr.tenant_customer_id) {
            this.customersApi
              .getCustomer(agr.tenant_customer_id)
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe({ next: (cRes) => this.hydratedTenant.set(cRes.data) });
          }

          // Hydrate assigned source owner agreement
          const sourceOaId = agr.properties?.[0]?.source_owner_agreement_id;
          if (sourceOaId) {
            this.ownerAgreementsApi
              .getAgreement(sourceOaId)
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe({ next: (oaRes) => this.hydratedSourceOwnerAgreement.set(oaRes.data) });
          }

          // Hydrate assigned properties
          const assignedProps = (agr.properties || [])
            .map((item) => item.property)
            .filter((p): p is Property => !!p);
          this.hydratedAssignedProperties.set(assignedProps);

          const savedLines = (agr.installments || []).filter((line) => !line.is_extra);
          const rentLines = savedLines.filter((line) => line.category === 'rent');
          this.manualPaymentLines.set(
            savedLines
              .filter((line) => line.category !== 'rent')
              .map((line) => ({
                id: this.nextManualPaymentLineId++,
                category: line.category,
                particulars: line.particulars || '',
                due_date: line.due_date,
                amount: Number(line.amount),
                payment_mode: line.payment_mode || agr.payment_mode || 'cheque',
              })),
          );
          this.purposeManuallyEdited = true;
          this.agreementForm.patchValue(
            {
              agreement_no: agr.agreement_no,
              file_no: agr.file_no || '',
              tenant_customer_id: String(agr.tenant_customer_id),
              source_owner_agreement_id: sourceOaId ? String(sourceOaId) : '',
              selected_property_ids: agr.properties?.map((property) => property.property_id) || [],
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
              payment_mode: agr.payment_mode || 'cheque',
              notes: agr.notes || '',
            },
            { emitEvent: false },
          );
          this.selectedRoomIds.set(
            Object.fromEntries(
              (agr.properties || []).map((item) => [item.property_id, item.room_ids || []]),
            ),
          );
          this.scheduleDetails.set(
            Object.fromEntries(
              rentLines.map((line) => [
                Number(line.installment_no),
                {
                  category: line.category,
                  particulars: line.particulars,
                  due_date: line.due_date,
                  amount: Number(line.amount),
                  payment_mode: line.payment_mode || agr.payment_mode || 'cheque',
                },
              ]),
            ),
          );
          this.scheduleInputSignature = this.scheduleSignature();
          this.scheduleCustomizedNotice.set(false);
          this.formVersion.update((v) => v + 1);
          this.agreementForm.markAsPristine();
          this.loadAvailableProperties();
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err?.message || 'Unable to load tenant agreement details.');
          this.isLoading.set(false);
        },
      });
  }

  onDateChange(): void {
    // Preserve still-available selected properties & rooms instead of wiping them blindly
    this.loadAvailableProperties();
  }

  onPurposeChange(): void {
    this.purposeManuallyEdited = true;
    this.formVersion.update((v) => v + 1);
  }

  private inheritPurposeFromOwnerAgreement(oa?: OwnerAgreement | null): void {
    if (this.isEditMode() || this.purposeManuallyEdited) return;
    const ownerPurpose = oa?.purpose ?? this.selectedOwnerAgreement()?.purpose;
    if (ownerPurpose) {
      this.agreementForm.patchValue({ purpose: ownerPurpose }, { emitEvent: false });
    }
  }

  onSourceOwnerAgreementChange(): void {
    const oaId = Number(this.agreementForm.value.source_owner_agreement_id);
    if (oaId) {
      const oa = this.selectedOwnerAgreement();
      if (oa && (!this.agreementForm.value.start_date || !this.agreementForm.value.end_date)) {
        this.agreementForm.patchValue({
          start_date: oa.start_date,
          end_date: oa.end_date,
        });
      }
      this.inheritPurposeFromOwnerAgreement(oa);
    }
    this.agreementForm.get('selected_property_ids')?.setValue([]);
    this.selectedRoomIds.set({});
    this.loadAvailableProperties();
  }

  isPropertySelected(id: number): boolean {
    const selected = (this.agreementForm.get('selected_property_ids')?.value || []) as number[];
    return selected.map(Number).includes(Number(id));
  }

  isRoomAvailable(property: Property, roomId: number): boolean {
    return !property.available_room_ids || property.available_room_ids.includes(Number(roomId));
  }

  isRoomSelected(propertyId: number, roomId: number): boolean {
    return this.selectedRoomIds()[propertyId]?.includes(Number(roomId)) || false;
  }

  toggleRoom(propertyId: number, roomId: number, event: Event): void {
    const ids = this.selectedRoomIds()[propertyId] || [];
    this.selectedRoomIds.update((all) => ({
      ...all,
      [propertyId]: (event.target as HTMLInputElement).checked
        ? [...new Set([...ids, roomId])]
        : ids.filter((id) => id !== roomId),
    }));
    this.agreementForm.markAsDirty();
  }

  toggleProperty(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = (
      (this.agreementForm.get('selected_property_ids')?.value || []) as Array<number | string>
    ).map(Number);
    let updated: number[];
    if (checked) {
      updated = current.includes(id) ? current : [...current, id];
    } else {
      updated = current.filter((pId) => pId !== id);
      this.selectedRoomIds.update((all) => {
        const copy = { ...all };
        delete copy[id];
        return copy;
      });
    }
    this.agreementForm.get('selected_property_ids')?.setValue(updated);
    this.agreementForm.get('selected_property_ids')?.markAsTouched();
    this.agreementForm.get('selected_property_ids')?.markAsDirty();
  }

  onPropertySearch(event: Event): void {
    this.propertySearch.set((event.target as HTMLInputElement).value);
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
      this.serverError.set('Installment amounts must add up exactly to the total rent amount.');
      return;
    }

    this.isSubmitting.set(true);
    this.serverError.set(null);

    const val = this.agreementForm.value;
    const selectedPropertyIds = (val.selected_property_ids as number[]).map(Number);
    const roomSelectionMissing = selectedPropertyIds.some((id) => {
      const property = this.availableProperties().find((item) => item.id === id);
      return !!property?.rooms?.length && !this.selectedRoomIds()[id]?.length;
    });
    if (roomSelectionMissing) {
      this.serverError.set('Select at least one available room for every selected property.');
      this.isSubmitting.set(false);
      return;
    }

    const dto = {
      tenant_customer_id: Number(val.tenant_customer_id),
      file_no: val.file_no?.trim() || null,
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
      properties: selectedPropertyIds.map((propertyId) => ({
        property_id: propertyId,
        source_owner_agreement_id: Number(val.source_owner_agreement_id),
        ...(this.availableProperties().find((property) => property.id === propertyId)?.rooms?.length
          ? { room_ids: this.selectedRoomIds()[propertyId] || [] }
          : {}),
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
            this.toast.success('Tenant agreement updated');
            this.router.navigate(['/app/tenant-agreements', this.agreementId()!]);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.handleSubmitError(err, 'Failed to update tenant agreement.');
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
            this.toast.success('Tenant agreement created');
            const target = res?.data?.id
              ? ['/app/tenant-agreements', res.data.id]
              : ['/app/tenant-agreements'];
            this.router.navigate(target);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.handleSubmitError(err, 'Failed to create tenant agreement.');
          },
        });
    }
  }

  private handleSubmitError(
    err: { error?: { code?: string; errors?: Record<string, unknown> }; message?: string },
    fallback: string,
  ): void {
    if (err.error?.code === 'PROPERTY_NOT_AVAILABLE') {
      this.serverError.set(
        'One or more selected properties are no longer available for this agreement period. Review the property selection and try again.',
      );
      this.loadAvailableProperties();
      return;
    }
    const messages = err.error?.errors ? Object.values(err.error.errors).flat().join(' ') : '';
    this.serverError.set(messages || err.message || fallback);
  }
}
