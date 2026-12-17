import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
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
import { BmModalComponent } from '../../shared/components/bm-modal/bm-modal.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { CustomerPhoneType, CustomerRole, CustomerType } from '../../shared/models/customer.models';
import {
  UAE_EMIRATES,
  formatEmiratesId,
  emiratesIdValidator,
  formatTradeLicense,
  tradeLicenseValidator,
  formatUaePhone,
  uaePhoneValidator,
} from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-customer-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmModalComponent,
  ],
  template: `
    <div class="max-w-[1240px] w-full mx-auto pb-12">
      <!-- Page Header -->
      <bm-page-header [title]="pageTitle()" [subtitle]="pageSubtitle()">
        @if (!isEditMode() && workflowRole()) {
          <input
            #identityDocument
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            capture="environment"
            class="hidden"
            (change)="onIdentityDocumentSelected($event)"
          />
          <button
            type="button"
            class="bm-btn bm-btn-primary text-xs font-semibold"
            [disabled]="isExtractingIdentity()"
            (click)="openIdentityCamera(identityDocument)"
          >
            {{
              isExtractingIdentity()
                ? 'Reading document…'
                : customerType() === 'organization'
                  ? 'Scan Trade Licence'
                  : 'Scan Emirates ID'
            }}
          </button>
          <button
            type="button"
            class="bm-btn bm-btn-secondary text-xs font-semibold"
            [disabled]="isExtractingIdentity()"
            (click)="identityDocument.click()"
          >
            {{ customerType() === 'organization' ? 'Upload Trade Licence' : 'Upload ID' }}
          </button>
        }
        <a
          [routerLink]="cancelRoute()"
          class="bm-btn bm-btn-secondary text-xs font-semibold"
        >
          Cancel
        </a>
      </bm-page-header>

      @if (isLoading()) {
        <bm-loading-state type="form"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="loadCustomer()"></bm-error-state>
      } @else {
        <form [formGroup]="customerForm" (ngSubmit)="onSubmit()" class="space-y-6">
          <!-- Top Server Error Alert -->
          @if (serverError()) {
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
                <div>{{ serverError() }}</div>
              </div>
            </div>
          }

          @if (identityExtractionNotice()) {
            <div
              role="status"
              class="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
            >
              {{ identityExtractionNotice() }} Review the populated fields and submit manually.
            </div>
          }

          <!-- SECTION 1: General Information -->
          <div class="bm-card p-6 lg:p-7">
            <div class="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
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
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>
              <div>
                <h3 class="text-lg font-semibold text-slate-900 tracking-tight">
                  General Information
                </h3>
                <p class="text-xs text-slate-600 font-normal">
                  Basic identity and customer classification
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <!-- Customer Type -->
              <div>
                <label
                  for="customer-type"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Customer Type <span class="text-rose-600 font-bold ml-0.5">*</span>
                </label>
                <select
                  id="customer-type"
                  formControlName="customer_type"
                  class="bm-input h-11 w-full text-sm font-medium"
                >
                  <option value="individual">Individual</option>
                  <option value="organization">Organization</option>
                </select>
              </div>

              <!-- Display Name -->
              <div>
                <label
                  for="customer-display-name"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Display Name <span class="text-rose-600 font-bold ml-0.5">*</span>
                </label>
                <input
                  id="customer-display-name"
                  type="text"
                  formControlName="display_name"
                  [placeholder]="
                    customerType() === 'organization'
                      ? 'e.g. Gulf Trading LLC'
                      : 'e.g. Ahmed Al Mansoori'
                  "
                  [attr.aria-invalid]="isFieldInvalid('display_name')"
                  aria-describedby="display_name-error"
                  [class.border-rose-400]="isFieldInvalid('display_name')"
                  class="bm-input h-11 w-full text-sm font-medium"
                />
                @if (isFieldInvalid('display_name')) {
                  <span
                    id="display_name-error"
                    class="text-xs font-medium text-rose-600 mt-1.5 flex items-center gap-1"
                  >
                    Display name is required.
                  </span>
                }
              </div>

              <!-- Legal Name -->
              <div>
                <label
                  for="customer-legal-name"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Legal Name
                </label>
                <input
                  id="customer-legal-name"
                  type="text"
                  formControlName="legal_name"
                  placeholder="Official registered legal name"
                  class="bm-input h-11 w-full text-sm font-medium"
                />
              </div>

              <!-- Customer Code (Read-Only) -->
              <div>
                <label
                  for="customer-code"
                  class="block text-[13px] font-semibold text-slate-800 mb-2 flex items-center justify-between"
                >
                  <span>Customer Code</span>
                  <span class="text-[11px] text-slate-600 font-normal">System generated</span>
                </label>
                <input
                  id="customer-code"
                  type="text"
                  [value]="isEditMode() ? customerCode() || 'N/A' : ''"
                  [placeholder]="isEditMode() ? '' : 'Generated automatically after saving'"
                  disabled
                  class="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm font-semibold tabular-nums cursor-not-allowed select-none placeholder:text-slate-500 placeholder:font-normal"
                />
              </div>

              <!-- Business Roles (Only shown if workflowRole is null) -->
              @if (!workflowRole()) {
                <div class="md:col-span-2 pt-1">
                  <fieldset>
                    <legend class="block text-[13px] font-semibold text-slate-800 mb-2">
                      Business Roles <span class="text-rose-600 font-bold ml-0.5">*</span>
                    </legend>
                    <div class="flex flex-wrap items-center gap-6 pt-1">
                      <label
                        for="role-owner"
                        class="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer select-none"
                      >
                        <input
                          id="role-owner"
                          type="checkbox"
                          [checked]="hasRole('owner')"
                          (change)="toggleRole('owner', $event)"
                          class="rounded-md text-emerald-700 focus:ring-emerald-600 h-4.5 w-4.5 border-slate-300"
                        />
                        <span>Property Owner</span>
                      </label>

                      <label
                        for="role-tenant"
                        class="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer select-none"
                      >
                        <input
                          id="role-tenant"
                          type="checkbox"
                          [checked]="hasRole('tenant')"
                          (change)="toggleRole('tenant', $event)"
                          class="rounded-md text-emerald-700 focus:ring-emerald-600 h-4.5 w-4.5 border-slate-300"
                        />
                        <span>Leasing Tenant</span>
                      </label>
                      <label
                        for="role-vendor"
                        class="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer select-none"
                      >
                        <input
                          id="role-vendor"
                          type="checkbox"
                          [checked]="hasRole('vendor')"
                          (change)="toggleRole('vendor', $event)"
                          class="rounded-md text-emerald-700 focus:ring-emerald-600 h-4.5 w-4.5 border-slate-300"
                        />
                        <span>Maintenance Vendor</span>
                      </label>
                    </div>
                  </fieldset>
                </div>
              }
            </div>
          </div>

          @if (selectedRoles().includes('owner')) {
            <div class="bm-card p-5">
              <label
                for="toggle-representative"
                class="inline-flex items-center gap-3 text-sm font-semibold text-slate-800 cursor-pointer select-none"
              >
                <input
                  id="toggle-representative"
                  type="checkbox"
                  [checked]="representativeEnabled()"
                  (change)="toggleRepresentative($event)"
                  class="rounded-md text-emerald-700 focus:ring-emerald-600 h-4.5 w-4.5 border-slate-300"
                />
                <span>Add owner representative</span>
              </label>
              <p class="text-xs text-slate-600 mt-1 ml-7">
                Use this when an owner is represented by a son, family member, or authorised
                representative.
              </p>
            </div>
          }

          @if (selectedRoles().includes('owner') && representativeEnabled()) {
            <input
              #representativeIdentityDocument
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              capture="environment"
              class="hidden"
              (change)="onRepresentativeDocumentSelected($event)"
            />
            <!-- OPTIONAL OWNER REPRESENTATIVE -->
            <div class="bm-card p-6 lg:p-7">
              <div class="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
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
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </div>
                <div>
                  <h3 class="text-lg font-semibold text-slate-900 tracking-tight">
                    Owner Representative
                  </h3>
                  <p class="text-xs text-slate-600 font-normal">
                    Optional family member, authorised representative, or property management firm
                  </p>
                </div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                <div>
                  <label for="rep-type" class="block text-[13px] font-semibold text-slate-800 mb-2">
                    Representative Type
                  </label>
                  <select
                    id="rep-type"
                    formControlName="representative_type"
                    class="bm-input h-11 w-full text-sm font-medium"
                  >
                    <option value="individual">Individual</option>
                    <option value="organization">Organization</option>
                  </select>
                </div>
                <div>
                  <label
                    for="rep-name"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    {{ representativeType() === 'organization' ? 'Representative / Firm Name' : 'Representative Name' }}
                  </label>
                  <input
                    id="rep-name"
                    type="text"
                    formControlName="representative_name"
                    [placeholder]="representativeType() === 'organization' ? 'Company name' : 'Full name'"
                    class="bm-input h-11 w-full text-sm font-medium"
                  />
                </div>
                <div>
                  <label
                    for="rep-relationship"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    Relationship
                  </label>
                  <select
                    id="rep-relationship"
                    formControlName="representative_relationship"
                    class="bm-input h-11 w-full text-sm font-medium"
                  >
                    @if (representativeType() === 'organization') {
                      <option value="Property Management Firm">Property Management Firm</option>
                    } @else {
                      <option value="">Select relationship</option>
                      <option value="son">Son</option>
                      <option value="daughter">Daughter</option>
                      <option value="spouse">Spouse</option>
                      <option value="family_member">Family member</option>
                      <option value="authorised_representative">Authorised representative</option>
                      <option value="other">Other</option>
                    }
                  </select>
                </div>
                <div>
                  <label
                    for="rep-phone"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    Representative Phone
                  </label>
                  <input
                    id="rep-phone"
                    type="text"
                    formControlName="representative_phone"
                    placeholder="+971 50 000 0000"
                    (input)="onRepresentativePhoneInput($event)"
                    [attr.aria-invalid]="isFieldInvalid('representative_phone')"
                    aria-describedby="rep-phone-error"
                    [class.border-rose-400]="isFieldInvalid('representative_phone')"
                    class="bm-input h-11 w-full text-sm font-medium tabular-nums"
                  />
                  @if (isFieldInvalid('representative_phone')) {
                    <span
                      id="rep-phone-error"
                      class="text-xs font-medium text-rose-600 mt-1.5 flex items-center gap-1"
                    >
                      Please enter a valid UAE phone number (e.g. +971 50 123 4567).
                    </span>
                  }
                </div>
                <div>
                  <label
                    for="rep-email"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    Representative Email
                  </label>
                  <input
                    id="rep-email"
                    type="email"
                    formControlName="representative_email"
                    placeholder="name@example.com"
                    [attr.aria-invalid]="isFieldInvalid('representative_email')"
                    aria-describedby="rep-email-error"
                    [class.border-rose-400]="isFieldInvalid('representative_email')"
                    class="bm-input h-11 w-full text-sm font-medium"
                  />
                  @if (isFieldInvalid('representative_email')) {
                    <span
                      id="rep-email-error"
                      class="text-xs font-medium text-rose-600 mt-1.5 flex items-center gap-1"
                    >
                      Enter a valid email address.
                    </span>
                  }
                </div>
                <div>
                  <label
                    for="rep-identity"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    {{
                      representativeType() === 'organization'
                        ? 'Representative Trade Licence Number'
                        : 'Representative Emirates ID'
                    }}
                  </label>
                  <input
                    id="rep-identity"
                    type="text"
                    formControlName="representative_identity_no"
                    [placeholder]="
                      representativeType() === 'organization'
                        ? 'e.g. ABC12345'
                        : '784-1990-1234567-1'
                    "
                    (input)="onRepresentativeIdentityInput($event)"
                    [attr.aria-invalid]="isFieldInvalid('representative_identity_no')"
                    aria-describedby="rep-identity-error"
                    [class.border-rose-400]="isFieldInvalid('representative_identity_no')"
                    class="bm-input h-11 w-full text-sm font-medium tabular-nums"
                  />
                  @if (isFieldInvalid('representative_identity_no')) {
                    <span
                      id="rep-identity-error"
                      class="text-xs font-medium text-rose-600 mt-1.5 flex items-center gap-1"
                    >
                      {{
                        representativeType() === 'organization'
                          ? 'Trade Licence number must be 5-50 letters, numbers, / or -.'
                          : 'Enter a valid Emirates ID: 784-YYYY-XXXXXXX-X.'
                      }}
                    </span>
                  }
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2 mt-5">
                <button
                  type="button"
                  class="bm-btn bm-btn-secondary text-xs"
                  [disabled]="isExtractingIdentity()"
                  (click)="openIdentityCamera(representativeIdentityDocument, 'representative')"
                >
                  {{
                    isExtractingIdentity()
                      ? 'Reading document…'
                      : representativeType() === 'organization'
                        ? 'Scan Representative Trade Licence'
                        : 'Scan Representative ID'
                  }}
                </button>
                <button
                  type="button"
                  class="bm-btn bm-btn-secondary text-xs"
                  [disabled]="isExtractingIdentity()"
                  (click)="representativeIdentityDocument.click()"
                >
                  {{ representativeType() === 'organization' ? 'Upload Representative Trade Licence' : 'Upload Representative ID' }}
                </button>
              </div>
              <p class="text-[11px] text-slate-600 mt-4">
                If any representative detail is entered, the representative
                {{ representativeType() === 'organization' ? 'Trade Licence' : 'Emirates ID' }} is required.
              </p>
            </div>
          }

          <!-- SECTION 2: Contact & Identification -->
          <div class="bm-card p-6 lg:p-7">
            <div class="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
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
                    d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 012-2h2a2 2 0 012 2v1m-6 0h6"
                  />
                </svg>
              </div>
              <div>
                <h3 class="text-lg font-semibold text-slate-900 tracking-tight">
                  Contact & Identification
                </h3>
                <p class="text-xs text-slate-600 font-normal">
                  Contact channels and legal identification documents
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <!-- Primary Phone -->
              <div>
                <label
                  for="customer-phone"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Primary Phone Number
                </label>
                <div class="grid grid-cols-1 sm:grid-cols-[8.5rem_1fr] gap-2">
                  <select
                    formControlName="phone_type"
                    aria-label="Primary phone type"
                    class="bm-input w-full h-11 text-sm font-medium"
                  >
                    <option value="contact">Contact</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="landline">Landline</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    id="customer-phone"
                    type="text"
                    formControlName="phone"
                    placeholder="+971 50 000 0000"
                    (input)="onPhoneInput($event)"
                    (focus)="onPhoneFocus()"
                    [attr.aria-invalid]="isFieldInvalid('phone')"
                    aria-describedby="phone-error"
                    [class.border-rose-400]="isFieldInvalid('phone')"
                    class="bm-input min-w-0 w-full h-11 text-sm font-medium tabular-nums"
                  />
                </div>
                @if (isFieldInvalid('phone')) {
                  <span
                    id="phone-error"
                    class="text-xs font-medium text-rose-600 mt-1.5 flex items-center gap-1"
                  >
                    Please enter a valid UAE phone number (e.g. +971 50 123 4567).
                  </span>
                }
              </div>

              <!-- Email -->
              <div>
                <label
                  for="customer-email"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Email Address
                </label>
                <input
                  id="customer-email"
                  type="email"
                  formControlName="email"
                  placeholder="customer@example.com"
                  [attr.aria-invalid]="isFieldInvalid('email')"
                  aria-describedby="email-error"
                  [class.border-rose-400]="isFieldInvalid('email')"
                  class="bm-input h-11 w-full text-sm font-medium"
                />
                @if (isFieldInvalid('email')) {
                  <span
                    id="email-error"
                    class="text-xs font-medium text-rose-600 mt-1.5 flex items-center gap-1"
                  >
                    Please enter a valid email address.
                  </span>
                }
              </div>

              <!-- Dynamic ID Field -->
              <div>
                <label
                  for="customer-identity-no"
                  class="block text-[13px] font-semibold text-slate-800 mb-2 flex items-center gap-2"
                >
                  {{
                    customerType() === 'organization'
                      ? 'Trade Licence Number'
                      : 'Emirates ID / National ID'
                  }}
                  @if (identityVerified()) {
                    <span
                      class="inline-flex items-center gap-1 text-emerald-700 text-[11px] font-bold"
                      title="Verified Emirates ID"
                    >
                      <span
                        class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100"
                        aria-hidden="true"
                        >✓</span
                      >
                      Verified
                    </span>
                  }
                </label>
                <input
                  id="customer-identity-no"
                  type="text"
                  formControlName="identity_no"
                  [placeholder]="
                    customerType() === 'organization' ? 'e.g. 1234567' : '784-1990-1234567-1'
                  "
                  (input)="onIdentityInput($event)"
                  [readonly]="identityVerified()"
                  [class.bg-slate-100]="identityVerified()"
                  [class.cursor-not-allowed]="identityVerified()"
                  [class.border-rose-400]="isFieldInvalid('identity_no')"
                  [attr.aria-invalid]="isFieldInvalid('identity_no')"
                  aria-describedby="identity_no-error"
                  class="bm-input h-11 w-full text-sm font-medium tabular-nums"
                />
                @if (isFieldInvalid('identity_no')) {
                  <span
                    id="identity_no-error"
                    class="text-xs font-medium text-rose-600 mt-1.5 flex items-center gap-1"
                  >
                    {{
                      customerType() === 'organization'
                        ? 'Trade Licence number must be 5-50 letters, numbers, / or -.'
                        : 'Emirates ID must match format 784-YYYY-XXXXXXX-X.'
                    }}
                  </span>
                }
              </div>

              <!-- Additional Phones -->
              <div class="md:col-span-2">
                <div class="flex items-center justify-between mb-2">
                  <span class="block text-[13px] font-semibold text-slate-800">
                    Additional Phone Numbers
                  </span>
                  <button
                    type="button"
                    class="text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                    (click)="addPhoneNumber()"
                  >
                    + Add number
                  </button>
                </div>
                <div formArrayName="additional_phone_numbers" class="space-y-2.5">
                  @for (phone of additionalPhoneNumbers.controls; track phone; let i = $index) {
                    <div [formGroupName]="i" class="space-y-1">
                      <div class="grid grid-cols-1 sm:grid-cols-[8.5rem_1fr_auto] gap-2 items-start">
                        <select
                          formControlName="type"
                          [attr.aria-label]="'Additional phone ' + (i + 1) + ' type'"
                          class="bm-input w-full h-10 text-xs font-medium"
                        >
                          <option value="contact">Contact</option>
                          <option value="whatsapp">WhatsApp</option>
                          <option value="landline">Landline</option>
                          <option value="other">Other</option>
                        </select>
                        <input
                          type="text"
                          formControlName="number"
                          placeholder="+971 50 000 0000"
                          [attr.aria-label]="'Additional phone ' + (i + 1) + ' number'"
                          [attr.aria-invalid]="isAdditionalPhoneInvalid(i)"
                          [class.border-rose-400]="isAdditionalPhoneInvalid(i)"
                          (input)="onAdditionalPhoneInput(i, $event)"
                          class="bm-input min-w-0 w-full h-10 text-sm font-medium tabular-nums"
                        />
                        <button
                          type="button"
                          [attr.aria-label]="'Remove additional phone ' + (i + 1)"
                          class="h-10 px-3 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 cursor-pointer justify-self-start sm:justify-self-auto"
                          (click)="removePhoneNumber(i)"
                        >
                          Remove
                        </button>
                      </div>
                      @if (isAdditionalPhoneInvalid(i)) {
                        <span class="text-xs font-medium text-rose-600 block">
                          Please enter a valid UAE phone number (e.g. +971 50 123 4567).
                        </span>
                      }
                    </div>
                  }
                </div>
                <p class="text-[11px] text-slate-600 mt-2">
                  Use this for WhatsApp, landline, or other contact numbers.
                </p>
              </div>

              @if (customerType() === 'organization') {
                <div>
                  <label
                    for="customer-company-reg"
                    class="block text-[13px] font-semibold text-slate-800 mb-2"
                  >
                    Company Registration No.
                  </label>
                  <input
                    id="customer-company-reg"
                    type="text"
                    formControlName="company_registration_no"
                    placeholder="CN-1234567"
                    class="bm-input h-11 w-full text-sm font-medium"
                  />
                </div>
              }

              <!-- Tax Registration No (TRN) -->
              <div>
                <label
                  for="customer-trn"
                  class="block text-[13px] font-semibold text-slate-800 mb-2 flex items-center justify-between"
                >
                  <span>Tax Registration No (TRN)</span>
                  <span class="text-[11px] text-slate-600 font-normal">Optional</span>
                </label>
                <input
                  id="customer-trn"
                  type="text"
                  formControlName="tax_registration_no"
                  placeholder="100xxxxxxxxxxxx"
                  class="bm-input h-11 w-full text-sm font-medium tabular-nums"
                />
              </div>
            </div>
          </div>

          <!-- SECTION 3: Address & Location -->
          <div class="bm-card p-6 lg:p-7">
            <div class="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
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
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
              <div>
                <h3 class="text-lg font-semibold text-slate-900 tracking-tight">
                  Address & Location
                </h3>
                <p class="text-xs text-slate-600 font-normal">
                  Official correspondence and location details
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5">
              <!-- Address Line 1 -->
              <div class="md:col-span-3">
                <label
                  for="customer-address-1"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Address Line 1
                </label>
                <input
                  id="customer-address-1"
                  type="text"
                  formControlName="address_line_1"
                  placeholder="Building name, street, office or flat number"
                  class="bm-input h-11 w-full text-sm font-medium"
                />
              </div>

              <!-- Address Line 2 -->
              <div class="md:col-span-3">
                <label
                  for="customer-address-2"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Address Line 2
                </label>
                <input
                  id="customer-address-2"
                  type="text"
                  formControlName="address_line_2"
                  placeholder="Area, landmark, or PO Box (optional)"
                  class="bm-input h-11 w-full text-sm font-medium"
                />
              </div>

              <!-- City -->
              <div>
                <label
                  for="customer-city"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  City
                </label>
                <input
                  id="customer-city"
                  type="text"
                  formControlName="city"
                  placeholder="Dubai"
                  class="bm-input h-11 w-full text-sm font-medium"
                />
              </div>

              <!-- Emirate / State -->
              <div>
                <label
                  for="customer-emirate"
                  class="block text-[13px] font-semibold text-slate-800 mb-2"
                >
                  Emirate
                </label>
                <select
                  id="customer-emirate"
                  formControlName="state_or_emirate"
                  class="bm-input h-11 w-full text-sm font-medium"
                >
                  <option value="">Select emirate</option>
                  @for (emirate of emirates; track emirate) {
                    <option [value]="emirate">{{ emirate }}</option>
                  }
                </select>
              </div>

              <!-- Country Code -->
              <div>
                <label
                  for="customer-country"
                  class="block text-[13px] font-semibold text-slate-800 mb-2 flex items-center justify-between"
                >
                  <span>Country</span>
                  <span class="text-[11px] text-slate-600 font-normal">Fixed (UAE)</span>
                </label>
                <input
                  id="customer-country"
                  type="text"
                  formControlName="country_code"
                  placeholder="AE"
                  readonly
                  class="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm font-semibold tabular-nums cursor-not-allowed select-none focus:outline-none"
                />
              </div>
            </div>
          </div>

          <!-- SECTION 4: Notes & Metadata -->
          <div class="bm-card p-6 lg:p-7">
            <div class="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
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
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <div>
                <h3 class="text-lg font-semibold text-slate-900 tracking-tight">
                  Notes & Administrative Remarks
                </h3>
                <p class="text-xs text-slate-600 font-normal">
                  Internal comments and reference details
                </p>
              </div>
            </div>

            <div>
              <label for="customer-notes" class="sr-only">Notes & Administrative Remarks</label>
              <textarea
                id="customer-notes"
                formControlName="notes"
                aria-label="Notes and administrative remarks"
                rows="3"
                placeholder="Add any internal operational notes, reference numbers, or background context..."
                class="bm-input w-full p-3.5 text-sm font-medium leading-relaxed"
              ></textarea>
            </div>
          </div>

          <!-- STICKY ACTION BAR -->
          <div
            class="sticky bottom-4 z-10 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200/90 shadow-lg flex items-center justify-between mt-8"
          >
            <div class="text-xs text-slate-600 font-medium hidden sm:block">
              <span class="text-slate-600 font-semibold">Status:</span>
              {{ isEditMode() ? 'Editing existing master record' : 'Drafting new master record' }}
            </div>
            <div class="flex items-center gap-3 w-full sm:w-auto justify-end">
              <a [routerLink]="cancelRoute()" class="bm-btn bm-btn-secondary text-sm">
                Cancel
              </a>
              <button
                type="submit"
                [disabled]="isSubmitting()"
                class="bm-btn bm-btn-primary text-sm flex items-center gap-2"
              >
                @if (isSubmitting()) {
                  <svg
                    class="animate-spin -ml-1 h-4 w-4 text-white"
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
                  <span>{{ submitButtonProgressLabel() }}</span>
                } @else {
                  <span>{{ submitButtonLabel() }}</span>
                }
              </button>
            </div>
          </div>
        </form>
      }

      <bm-modal
        [isOpen]="cameraOpen()"
        [title]="
          'Scan ' +
          (identityScanTarget() === 'representative'
            ? representativeType() === 'organization'
              ? 'Representative Trade Licence'
              : 'Representative Emirates ID'
            : customerType() === 'organization'
              ? 'Trade Licence'
              : 'Emirates ID')
        "
        subtitle="Position the document clearly inside the camera view."
        size="lg"
        [busy]="isExtractingIdentity()"
        (closed)="closeIdentityCamera()"
      >
        <div class="bg-slate-950 aspect-video rounded-xl overflow-hidden flex items-center justify-center">
          <video
            #cameraPreview
            autoplay
            playsinline
            muted
            class="w-full h-full object-contain"
          ></video>
        </div>

        <div modal-footer class="flex items-center gap-3">
          <button
            type="button"
            class="bm-btn bm-btn-secondary text-xs"
            [disabled]="isExtractingIdentity()"
            (click)="closeIdentityCamera()"
          >
            Cancel
          </button>
          <button
            type="button"
            class="bm-btn bm-btn-primary text-xs"
            [disabled]="isExtractingIdentity()"
            (click)="captureIdentityCamera()"
          >
            {{ isExtractingIdentity() ? 'Reading document…' : 'Capture & Read' }}
          </button>
        </div>
      </bm-modal>
    </div>
  `,
})
export class CustomerFormComponent implements OnInit, OnDestroy, HasUnsavedChanges {
  readonly emirates = UAE_EMIRATES;

  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CustomersApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  private savedSuccessfully = false;

