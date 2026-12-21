import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, combineLatest, of, startWith, switchMap } from 'rxjs';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmConfirmDialogComponent } from '../../shared/components/bm-confirm-dialog/bm-confirm-dialog.component';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmModalComponent } from '../../shared/components/bm-modal/bm-modal.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import {
  BmRecordCardAccent,
  BmRecordCardComponent,
} from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { BmReceiptChequeModalComponent } from '../../shared/components/bm-receipt-cheque-modal/bm-receipt-cheque-modal.component';
import {
  BmAgreementPrintSheetComponent,
  PrintableParty,
} from '../../shared/components/bm-agreement-print-sheet/bm-agreement-print-sheet.component';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { TenantAgreementsApiService } from '../../core/api/tenant-agreements-api.service';
import { AccountTransaction } from '../../core/api/accounts-api.service';
import {
  TenantAgreement,
  TenantAgreementPropertyItem,
  AgreementInstallment,
  formatAgreementPurpose,
  resolveAgreementPaymentDirection,
} from '../../shared/models/agreement.models';
import type { PaymentReceipt } from '../../shared/models/payment.models';
import { formatUaeDate, uaeDateInput } from '../../shared/utils/uae-formatters';
import { formatPaymentFrequency } from '../../shared/utils/installment-generator';
import { unitNumberTypeLabel } from '../../shared/models/property.models';

interface LeasedPropertyView {
  id: number;
  name: string;
  propertyCode: string;
  unitNumber: string;
  unitNumberType: 'makkani' | 'title_deed' | 'property' | 'unit';
  propertyType: string;
  status: string;
  address: string;
  roomLabels: string[];
}

