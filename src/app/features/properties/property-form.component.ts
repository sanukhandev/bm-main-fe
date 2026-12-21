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
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import {
  BmComboboxComponent,
  ComboboxOption,
} from '../../shared/components/bm-combobox/bm-combobox.component';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { PropertiesApiService } from '../../core/api/properties-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import {
  CreatePropertyDto,
  PropertyRoom,
  PropertyType,
  PROPERTY_UNIT_TYPE_OPTIONS,
  PropertyUnitType,
  UNIT_NUMBER_TYPE_OPTIONS,
  UnitNumberType,
  PropertyUsage,
} from '../../shared/models/property.models';
import { Customer } from '../../shared/models/customer.models';
import { UAE_EMIRATES } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-property-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmComboboxComponent,
  ],
  template: `
    <div
      class="max-w-[1400px] w-full mx-auto space-y-4 font-sans text-slate-900 pb-12 px-4 sm:px-6"
    >
      <!-- Page Header -->
      <bm-page-header
        [title]="isEditMode() ? 'Edit Property' : 'Add Property Asset'"
        [subtitle]="
          isEditMode()
            ? 'Update property specifications and owner assignment'
            : 'Register a new property in the current branch'
        "
      >
        <a routerLink="/app/properties" class="bm-btn bm-btn-secondary text-xs">
          Cancel
        </a>
      </bm-page-header>

      @if (isLoading()) {
        <bm-loading-state type="form"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="loadProperty()"></bm-error-state>
      } @else {
        <form [formGroup]="propertyForm" (ngSubmit)="onSubmit()" class="space-y-4">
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

          <!-- GRID ROW 1: OWNER & IDENTITY + CLASSIFICATION & AREA -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
            <!-- SECTION 01: Owner & Asset Identity -->
            <div class="lg:col-span-6 bm-card p-5 space-y-3">
              <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
                <div
                  class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                >
                  01
                </div>
                <h2 class="text-sm font-extrabold text-slate-900">Owner & Asset Identity</h2>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <!-- Property Owner -->
                <div class="sm:col-span-2">
                  <label
                    for="property-owner"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Property Owner <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <bm-combobox
                    inputId="property-owner"
                    ariaLabel="Property Owner"
                    formControlName="owner_customer_id"
                    [options]="ownerOptions()"
                    [locked]="ownerPrefilled()"
                    placeholder="Search or select property owner..."
                    searchPlaceholder="Search owner by name, code, phone..."
                    [invalid]="isFieldInvalid('owner_customer_id')"
                    (searchChange)="loadOwners($event)"
                  ></bm-combobox>
                  @if (isFieldInvalid('owner_customer_id')) {
                    <span
                      id="owner_customer_id-error"
                      class="text-[11px] font-semibold text-rose-600 mt-1 block"
                    >
                      Property owner selection is required.
                    </span>
                  }
                </div>

                <!-- Property Code -->
                <div>
                  <label
                    for="property-code"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1 flex items-center justify-between"
                  >
                    <span>Property Code</span>
                    <span class="text-[10px] text-slate-500 font-normal normal-case">Auto</span>
                  </label>
                  <input
                    id="property-code"
                    type="text"
                    formControlName="property_code"
                    placeholder="Auto-generated on save"
                    readonly
                    class="bm-input bg-slate-50 text-slate-600 font-semibold tabular-nums cursor-not-allowed select-none"
                  />
                </div>

                <!-- Building / Complex Name -->
                <div>
                  <label
                    for="property-building-name"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Building / Complex Name <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <input
                    id="property-building-name"
                    type="text"
                    formControlName="building_name"
                    placeholder="Building A / Al Madeena Tower"
                    [attr.aria-invalid]="isFieldInvalid('building_name')"
                    aria-describedby="building_name-error"
                    [class.border-rose-400]="isFieldInvalid('building_name')"
                    class="bm-input"
                  />
                  @if (isFieldInvalid('building_name')) {
                    <span
                      id="building_name-error"
                      class="text-[11px] font-semibold text-rose-600 mt-1 block"
                    >
                      Building name is required.
                    </span>
                  }
                </div>

                <!-- Unit Number -->
                <div class="sm:col-span-2">
                  <label
                    for="property-unit-number"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Unit No <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_13rem] gap-2">
                    <input
                      id="property-unit-number"
                      type="text"
                      formControlName="unit_number"
                      placeholder="e.g. 101 or Villa 12"
                      [attr.aria-invalid]="isFieldInvalid('unit_number')"
                      aria-describedby="unit_number-error"
                      [class.border-rose-400]="isFieldInvalid('unit_number')"
                      class="bm-input"
                    />
                    <select
                      id="property-unit-number-type"
                      formControlName="unit_number_type"
                      aria-label="Unit number type"
                      class="bm-input"
                    >
                      @for (option of unitNumberTypeOptions; track option.value) {
                        <option [value]="option.value">{{ option.label }}</option>
                      }
                    </select>
                  </div>
                  @if (isFieldInvalid('unit_number')) {
                    <span
                      id="unit_number-error"
                      class="text-[11px] font-semibold text-rose-600 mt-1 block"
                    >
                      Unit number is required.
                    </span>
                  }
                </div>
              </div>
            </div>

            <!-- SECTION 02: Classification & Specifications -->
            <div class="lg:col-span-6 bm-card p-5 space-y-3">
              <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
                <div
                  class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                >
                  02
                </div>
                <h2 class="text-sm font-extrabold text-slate-900">Classification & Specifications</h2>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <!-- Property Type -->
                <div>
                  <label
                    for="property-type"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Property Type <span class="text-rose-600 ml-0.5">*</span>
                  </label>
                  <select id="property-type" formControlName="property_type" class="bm-input">
                    <option value="apartment">Apartment</option>
                    <option value="building">Building</option>
                    <option value="flats">Flats</option>
                    <option value="villa">Villa</option>
                    <option value="shop">Shop</option>
                    <option value="store">Store</option>
                    <option value="office">Office</option>
                    <option value="bedspace">Bedspace</option>
                    <option value="labor_camp">Labor Camp</option>
                    <option value="warehouse">Warehouse</option>
                    <option value="workshop">Workshop</option>
                    <option value="land">Land</option>
                    <option value="garage">Garage</option>
                  </select>
                </div>

                <!-- Usage -->
                <div>
                  <label
                    for="property-usage"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Usage
                  </label>
                  <select id="property-usage" formControlName="usage" class="bm-input">
                    <option value="">Select usage</option>
                    <option value="residential">Residential</option>
                    <option value="commercial">Commercial</option>
                    <option value="residential_commercial">Residential/Commercial</option>
                    <option value="others">Others</option>
                  </select>
                </div>

                <!-- Plot Number -->
                <div class="sm:col-span-2">
                  <label
                    for="property-plot-number"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Plot Number
                  </label>
                  <input
                    id="property-plot-number"
                    type="text"
                    formControlName="plot_number"
                    placeholder="e.g. 42"
                    class="bm-input"
                  />
                </div>

                <!-- Gross Area -->
                <div>
                  <label
                    for="property-area"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Gross Area
                  </label>
                  <input
                    id="property-area"
                    type="number"
                    min="0"
                    step="0.01"
                    formControlName="area"
                    placeholder="e.g. 1250"
                    [attr.aria-invalid]="isFieldInvalid('area')"
                    aria-describedby="property-area-error"
                    [class.border-rose-400]="isFieldInvalid('area')"
                    class="bm-input tabular-nums"
                  />
                  @if (isFieldInvalid('area')) {
                    <span
                      id="property-area-error"
                      class="text-[11px] font-semibold text-rose-600 mt-1 block"
                    >
                      Area must be 0 or greater.
                    </span>
                  }
                </div>

                <!-- Area Unit -->
                <div>
                  <label
                    for="property-area-unit"
                    class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                  >
                    Area Unit
                  </label>
                  <select id="property-area-unit" formControlName="area_unit" class="bm-input">
                    <option value="">Not specified</option>
                    <option value="sqft">SQFT</option>
                    <option value="sqm">SQM</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <!-- SECTION 03: Units -->
          <div class="bm-card p-5 space-y-3">
            <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <div
                  class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
                >
                  03
                </div>
                <div>
                  <h2 class="text-sm font-extrabold text-slate-900">Units</h2>
                  <p class="text-[11px] text-slate-600">
                    Add at least one unit, then enter its number and Premise ID / Account No.
                  </p>
                </div>
              </div>
              <span
                class="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums"
              >
                {{ roomRows().length }}
              </span>
            </div>

            <div class="flex flex-wrap items-end gap-3 text-xs">
              <div class="w-full max-w-[180px]">
                <label
                  for="property-unit-count"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Number of Units
                </label>
                <input
                  id="property-unit-count"
                  type="number"
                  [attr.min]="isEditMode() ? 0 : 1"
                  max="500"
                  formControlName="room_count"
                  (change)="syncRoomCount()"
                  class="bm-input tabular-nums"
                />
              </div>
              <button
                type="button"
                (click)="addRoom()"
                class="bm-btn bm-btn-secondary text-xs border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 shrink-0"
              >
                + Add Unit
              </button>
            </div>
            @if (isFieldInvalid('room_count')) {
              <p class="text-[11px] font-semibold text-rose-600" role="alert">
                Add at least one unit to create this property.
              </p>
            }

            @if (roomRows().length > 0) {
              <div formArrayName="rooms" class="space-y-2.5 pt-1">
                @for (unit of roomRows().controls; track unit; let i = $index) {
                  <div
                    [formGroupName]="i"
                    class="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3.5 hover:border-emerald-300/70 transition space-y-2.5"
                  >
                    <div
                      class="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70"
                    >
                      <span
                        class="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-bold tabular-nums"
                      >
                        Unit #{{ i + 1 }}
                      </span>
                      <button
                        type="button"
                        (click)="removeRoom(i)"
                        title="Remove unit"
                        [attr.aria-label]="'Remove unit ' + (i + 1)"
                        class="min-h-8 px-2.5 text-rose-700 bg-rose-50 hover:bg-rose-100 hover:text-rose-800 border border-rose-200/60 rounded-lg inline-flex items-center gap-1 text-xs font-semibold transition cursor-pointer"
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
                        <span>Remove</span>
                      </button>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-start">
                      <div>
                        <label
                          [for]="'unit-type-' + i"
                          class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                        >
                          Unit Type
                        </label>
                        <select
                          [id]="'unit-type-' + i"
                          formControlName="unit_type"
                          [attr.aria-label]="'Unit ' + (i + 1) + ' type'"
                          class="bm-input bg-white"
                        >
                          @for (option of unitTypeOptions; track option.value) {
                            <option [value]="option.value">{{ option.label }}</option>
                          }
                        </select>
                      </div>

                      <div>
                        <label
                          [for]="'unit-number-' + i"
                          class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                        >
                          Unit No. <span class="text-rose-600 ml-0.5">*</span>
                        </label>
                        <input
                          [id]="'unit-number-' + i"
                          type="text"
                          formControlName="room_number"
                          [attr.aria-label]="'Unit ' + (i + 1) + ' number'"
                          [attr.aria-invalid]="isRoomFieldInvalid(i, 'room_number')"
                          [class.border-rose-400]="isRoomFieldInvalid(i, 'room_number')"
                          class="bm-input bg-white"
                        />
                        @if (isRoomFieldInvalid(i, 'room_number')) {
                          <span class="text-[11px] font-semibold text-rose-600 mt-1 block">
                            Unit number is required.
                          </span>
                        }
                      </div>

                      <div class="sm:col-span-2">
                        <label
                          [for]="'unit-details-' + i"
                          class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                        >
                          Premise ID / Account No
                        </label>
                        <input
                          [id]="'unit-details-' + i"
                          type="text"
                          formControlName="details"
                          [attr.aria-label]="'Unit ' + (i + 1) + ' premise ID or account number'"
                          placeholder="Enter the premise ID or account number"
                          class="bm-input bg-white"
                        />
                      </div>
                    </div>
                  </div>
                }
              </div>
            }
          </div>

          <!-- SECTION 04: Location & Address -->
          <div class="bm-card p-5 space-y-3">
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div
                class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
              >
                04
              </div>
              <h2 class="text-sm font-extrabold text-slate-900">Location & Address</h2>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <!-- Address Line 1 -->
              <div>
                <label
                  for="property-address-1"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Address Line 1
                </label>
                <input
                  id="property-address-1"
                  type="text"
                  formControlName="address_line_1"
                  placeholder="Street address or physical location"
                  class="bm-input"
                />
              </div>

              <!-- Address Line 2 -->
              <div>
                <label
                  for="property-address-2"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Address Line 2
                </label>
                <input
                  id="property-address-2"
                  type="text"
                  formControlName="address_line_2"
                  placeholder="Area, community, or PO Box (optional)"
                  class="bm-input"
                />
              </div>

              <!-- Landmark -->
              <div>
                <label
                  for="property-landmark"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Landmark
                </label>
                <input
                  id="property-landmark"
                  type="text"
                  formControlName="landmark"
                  placeholder="e.g. Near Central Park"
                  class="bm-input"
                />
              </div>

              <!-- City -->
              <div>
                <label
                  for="property-city"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  City
                </label>
                <input
                  id="property-city"
                  type="text"
                  formControlName="city"
                  placeholder="Dubai"
                  class="bm-input"
                />
              </div>

              <!-- Emirate / State -->
              <div>
                <label
                  for="property-emirate"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
                >
                  Emirate
                </label>
                <select id="property-emirate" formControlName="state_or_emirate" class="bm-input">
                  <option value="">Select emirate</option>
                  @for (emirate of emirates; track emirate) {
                    <option [value]="emirate">{{ emirate }}</option>
                  }
                </select>
              </div>

              <!-- Country -->
              <div>
                <label
                  for="property-country"
                  class="block text-[11px] font-bold uppercase text-slate-600 mb-1 flex items-center justify-between"
                >
                  <span>Country</span>
                  <span class="text-[10px] text-slate-500 font-normal normal-case">Fixed (UAE)</span>
                </label>
                <input
                  id="property-country"
                  type="text"
                  formControlName="country_code"
                  placeholder="AE"
                  readonly
                  class="bm-input bg-slate-50 text-slate-600 font-semibold tabular-nums cursor-not-allowed select-none"
                />
              </div>
            </div>
          </div>

          <!-- SECTION 05: Notes & Specifications -->
          <div class="bm-card p-5 space-y-3">
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <div
                class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0"
              >
                05
              </div>
              <h2 class="text-sm font-extrabold text-slate-900">Notes & Specifications</h2>
            </div>

            <div class="text-xs">
              <label
                for="property-notes"
                class="block text-[11px] font-bold uppercase text-slate-600 mb-1"
              >
                Notes
              </label>
              <textarea
                id="property-notes"
                formControlName="notes"
                rows="3"
                placeholder="Add any internal property specifications, key handover instructions, or notes..."
                class="bm-input resize-y"
              ></textarea>
            </div>
          </div>

          <!-- STICKY ACTION BAR -->
          <div
            class="sticky bottom-3 z-10 bg-white/95 backdrop-blur-md p-3 rounded-2xl border border-slate-200/90 shadow-md flex items-center justify-between mt-6"
          >
            <div class="text-xs text-slate-600 font-medium hidden sm:block">
              <span class="font-semibold">Status:</span>
              {{ isEditMode() ? 'Editing existing property asset' : 'Drafting new property asset' }}
            </div>
            <div class="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <a routerLink="/app/properties" class="bm-btn bm-btn-secondary text-xs"> Cancel </a>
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
                  <span>{{ isEditMode() ? 'Saving Changes...' : 'Creating Property...' }}</span>
                } @else {
                  <span>{{ isEditMode() ? 'Save Changes' : 'Create Property' }}</span>
                }
              </button>
            </div>
          </div>
        </form>
      }
    </div>
  `,
})
export class PropertyFormComponent implements OnInit, HasUnsavedChanges {
  readonly emirates = UAE_EMIRATES;