  isEditMode = signal(false);
  customerId = signal<number | null>(null);
  customerCode = signal<string | null>(null);
  customerType = signal<CustomerType>('individual');

  isLoading = signal(false);
  isSubmitting = signal(false);
  isExtractingIdentity = signal(false);
  error = signal<string | null>(null);
  serverError = signal<string | null>(null);
  identityExtractionNotice = signal<string | null>(null);
  identityAssisted = signal(false);
  identityVerified = signal(false);
  identityVerificationToken = signal<string | null>(null);
  cameraOpen = signal(false);
  representativeEnabled = signal(false);
  representativeType = signal<CustomerType>('individual');
  identityScanTarget = signal<'customer' | 'representative'>('customer');
  @ViewChild('cameraPreview') cameraPreview?: ElementRef<HTMLVideoElement>;
  private cameraStream?: MediaStream;

  selectedRoles = signal<CustomerRole[]>(['tenant']);
  workflowRole = signal<CustomerRole | null>(null);
  customerRole = signal<CustomerRole | null>(null);

  cancelRoute = computed(() => {
    const wf = this.workflowRole();
    if (wf === 'owner') return '/app/customers/owners';
    if (wf === 'tenant') return '/app/customers/tenants';
    if (wf === 'vendor') return '/app/customers/vendors';
    return '/app/customers';
  });