@Component({
  selector: 'bm-tenant-agreement-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmConfirmDialogComponent,
    BmModalComponent,
    BmMoneyComponent,
    BmStatusBadgeComponent,
    BmRecordCardComponent,
    BmReceiptChequeModalComponent,
    BmAgreementPrintSheetComponent,
  ],
  styles: [
    `
      @media print {
        .agreement-screen {
          display: none !important;
        }
        :host {
          display: block !important;
          color: #000 !important;
          background: #fff !important;
        }
        :host ::ng-deep .agreement-print-sheet {
          display: block !important;
          width: 210mm !important;
          margin: 0 !important;
          padding: 12mm 8mm !important;
        }
      }
    `,
  ],
  template: `
    @if (isLoading()) {
      <bm-loading-state type="detail"></bm-loading-state>
    } @else if (error()) {
      <bm-error-state [message]="error()!" (retry)="loadAgreement()"></bm-error-state>
    } @else if (agreement()) {
      <div class="agreement-screen max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <!-- Bento 3-Grid Hero Header -->
        <div class="space-y-4 mb-6">
          <!-- Top Navigation & Action Toolbar -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <a
              routerLink="/app/tenant-agreements"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition"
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
              <span>Back to Tenant Agreements</span>
            </a>

            <!-- Primary Action Controls -->
            <div class="flex items-center gap-2 flex-wrap">
              @if (agreement()!.status === 'draft') {
                <button
                  type="button"
                  (click)="transition('pending_approval')"
                  [disabled]="isActioning()"
                  class="bm-btn bm-btn-primary text-xs font-semibold py-1.5 px-3"
                >
                  Submit for Approval
                </button>
                <a
                  [routerLink]="['/app/tenant-agreements', agreement()!.id, 'edit']"
                  class="bm-btn bm-btn-secondary text-xs py-1.5 px-3"
                >
                  Edit
                </a>
              }
              @if (agreement()!.status === 'pending_approval') {
                <button
                  type="button"
                  (click)="confirmAndTransition('approved')"
                  [disabled]="isActioning()"
                  class="bm-btn bm-btn-primary text-xs font-semibold py-1.5 px-3"
                >
                  Approve Lease
                </button>
                <a
                  [routerLink]="['/app/tenant-agreements', agreement()!.id, 'edit']"
                  class="bm-btn bm-btn-secondary text-xs py-1.5 px-3"
                  >Edit</a
                >
              }
              @if (agreement()!.status === 'approved') {
                <button
                  type="button"
                  (click)="confirmAndTransition('commenced')"
                  [disabled]="isActioning()"
                  class="bm-btn bm-btn-primary text-xs font-semibold py-1.5 px-3"
                >
                  Commence Lease
                </button>
              }
              @if (agreement()!.status === 'commenced') {
                <button
                  type="button"
                  (click)="openHoldModal()"
                  [disabled]="isActioning()"
                  class="bm-btn bm-btn-secondary text-xs py-1.5 px-3"
                >
                  Put On Hold
                </button>
              }
              @if (agreement()!.status === 'on_hold') {
                <button
                  type="button"
                  (click)="transition('commenced')"
                  [disabled]="isActioning()"
                  class="bm-btn bm-btn-primary text-xs font-semibold py-1.5 px-3"
                >
                  Resume Agreement
                </button>
              }
              <button
                type="button"
                (click)="printAgreement()"
                class="bm-btn bm-btn-secondary text-xs py-1.5 px-3"
              >
                Print
              </button>

              <!-- More Options -->
              <div class="relative" #moreMenuContainer>
                <button
                  type="button"
                  (click)="showMoreMenu.set(!showMoreMenu())"
                  [attr.aria-expanded]="showMoreMenu()"
                  aria-haspopup="menu"
                  class="bm-btn bm-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                >
                  <span>More</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-3.5 w-3.5 text-slate-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>
                @if (showMoreMenu()) {
                  <div
                    role="menu"
                    class="absolute left-0 sm:left-auto sm:right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-30 text-xs"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      (click)="openDisputeModal(); showMoreMenu.set(false)"
                      class="w-full text-left px-4 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2 font-medium"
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
                          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                        />
                      </svg>
                      <span>Raise Dispute</span>
                    </button>
                    @if (canPostPayments()) {
                      <button
                        type="button"
                        role="menuitem"
                        (click)="addExtraPayment(); showMoreMenu.set(false)"
                        class="w-full text-left px-4 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2 font-medium"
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
                            d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                          />
                        </svg>
                        <span>Add Payment Line</span>
                      </button>
                    }
                    @if (agreement()!.available_actions?.includes('extend')) {
                      <button
                        type="button"
                        role="menuitem"
                        (click)="openExtendModal(); showMoreMenu.set(false)"
                        class="w-full text-left px-4 py-2 hover:bg-slate-50 text-slate-700 font-medium"
                      >
                        Extend Agreement
                      </button>
                    }
                    @if (agreement()!.available_actions?.includes('renew')) {
                      <button
                        type="button"
                        role="menuitem"
                        (click)="openRenewModal(); showMoreMenu.set(false)"
                        class="w-full text-left px-4 py-2 hover:bg-slate-50 text-slate-700 font-medium"
                      >
                        Renew Agreement
                      </button>
                    }
                    @if (
                      agreement()!.available_actions?.includes('terminate') ||
                      agreement()!.available_actions?.includes('cancel')
                    ) {
                      <div class="border-t border-slate-100 my-1"></div>
                      <button
                        type="button"
                        role="menuitem"
                        (click)="openTerminateDialog(); showMoreMenu.set(false)"
                        class="w-full text-left px-4 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 font-medium"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          class="h-4 w-4 text-rose-600"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                          />
                        </svg>
                        <span>{{
                          agreement()!.available_actions?.includes('cancel')
                            ? 'Cancel Agreement'
                            : 'Terminate Agreement'
                        }}</span>
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- BENTO HERO 3-GRID ASYMMETRIC LAYOUT -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
            <!-- Grid 1: Leased Asset & Tenant Profile Hero Card (lg:col-span-5) -->
            <div
              class="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white rounded-2xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between"
            >
              <div class="absolute -right-8 -bottom-8 opacity-10 pointer-events-none" aria-hidden="true">
                <svg class="w-48 h-48 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
              </div>

              <div>
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span
                    class="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  >
                    TENANT LEASE CONTRACT
                  </span>
                  <bm-status-badge [status]="agreement()!.status"></bm-status-badge>
                </div>

                <h1 class="text-2xl font-black tracking-tight text-white flex items-baseline gap-2">
                  <span>{{ agreement()!.agreement_no }}</span>
                  @if (agreement()!.file_no) {
                    <span class="text-xs font-normal text-slate-300"
                      >File: {{ agreement()!.file_no }}</span
                    >
                  }
                </h1>

                <!-- Tenant & Property Compact Summary -->
                <div class="mt-4 pt-3 border-t border-slate-700/60 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span
                      class="text-[10px] font-semibold uppercase tracking-wider text-slate-300 block mb-0.5"
                      >Leasing Tenant</span
                    >
                    <div class="font-bold text-white text-sm truncate">{{ tenantName() }}</div>
                    @if (tenantCustomer()) {
                      <a
                        [routerLink]="['/app/customers', tenantCustomer()?.id]"
                        class="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:text-emerald-200 mt-1"
                      >
                        <span>Code: {{ tenantCustomer()?.customer_code }}</span>
                        <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M9 5l7 7-7 7"
                          />
                        </svg>
                      </a>
                    }
                  </div>

                  <div>
                    <span
                      class="text-[10px] font-semibold uppercase tracking-wider text-slate-300 block mb-0.5"
                      >Leased Properties</span
                    >
                    @if (leasedProperties().length === 1) {
                      <div class="font-bold text-white text-sm truncate">
                        {{ leasedProperties()[0].name }}
                      </div>
                      <a
                        [routerLink]="['/app/properties', leasedProperties()[0].id]"
                        class="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:text-emerald-200 mt-1"
                      >
                        <span>
                          {{
                            unitNumberTypeLabel(leasedProperties()[0].unitNumberType)
                          }} {{ leasedProperties()[0].unitNumber }}
                          @if (leasedProperties()[0].propertyCode !== '—') {
                            ({{ leasedProperties()[0].propertyCode }})
                          }
                        </span>
                        <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M9 5l7 7-7 7"
                          />
                        </svg>
                      </a>
                    } @else if (leasedProperties().length > 1) {
                      <div class="font-bold text-white text-sm">
                        {{ leasedProperties().length }} Properties Leased
                      </div>
                      <a
                        href="#leased-properties-section"
                        class="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:text-emerald-200 mt-1"
                      >
                        <span>View all {{ leasedProperties().length }} properties below</span>
                        <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </a>
                    } @else {
                      <div class="text-slate-300 italic">No asset linked</div>
                    }
                  </div>
                </div>
              </div>

              <div
                class="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between text-xs text-slate-300"
              >
                <span class="font-medium">Lease Term:</span>
                <span class="font-bold text-white tabular-nums"
                  >{{ formatDate(agreement()!.start_date) }} &rarr;
                  {{ formatDate(agreement()!.end_date) }}</span
                >
              </div>
            </div>

            <!-- Grid 2: Financial KPI Bento Cards (lg:col-span-4) -->
            <div class="lg:col-span-4 grid grid-cols-2 gap-3">
              <!-- Stat 1: Total Value -->
              <div
                class="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col justify-between"
              >
                <span class="text-[11px] font-semibold text-slate-600 uppercase tracking-wider"
                  >Total Rent</span
                >
                <div class="my-1 text-xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                  <bm-money
                    [amount]="agreement()!.total_amount"
                    [currency]="agreement()!.currency_code || 'AED'"
                    size="0.8em"
                  ></bm-money>
                </div>
                <span class="text-[11px] text-slate-600 font-medium">Contract Value</span>
              </div>

              <!-- Stat 2: Total Paid -->
              <div
                class="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col justify-between"
              >
                <span class="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider"
                  >Total Collected</span
                >
                <div class="my-1 text-xl font-extrabold text-emerald-700 tracking-tight tabular-nums">
                  <bm-money
                    [amount]="paidTotal()"
                    [currency]="agreement()!.currency_code || 'AED'"
                    size="0.8em"
                  ></bm-money>
                </div>
                <span class="text-[11px] text-emerald-700 font-medium">Paid Installments</span>
              </div>

              <!-- Stat 3: Balance -->
              <div
                class="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col justify-between"
              >
                <span class="text-[11px] font-semibold text-amber-700 uppercase tracking-wider"
                  >Balance Due</span
                >
                <div class="my-1 text-xl font-extrabold text-amber-700 tracking-tight tabular-nums">
                  <bm-money
                    [amount]="outstandingTotal()"
                    [currency]="agreement()!.currency_code || 'AED'"
                    size="0.8em"
                  ></bm-money>
                </div>
                <span class="text-[11px] text-amber-700 font-medium">Outstanding Balance</span>
              </div>

              <!-- Stat 4: Terms -->
              <div
                class="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col justify-between"
              >
                <span class="text-[11px] font-semibold text-slate-600 uppercase tracking-wider"
                  >Frequency & Mode</span
                >
                <div class="my-1">
                  <div class="text-base font-bold text-slate-900 capitalize">
                    {{ formatFrequency(agreement()!.payment_frequency) }}
                  </div>
                  <div class="text-xs font-semibold text-slate-600 capitalize mt-0.5">
                    {{ (agreement()!.payment_mode || '').replace('_', ' ') }}
                  </div>
                </div>
                <span class="text-[11px] text-slate-600 font-medium"
                  >{{ agreement()!.payment_count || 0 }} cycles</span
                >
              </div>
            </div>

            <!-- Grid 3: Quick Overview & Details Panel (lg:col-span-3) -->
            <div
              class="lg:col-span-3 bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col justify-between space-y-3"
            >
              <div>
                <div class="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                  <span class="text-xs font-bold text-slate-800 uppercase tracking-wider"
                    >Overview Highlights</span
                  >
                  <span class="text-[10px] text-slate-600 font-mono">{{
                    formatDate(agreement()!.created_at)
                  }}</span>
                </div>

                <div class="space-y-2 text-xs text-slate-600">
                  @if (agreement()!.purpose) {
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-slate-600">Purpose:</span>
                      <span class="font-semibold text-slate-900 text-right">{{
                        formatPurpose(agreement()!.purpose)
                      }}</span>
                    </div>
                  }
                  @if (agreement()!.utilities_paid_by) {
                    <div class="flex items-center justify-between">
                      <span class="text-slate-600">Utilities Paid By:</span>
                      <span class="font-semibold text-slate-900 capitalize">{{
                        agreement()!.utilities_paid_by
                      }}</span>
                    </div>
                  }
                  <div class="flex items-center justify-between">
                    <span class="text-slate-600">Installment Count:</span>
                    <span class="font-bold text-slate-900 tabular-nums"
                      >{{ agreement()!.payment_count }} cycles</span
                    >
                  </div>
                  <div class="flex items-center justify-between">
                    <span class="text-slate-600">Paid Count:</span>
                    <span class="font-bold text-emerald-700 tabular-nums"
                      >{{ paidCount() }} /
                      {{ agreement()!.installments?.length || 0 }}</span
                    >
                  </div>
                  @if (tenantCustomer()?.phone) {
                    <div class="flex items-center justify-between">
                      <span class="text-slate-600">Tenant Contact:</span>
                      <a
                        [href]="'tel:' + tenantCustomer()?.phone"
                        class="font-semibold text-emerald-700 hover:underline"
                        >{{ tenantCustomer()?.phone }}</a
                      >
                    </div>
                  }
                </div>
              </div>

              <div class="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span class="text-[11px] font-semibold text-slate-600"
                  >Currency: {{ agreement()!.currency_code || 'AED' }}</span
                >
                <button
                  type="button"
                  (click)="printAgreement()"
                  class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition flex items-center gap-1"
                >
                  <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                    />
                  </svg>
                  <span>Print Sheet</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- PAYMENT SCHEDULE SECTION -->
        <div class="bg-white rounded-[22px] p-6 lg:p-8 border border-slate-200/90 shadow-xs mb-8">
          <div class="flex items-center justify-between pb-4 mb-6 border-b border-slate-100">
            <div>
              <div class="flex items-center gap-2.5">
                <h2 class="text-lg font-semibold text-slate-900 tracking-tight">
                  Payment Schedule
                </h2>
                @if (isRefreshingPayments()) {
                  <span
                    class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60 animate-pulse"
                  >
                    <svg
                      class="animate-spin h-3 w-3 text-emerald-600"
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
                    Updating schedule…
                  </span>
                }
              </div>
              <p class="text-xs text-slate-600 font-normal mt-0.5">
                {{ agreement()!.installments?.length || 0 }} scheduled installments ·
                {{ paidCount() }} paid,
                {{ (agreement()!.installments?.length || 0) - paidCount() }}
                remaining
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6 pb-6 border-b border-slate-100">
            <div>
              <div class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                Scheduled Total
              </div>
              <div class="text-xl font-bold text-slate-900 tabular-nums">
                <bm-money
                  [amount]="scheduleTotal()"
                  [currency]="agreement()!.currency_code || 'AED'"
                ></bm-money>
              </div>
            </div>
            <div>
              <div class="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-1">
                Total Paid
              </div>
              <div class="text-xl font-bold text-emerald-700 tabular-nums">
                <bm-money
                  [amount]="paidTotal()"
                  [currency]="agreement()!.currency_code || 'AED'"
                ></bm-money>
              </div>
            </div>
            <div>
              <div class="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-1">
                Outstanding Balance
              </div>
              <div class="text-xl font-bold text-amber-700 tabular-nums">
                <bm-money
                  [amount]="outstandingTotal()"
                  [currency]="agreement()!.currency_code || 'AED'"
                ></bm-money>
              </div>
            </div>
          </div>

          <!-- Unified Responsive Card-Based Payment Schedule -->
          <div class="space-y-3">
            @for (item of agreement()!.installments || []; track item.id) {
              <bm-record-card [compact]="true" [accent]="installmentAccent(item.status)">
                <div card-header class="space-y-1.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-xs tabular-nums"
                    >
                      #{{ item.installment_no }}
                    </span>
                    <span
                      class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80 text-slate-700 text-[11px] font-semibold capitalize"
                    >
                      {{ installmentCategoryLabel(item) }}
                    </span>
                    <bm-status-badge [status]="item.direction"></bm-status-badge>
                    <bm-status-badge [status]="item.status"></bm-status-badge>
                  </div>
                  <div class="text-sm font-bold text-slate-900">
                    {{
                      item.particulars ||
                        item.notes ||
                        'Rent installment'
                    }}
                  </div>
                  @if (item.transaction_reference) {
                    <div class="text-[11px] font-mono text-slate-500 break-all">
                      {{ item.transaction_reference }}
                    </div>
                  }
                </div>

                <div card-actions class="flex flex-wrap items-center gap-2">
                  <div class="text-base font-extrabold text-slate-900 tabular-nums mr-1">
                    <bm-money
                      [amount]="item.amount"
                      [currency]="agreement()!.currency_code || 'AED'"
                      size="0.85em"
                    ></bm-money>
                  </div>
                  @if (canPostPayments()) {
                    @if (isPaidOrVoid(item) && !item.receipts?.length) {
                      <button
                        type="button"
                        (click)="openVoucherModal(item)"
                        title="View Receipt"
                        aria-label="View Receipt Voucher"
                        class="min-h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 inline-flex items-center gap-1.5 font-semibold text-xs transition shadow-2xs cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          class="h-3.5 w-3.5 text-emerald-700"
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
                        <span>View Receipt</span>
                        @if (item.receipt?.document_no) {
                          <span
                            class="text-[10px] bg-emerald-100/80 px-1.5 py-0.5 rounded text-emerald-800 font-mono"
                          >
                            {{ item.receipt!.document_no }}
                          </span>
                        }
                      </button>
                    }
                    @if (!isPaidOrVoid(item)) {
                      <button
                        type="button"
                        [disabled]="installmentProcessingId() === item.id"
                        (click)="
                          item.is_extra
                            ? confirmSetInstallmentStatus(item, 'paid')
                            : openPaymentModal(item.id)
                        "
                        title="Mark as Paid"
                        aria-label="Mark as Paid"
                        class="min-h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 inline-flex items-center gap-1.5 text-xs font-semibold transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                        <span>{{ item.is_extra ? 'Mark Paid' : 'Post Payment' }}</span>
                      </button>
                      @if (item.status !== 'defaulted') {
                        <button
                          type="button"
                          [disabled]="installmentProcessingId() === item.id"
                          (click)="confirmSetInstallmentStatus(item, 'defaulted')"
                          title="Mark as Defaulted"
                          aria-label="Mark as Defaulted"
                          class="min-h-9 px-3 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70 inline-flex items-center gap-1.5 text-xs font-semibold transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                            />
                          </svg>
                          <span>Mark Defaulted</span>
                        </button>
                      }
                    }
                  }
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Due Date
                    </div>
                    <div class="mt-1 font-semibold text-slate-900 tabular-nums">
                      {{ formatDate(item.due_date) }}
                    </div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Paid Amount
                    </div>
                    <div class="mt-1 font-semibold text-emerald-700 tabular-nums">
                      <bm-money
                        [amount]="item.paid_amount"
                        [currency]="agreement()!.currency_code || 'AED'"
                        size="0.85em"
                      ></bm-money>
                    </div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Outstanding Balance
                    </div>
                    <div class="mt-1 font-semibold text-slate-900 tabular-nums">
                      <bm-money
                        [amount]="item.balance"
                        [currency]="agreement()!.currency_code || 'AED'"
                        size="0.85em"
                      ></bm-money>
                    </div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Payment Mode / Reference
                    </div>
                    <div class="mt-1 flex flex-wrap items-center gap-1.5">
                      <bm-status-badge [status]="item.payment_mode || 'cash'"></bm-status-badge>
                      @if (item.notes) {
                        <span class="text-[11px] text-slate-600 truncate">{{ item.notes }}</span>
                      }
                    </div>
                  </div>
                </div>

                @if (item.receipts?.length) {
                  <div card-footer class="flex flex-wrap items-center gap-2">
                    <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Receipts:
                    </span>
                    @for (receipt of item.receipts; track receipt.id) {
                      <button
                        type="button"
                        (click)="openVoucherModal(item, receipt)"
                        [attr.aria-label]="'View and print voucher ' + receipt.document_no"
                        class="min-h-8 px-2.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition"
                      >
                        <span>View / Print</span>
                        <span class="font-mono text-[11px]">{{ receipt.document_no }}</span>
                      </button>
                    }
                  </div>
                }
              </bm-record-card>
            } @empty {
              <div
                class="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-600 font-medium"
              >
                No payment schedule installments found.
              </div>
            }
          </div>
        </div>

        <!-- LEASED PROPERTIES & ROOMS SECTION -->
        @defer (on viewport) {
          <div
            id="leased-properties-section"
            class="bg-white rounded-[22px] p-6 lg:p-8 border border-slate-200/90 shadow-xs mb-8"
          >
            <div
              class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 mb-6 border-b border-slate-100"
            >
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
                      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                    />
                  </svg>
                </div>
                <div>
                  <div class="flex items-center gap-2.5">
                    <h2 class="text-lg font-semibold text-slate-900 tracking-tight">
                      Leased Properties & Rooms
                    </h2>
                    <span
                      class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                    >
                      {{ leasedProperties().length }}
                      {{ leasedProperties().length === 1 ? 'Property' : 'Properties' }}
                    </span>
                  </div>
                  <p class="text-xs text-slate-600 font-normal mt-0.5">
                    All properties and assigned rooms covered under lease #{{ agreement()!.agreement_no }}
                  </p>
                </div>
              </div>

              @if (leasedProperties().length > 1) {
                <div class="relative max-w-xs w-full sm:w-auto">
                  <input
                    type="text"
                    aria-label="Search leased properties"
                    [ngModel]="propertySearchQuery()"
                    (ngModelChange)="propertySearchQuery.set($event)"
                    placeholder="Search properties by name, code, or unit..."
                    class="bm-input text-xs pl-8 py-1.5 rounded-xl border-slate-200"
                  />
                  <svg
                    class="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5"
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
              }
            </div>

            @if (filteredProperties().length > 0) {
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                @for (prop of filteredProperties(); track prop.id) {
                  <div
                    class="group bg-gradient-to-br from-white via-slate-50/50 to-slate-50 rounded-2xl border border-slate-200/90 p-4 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all duration-200 flex flex-col justify-between"
                  >
                    <div>
                      <div class="flex items-start justify-between gap-2 mb-2">
                        <div class="min-w-0">
                          <h3
                            class="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition-colors truncate"
                          >
                            {{ prop.name }}
                          </h3>
                          <span class="text-[11px] font-mono text-slate-600 block truncate">
                            Code: {{ prop.propertyCode }}
                          </span>
                        </div>
                        <bm-status-badge [status]="prop.status"></bm-status-badge>
                      </div>

                      <div
                        class="mt-3 py-2.5 px-3 rounded-xl bg-slate-100/80 grid grid-cols-2 gap-2 text-xs border border-slate-200/50"
                      >
                        <div>
                          <span
                            class="text-[10px] font-semibold text-slate-600 uppercase tracking-wider block"
                            >{{ unitNumberTypeLabel(prop.unitNumberType) }}</span
                          >
                          <span class="font-bold text-slate-800">{{ prop.unitNumber }}</span>
                        </div>
                        <div>
                          <span
                            class="text-[10px] font-semibold text-slate-600 uppercase tracking-wider block"
                            >Type</span
                          >
                          <span class="font-medium text-slate-700 capitalize">{{
                            prop.propertyType
                          }}</span>
                        </div>
                        @if (prop.address) {
                          <div
                            class="col-span-2 pt-1 border-t border-slate-200/60 text-[11px] text-slate-600 truncate"
                          >
                            <span class="font-medium">Location:</span> {{ prop.address }}
                          </div>
                        }
                      </div>

                      @if (prop.roomLabels.length > 0) {
                        <div class="mt-3 pt-2.5 border-t border-slate-100">
                          <span
                            class="text-[10px] font-semibold uppercase tracking-wider text-slate-600 block mb-1.5"
                            >Leased Rooms</span
                          >
                          <div class="flex flex-wrap gap-1.5">
                            @for (roomLabel of prop.roomLabels; track roomLabel) {
                              <span
                                class="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-semibold"
                              >
                                {{ roomLabel }}
                              </span>
                            }
                          </div>
                        </div>
                      }
                    </div>

                    <div
                      class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs"
                    >
                      <span class="text-slate-600 text-[11px] font-medium">Leased Asset</span>
                      <a
                        [routerLink]="['/app/properties', prop.id]"
                        class="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 transition"
                      >
                        <span>View Property</span>
                        <svg
                          class="w-3.5 h-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M9 5l7 7-7 7"
                          />
                        </svg>
                      </a>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div
                class="p-8 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-200 text-slate-600 text-xs"
              >
                @if (leasedProperties().length === 0) {
                  <span>No properties linked to this tenant lease agreement.</span>
                } @else {
                  <span>No properties match your search filter "{{ propertySearchQuery() }}".</span>
                }
              </div>
            }
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }

        <!-- CONTRACT SPECIFICATIONS & FACILITIES -->
        @if (contractSpecificationItems().length > 0) {
          <div class="bg-white rounded-[22px] p-6 border border-slate-200/90 shadow-xs mb-6">
            <h2 class="text-sm font-bold text-slate-900 tracking-tight mb-3">
              Contract Specifications & Facilities
            </h2>
            <dl class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
              @for (spec of contractSpecificationItems(); track spec.label) {
                <div class="rounded-xl bg-slate-50 border border-slate-200/60 px-3 py-2.5">
                  <dt class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {{ spec.label }}
                  </dt>
                  <dd class="mt-0.5 font-semibold text-slate-900 capitalize">
                    {{ spec.value }}
                  </dd>
                </div>
              }
            </dl>
          </div>
        }

        <!-- NOTES & DISPUTES LOWER SECTION -->
        @defer (on viewport) {
          @if (
            agreement()!.furniture_provided ||
            agreement()!.terms_text ||
            agreement()!.notes ||
            (agreement()!.disputes || []).length > 0
          ) {
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
              @if (agreement()!.furniture_provided) {
                <div class="bg-white rounded-[22px] p-6 border border-slate-200/90 shadow-xs">
                  <h2 class="text-sm font-semibold text-slate-900 tracking-tight mb-2">
                    Furniture Provided
                  </h2>
                  <p class="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {{ agreement()!.furniture_provided }}
                  </p>
                </div>
              }

              @if (agreement()!.terms_text) {
                <div class="bg-white rounded-[22px] p-6 border border-slate-200/90 shadow-xs">
                  <h2 class="text-sm font-semibold text-slate-900 tracking-tight mb-2">
                    Additional Terms
                  </h2>
                  <p class="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {{ agreement()!.terms_text }}
                  </p>
                </div>
              }

              @if (agreement()!.notes) {
                <div class="bg-white rounded-[22px] p-6 border border-slate-200/90 shadow-xs">
                  <h2 class="text-sm font-semibold text-slate-900 tracking-tight mb-2">
                    Internal Notes & Special Conditions
                  </h2>
                  <p class="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {{ agreement()!.notes }}
                  </p>
                </div>
              }

              @if ((agreement()!.disputes || []).length > 0) {
                <div class="bg-white rounded-[22px] p-6 border border-slate-200/90 shadow-xs">
                  <h2 class="text-sm font-semibold text-slate-900 tracking-tight mb-3">
                    Dispute Log & Resolution Updates
                  </h2>
                  @for (dispute of agreement()!.disputes || []; track dispute.id) {
                    <div
                      class="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 text-xs space-y-1.5 mb-3"
                    >
                      <div class="flex items-center justify-between font-semibold text-amber-950">
                        <span>{{ dispute.subject }}</span>
                        <bm-status-badge [status]="dispute.status"></bm-status-badge>
                      </div>
                      <p class="text-slate-700">{{ dispute.description }}</p>
                      @if ((dispute.comments || []).length > 0) {
                        <div class="mt-3 pt-3 border-t border-amber-200/70 space-y-2">
                          <div
                            class="text-[10px] font-semibold uppercase tracking-wide text-amber-800"
                          >
                            Updates
                          </div>
                          @for (comment of dispute.comments || []; track $any(comment).id ?? $index) {
                            <div
                              class="rounded-lg bg-white/70 border border-amber-100 px-3 py-2 text-slate-700"
                            >
                              <div>{{ comment.comment }}</div>
                              <div class="text-[10px] text-slate-600 mt-1">
                                {{ formatDate(comment.created_at) }}
                              </div>
                            </div>
                          }
                        </div>
                      }
                      <button
                        type="button"
                        class="text-xs font-semibold text-emerald-700 hover:underline pt-1"
                        (click)="openCommentModal(dispute.id)"
                      >
                        + Add Comment
                      </button>
                    </div>
                  }
                </div>
              }
            </div>
          }
        } @placeholder {
          <div aria-hidden="true"></div>
        }

        <!-- 1. Post Payment Modal -->
        @defer (when paymentModalOpen()) {
          <bm-modal
            [isOpen]="paymentModalOpen()"
            title="Record Tenant Payment"
            [busy]="paymentPosting()"
            [error]="modalError()"
            (closed)="closePaymentModal()"
          >
            <form id="tenantPostPaymentForm" (ngSubmit)="submitPayment()" class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <label class="font-semibold text-slate-700"
                >Amount<input
                  [(ngModel)]="paymentAmount"
                  name="paymentAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  class="bm-input mt-1"
              /></label>
              <label class="font-semibold text-slate-700"
                >Transaction date<input
                  [(ngModel)]="paymentDate"
                  name="paymentDate"
                  type="date"
                  required
                  class="bm-input mt-1"
              /></label>
              <label class="font-semibold text-slate-700"
                >Payment mode<select
                  [(ngModel)]="paymentMode"
                  name="paymentMode"
                  (ngModelChange)="updatePaymentRemarks()"
                  class="bm-input mt-1"
                >
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select></label
              >
              @if (paymentMode === 'cheque') {
                <label class="font-semibold text-slate-700"
                  >Cheque number<input
                    [(ngModel)]="chequeNo"
                    name="chequeNo"
                    (ngModelChange)="updatePaymentRemarks()"
                    required
                    class="bm-input mt-1" /></label
                ><label class="font-semibold text-slate-700"
                  >Cheque date<input
                    [(ngModel)]="chequeDate"
                    name="chequeDate"
                    type="date"
                    required
                    class="bm-input mt-1" /></label
                ><label class="font-semibold text-slate-700"
                  >Bank name<input [(ngModel)]="bankName" name="bankName" class="bm-input mt-1"
                /></label>
              }
              @if (paymentMode === 'bank_transfer') {
                <label class="font-semibold text-slate-700"
                  >Bank reference<input
                    [(ngModel)]="bankReference"
                    name="bankReference"
                    (ngModelChange)="updatePaymentRemarks()"
                    required
                    class="bm-input mt-1" /></label
                ><label class="font-semibold text-slate-700"
                  >Transfer date<input
                    [(ngModel)]="transferDate"
                    name="transferDate"
                    type="date"
                    required
                    class="bm-input mt-1" /></label
                ><label class="font-semibold text-slate-700"
                  >Bank name<input [(ngModel)]="bankName" name="bankName" class="bm-input mt-1"
                /></label>
              }
              <label class="font-semibold text-slate-700 md:col-span-2"
                >Remarks<textarea
                  [(ngModel)]="paymentRemarks"
                  name="paymentRemarks"
                  rows="2"
                  class="bm-input mt-1 !h-auto p-2.5"
                ></textarea>
              </label>
            </form>
            <ng-container modal-footer>
              <button
                type="button"
                (click)="closePaymentModal()"
                [disabled]="paymentPosting()"
                class="bm-btn bm-btn-secondary text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="tenantPostPaymentForm"
                [disabled]="
                  paymentPosting() ||
                  paymentAmount <= 0 ||
                  !paymentDate ||
                  (paymentMode === 'cheque' && (!chequeNo.trim() || !chequeDate)) ||
                  (paymentMode === 'bank_transfer' && (!bankReference.trim() || !transferDate))
                "
                class="bm-btn bm-btn-primary text-xs rounded-xl shadow-2xs"
              >
                <span>{{ paymentPosting() ? 'Posting…' : 'Post Payment' }}</span>
              </button>
            </ng-container>
          </bm-modal>
        }

        <!-- 2. Add Extra Payment Line Modal -->
        @defer (when paymentLineOpen()) {
          <bm-modal
            [isOpen]="paymentLineOpen()"
            title="Add Payment Line"
            size="lg"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closePaymentLineModal()"
          >
            <form id="tenantExtraPaymentForm" (ngSubmit)="saveExtraPayment()" class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label for="tenantPlDirection" class="block font-semibold text-slate-700 mb-1">Direction</label>
                <select
                  id="tenantPlDirection"
                  [(ngModel)]="paymentLine.direction"
                  name="plDirection"
                  [disabled]="true"
                  class="bm-input bg-slate-50 text-slate-600 cursor-not-allowed"
                >
                  <option value="inward">Inward</option>
                  <option value="outward">Outward</option>
                </select>
                <p class="mt-1 text-[10px] text-slate-500">
                  Sewage charges post outward, office charges post inward, others follow agreement type.
                </p>
              </div>
              <div>
                <label for="tenantPlCategory" class="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  id="tenantPlCategory"
                  [(ngModel)]="paymentLine.category"
                  (ngModelChange)="onPaymentLineCategoryChange($event)"
                  name="plCategory"
                  required
                  class="bm-input"
                >
                  <option value="" disabled>Select category</option>
                  <option value="commission">Commission</option>
                  <option value="office_charges">Office Charges</option>
                  <option value="sewage_charges">Sewage Charges</option>
                  <option value="security_deposit">Security Deposit</option>
                  <option value="maintenance_charges">Maintenance Charges</option>
                  <option value="others">Others</option>
                </select>
              </div>
              <div>
                <label for="tenantPlParticulars" class="block font-semibold text-slate-700 mb-1">Particulars</label>
                <input
                  id="tenantPlParticulars"
                  [(ngModel)]="paymentLine.particulars"
                  name="plParticulars"
                  required
                  class="bm-input"
                  placeholder="Line description"
                />
                <div class="mt-1 text-[10px] text-slate-600">
                  Transaction reference: {{ extraPaymentReference() }}
                </div>
              </div>
              <div>
                <label for="tenantPlAmount" class="block font-semibold text-slate-700 mb-1">Amount</label>
                <input
                  id="tenantPlAmount"
                  [(ngModel)]="paymentLine.amount"
                  name="plAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  class="bm-input"
                />
              </div>
              <div>
                <label for="tenantPlDueDate" class="block font-semibold text-slate-700 mb-1">Due Date</label>
                <input id="tenantPlDueDate" [(ngModel)]="paymentLine.due_date" name="plDueDate" type="date" required class="bm-input" />
              </div>
              <div>
                <label for="tenantPlMode" class="block font-semibold text-slate-700 mb-1">Payment Mode</label>
                <select id="tenantPlMode" [(ngModel)]="paymentLine.payment_mode" name="plMode" class="bm-input">
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              @if (paymentLine.payment_mode === 'cheque') {
                <div>
                  <label for="tenantPlChequeNo" class="block font-semibold text-slate-700 mb-1">Cheque Number</label>
                  <input id="tenantPlChequeNo" [(ngModel)]="paymentLine.cheque_no" name="plChequeNo" class="bm-input" required />
                </div>
                <div>
                  <label for="tenantPlChequeDate" class="block font-semibold text-slate-700 mb-1">Cheque Date</label>
                  <input
                    id="tenantPlChequeDate"
                    [(ngModel)]="paymentLine.cheque_date"
                    name="plChequeDate"
                    type="date"
                    class="bm-input"
                    required
                  />
                </div>
                <div>
                  <label for="tenantPlChequeBank" class="block font-semibold text-slate-700 mb-1">Bank Name</label>
                  <input id="tenantPlChequeBank" [(ngModel)]="paymentLine.bank_name" name="plBankName" class="bm-input" />
                </div>
              }
              @if (paymentLine.payment_mode === 'bank_transfer') {
                <div>
                  <label for="tenantPlBankRef" class="block font-semibold text-slate-700 mb-1">Bank Reference</label>
                  <input id="tenantPlBankRef" [(ngModel)]="paymentLine.bank_reference" name="plBankRef" class="bm-input" required />
                </div>
                <div>
                  <label for="tenantPlTransferDate" class="block font-semibold text-slate-700 mb-1">Transfer Date</label>
                  <input
                    id="tenantPlTransferDate"
                    [(ngModel)]="paymentLine.transfer_date"
                    name="plTransferDate"
                    type="date"
                    class="bm-input"
                    required
                  />
                </div>
                <div>
                  <label for="tenantPlTransferBank" class="block font-semibold text-slate-700 mb-1">Bank Name</label>
                  <input id="tenantPlTransferBank" [(ngModel)]="paymentLine.bank_name" name="plTransferBankName" class="bm-input" />
                </div>
              }
              <div class="md:col-span-2">
                <label for="tenantPlTerms" class="block font-semibold text-slate-700 mb-1">Terms / Notes</label>
                <textarea
                  id="tenantPlTerms"
                  [(ngModel)]="paymentLine.terms"
                  name="plTerms"
                  rows="3"
                  class="bm-input !h-auto p-2.5"
                ></textarea>
              </div>
            </form>
            <ng-container modal-footer>
              <button
                type="button"
                (click)="closePaymentLineModal()"
                [disabled]="submittingModal()"
                class="bm-btn bm-btn-secondary text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="tenantExtraPaymentForm"
                [disabled]="!canSaveExtraPayment() || submittingModal()"
                class="bm-btn bm-btn-primary text-xs rounded-xl shadow-2xs"
              >
                {{ submittingModal() ? 'Saving…' : 'Save Payment Line' }}
              </button>
            </ng-container>
          </bm-modal>
        }

        <!-- 3. Put Agreement On Hold Modal -->
        @defer (when holdModalOpen()) {
          <bm-modal
            [isOpen]="holdModalOpen()"
            title="Put Agreement On Hold"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closeHoldModal()"
          >
            <form id="tenantHoldForm" (ngSubmit)="submitHold()">
              <label class="block text-xs font-semibold text-slate-700"
                >Reason for hold<textarea
                  [(ngModel)]="holdReason"
                  name="holdReason"
                  required
                  rows="4"
                  class="bm-input mt-1 !h-auto p-2.5"
                  placeholder="Explain why this agreement is being put on hold"
                ></textarea>
              </label>
            </form>
            <ng-container modal-footer>
              <button
                type="button"
                (click)="closeHoldModal()"
                [disabled]="submittingModal()"
                class="bm-btn bm-btn-secondary text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="tenantHoldForm"
                [disabled]="!holdReason.trim() || submittingModal()"
                class="bm-btn bm-btn-primary text-xs rounded-xl shadow-2xs"
              >
                {{ submittingModal() ? 'Saving…' : 'Put On Hold' }}
              </button>
            </ng-container>
          </bm-modal>
        }

        <!-- 4. Extend Agreement Modal -->
        @defer (when extendModalOpen()) {
          <bm-modal
            [isOpen]="extendModalOpen()"
            title="Extend Tenant Agreement"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closeExtendModal()"
          >
            <form id="tenantExtendForm" (ngSubmit)="submitExtend()" class="space-y-4">
              <label class="block text-xs font-semibold text-slate-700"
                >New end date<input
                  [(ngModel)]="newEndDate"
                  name="newEndDate"
                  type="date"
                  required
                  class="bm-input mt-1"
              /></label>
              <label class="block text-xs font-semibold text-slate-700"
                >Reason<textarea
                  [(ngModel)]="extensionReason"
                  name="extensionReason"
                  required
                  rows="3"
                  class="bm-input mt-1 !h-auto p-2.5"
                ></textarea>
              </label>
            </form>
            <ng-container modal-footer>
              <button
                type="button"
                (click)="closeExtendModal()"
                [disabled]="submittingModal()"
                class="bm-btn bm-btn-secondary text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="tenantExtendForm"
                [disabled]="!newEndDate || !extensionReason.trim() || submittingModal()"
                class="bm-btn bm-btn-primary text-xs rounded-xl shadow-2xs"
              >
                {{ submittingModal() ? 'Extending…' : 'Extend' }}
              </button>
            </ng-container>
          </bm-modal>
        }

        <!-- 5. Renew Agreement Modal -->
        @defer (when renewModalOpen()) {
          <bm-modal
            [isOpen]="renewModalOpen()"
            title="Renew Tenant Agreement"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closeRenewModal()"
          >
            <form id="tenantRenewForm" (ngSubmit)="submitRenew()" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label class="block text-xs font-semibold text-slate-700"
                >Start date<input
                  [(ngModel)]="renewStartDate"
                  name="renewStartDate"
                  type="date"
                  required
                  class="bm-input mt-1"
              /></label>
              <label class="block text-xs font-semibold text-slate-700"
                >End date<input
                  [(ngModel)]="renewEndDate"
                  name="renewEndDate"
                  type="date"
                  required
                  class="bm-input mt-1"
              /></label>
            </form>
            <ng-container modal-footer>
              <button
                type="button"
                (click)="closeRenewModal()"
                [disabled]="submittingModal()"
                class="bm-btn bm-btn-secondary text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="tenantRenewForm"
                [disabled]="!renewStartDate || !renewEndDate || submittingModal()"
                class="bm-btn bm-btn-primary text-xs rounded-xl shadow-2xs"
              >
                {{ submittingModal() ? 'Creating…' : 'Create Renewal' }}
              </button>
            </ng-container>
          </bm-modal>
        }

        <!-- 6. Raise Dispute Modal -->
        @defer (when disputeModalOpen()) {
          <bm-modal
            [isOpen]="disputeModalOpen()"
            title="Raise Dispute"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closeDisputeModal()"
          >
            <form id="tenantDisputeForm" (ngSubmit)="submitDispute()" class="space-y-4">
              <label class="block text-xs font-semibold text-slate-700"
                >Subject<input
                  [(ngModel)]="disputeSubject"
                  name="disputeSubject"
                  required
                  class="bm-input mt-1"
                  placeholder="Dispute subject"
              /></label>
              <label class="block text-xs font-semibold text-slate-700"
                >Details<textarea
                  [(ngModel)]="disputeDescription"
                  name="disputeDescription"
                  required
                  rows="4"
                  class="bm-input mt-1 !h-auto p-2.5"
                  placeholder="Describe the dispute"
                ></textarea>
              </label>
            </form>
            <ng-container modal-footer>
              <button
                type="button"
                (click)="closeDisputeModal()"
                [disabled]="submittingModal()"
                class="bm-btn bm-btn-secondary text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="tenantDisputeForm"
                [disabled]="!disputeSubject.trim() || !disputeDescription.trim() || submittingModal()"
                class="bm-btn bm-btn-primary text-xs rounded-xl shadow-2xs"
              >
                {{ submittingModal() ? 'Submitting…' : 'Raise Dispute' }}
              </button>
            </ng-container>
          </bm-modal>
        }

        <!-- 7. Add Dispute Comment Modal -->
        @defer (when commentModalOpen()) {
          <bm-modal
            [isOpen]="commentModalOpen()"
            title="Add Dispute Comment"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closeCommentModal()"
          >
            <form id="tenantCommentForm" (ngSubmit)="submitComment()">
              <label class="block text-xs font-semibold text-slate-700"
                >Update<textarea
                  [(ngModel)]="disputeComment"
                  name="disputeComment"
                  required
                  rows="4"
                  class="bm-input mt-1 !h-auto p-2.5"
                  placeholder="Record the latest update"
                ></textarea>
              </label>
            </form>
            <ng-container modal-footer>
              <button
                type="button"
                (click)="closeCommentModal()"
                [disabled]="submittingModal()"
                class="bm-btn bm-btn-secondary text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="tenantCommentForm"
                [disabled]="!disputeComment.trim() || submittingModal()"
                class="bm-btn bm-btn-primary text-xs rounded-xl shadow-2xs"
              >
                {{ submittingModal() ? 'Saving…' : 'Add Comment' }}
              </button>
            </ng-container>
          </bm-modal>
        }

        <!-- Terminate Confirmation Dialog -->
        @defer (when confirmTerminateDialog()) {
          <bm-confirm-dialog
            [isOpen]="confirmTerminateDialog()"
            title="Terminate Lease Agreement"
            message="Are you sure you want to terminate this tenant lease agreement? This action cannot be undone."
            confirmLabel="Terminate Agreement"
            [isDanger]="true"
            [isSubmitting]="isActioning()"
            [errorMessage]="terminateError()"
            (confirm)="executeTerminate()"
            (cancel)="closeTerminateDialog()"
          ></bm-confirm-dialog>
        }

        <!-- Receipt / Cheque Voucher View Modal -->
        @defer (when selectedVoucherTransaction() !== null) {
          <bm-receipt-cheque-modal
            [isOpen]="selectedVoucherTransaction() !== null"
            [transaction]="selectedVoucherTransaction()"
            (close)="selectedVoucherTransaction.set(null)"
          ></bm-receipt-cheque-modal>
        }
      </div>
      @defer (on idle) {
        <bm-agreement-print-sheet
          [agreement]="agreement()!"
          firstPartyName="BAITHUL MADEENA REAL ESTATE"
          firstPartyRole="Lessor / المؤجر"
          [firstParty]="businessPrintParty()"
          [secondPartyName]="tenantName()"
          secondPartyRole="Tenant / المستأجر"
          [secondParty]="tenantPrintParty()"
          [branch]="branchContext.activeBranch()"
          [properties]="propertiesList()"
        ></bm-agreement-print-sheet>
      }
    }
  `,
})
export class TenantAgreementDetailComponent implements OnInit {
  readonly unitNumberTypeLabel = unitNumberTypeLabel;
  private api = inject(TenantAgreementsApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly branchContext = inject(BranchContextService);
  private toast = inject(BmToastService);
  private confirmService = inject(BmConfirmService);
  private destroyRef = inject(DestroyRef);

  @ViewChild(BmAgreementPrintSheetComponent) private printSheet?: BmAgreementPrintSheetComponent;
  @ViewChild('moreMenuContainer') private moreMenuContainer?: ElementRef<HTMLElement>;

  private readonly refreshTrigger$ = new Subject<boolean>();
  private loadedAgreementId: number | null = null;
  private profileActionHandled = false;

  agreement = signal<TenantAgreement | null>(null);
  selectedVoucherTransaction = signal<AccountTransaction | null>(null);
  isLoading = signal(true);
  isRefreshingPayments = signal(false);
  isActioning = signal(false);
  submittingModal = signal(false);
  showMoreMenu = signal(false);
  installmentProcessingId = signal<number | string | null>(null);

  error = signal<string | null>(null);
  modalError = signal<string | null>(null);
  terminateError = signal<string | null>(null);

  paymentModalOpen = signal(false);
  paymentPosting = signal(false);
  paymentItemId = 0;
  paymentAmount = 0;
  paymentDate = uaeDateInput();
  paymentMode: 'cash' | 'cheque' | 'bank_transfer' = 'cash';
  paymentRemarks = '';
  chequeNo = '';
  chequeDate = uaeDateInput();
  bankName = '';
  bankReference = '';
  transferDate = uaeDateInput();

  formatFrequency(frequency?: string | null): string {
    return formatPaymentFrequency(frequency);
  }

  formatPurpose(value?: string | null): string {
    return formatAgreementPurpose(value);
  }

  contractSpecificationItems = computed(() => {
    const agr = this.agreement();
    if (!agr) return [] as Array<{ label: string; value: string }>;
    const items: Array<{ label: string; value?: string | null }> = [
      { label: 'Electricity & Water Payer', value: agr.electricity_water_payer },
      { label: 'Sewage Payer', value: agr.sewage_payer },
      { label: 'Air Conditioning', value: agr.air_conditioning },
      { label: 'Furniture Status', value: agr.furnishing_status },
      { label: 'Cheque Type', value: agr.cheque_type },
      { label: 'Electricity Account #', value: agr.electricity_account_no },
      { label: 'Premise ID', value: agr.premise_id },
    ];
    return items.filter((item): item is { label: string; value: string } => Boolean(item.value));
  });

  paymentLineOpen = signal(false);
  holdModalOpen = signal(false);
  extendModalOpen = signal(false);
  renewModalOpen = signal(false);
  disputeModalOpen = signal(false);
  commentModalOpen = signal(false);
  confirmTerminateDialog = signal(false);

  commentDisputeId: number | null = null;
  holdReason = '';
  newEndDate = '';
  extensionReason = '';
  renewStartDate = '';
  renewEndDate = '';
  disputeSubject = '';
  disputeDescription = '';
  disputeComment = '';
  paymentLine = {
    direction: 'inward' as 'inward' | 'outward',
    category: '',
    particulars: '',
    amount: 0,
    due_date: uaeDateInput(),
    payment_mode: 'cash' as 'cash' | 'cheque' | 'bank_transfer',
    cheque_no: '',
    cheque_date: uaeDateInput(),
    bank_name: '',
    bank_reference: '',
    transfer_date: uaeDateInput(),
    terms: '',
  };

  propertySearchQuery = signal('');

  readonly canPostPayments = computed(() =>
    ['approved', 'commenced'].includes(this.agreement()?.status || ''),
  );

  readonly tenantCustomer = computed<any>(() => {
    const a = this.agreement();
    if (!a || !a.tenant) return null;
    if ('data' in a.tenant && a.tenant.data) return a.tenant.data;
    if ('id' in a.tenant) return a.tenant;
    return null;
  });

  readonly tenantName = computed(() => {
    const tc = this.tenantCustomer();
    return tc ? tc.display_name : '—';
  });

  readonly propertiesList = computed<TenantAgreementPropertyItem[]>(() => {
    const a = this.agreement();
    return a && a.properties ? a.properties : [];
  });

  readonly leasedProperties = computed<LeasedPropertyView[]>(() => {
    return this.propertiesList().map((item) => {
      const prop: any = item.property || item;
      const rooms: Array<{ id?: number; room_number?: string }> = prop?.rooms || [];
      const selectedRoomIds = (item.room_ids || []).map(Number);

      let roomLabels: string[] = [];
      if (selectedRoomIds.length > 0) {
        roomLabels = selectedRoomIds.map((rid) => {
          const found = rooms.find((r) => Number(r.id) === rid);
          return found?.room_number ? `Room ${found.room_number}` : `Room #${rid}`;
        });
      } else if (rooms.length > 0 && Array.isArray((item as any).rooms)) {
        roomLabels = ((item as any).rooms as Array<{ room_number?: string; id?: number }>).map(
          (r) => (r.room_number ? `Room ${r.room_number}` : `Room #${r.id}`),
        );
      }

      const address = [prop?.address_line_1, prop?.city, prop?.state_or_emirate]
        .filter(Boolean)
        .join(', ');

      return {
        id: Number(prop?.id ?? item.property_id),
        name: prop?.name || prop?.building_name || prop?.property_code || 'Assigned Property',
        propertyCode: prop?.property_code || '—',
        unitNumber: prop?.unit_number || '—',
        unitNumberType: prop?.unit_number_type || 'unit',
        propertyType: prop?.property_type || 'Residential',
        status: prop?.status || 'occupied',
        address: prop?.address || prop?.location || address,
        roomLabels,
      };
    });
  });

  readonly filteredProperties = computed<LeasedPropertyView[]>(() => {
    const query = this.propertySearchQuery().toLowerCase().trim();
    const list = this.leasedProperties();
    if (!query) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.propertyCode.toLowerCase().includes(query) ||
        p.unitNumber.toLowerCase().includes(query) ||
        p.propertyType.toLowerCase().includes(query) ||
        p.roomLabels.some((r) => r.toLowerCase().includes(query)),
    );
  });

