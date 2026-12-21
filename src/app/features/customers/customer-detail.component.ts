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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, combineLatest, startWith, switchMap } from 'rxjs';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import {
  BmRecordCardAccent,
  BmRecordCardComponent,
} from '../../shared/components/bm-record-card/bm-record-card.component';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { Customer, CustomerProfile } from '../../shared/models/customer.models';
import { unitNumberTypeLabel } from '../../shared/models/property.models';
import { formatUaeDate } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-customer-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    BmStatusBadgeComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmMoneyComponent,
    BmRecordCardComponent,
  ],
  template: `
    <div class="max-w-[1400px] w-full mx-auto space-y-4 font-sans text-slate-900 pb-12 px-4 sm:px-6">
      @if (isLoading()) {
        <bm-loading-state type="detail"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="loadCustomer()"></bm-error-state>
      } @else if (customer()) {
        <!-- TOP BREADCRUMB & HEADER ACTIONS -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <a
              [routerLink]="backRoute()"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700 transition mb-1"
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
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Back to {{ backLabel() }}
            </a>
            <div class="flex flex-wrap items-center gap-3">
              <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
                {{ customer()!.display_name }}
              </h1>
              <bm-status-badge [status]="customer()!.status || 'active'"></bm-status-badge>
              @if (customer()!.identity_verified) {
                <span
                  class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200"
                >
                  <span aria-hidden="true">&#10003;</span>
                  Verified
                </span>
              }
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            @if (isOwner()) {
              <a
                [routerLink]="['/app/properties/new']"
                [queryParams]="{ owner_customer_id: customer()!.id }"
                class="bm-btn bm-btn-secondary text-xs"
              >
                Create Property
              </a>
              <a
                [routerLink]="['/app/owner-agreements/new']"
                [queryParams]="{ owner_customer_id: customer()!.id }"
                class="bm-btn bm-btn-secondary text-xs"
              >
                Create Owner Agreement
              </a>
            }
            @if (isTenant()) {
              <a
                [routerLink]="['/app/tenant-agreements/new']"
                [queryParams]="{ tenant_customer_id: customer()!.id }"
                class="bm-btn bm-btn-secondary text-xs"
              >
                Create Tenant Agreement
              </a>
            }
            <a [routerLink]="editRoute()" class="bm-btn bm-btn-primary text-xs">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4 mr-1"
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
              Edit Profile
            </a>
          </div>
        </div>

        <!-- EDITORIAL BENTO HERO PROFILE CARD -->
        <div
          class="rounded-2xl sm:rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-slate-50/90 to-slate-100/70 p-6 sm:p-8 shadow-[0_10px_30px_rgba(15,23,42,0.06)] relative overflow-hidden"
        >
          <!-- Background Decorative Ambient Glow -->
          <div
            class="absolute right-0 top-0 bottom-0 w-1/3 pointer-events-none bg-gradient-to-l from-emerald-500/5 to-transparent"
          ></div>

          <div
            class="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10"
          >
            <!-- Avatar & Basic Identity -->
            <div class="flex items-center gap-5">
              <div
                class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#047857] text-white font-bold text-2xl sm:text-3xl flex items-center justify-center shadow-lg border border-emerald-700/30 shrink-0 select-none"
              >
                {{ getInitials(customer()!.display_name) }}
              </div>

              <div class="space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span
                    class="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-md uppercase tracking-wider"
                  >
                    {{
                      customer()!.customer_type === 'organization'
                        ? 'Corporate Account'
                        : 'Individual Account'
                    }}
                  </span>
                  <span
                    class="text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-md font-mono"
                  >
                    Code: {{ customer()!.customer_code }}
                  </span>
                </div>
                <h2 class="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {{ customer()!.legal_name || customer()!.display_name }}
                </h2>
                <div class="flex items-center gap-2 flex-wrap text-xs text-slate-600">
                  @for (role of customer()!.roles || []; track role) {
                    <span
                      class="inline-flex items-center gap-1 font-semibold text-slate-700 capitalize"
                    >
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      {{
                        role === 'owner'
                          ? 'Property Owner'
                          : role === 'tenant'
                            ? 'Leasing Tenant'
                            : role === 'vendor'
                              ? 'Maintenance Vendor'
                              : role
                      }}
                    </span>
                  }
                </div>
              </div>
            </div>

            <!-- Primary Quick Contact Pills -->
            <div
              class="flex flex-wrap items-center gap-3 w-full md:w-auto pt-2 md:pt-0 border-t md:border-t-0 border-slate-200/80"
            >
              @for (phone of phoneNumbers(); track phone.type + phone.number) {
                <a
                  [href]="'tel:' + phone.number"
                  class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs hover:bg-slate-50 hover:border-slate-300 transition"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-4 w-4 text-emerald-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                    />
                  </svg>
                  <span>{{ phone.number }} · {{ formatPhoneType(phone.type) }}</span>
                </a>
              }
              @if (customer()!.email) {
                <a
                  [href]="'mailto:' + customer()!.email"
                  class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs hover:bg-slate-50 hover:border-slate-300 transition"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-4 w-4 text-blue-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                  <span>{{ customer()!.email }}</span>
                </a>
              }
              <div
                class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 text-amber-600"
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
                </svg>
                <span>
                  {{ customer()!.city || '—'
                  }}{{ customer()!.country_code ? ', ' + customer()!.country_code : '' }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- QUICK METRICS BENTO STRIP -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div
            class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
          >
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider"
              >Active Contracts</span
            >
            <div
              class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1 flex items-baseline gap-2"
            >
              <span>{{ activeAgreementsCount() }}</span>
              <span class="text-xs font-semibold text-emerald-700">Agreements</span>
            </div>
          </div>

          <div
            class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
          >
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider"
              >Linked Properties</span
            >
            <div
              class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1 flex items-baseline gap-2"
            >
              <span>{{ profile()?.properties?.length || 0 }}</span>
              <span class="text-xs font-semibold text-blue-700">Units</span>
            </div>
          </div>

          <div
            class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
          >
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider"
              >Total Transactions</span
            >
            <div
              class="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1 flex items-baseline gap-2"
            >
              <span>{{ profile()?.transactions?.data?.length || 0 }}</span>
              <span class="text-xs font-semibold text-amber-700">Records</span>
            </div>
          </div>

          <div
            class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-md transition"
          >
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider"
              >Account Status</span
            >
            <div
              class="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 flex items-center gap-2"
            >
              <span class="w-3 h-3 rounded-full shrink-0" [ngClass]="statusDotClass()"></span>
              <span class="capitalize">{{ customer()!.status || 'Active' }}</span>
            </div>
          </div>
        </div>

        <!-- MAIN BENTO GRID CONTENT (2 Columns) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- LEFT COLUMN (Col 8): Linked Properties, Agreements & Financial Ledger -->
          <div class="lg:col-span-8 space-y-4">
            <!-- BENTO CARD 1: LINKED PROPERTIES -->
            <div class="bm-card p-5 space-y-4">
              <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                <div class="flex items-center gap-2.5">
                  <div
                    class="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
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
                        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m0 0h5m-5 0V11m0 0V9a2 2 0 012-2h2a2 2 0 012 2v2m-6 0h6"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">
                      {{ isOwner() ? 'Owned Properties' : 'Leased Properties' }}
                    </h3>
                    <p class="text-[11px] text-slate-500">
                      Real estate assets associated with this profile
                    </p>
                  </div>
                </div>
                <span
                  class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700"
                >
                  {{ profile()?.properties?.length || 0 }} Units
                </span>
              </div>

              @if (profile()?.properties?.length) {
                <div class="space-y-3">
                  @for (property of profile()!.properties; track property.id) {
                    <bm-record-card [compact]="true" [accent]="propertyAccent(property.status)">
                      <div card-header class="space-y-0.5">
                        <div class="flex flex-wrap items-center gap-2">
                          <a
                            [routerLink]="['/app/properties', property.id]"
                            class="text-sm font-bold text-slate-900 hover:text-emerald-800 hover:underline inline-flex items-center gap-1"
                          >
                            <span>{{
                              property.name || property.building_name || property.property_code
                            }}</span>
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              class="h-3.5 w-3.5 text-emerald-700 opacity-70"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              aria-hidden="true"
                            >
                              <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                              />
                            </svg>
                          </a>
                          <bm-status-badge [status]="property.status || 'active'"></bm-status-badge>
                        </div>
                        @if (property.property_code) {
                          <div class="font-mono text-[11px] font-medium text-slate-500">
                            {{ property.property_code }}
                          </div>
                        }
                      </div>

                      <div card-actions>
                        <a
                          [routerLink]="['/app/properties', property.id]"
                          class="min-h-9 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80 inline-flex items-center text-xs font-semibold transition"
                        >
                          Open Property
                        </a>
                      </div>

                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Building
                          </div>
                          <div class="mt-0.5 font-semibold text-slate-900">
                            {{ property.building_name || property.name || '—' }}
                          </div>
                        </div>
                        <div>
                          <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            {{ unitNumberTypeLabel(property.unit_number_type) }}
                          </div>
                          <div class="mt-0.5 font-semibold text-slate-800 tabular-nums">
                            {{ property.unit_number || '—' }}
                          </div>
                        </div>
                      </div>
                    </bm-record-card>
                  }
                </div>
              } @else {
                <div
                  class="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200"
                >
                  <p class="text-xs text-slate-600 font-medium">
                    No properties linked to this profile yet.
                  </p>
                </div>
              }
            </div>

            <!-- BENTO CARD 2: CONTRACTS & AGREEMENTS -->
            <div class="bm-card p-5 space-y-4">
              <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                <div class="flex items-center gap-2.5">
                  <div
                    class="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0"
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
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">Agreements & Contracts</h3>
                    <p class="text-[11px] text-slate-500">Legal lease and management contracts</p>
                  </div>
                </div>
                <span
                  class="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60"
                >
                  {{ activeAgreementsCount() }} Active
                </span>
              </div>

              @if (allAgreements().length) {
                <div class="space-y-3">
                  @for (agreement of allAgreements(); track agreement.type + agreement.id) {
                    <bm-record-card
                      [compact]="true"
                      [accent]="agreement.type === 'owner' ? 'emerald' : 'blue'"
                    >
                      <div card-header class="flex flex-wrap items-center gap-2">
                        <span
                          class="capitalize text-xs font-semibold px-2 py-0.5 rounded-md"
                          [class.bg-emerald-50]="agreement.type === 'owner'"
                          [class.text-emerald-700]="agreement.type === 'owner'"
                          [class.bg-blue-50]="agreement.type === 'tenant'"
                          [class.text-blue-700]="agreement.type === 'tenant'"
                        >
                          {{ agreement.type }}
                        </span>
                        <a
                          [routerLink]="agreementRoute(agreement.type, agreement.id)"
                          class="text-sm font-bold text-emerald-800 hover:text-emerald-900 hover:underline inline-flex items-center gap-1"
                        >
                          <span>{{ agreement.agreement_no }}</span>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            class="h-3.5 w-3.5 opacity-60"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            aria-hidden="true"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                            />
                          </svg>
                        </a>
                        <bm-status-badge [status]="agreement.status"></bm-status-badge>
                      </div>

                      <div card-actions class="flex flex-wrap items-center gap-2">
                        <div class="text-sm font-extrabold text-slate-900 tabular-nums mr-1">
                          <bm-money
                            [amount]="agreement.total_amount"
                            size="0.85em"
                            symbolClass="text-slate-600"
                          />
                        </div>
                        <a
                          [routerLink]="agreementRoute(agreement.type, agreement.id)"
                          [queryParams]="{ action: 'add-payment-line' }"
                          class="min-h-9 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/70 inline-flex items-center text-xs font-semibold transition whitespace-nowrap"
                        >
                          Add Payment Line
                        </a>
                        <a
                          [routerLink]="agreementRoute(agreement.type, agreement.id)"
                          class="min-h-9 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80 inline-flex items-center text-xs font-semibold transition"
                        >
                          Open
                        </a>
                      </div>

                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Period Range
                          </div>
                          <div class="mt-0.5 font-semibold text-slate-800 tabular-nums">
                            {{ formatDate(agreement.start_date) }} –
                            {{ formatDate(agreement.end_date) }}
                          </div>
                        </div>
                        <div>
                          <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Payment Schedule
                          </div>
                          <div class="mt-0.5 font-semibold text-slate-700">
                            {{ agreement.payment_lines.length }}
                            {{ agreement.payment_lines.length === 1 ? 'Line' : 'Lines' }}
                          </div>
                        </div>
                      </div>
                    </bm-record-card>
                  }
                </div>
                @for (
                  agreement of allAgreements();
                  track agreement.type + '-lines-' + agreement.id
                ) {
                  @if (agreement.payment_lines.length) {
                    <div class="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-3">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <h4 class="text-xs font-bold text-slate-800">
                          Payment Lines · {{ agreement.agreement_no }}
                        </h4>
                        <a
                          [routerLink]="agreementRoute(agreement.type, agreement.id)"
                          [queryParams]="{ action: 'add-payment-line' }"
                          class="min-h-9 px-3 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200/70 inline-flex items-center text-xs font-semibold transition"
                        >
                          Add Payment Line
                        </a>
                      </div>
                      <div class="space-y-2.5">
                        @for (line of agreement.payment_lines; track line.line_type + line.id) {
                          <bm-record-card [compact]="true" [accent]="paymentStatusAccent(line.status)">
                            <div card-header class="flex flex-wrap items-center gap-2">
                              <span
                                class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-xs tabular-nums"
                              >
                                #{{ line.line_no }}
                              </span>
                              <span class="text-xs font-bold text-slate-900">
                                {{ line.particulars || line.category || '—' }}
                              </span>
                              <bm-status-badge [status]="line.status"></bm-status-badge>
                            </div>

                            <div card-actions class="flex flex-wrap items-center gap-2">
                              <div class="text-sm font-extrabold text-slate-900 tabular-nums mr-1">
                                <bm-money [amount]="line.amount" size="0.85em" />
                              </div>
                              @if (line.receipt?.document_no) {
                                <a
                                  [routerLink]="receiptRoute(line.receipt!.direction)"
                                  [queryParams]="{ search: line.receipt!.document_no }"
                                  class="min-h-9 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/70 inline-flex items-center text-xs font-semibold transition"
                                >
                                  {{ line.receipt!.direction === 'inward' ? 'Receipt' : 'Voucher' }}
                                </a>
                              } @else {
                                <a
                                  [routerLink]="agreementRoute(agreement.type, agreement.id)"
                                  [queryParams]="paymentLineParams(line)"
                                  class="min-h-9 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 inline-flex items-center text-xs font-semibold transition"
                                >
                                  Post Payment
                                </a>
                              }
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div>
                                <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                  Due Date
                                </div>
                                <div class="mt-0.5 font-semibold text-slate-800 tabular-nums">
                                  {{ formatDate(line.due_date) }}
                                </div>
                              </div>
                              @if (line.receipt?.document_no) {
                                <div>
                                  <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                    Receipt / Voucher No
                                  </div>
                                  <div class="mt-0.5 font-mono text-xs font-semibold text-emerald-800">
                                    {{ line.receipt!.document_no }}
                                  </div>
                                </div>
                              }
                            </div>
                          </bm-record-card>
                        }
                      </div>
                    </div>
                  }
                }
              } @else {
                <div
                  class="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200"
                >
                  <p class="text-xs text-slate-600 font-medium">
                    No contracts or agreements found.
                  </p>
                </div>
              }
            </div>

            <!-- BENTO CARD 3: FINANCIAL TRANSACTIONS LEDGER -->
            @defer (on viewport) {
              <div class="bm-card p-5 space-y-4">
                <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div class="flex items-center gap-2.5">
                    <div
                      class="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0"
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
                          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                    </div>
                    <div>
                      <h3 class="text-sm font-bold text-slate-900">Transaction History</h3>
                      <p class="text-[11px] text-slate-500">Financial receipts and payment audit log</p>
                    </div>
                  </div>
                </div>

                @if (profile()?.financial_restricted) {
                  <div class="p-6 text-center bg-amber-50/60 rounded-xl border border-amber-200/60">
                    <p class="text-xs text-amber-800 font-medium">
                      Financial transaction history requires Accounts permission.
                    </p>
                  </div>
                } @else if (profile()?.transactions?.data?.length) {
                  <div class="space-y-3">
                    @for (transaction of profile()!.transactions.data; track transaction.id) {
                      <bm-record-card
                        [compact]="true"
                        [accent]="transaction.direction === 'inward' ? 'emerald' : 'rose'"
                      >
                        <div card-header class="flex flex-wrap items-center gap-2">
                          <a
                            [routerLink]="receiptRoute(transaction.direction)"
                            [queryParams]="{ search: transaction.document_no }"
                            class="text-sm font-bold text-emerald-800 hover:text-emerald-900 hover:underline font-mono"
                          >
                            {{ transaction.document_no }}
                          </a>
                          <bm-status-badge [status]="transaction.direction"></bm-status-badge>
                          <bm-status-badge [status]="transaction.status"></bm-status-badge>
                        </div>

                        <div card-actions class="flex flex-wrap items-center gap-2">
                          <div class="text-sm font-extrabold text-slate-900 tabular-nums">
                            <bm-money
                              [amount]="transaction.amount"
                              size="0.85em"
                              symbolClass="text-slate-600"
                            />
                          </div>
                          <a
                            [routerLink]="receiptRoute(transaction.direction)"
                            [queryParams]="{ search: transaction.document_no }"
                            class="min-h-9 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80 inline-flex items-center text-xs font-semibold transition"
                          >
                            {{ transaction.direction === 'inward' ? 'View Receipt' : 'View Voucher' }}
                          </a>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Date
                            </div>
                            <div class="mt-0.5 font-semibold text-slate-800 tabular-nums">
                              {{ formatDate(transaction.transaction_date) }}
                            </div>
                          </div>
                          <div>
                            <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Payment Mode
                            </div>
                            <div class="mt-0.5 font-semibold text-slate-800 capitalize">
                              {{ transaction.payment_mode.replace('_', ' ') }}
                            </div>
                          </div>
                          <div>
                            <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Linked Agreements
                            </div>
                            <div class="mt-0.5 font-semibold text-slate-700">
                              {{ transaction.agreement_numbers.join(', ') || '—' }}
                            </div>
                          </div>
                        </div>
                      </bm-record-card>
                    }
                  </div>
                  @if (profile()!.transactions.truncated) {
                    <p class="text-[11px] text-slate-600 mt-2 font-medium">
                      Showing the latest 100 transactions.
                    </p>
                  }
                } @else {
                  <div
                    class="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200"
                  >
                    <p class="text-xs text-slate-600 font-medium">
                      No recorded transactions for this profile.
                    </p>
                  </div>
                }
              </div>
            } @placeholder {
              <div aria-hidden="true"></div>
            }
          </div>

          <!-- RIGHT COLUMN (Col 4): Master Identity & Contact Information -->
          <div class="lg:col-span-4 space-y-4">
            <!-- MASTER IDENTITY CARD -->
            <div class="bm-card p-5 space-y-4">
              <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div class="flex items-center gap-2.5">
                  <div
                    class="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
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
                        d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 012-2h2a2 2 0 012 2v1m-6 0h6"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">Master Record Info</h3>
                    <p class="text-[11px] text-slate-500">Identity and tax classification</p>
                  </div>
                </div>
                <span class="text-[11px] text-slate-500 font-mono font-semibold">
                  #{{ customer()!.id }}
                </span>
              </div>

              <div class="space-y-3.5 text-xs">
                <div>
                  <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Customer Type
                  </span>
                  <div class="mt-1">
                    <bm-status-badge [status]="customer()!.customer_type"></bm-status-badge>
                  </div>
                </div>

                <div>
                  <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Official Legal Name
                  </span>
                  <span class="font-semibold text-slate-900 mt-1 block">
                    {{ customer()!.legal_name || customer()!.display_name }}
                  </span>
                </div>

                <div>
                  <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    {{
                      customer()!.customer_type === 'organization'
                        ? 'Trade Licence Number'
                        : 'Emirates ID / National ID'
                    }}
                  </span>
                  <span class="font-bold text-slate-900 mt-1 block font-mono">
                    {{ customer()!.identity_no || '—' }}
                    @if (customer()!.identity_verified && customer()!.identity_no) {
                      <span
                        class="ml-1 text-emerald-600"
                        title="Verified Emirates ID"
                        aria-label="Verified Emirates ID"
                        >&#10003;</span
                      >
                    }
                  </span>
                </div>

                @if (
                  customer()!.company_registration_no ||
                  customer()!.customer_type === 'organization'
                ) {
                  <div>
                    <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                      Company Registration No.
                    </span>
                    <span class="font-semibold text-slate-900 mt-1 block font-mono">
                      {{ customer()!.company_registration_no || '—' }}
                    </span>
                  </div>
                }

                <div>
                  <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    TRN Tax Registration
                  </span>
                  <span class="font-semibold text-slate-900 mt-1 block font-mono">
                    {{ customer()!.tax_registration_no || '—' }}
                  </span>
                </div>

                <div class="pt-2.5 border-t border-slate-100">
                  <span
                    class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5"
                  >
                    Assigned Roles
                  </span>
                  <div class="flex gap-1.5 flex-wrap">
                    @for (r of customer()!.roles || []; track r) {
                      <bm-status-badge [status]="r"></bm-status-badge>
                    }
                  </div>
                </div>
              </div>
            </div>

            @if (isOwner() && customer()!.representative) {
              <div class="bm-card p-5 space-y-4 border-blue-200/90 bg-blue-50/30">
                <div class="flex items-center gap-2.5 pb-3 border-b border-blue-100">
                  <div
                    class="w-8 h-8 rounded-lg bg-blue-100/80 text-blue-700 flex items-center justify-center shrink-0"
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
                        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">Owner Representative</h3>
                    <p class="text-[11px] text-slate-500">Authorised signatory or contact</p>
                  </div>
                </div>

                <div class="text-xs space-y-3">
                  @if (customer()!.representative!.type) {
                    <div>
                      <span
                        class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block"
                      >
                        Representative Type
                      </span>
                      <span class="font-semibold text-slate-900 mt-0.5 block">
                        {{ formatTitleCase(customer()!.representative!.type) }}
                      </span>
                    </div>
                  }
                  <div>
                    <span
                      class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block"
                    >
                      Name
                    </span>
                    <span class="font-semibold text-slate-900 mt-0.5 block">{{
                      customer()!.representative!.name
                    }}</span>
                  </div>
                  <div>
                    <span
                      class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block"
                    >
                      Relationship
                    </span>
                    <span class="font-semibold text-slate-900 mt-0.5 block">{{
                      formatTitleCase(customer()!.representative!.relationship)
                    }}</span>
                  </div>
                  <div>
                    <span
                      class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block"
                    >
                      {{
                        customer()!.representative!.type === 'organization'
                          ? 'Trade Licence'
                          : 'Emirates ID'
                      }}
                    </span>
                    <span class="font-semibold text-slate-900 font-mono mt-0.5 block">{{
                      customer()!.representative!.identity_no || '—'
                    }}</span>
                  </div>
                  @if (customer()!.representative!.phone) {
                    <div>
                      <span
                        class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block"
                      >
                        Phone
                      </span>
                      <a
                        class="font-semibold text-blue-700 hover:underline mt-0.5 inline-block tabular-nums"
                        [href]="'tel:' + customer()!.representative!.phone"
                      >
                        {{ customer()!.representative!.phone }}
                      </a>
                    </div>
                  }
                  @if (customer()!.representative!.email) {
                    <div>
                      <span
                        class="text-[11px] font-bold uppercase tracking-wider text-slate-500 block"
                      >
                        Email
                      </span>
                      <a
                        class="font-semibold text-blue-700 hover:underline mt-0.5 inline-block"
                        [href]="'mailto:' + customer()!.representative!.email"
                      >
                        {{ customer()!.representative!.email }}
                      </a>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- ADDRESS & LOCATION CARD -->
            @defer (on viewport) {
              <div class="bm-card p-5 space-y-4">
                <div class="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                  <div
                    class="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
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
                    <h3 class="text-sm font-bold text-slate-900">Address & Location</h3>
                    <p class="text-[11px] text-slate-500">Registered correspondence address</p>
                  </div>
                </div>

                <div class="text-xs space-y-2 text-slate-700 font-medium leading-relaxed">
                  <div class="text-slate-900 font-semibold">
                    {{ customer()!.address_line_1 || 'No street address provided.' }}
                  </div>
                  @if (customer()!.address_line_2) {
                    <div>{{ customer()!.address_line_2 }}</div>
                  }
                  <div
                    class="pt-2.5 border-t border-slate-100 flex items-center gap-2 text-slate-600 font-semibold"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4 text-emerald-600 shrink-0"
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
                    </svg>
                    <span>
                      {{ customer()!.city || '—'
                      }}{{ customer()!.state_or_emirate ? ', ' + customer()!.state_or_emirate : ''
                      }}{{ customer()!.country_code ? ' (' + customer()!.country_code + ')' : '' }}
                    </span>
                  </div>
                </div>
              </div>
            } @placeholder {
              <div aria-hidden="true"></div>
            }

            <!-- NOTES CARD -->
            @defer (on viewport) {
              <div class="bm-card p-5 space-y-4">
                <div class="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                  <div
                    class="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0"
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
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">Internal Notes</h3>
                    <p class="text-[11px] text-slate-500">Operational remarks and references</p>
                  </div>
                </div>
                <p
                  class="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-3.5 rounded-xl border border-slate-100"
                >
                  {{ customer()!.notes || 'No additional notes recorded.' }}
                </p>
              </div>
            } @placeholder {
              <div aria-hidden="true"></div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class CustomerDetailComponent implements OnInit {
  readonly unitNumberTypeLabel = unitNumberTypeLabel;
  readonly formatDate = formatUaeDate;
  private readonly api = inject(CustomersApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly branchContext = inject(BranchContextService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new Subject<void>();

  customer = signal<Customer | null>(null);
  profile = signal<CustomerProfile | null>(null);
  isLoading = signal(true);
  error = signal<string | null>(null);

  readonly isOwner = computed(() => this.customer()?.roles?.includes('owner') ?? false);
  readonly isTenant = computed(() => this.customer()?.roles?.includes('tenant') ?? false);
  readonly isVendor = computed(() => this.customer()?.roles?.includes('vendor') ?? false);

  readonly backRoute = computed(() => {
    if (this.isOwner()) return '/app/customers/owners';
    if (this.isTenant()) return '/app/customers/tenants';
    if (this.isVendor()) return '/app/customers/vendors';
    return '/app/customers';
  });

  readonly backLabel = computed(() => {
    if (this.isOwner()) return 'Owners';
    if (this.isTenant()) return 'Tenants';
    if (this.isVendor()) return 'Vendors';
    return 'Customers';
  });

  readonly editRoute = computed(() => {
    const id = this.customer()?.id;
    if (!id) return ['/app/customers'];
    if (this.isOwner()) return ['/app/customers/owners', id, 'edit'];
    if (this.isTenant()) return ['/app/customers/tenants', id, 'edit'];
    if (this.isVendor()) return ['/app/customers/vendors', id, 'edit'];
    return ['/app/customers', id, 'edit'];
  });

  readonly allAgreements = computed(() => [
    ...(this.profile()?.agreements?.owner || []).map((agreement) => ({
      ...agreement,
      type: 'owner' as const,
    })),
    ...(this.profile()?.agreements?.tenant || []).map((agreement) => ({
      ...agreement,
      type: 'tenant' as const,
    })),
  ]);

  readonly activeAgreementsCount = computed(
    () =>
      this.allAgreements().filter((a) => {
        const s = (a.status || '').toLowerCase();
        return s === 'active' || s === 'commenced';
      }).length,
  );

  readonly statusDotClass = computed(() => {
    const s = (this.customer()?.status || 'active').toLowerCase();
    if (s === 'active') return 'bg-emerald-500 motion-safe:animate-pulse';
    if (s === 'inactive') return 'bg-amber-500';
    return 'bg-slate-400';
  });

  readonly phoneNumbers = computed<{ type: string; number: string }[]>(() => {
    const customer = this.customer();
    if (!customer) return [];
    return customer.phone_numbers?.length
      ? customer.phone_numbers
      : customer.phone
        ? [{ type: 'contact', number: customer.phone }]
        : [];
  });

  ngOnInit(): void {
    combineLatest([
      this.route.paramMap,
      this.branchContext.branchChanged$.pipe(startWith(null)),
      this.reload$.pipe(startWith(null)),
    ])
      .pipe(
        switchMap(([params]) => {
          const id = Number(params.get('id'));
          if (!id) {
            this.error.set('Invalid customer ID.');
            this.isLoading.set(false);
            return EMPTY;
          }
          if (!this.customer() || this.customer()?.id !== id) {
            this.isLoading.set(true);
          }
          this.error.set(null);
          return this.api.getCustomerProfile(id).pipe(
            catchError((err) => {
              this.error.set(err.message || 'Customer not found.');
              this.isLoading.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        this.customer.set(res.data.customer);
        this.profile.set(res.data.profile);
        this.isLoading.set(false);
      });
  }

  loadCustomer(): void {
    this.reload$.next();
  }

  getInitials(name?: string | null): string {
    if (!name || name.trim() === '') return 'CU';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  formatTitleCase(value?: string | null): string {
    if (!value || value.trim() === '') return '—';
    return value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  formatPhoneType(type?: string | null): string {
    const normalized = (type || '').trim().toLowerCase();
    if (normalized === 'whatsapp') return 'WhatsApp';
    if (!normalized) return 'Contact';
    return this.formatTitleCase(normalized);
  }

  agreementRoute(type: 'owner' | 'tenant', id: number): string[] {
    return type === 'owner'
      ? ['/app/owner-agreements', String(id)]
      : ['/app/tenant-agreements', String(id)];
  }

  receiptRoute(direction: string): string {
    return direction === 'inward' ? '/app/accounts/inward' : '/app/accounts/outward';
  }

  paymentLineParams(line: { line_type: string; id: number }): Record<string, number> {
    return line.line_type === 'scheduled' ? { payment_line: line.id } : {};
  }

  propertyAccent(status?: string | null): BmRecordCardAccent {
    const normalized = String(status || '').toLowerCase();
    if (normalized === 'occupied' || normalized === 'active' || normalized === 'available') {
      return 'emerald';
    }
    if (normalized === 'maintenance' || normalized === 'under_maintenance') {
      return 'amber';
    }
    if (normalized === 'inactive' || normalized === 'archived') {
      return 'rose';
    }
    return 'slate';
  }

  paymentStatusAccent(status?: string | null): BmRecordCardAccent {
    const normalized = String(status || '').toLowerCase();
    if (normalized === 'paid' || normalized === 'cleared' || normalized === 'completed') {
      return 'emerald';
    }
    if (normalized === 'overdue' || normalized === 'defaulted') {
      return 'rose';
    }
    if (normalized === 'partially_paid') {
      return 'amber';
    }
    return 'slate';
  }
}