  pageTitle = computed(() => {
    const edit = this.isEditMode();
    const wf = this.workflowRole() || this.customerRole();
    if (edit) {
      if (wf === 'owner') return 'Edit Owner';
      if (wf === 'tenant') return 'Edit Tenant';
      if (wf === 'vendor') return 'Edit Vendor';
      return 'Edit Customer';
    }
    if (wf === 'owner') return 'Create Owner';
    if (wf === 'tenant') return 'Create Tenant';
    if (wf === 'vendor') return 'Create Vendor';
    return 'Create Customer';
  });

  pageSubtitle = computed(() => {
    const edit = this.isEditMode();
    const wf = this.workflowRole() || this.customerRole();
    if (edit) {
      if (wf === 'owner') return 'Update property owner master details.';
      if (wf === 'tenant') return 'Update tenant master details.';
      if (wf === 'vendor') return 'Update maintenance vendor master details.';
      return 'Update master customer record.';
    }
    if (wf === 'owner') return 'Register a new property owner.';
    if (wf === 'tenant') return 'Register a new tenant.';
    if (wf === 'vendor') return 'Register a new maintenance vendor.';
    return 'Register a new property owner or tenant.';
  });

  submitButtonLabel = computed(() => {
    if (this.isEditMode()) return 'Save Changes';
    const wf = this.workflowRole();
    if (wf === 'owner') return 'Create Owner';
    if (wf === 'tenant') return 'Create Tenant';
    if (wf === 'vendor') return 'Create Vendor';
    return 'Create Customer';
  });