  readonly paidTotal = computed(() =>
    (this.agreement()?.installments || []).reduce(
      (sum, item) => sum + Number(item.paid_amount || 0),
      0,
    ),
  );

  readonly scheduleTotal = computed(() =>
    (this.agreement()?.installments || []).reduce(
      (total, item) => total + Number(item.amount || 0),
      0,
    ),
  );

  readonly outstandingTotal = computed(() =>
    (this.agreement()?.installments || []).reduce(
      (sum, item) => sum + Number(item.balance || 0),
      0,
    ),
  );

  readonly paidCount = computed(
    () => (this.agreement()?.installments || []).filter((item) => item.status === 'paid').length,
  );

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.showMoreMenu()) return;
    if (!this.moreMenuContainer?.nativeElement.contains(event.target as Node)) {
      this.showMoreMenu.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.showMoreMenu()) {
      this.showMoreMenu.set(false);
    }
  }

  ngOnInit(): void {
    combineLatest([
      this.route.paramMap,
      this.branchContext.branchChanged$.pipe(startWith(null)),
      this.refreshTrigger$.pipe(startWith(false)),
    ])
      .pipe(
        switchMap(([paramMap, _branch, silent]) => {
          const id = Number(paramMap.get('id'));
          if (!id) {
            this.isLoading.set(false);
            return of(null);
          }

          const isNewAgreement = this.loadedAgreementId !== id;
          if (isNewAgreement) {
            this.loadedAgreementId = id;
            this.profileActionHandled = false;
            this.agreement.set(null);
            this.isLoading.set(true);
            this.error.set(null);
          } else if (!silent && !this.agreement()) {
            this.isLoading.set(true);
            this.error.set(null);
          } else {
            this.isRefreshingPayments.set(true);
          }

          return this.api.getAgreement(id).pipe(
            catchError((err) => {
              if (!this.agreement()) {
                this.error.set(err?.message || 'Tenant agreement record not found.');
              } else {
                this.toast.error(err?.message || 'Unable to refresh tenant agreement.');
              }
              this.isLoading.set(false);
              this.isRefreshingPayments.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (!res) return;
        this.agreement.set(res.data);
        this.isLoading.set(false);
        this.isRefreshingPayments.set(false);
        this.handleInitialQueryAction();
      });
  }

  private handleInitialQueryAction(): void {
    if (this.profileActionHandled) return;
    const action = this.route.snapshot.queryParamMap?.get('action');
    if (action === 'add-payment-line') {
      this.profileActionHandled = true;
      this.addExtraPayment();
      return;
    }
    const paymentLineId = Number(this.route.snapshot.queryParamMap?.get('payment_line'));
    if (paymentLineId > 0) {
      this.profileActionHandled = true;
      this.openPaymentModal(paymentLineId);
    }
  }

  printAgreement(): void {
    this.printSheet?.openPrintWindow();
  }

  loadAgreement(silent = false): void {
    this.refreshTrigger$.next(silent);
  }

  businessPrintParty(): PrintableParty {
    return { name: 'BAITHUL MADEENA REAL ESTATE', role: 'Lessor / المؤجر' };
  }

  tenantPrintParty(): PrintableParty {
    return { name: this.tenantName(), role: 'Tenant / المستأجر', customer: this.tenantCustomer() };
  }

  openTerminateDialog(): void {
    this.terminateError.set(null);
    this.confirmTerminateDialog.set(true);
  }

  closeTerminateDialog(): void {
    this.confirmTerminateDialog.set(false);
    this.terminateError.set(null);
  }

  executeTerminate(): void {
    const a = this.agreement();
    if (!a || this.isActioning()) return;

    this.isActioning.set(true);
    this.terminateError.set(null);
    this.api
      .terminateAgreement(a.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.agreement.set(res.data);
          this.isActioning.set(false);
          this.confirmTerminateDialog.set(false);
          this.terminateError.set(null);
          this.toast.success('Tenant agreement terminated');
        },
        error: (err) => {
          this.isActioning.set(false);
          this.terminateError.set(err?.message || 'Failed to terminate tenant agreement.');
        },
      });
  }

  async confirmSetInstallmentStatus(
    item: AgreementInstallment,
    status: 'paid' | 'defaulted',
  ): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: status === 'defaulted' ? 'Mark Installment as Defaulted' : 'Mark Payment Line as Paid',
      message:
        status === 'defaulted'
          ? `Mark installment #${item.installment_no} as defaulted?`
          : `Mark payment line #${item.installment_no} as paid?`,
      confirmLabel: status === 'defaulted' ? 'Mark Defaulted' : 'Mark Paid',
      isDanger: status === 'defaulted',
    });
    if (!confirmed) return;
    this.setInstallmentStatus(item.id, status);
  }

  setInstallmentStatus(id: number | string, status: 'paid' | 'defaulted'): void {
    const agreement = this.agreement();
    if (!agreement) return;
    const item = agreement.installments?.find((entry) => entry.id === id);
    if (!item) return;
    this.installmentProcessingId.set(id);
    const paymentId = typeof id === 'string' ? Number(id.replace('extra-', '')) : id;
    const request = item.is_extra
      ? this.api.updateAdditionalPaymentStatus(agreement.id, paymentId, status)
      : this.api.updateInstallmentStatus(agreement.id, paymentId, status);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.installmentProcessingId.set(null);
        this.toast.success(
          status === 'paid' ? 'Payment line marked as paid' : 'Installment marked as defaulted',
        );
        this.loadAgreement(true);
      },
      error: (err) => {
        this.installmentProcessingId.set(null);
        this.toast.error(err?.message || 'Unable to update installment.');
      },
    });
  }

  openPaymentModal(id: number | string): void {
    const item = this.agreement()?.installments?.find((entry) => entry.id === id);
    if (!item || item.is_extra || item.status === 'paid') return;
    this.modalError.set(null);
    this.paymentItemId = Number(id);
    this.paymentAmount = Number(item.balance);
    this.paymentDate = uaeDateInput();
    this.chequeDate = this.paymentDate;
    this.transferDate = this.paymentDate;
    this.paymentMode = 'cash';
    this.paymentRemarks =
      item.transaction_reference ||
      item.particulars ||
      item.notes ||
      `Installment #${item.installment_no} for Tenant Agreement ${this.agreement()?.agreement_no}`;
    this.chequeNo = '';
    this.bankName = '';
    this.bankReference = '';
    this.paymentModalOpen.set(true);
    this.updatePaymentRemarks();
  }

  closePaymentModal(): void {
    this.paymentModalOpen.set(false);
    this.modalError.set(null);
  }

  updatePaymentRemarks(): void {
    if (
      this.paymentRemarks &&
      !this.paymentRemarks.startsWith('Cash Payment') &&
      !this.paymentRemarks.startsWith('Cheque ') &&
      !this.paymentRemarks.startsWith('Bank transfer ')
    )
      return;
    this.paymentRemarks =
      this.paymentMode === 'cheque'
        ? `Cheque ${this.chequeNo}`
        : this.paymentMode === 'bank_transfer'
          ? `Bank transfer ${this.bankReference}`
          : 'Cash Payment';
  }

  submitPayment(): void {
    const agreement = this.agreement();
    if (!agreement || this.paymentPosting()) return;
    this.paymentPosting.set(true);
    this.modalError.set(null);
    const key = globalThis.crypto.randomUUID();
    this.api
      .postPayment(
        agreement.id,
        {
          installment_id: this.paymentItemId,
          amount: this.paymentAmount,
          payment_mode: this.paymentMode,
          payment_date: this.paymentDate,
          remarks: this.paymentRemarks,
          cheque_no: this.chequeNo || undefined,
          cheque_date: this.chequeDate || undefined,
          bank_name: this.bankName || undefined,
          bank_reference: this.bankReference || undefined,
          transfer_date: this.transferDate || undefined,
        },
        key,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.paymentPosting.set(false);
          this.paymentModalOpen.set(false);
          this.modalError.set(null);
          this.toast.success('Payment posted successfully');
          this.loadAgreement(true);
        },
        error: (err) => {
          this.paymentPosting.set(false);
          this.modalError.set(err?.message || 'Unable to post payment.');
        },
      });
  }

  openHoldModal(): void {
    this.modalError.set(null);
    this.holdReason = '';
    this.holdModalOpen.set(true);
  }

  closeHoldModal(): void {
    this.holdModalOpen.set(false);
    this.modalError.set(null);
  }

  submitHold(): void {
    const id = this.agreement()?.id;
    const reason = this.holdReason.trim();
    if (!id || !reason || this.submittingModal()) return;
    this.submittingModal.set(true);
    this.modalError.set(null);
    this.api
      .transition(id, 'on_hold', reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.agreement.set(res.data);
          this.submittingModal.set(false);
          this.holdModalOpen.set(false);
          this.modalError.set(null);
          this.toast.success('Agreement put on hold');
        },
        error: (err) => {
          this.submittingModal.set(false);
          this.modalError.set(err?.message || 'Unable to put agreement on hold.');
        },
      });
  }

  openExtendModal(): void {
    this.modalError.set(null);
    this.newEndDate = '';
    this.extensionReason = '';
    this.extendModalOpen.set(true);
  }

  closeExtendModal(): void {
    this.extendModalOpen.set(false);
    this.modalError.set(null);
  }

  submitExtend(): void {
    const id = this.agreement()?.id;
    if (!id || !this.newEndDate || !this.extensionReason.trim() || this.submittingModal()) return;
    this.submittingModal.set(true);
    this.modalError.set(null);
    this.api
      .lifecycle(id, 'extend', {
        new_end_date: this.newEndDate,
        reason: this.extensionReason.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.agreement.set(res.data);
          this.submittingModal.set(false);
          this.extendModalOpen.set(false);
          this.modalError.set(null);
          this.toast.success('Agreement extended');
        },
        error: (err) => {
          this.submittingModal.set(false);
          this.modalError.set(err?.message || 'Unable to extend agreement.');
        },
      });
  }

  openRenewModal(): void {
    this.modalError.set(null);
    this.renewStartDate = '';
    this.renewEndDate = '';
    this.renewModalOpen.set(true);
  }

  closeRenewModal(): void {
    this.renewModalOpen.set(false);
    this.modalError.set(null);
  }

  submitRenew(): void {
    const id = this.agreement()?.id;
    if (!id || !this.renewStartDate || !this.renewEndDate || this.submittingModal()) return;
    this.submittingModal.set(true);
    this.modalError.set(null);
    this.api
      .lifecycle(id, 'renew', { start_date: this.renewStartDate, end_date: this.renewEndDate })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.submittingModal.set(false);
          this.renewModalOpen.set(false);
          this.modalError.set(null);
          this.toast.success('Agreement renewed');
          this.router.navigate(['/app/tenant-agreements', res.data.id]);
        },
        error: (err) => {
          this.submittingModal.set(false);
          this.modalError.set(err?.message || 'Unable to renew agreement.');
        },
      });
  }

  async confirmAndTransition(status: 'approved' | 'commenced'): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: status === 'approved' ? 'Approve Tenant Lease' : 'Commence Tenant Lease',
      message:
        status === 'approved'
          ? 'Approve this tenant lease agreement? Once approved, payments can be posted.'
          : 'Commence this tenant lease agreement?',
      confirmLabel: status === 'approved' ? 'Approve Lease' : 'Commence Lease',
    });
    if (!confirmed) return;
    this.transition(status);
  }

  transition(status: 'pending_approval' | 'approved' | 'commenced' | 'on_hold', reason = ''): void {
    const id = this.agreement()?.id;
    if (!id || this.isActioning()) return;
    this.isActioning.set(true);
    this.api
      .transition(id, status, reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.agreement.set(res.data);
          this.isActioning.set(false);
          const labels: Record<typeof status, string> = {
            pending_approval: 'Agreement submitted for approval',
            approved: 'Lease approved',
            commenced: 'Lease commenced',
            on_hold: 'Agreement put on hold',
          };
          this.toast.success(labels[status]);
        },
        error: (err) => {
          this.isActioning.set(false);
          this.toast.error(err?.message || 'Unable to transition agreement.');
        },
      });
  }

  openDisputeModal(): void {
    this.modalError.set(null);
    this.disputeSubject = '';
    this.disputeDescription = '';
    this.disputeModalOpen.set(true);
  }

  closeDisputeModal(): void {
    this.disputeModalOpen.set(false);
    this.modalError.set(null);
  }

  submitDispute(): void {
    const id = this.agreement()?.id;
    const subject = this.disputeSubject.trim();
    const description = this.disputeDescription.trim();
    if (!id || !subject || !description || this.submittingModal()) return;
    this.submittingModal.set(true);
    this.modalError.set(null);
    this.api
      .raiseDispute(id, subject, description)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.submittingModal.set(false);
          this.disputeModalOpen.set(false);
          this.modalError.set(null);
          this.toast.success('Dispute raised');
          this.loadAgreement(true);
        },
        error: (err) => {
          this.submittingModal.set(false);
          this.modalError.set(err?.message || 'Unable to raise dispute.');
        },
      });
  }

  openCommentModal(id: number): void {
    this.modalError.set(null);
    this.commentDisputeId = id;
    this.disputeComment = '';
    this.commentModalOpen.set(true);
  }

  closeCommentModal(): void {
    this.commentModalOpen.set(false);
    this.modalError.set(null);
  }

  submitComment(): void {
    const id = this.commentDisputeId;
    const comment = this.disputeComment.trim();
    if (!id || !comment || this.submittingModal()) return;
    this.submittingModal.set(true);
    this.modalError.set(null);
    this.api
      .addDisputeComment(id, comment)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.submittingModal.set(false);
          this.commentModalOpen.set(false);
          this.modalError.set(null);
          this.toast.success('Dispute comment added');
          this.loadAgreement(true);
        },
        error: (err) => {
          this.submittingModal.set(false);
          this.modalError.set(err?.message || 'Unable to add comment.');
        },
      });
  }

  addExtraPayment(): void {
    this.modalError.set(null);
    this.paymentLine = {
      direction: resolveAgreementPaymentDirection('tenant', ''),
      category: '',
      particulars: '',
      amount: 0,
      due_date: uaeDateInput(),
      payment_mode: 'cash',
      cheque_no: '',
      cheque_date: uaeDateInput(),
      bank_name: '',
      bank_reference: '',
      transfer_date: uaeDateInput(),
      terms: '',
    };
    this.paymentLineOpen.set(true);
  }

  onPaymentLineCategoryChange(category: string): void {
    this.paymentLine.direction = resolveAgreementPaymentDirection('tenant', category);
  }

  closePaymentLineModal(): void {
    this.paymentLineOpen.set(false);
    this.modalError.set(null);
  }

  canSaveExtraPayment(): boolean {
    if (
      !this.paymentLine.category ||
      !this.paymentLine.particulars.trim() ||
      this.paymentLine.amount <= 0 ||
      !this.paymentLine.due_date
    ) {
      return false;
    }
    if (
      this.paymentLine.payment_mode === 'cheque' &&
      (!this.paymentLine.cheque_no.trim() || !this.paymentLine.cheque_date)
    ) {
      return false;
    }
    if (
      this.paymentLine.payment_mode === 'bank_transfer' &&
      (!this.paymentLine.bank_reference.trim() || !this.paymentLine.transfer_date)
    ) {
      return false;
    }
    return true;
  }

  saveExtraPayment(): void {
    const id = this.agreement()?.id;
    if (!id || !this.canSaveExtraPayment() || this.submittingModal()) return;
    this.submittingModal.set(true);
    this.modalError.set(null);
    this.api
      .addAdditionalPayment(id, this.paymentLine)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.submittingModal.set(false);
          this.paymentLineOpen.set(false);
          this.modalError.set(null);
          this.toast.success('Payment line added');
          this.loadAgreement(true);
        },
        error: (err) => {
          this.submittingModal.set(false);
          this.modalError.set(err?.message || 'Unable to add payment line.');
        },
      });
  }

  extraPaymentReference(): string {
    return `${this.tenantCustomer()?.customer_code || 'CUSTOMER'}/${this.agreement()?.agreement_no || 'AGREEMENT'}/${this.paymentLine.direction.toUpperCase()}/${this.paymentLine.category.toUpperCase() || 'CATEGORY'}/${this.paymentLine.particulars.trim() || '[particulars]'}`;
  }

  formatDate(dateStr?: string | null): string {
    return formatUaeDate(dateStr);
  }

  installmentCategoryLabel(item: AgreementInstallment): string {
    const category = (item.category || 'rent')
      .split('_')
      .map((word) => word.replace(/^./, (letter) => letter.toUpperCase()))
      .join(' ');
    return item.is_extra ? `Additional · ${category}` : category;
  }

  installmentAccent(status?: string | null): BmRecordCardAccent {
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

  isPaidOrVoid(item: AgreementInstallment): boolean {
    if (!item) return false;
    const st = String(item.status || '').toLowerCase();
    return (
      st === 'paid' ||
      st === 'void' ||
      st === 'voided' ||
      st === 'completed' ||
      st === 'cleared' ||
      st === 'settled' ||
      item.receipt != null ||
      (Number(item.paid_amount || 0) > 0 && Number(item.balance || 0) === 0)
    );
  }

  openVoucherModal(item: AgreementInstallment, voucher?: PaymentReceipt): void {
    const agr = this.agreement();
    if (!agr || !item) return;
    const partyName = this.tenantName();
    const customerCode = this.tenantCustomer()?.customer_code || '';

    const receiptObj = voucher || item.receipt || (item as any).payment_receipt || null;
    const docNo =
      receiptObj?.document_no ||
      (item as any).document_no ||
      `REC-${agr.agreement_no}-${item.installment_no || 1}`;
    const amountVal =
      voucher?.amount ??
      (item.paid_amount && Number(item.paid_amount) > 0 ? item.paid_amount : item.amount);

    const tx: AccountTransaction = {
      id: voucher?.id || (typeof item.id === 'number' ? item.id : 1),
      document_no: docNo,
      direction: voucher?.direction || item.direction || 'inward',
      transaction_date: receiptObj?.created_at
        ? receiptObj.created_at.slice(0, 10)
        : receiptObj?.transaction_date || item.due_date || uaeDateInput(),
      payment_mode: voucher?.payment_mode || item.payment_mode || agr.payment_mode || 'cash',
      amount: String(amountVal || 0),
      remarks:
        voucher?.remarks ||
        item.transaction_reference ||
        item.particulars ||
        item.notes ||
        `Installment #${item.installment_no} for Tenant Agreement ${agr.agreement_no}`,
      cheque_no: (receiptObj as any)?.cheque_no || (item as any).cheque_no || null,
      cheque_date: (receiptObj as any)?.cheque_date || (item as any).cheque_date || null,
      bank_name: (receiptObj as any)?.bank_name || (item as any).bank_name || null,
      bank_reference: (receiptObj as any)?.bank_reference || (item as any).bank_reference || null,
      transfer_date: (receiptObj as any)?.transfer_date || (item as any).transfer_date || null,
      status:
        (receiptObj as any)?.status === 'void' ||
        (receiptObj as any)?.status === 'voided' ||
        item.status === 'void' ||
        item.status === 'voided'
          ? 'void'
          : 'posted',
      voided_at: (receiptObj as any)?.voided_at || (item as any).voided_at || null,
      void_reason: (receiptObj as any)?.void_reason || (item as any).void_reason || null,
      party: {
        id: 0,
        display_name: partyName,
        customer_code: customerCode,
      },
    };
    this.selectedVoucherTransaction.set(tx);
  }
}