  private readonly fb = inject(FormBuilder);
  private readonly api = inject(PropertiesApiService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly confirmService = inject(BmConfirmService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  private savedSuccessfully = false;

  isEditMode = signal(false);
  propertyId = signal<number | null>(null);
  ownerPrefilled = signal(false);

  owners = signal<Customer[]>([]);

  ownerOptions = computed<ComboboxOption[]>(() => {
    return this.owners().map((owner) => ({
      id: owner.id,
      label: owner.display_name,
      code: owner.customer_code,
      subtitle: owner.phone || owner.email || '',
    }));
  });

  isLoading = signal(false);
  isSubmitting = signal(false);
  error = signal<string | null>(null);
  serverError = signal<string | null>(null);

  propertyForm = this.fb.group({
    owner_customer_id: ['', Validators.required],
    property_code: [{ value: '', disabled: true }],
    unit_number: ['', Validators.required],
    unit_number_type: ['unit' as UnitNumberType],
    plot_number: [''],
    usage: ['' as PropertyUsage | ''],
    property_type: ['apartment' as PropertyType, Validators.required],
    building_name: ['', Validators.required],
    area: ['', [Validators.min(0)]],
    area_unit: ['sqft' as 'sqft' | 'sqm' | ''],
    landmark: [''],
    address_line_1: [''],
    address_line_2: [''],
    city: ['Dubai'],
    state_or_emirate: ['Dubai'],
    country_code: ['AE'],
    room_count: [0],
    rooms: this.fb.array([]),
    notes: [''],
  });
  readonly unitNumberTypeOptions = UNIT_NUMBER_TYPE_OPTIONS;
  readonly unitTypeOptions = PROPERTY_UNIT_TYPE_OPTIONS;

  hasUnsavedChanges(): boolean {
    return this.propertyForm.dirty && !this.savedSuccessfully;
  }

  ngOnInit(): void {
    this.loadOwners();
    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEditMode.set(true);
      this.propertyId.set(Number(id));
      this.loadProperty();
    } else {
      this.propertyForm.get('room_count')?.addValidators(Validators.min(1));
      this.propertyForm.get('room_count')?.updateValueAndValidity({ emitEvent: false });
      const ownerId = this.route.snapshot.queryParamMap.get('owner_customer_id');
      if (ownerId && /^\d+$/.test(ownerId)) {
        this.ownerPrefilled.set(true);
        this.propertyForm.patchValue({ owner_customer_id: ownerId });
      }
    }
  }

  loadOwners(search = ''): void {
    const prefilledOwnerId = Number(this.route.snapshot.queryParamMap.get('owner_customer_id'));
    if (!search && prefilledOwnerId > 0) {
      this.customersApi
        .getCustomer(prefilledOwnerId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.owners.set([res.data]);
            this.applyPrefilledOwner([res.data]);
          },
        });
      return;
    }