  submitButtonProgressLabel = computed(() => {
    if (this.isEditMode()) return 'Saving Changes...';
    const wf = this.workflowRole();
    if (wf === 'owner') return 'Creating Owner...';
    if (wf === 'tenant') return 'Creating Tenant...';
    if (wf === 'vendor') return 'Creating Vendor...';
    return 'Creating Customer...';
  });

  customerForm = this.fb.group({
    customer_type: ['individual' as CustomerType, Validators.required],
    display_name: ['', Validators.required],
    legal_name: [''],
    phone: ['+971 ', [uaePhoneValidator()]],
    phone_type: ['contact' as CustomerPhoneType],
    additional_phone_numbers: this.fb.array([]),
    email: ['', [Validators.email]],
    tax_registration_no: [''],
    identity_no: ['', [emiratesIdValidator()]],
    company_registration_no: [''],
    address_line_1: [''],
    address_line_2: [''],
    city: ['Dubai'],
    state_or_emirate: ['Dubai'],
    country_code: ['AE'],
    notes: [''],
    representative_name: [''],
    representative_type: ['individual' as CustomerType],
    representative_relationship: [''],
    representative_phone: ['', [uaePhoneValidator()]],
    representative_email: ['', [Validators.email]],
    representative_identity_no: ['', [emiratesIdValidator()]],
  });

  hasUnsavedChanges(): boolean {
    return this.customerForm.dirty && !this.savedSuccessfully;
  }

  onIdentityInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formatted =
      this.customerType() === 'organization'
        ? formatTradeLicense(input.value)
        : formatEmiratesId(input.value);
    this.customerForm.get('identity_no')?.setValue(formatted, { emitEvent: false });
    if (this.identityVerificationToken()) {
      this.identityVerificationToken.set(null);
      this.identityAssisted.set(false);
    }
  }

  onPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formatted = formatUaePhone(input.value);
    this.customerForm.get('phone')?.setValue(formatted, { emitEvent: false });
  }

  onPhoneFocus(): void {
    const current = this.customerForm.get('phone')?.value;
    if (!current || current.trim() === '') {
      this.customerForm.get('phone')?.setValue('+971 ');
    }
  }

  onRepresentativePhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customerForm
      .get('representative_phone')
      ?.setValue(formatUaePhone(input.value), { emitEvent: false });
  }

  onRepresentativeIdentityInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customerForm
      .get('representative_identity_no')
      ?.setValue(
        this.representativeType() === 'organization'
          ? formatTradeLicense(input.value)
          : formatEmiratesId(input.value),
        { emitEvent: false },
      );
  }

  get additionalPhoneNumbers(): FormArray {
    return this.customerForm.get('additional_phone_numbers') as FormArray;
  }

  addPhoneNumber(number = '', type: CustomerPhoneType = 'contact'): void {
    this.additionalPhoneNumbers.push(
      this.fb.group({ type: [type], number: [number, [uaePhoneValidator()]] }),
    );
  }

  removePhoneNumber(index: number): void {
    this.additionalPhoneNumbers.removeAt(index);
    this.customerForm.markAsDirty();
  }

  onAdditionalPhoneInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const control = this.additionalPhoneNumbers.at(index)?.get('number');
    control?.setValue(formatUaePhone(input.value), { emitEvent: false });
    control?.updateValueAndValidity({ emitEvent: false });
  }

  isAdditionalPhoneInvalid(index: number): boolean {
    const control = this.additionalPhoneNumbers.at(index)?.get('number');
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onIdentityDocumentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const document = input.files?.[0];
    input.value = '';
    if (!document) return;
    this.extractIdentityDocument(document, 'customer');
  }

  onRepresentativeDocumentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const document = input.files?.[0];
    input.value = '';
    if (!document) return;
    this.extractIdentityDocument(document, 'representative');
  }

  async openIdentityCamera(
    fileInput: HTMLInputElement,
    target: 'customer' | 'representative' = 'customer',
  ): Promise<void> {
    this.identityScanTarget.set(target);
    if (!navigator.mediaDevices?.getUserMedia) {
      fileInput.click();
      return;
    }

    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      this.cameraOpen.set(true);
      setTimeout(() => {
        const video = this.cameraPreview?.nativeElement;
        if (video && this.cameraStream) video.srcObject = this.cameraStream;
      });
    } catch {
      this.identityExtractionNotice.set(
        'Camera access is unavailable. Use the file upload option instead.',
      );
      fileInput.click();
    }
  }

  closeIdentityCamera(): void {
    this.stopCamera();
    this.cameraOpen.set(false);
  }

  captureIdentityCamera(): void {
    const video = this.cameraPreview?.nativeElement;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        this.closeIdentityCamera();
        this.extractIdentityDocument(
          new File(
            [blob],
            this.identityScanTarget() === 'representative'
              ? this.representativeType() === 'organization'
                ? 'representative-trade-license-camera.jpg'
                : 'representative-emirates-id-camera.jpg'
              : 'identity-document-camera.jpg',
            { type: 'image/jpeg' },
          ),
          this.identityScanTarget(),
        );
      },
      'image/jpeg',
      0.92,
    );
  }

  extractIdentityDocument(document: File, target: 'customer' | 'representative'): void {
    const role = this.workflowRole();
    if (!role) return;
    this.isExtractingIdentity.set(true);
    this.serverError.set(null);
    const customerType = target === 'representative' ? this.representativeType() : this.customerType();
    this.api
      .extractIdentity(document, role, customerType)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const fields = response.data.fields as typeof response.data.fields & {
            phone?: string | null;
          };
          if (target === 'representative') {
            this.customerForm.patchValue({
              representative_name: fields.display_name || '',
              representative_identity_no: fields.identity_no
                ? this.representativeType() === 'organization'
                  ? formatTradeLicense(fields.identity_no)
                  : formatEmiratesId(fields.identity_no)
                : '',
            });
            this.representativeEnabled.set(true);
          } else {
            const existingPhone = this.customerForm.get('phone')?.value || '';
            this.customerForm.patchValue({
              display_name: fields.display_name || '',
              legal_name: fields.legal_name || '',
              identity_no: fields.identity_no
                ? this.customerType() === 'organization'
                  ? formatTradeLicense(fields.identity_no)
                  : formatEmiratesId(fields.identity_no)
                : '',
              country_code: fields.country_code || 'AE',
              state_or_emirate: fields.state_or_emirate || 'Dubai',
              city: fields.city || 'Dubai',
              address_line_1: fields.address_line_1 || '',
              phone: fields.phone || existingPhone,
            });
            this.identityAssisted.set(true);
            this.identityVerificationToken.set(response.data.verification_token);
          }
          this.identityExtractionNotice.set(
            target === 'representative'
              ? `${this.representativeType() === 'organization' ? 'Representative trade licence' : 'Representative Emirates ID'} details were extracted as draft form values only.`
              : `${this.customerType() === 'organization' ? 'Trade licence' : 'Identity'} details were extracted as draft form values only.`,
          );
          this.isExtractingIdentity.set(false);
        },
        error: (err) => {
          this.serverError.set(
            err.error?.message || err.message || 'Unable to read the identity document.',
          );
          this.isExtractingIdentity.set(false);
        },
      });
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  private stopCamera(): void {
    this.cameraStream?.getTracks().forEach((track) => track.stop());
    this.cameraStream = undefined;
  }

  ngOnInit(): void {
    const url = this.router.url;
    let workflowRole: CustomerRole | null = null;
    if (url.includes('/owners')) {
      workflowRole = 'owner';
    } else if (url.includes('/tenants')) {
      workflowRole = 'tenant';
    } else if (url.includes('/vendors')) {
      workflowRole = 'vendor';
    }

    this.workflowRole.set(workflowRole);
    if (workflowRole) {
      this.selectedRoles.set([workflowRole]);
    }

    this.customerForm
      .get('customer_type')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((val) => {
        if (val) {
          this.customerType.set(val as CustomerType);
          const identity = this.customerForm.get('identity_no');
          identity?.setValidators([
            val === 'organization' ? tradeLicenseValidator() : emiratesIdValidator(),
          ]);
          identity?.updateValueAndValidity({ emitEvent: false });
        }
      });
    this.customerForm
      .get('representative_type')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        const type = (value || 'individual') as CustomerType;
        this.representativeType.set(type);
        const identity = this.customerForm.get('representative_identity_no');
        identity?.setValidators([type === 'organization' ? tradeLicenseValidator() : emiratesIdValidator()]);
        identity?.setValue(
          type === 'organization'
            ? formatTradeLicense(identity.value)
            : formatEmiratesId(identity.value),
          { emitEvent: false },
        );
        identity?.updateValueAndValidity({ emitEvent: false });
        const relationship = this.customerForm.get('representative_relationship');
        relationship?.setValue(type === 'organization' ? 'Property Management Firm' : '', { emitEvent: false });
      });
    this.customerForm.get('identity_no')?.updateValueAndValidity({ emitEvent: false });

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEditMode.set(true);
      this.customerId.set(Number(id));
      this.loadCustomer();
    }
  }

  loadCustomer(): void {
    const id = this.customerId();
    if (!id) return;

    this.isLoading.set(true);
    this.error.set(null);

    this.api
      .getCustomer(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const cust = res.data;
          const roles = (cust.roles as CustomerRole[]) || ['tenant'];
          this.selectedRoles.set(roles);
          this.customerCode.set(cust.customer_code || null);
          this.customerType.set(cust.customer_type || 'individual');

          if (roles.includes('owner') && !roles.includes('tenant')) {
            this.customerRole.set('owner');
          } else if (
            roles.includes('tenant') &&
            !roles.includes('owner') &&
            !roles.includes('vendor')
          ) {
            this.customerRole.set('tenant');
          } else if (
            roles.includes('vendor') &&
            !roles.includes('owner') &&
            !roles.includes('tenant')
          ) {
            this.customerRole.set('vendor');
          }
          this.representativeEnabled.set(Boolean(cust.representative));
          this.representativeType.set(cust.representative?.type || 'individual');

          this.customerForm.patchValue({
            customer_type: cust.customer_type,
            display_name: cust.display_name,
            legal_name: cust.legal_name || '',
            phone: cust.phone || cust.phone_numbers?.[0]?.number || '',
            phone_type: cust.phone_numbers?.[0]?.type || 'contact',
            email: cust.email || '',
            tax_registration_no: cust.tax_registration_no || '',
            identity_no:
              cust.customer_type === 'organization'
                ? formatTradeLicense(cust.identity_no)
                : formatEmiratesId(cust.identity_no),
            company_registration_no: cust.company_registration_no || '',
            address_line_1: cust.address_line_1 || '',
            address_line_2: cust.address_line_2 || '',
            city: cust.city || 'Dubai',
            state_or_emirate: cust.state_or_emirate || 'Dubai',
            country_code: cust.country_code || 'AE',
            notes: cust.notes || '',
            representative_name: cust.representative?.name || '',
            representative_type: cust.representative?.type || 'individual',
            representative_relationship:
              cust.representative?.type === 'organization'
                ? 'Property Management Firm'
                : cust.representative?.relationship || '',
            representative_phone: cust.representative?.phone || '',
            representative_email: cust.representative?.email || '',
            representative_identity_no: cust.representative?.identity_no || '',
          });
          this.additionalPhoneNumbers.clear();
          for (const phone of (cust.phone_numbers || []).slice(1)) {
            this.addPhoneNumber(phone.number, phone.type);
          }
          this.customerForm.markAsPristine();
          this.identityVerified.set(Boolean(cust.identity_verified));
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err.message || 'Unable to load customer details.');
          this.isLoading.set(false);
        },
      });
  }

  hasRole(role: CustomerRole): boolean {
    return this.selectedRoles().includes(role);
  }

  toggleRole(role: CustomerRole, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      if (!this.selectedRoles().includes(role)) {
        this.selectedRoles.update((roles) => [...roles, role]);
      }
    } else {
      this.selectedRoles.update((roles) => roles.filter((r) => r !== role));
      if (role === 'owner') this.representativeEnabled.set(false);
    }
    this.customerForm.markAsDirty();
  }

  toggleRepresentative(event: Event): void {
    const enabled = (event.target as HTMLInputElement).checked;
    this.representativeEnabled.set(enabled);
    if (!enabled) {
      this.customerForm.patchValue({
        representative_name: '',
        representative_type: 'individual',
        representative_relationship: '',
        representative_phone: '',
        representative_email: '',
        representative_identity_no: '',
      });
    }
    this.customerForm.markAsDirty();
  }

  isFieldInvalid(field: string): boolean {
    const control = this.customerForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.customerForm.invalid) {
      this.customerForm.markAllAsTouched();
      return;
    }

    if (this.workflowRole()) {
      this.selectedRoles.set([this.workflowRole()!]);
    }

    if (this.selectedRoles().length === 0) {
      this.serverError.set('Please select at least one business role.');
      return;
    }

    if (
      this.identityAssisted() &&
      (this.customerForm.get('phone')?.value || '').replace(/\D/g, '').length < 11
    ) {
      this.serverError.set(
        'Enter and confirm the phone number before submitting the extracted identity details.',
      );
      this.customerForm.get('phone')?.markAsTouched();
      return;
    }

    const val = this.customerForm.value;
    const representativeDetails = [
      val.representative_name,
      val.representative_relationship,
      val.representative_phone,
      val.representative_email,
      val.representative_identity_no,
    ].some((value) => String(value || '').trim() !== '');

    if (
      this.selectedRoles().includes('owner') &&
      representativeDetails &&
      !String(val.representative_identity_no || '').trim()
    ) {
      this.serverError.set(
        `${val.representative_type === 'organization' ? 'Representative trade licence' : 'Representative Emirates ID'} is required when representative details are entered.`,
      );
      this.customerForm.get('representative_identity_no')?.markAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.serverError.set(null);

    const primaryPhone = (val.phone || '').trim();
    const phoneNumbers = [
      ...(primaryPhone && primaryPhone !== '+971'
        ? [{ type: (val.phone_type || 'contact') as CustomerPhoneType, number: primaryPhone }]
        : []),
      ...this.additionalPhoneNumbers.controls
        .map((control) => ({
          type: control.get('type')?.value as CustomerPhoneType,
          number: (control.get('number')?.value || '').trim(),
        }))
        .filter((phone) => phone.number && phone.number !== '+971'),
    ];
    const dto = {
      customer_type: val.customer_type as CustomerType,
      display_name: val.display_name!,
      legal_name: val.legal_name || null,
      phone: phoneNumbers[0]?.number || null,
      phone_numbers: phoneNumbers.length ? phoneNumbers : null,
      email: val.email || null,
      tax_registration_no: val.tax_registration_no || null,
      identity_no: val.identity_no || null,
      identity_verification_token: this.identityVerificationToken(),
      company_registration_no: val.company_registration_no || null,
      address_line_1: val.address_line_1 || null,
      address_line_2: val.address_line_2 || null,
      city: val.city || null,
      state_or_emirate: val.state_or_emirate || null,
      country_code: val.country_code || 'AE',
      notes: val.notes || null,
      roles: this.selectedRoles(),
      ...(this.selectedRoles().includes('owner')
        ? {
            representative: representativeDetails
              ? {
                  name: val.representative_name?.trim() || '',
                  type: val.representative_type || 'individual',
                  relationship: val.representative_relationship || null,
                  phone: val.representative_phone || null,
                  email: val.representative_email?.trim() || null,
                  identity_no: val.representative_identity_no || '',
                }
              : null,
          }
        : {}),
    };

    const redirectPath = this.cancelRoute();

    if (this.isEditMode()) {
      this.api
        .updateCustomer(this.customerId()!, dto)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.isSubmitting.set(false);
            this.savedSuccessfully = true;
            this.toast.success('Customer updated');
            this.router.navigate([redirectPath]);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            if (err.error?.errors) {
              const messages = Object.values(err.error.errors).flat().join(' ');
              this.serverError.set(messages || err.message || 'Validation failed.');
            } else {
              this.serverError.set(err.message || 'Failed to update customer record.');
            }
          },
        });
    } else {
      this.api
        .createCustomer(dto)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.isSubmitting.set(false);
            this.savedSuccessfully = true;
            this.toast.success('Customer created');
            this.router.navigate([redirectPath]);
          },
          error: (err) => {
            this.isSubmitting.set(false);
            if (err.error?.errors) {
              const messages = Object.values(err.error.errors).flat().join(' ');
              this.serverError.set(messages || err.message || 'Validation failed.');
            } else {
              this.serverError.set(err.message || 'Failed to create customer record.');
            }
          },
        });
    }
  }
}