    const currentSelectedId = Number(this.propertyForm.get('owner_customer_id')?.value);
    const currentSelected = this.owners().find((o) => o.id === currentSelectedId);

    this.customersApi
      .getCustomers({ per_page: 100, role: 'owner', search: search || undefined })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const merged =
            currentSelected && !res.data.some((o) => o.id === currentSelected.id)
              ? [currentSelected, ...res.data]
              : res.data;
          this.owners.set(merged);
          this.applyPrefilledOwner(merged);
        },
        error: () => {
          this.customersApi
            .getCustomers({ per_page: 100, search: search || undefined })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (res) => {
                const merged =
                  currentSelected && !res.data.some((o) => o.id === currentSelected.id)
                    ? [currentSelected, ...res.data]
                    : res.data;
                this.owners.set(merged);
                this.applyPrefilledOwner(merged);
              },
            });
        },
      });
  }

  private ensureOwnerLoaded(ownerId: number): void {
    if (!ownerId || this.owners().some((o) => o.id === ownerId)) return;
    this.customersApi
      .getCustomer(ownerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res.data && !this.owners().some((o) => o.id === res.data.id)) {
            this.owners.update((list) => [res.data, ...list]);
          }
        },
      });
  }

  private applyPrefilledOwner(owners: Customer[]): void {
    const ownerId = this.route.snapshot.queryParamMap.get('owner_customer_id');
    if (!this.isEditMode() && ownerId && owners.some((owner) => String(owner.id) === ownerId)) {
      this.ownerPrefilled.set(true);
      this.propertyForm.patchValue({ owner_customer_id: ownerId }, { emitEvent: false });
    }
  }

  loadProperty(): void {
    const id = this.propertyId();
    if (!id) return;

    this.isLoading.set(true);
    this.error.set(null);

    this.api
      .getProperty(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const p = res.data;
          this.propertyForm.patchValue({
            owner_customer_id: String(p.owner_customer_id),
            property_code: p.property_code,
            unit_number: p.unit_number,
            unit_number_type: p.unit_number_type || 'unit',
            plot_number: p.plot_number || '',
            usage: p.usage || '',
            property_type: p.property_type,
            building_name: p.building_name || '',
            area: p.area !== null && p.area !== undefined ? String(p.area) : '',
            area_unit: p.area_unit || '',
            landmark: p.landmark || '',
            address_line_1: p.address_line_1 || '',
            address_line_2: p.address_line_2 || '',
            city: p.city || 'Dubai',
            state_or_emirate: p.state_or_emirate || 'Dubai',
            country_code: p.country_code || 'AE',
            notes: p.notes || '',
          });
          this.setRooms(p.rooms || []);
          this.ensureOwnerLoaded(p.owner_customer_id);
          this.propertyForm.markAsPristine();
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err.message || 'Unable to load property specifications.');
          this.isLoading.set(false);
        },
      });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.propertyForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  isRoomFieldInvalid(index: number, field: string): boolean {
    const control = this.roomRows().at(index)?.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.propertyForm.invalid) {
      this.propertyForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.serverError.set(null);

    const val = this.propertyForm.value;
    const areaVal =
      val.area !== '' && val.area !== null && val.area !== undefined ? Number(val.area) : null;

    const dto: CreatePropertyDto = {
      owner_customer_id: Number(val.owner_customer_id),
      unit_number: val.unit_number!,
      unit_number_type: val.unit_number_type as UnitNumberType,
      plot_number: val.plot_number || null,
      usage: (val.usage || null) as PropertyUsage | null,
      name: [val.building_name, val.unit_number].filter(Boolean).join(' - '),
      property_type: val.property_type as PropertyType,
      building_name: val.building_name || null,
      area: areaVal !== null && !Number.isNaN(areaVal) ? areaVal : null,
      area_unit: val.area_unit || null,
      landmark: val.landmark || null,
      address_line_1: val.address_line_1 || null,
      address_line_2: val.address_line_2 || null,
      city: val.city || null,
      state_or_emirate: val.state_or_emirate || null,
      country_code: val.country_code || 'AE',
      rooms: ((val.rooms || []) as PropertyRoom[]).map(
        ({ room_number, unit_type, details, utilities }) => ({
          room_number,
          unit_type: unit_type || 'others',
          details: details || null,
          utilities: utilities || null,
        }),
      ),
      notes: val.notes || null,
    };

    if (this.isEditMode()) {
      this.api
        .updateProperty(this.propertyId()!, dto)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.isSubmitting.set(false);
            this.savedSuccessfully = true;
            this.toast.success('Property updated');
            this.router.navigate(['/app/properties']);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            if (err.error?.errors) {
              const messages = Object.values(err.error.errors).flat().join(' ');
              this.serverError.set(messages || err.message || 'Validation failed.');
            } else {
              this.serverError.set(err.message || 'Failed to update property asset.');
            }
          },
        });
    } else {
      this.api
        .createProperty(dto)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.isSubmitting.set(false);
            this.savedSuccessfully = true;
            this.toast.success('Property created');
            this.router.navigate(['/app/properties']);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            if (err.error?.errors) {
              const messages = Object.values(err.error.errors).flat().join(' ');
              this.serverError.set(messages || err.message || 'Validation failed.');
            } else {
              this.serverError.set(err.message || 'Failed to create property asset.');
            }
          },
        });
    }
  }

  roomRows(): FormArray {
    return this.propertyForm.get('rooms') as FormArray;
  }

  addRoom(room: Partial<PropertyRoom> = {}): void {
    this.roomRows().push(
      this.fb.group({
        room_number: [room.room_number || String(this.roomRows().length + 1), Validators.required],
        unit_type: [room.unit_type || ('others' as PropertyUnitType)],
        details: [room.details || ''],
        utilities: [room.utilities || ''],
      }),
    );
    this.propertyForm.patchValue({ room_count: this.roomRows().length }, { emitEvent: false });
  }

  removeRoom(index: number): void {
    this.roomRows().removeAt(index);
    this.propertyForm.patchValue({ room_count: this.roomRows().length }, { emitEvent: false });
    this.propertyForm.markAsDirty();
  }

  async syncRoomCount(): Promise<void> {
    const count = Math.max(
      0,
      Math.min(500, Number(this.propertyForm.get('room_count')?.value) || 0),
    );
    const currentLen = this.roomRows().length;

    if (count < currentLen) {
      const removedControls = this.roomRows().controls.slice(count);
      const hasData = removedControls.some((ctrl) => {
        const unitType = String(ctrl.get('unit_type')?.value || 'others');
        const details = String(ctrl.get('details')?.value || '').trim();
        const utilities = String(ctrl.get('utilities')?.value || '').trim();
        return unitType !== 'others' || details !== '' || utilities !== '';
      });

      if (hasData) {
        const confirmed = await this.confirmService.confirm({
          title: 'Remove units with details?',
          message: `Reducing the unit count from ${currentLen} to ${count} will discard unit details, types, or saved utility data.`,
          confirmLabel: 'Remove Units',
          isDanger: true,
        });
        if (!confirmed) {
          this.propertyForm.patchValue({ room_count: currentLen }, { emitEvent: false });
          return;
        }
      }
    }

    while (this.roomRows().length > count) this.roomRows().removeAt(this.roomRows().length - 1);
    while (this.roomRows().length < count) this.addRoom();
    this.propertyForm.patchValue({ room_count: count }, { emitEvent: false });
    this.propertyForm.markAsDirty();
  }

  private setRooms(rooms: PropertyRoom[]): void {
    this.roomRows().clear();
    rooms.forEach((room) => this.addRoom(room));
    this.propertyForm.patchValue({ room_count: rooms.length }, { emitEvent: false });
  }
}
