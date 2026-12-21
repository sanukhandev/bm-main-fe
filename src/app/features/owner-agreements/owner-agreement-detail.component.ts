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
import { OwnerAgreementsApiService } from '../../core/api/owner-agreements-api.service';
import { AccountTransaction } from '../../core/api/accounts-api.service';
import {
  OwnerAgreement,
  AgreementInstallment,
  formatAgreementPurpose,
  resolveAgreementPaymentDirection,
} from '../../shared/models/agreement.models';
import { unitNumberTypeLabel } from '../../shared/models/property.models';
import type { PaymentReceipt } from '../../shared/models/payment.models';
import { formatUaeDate, uaeDateInput } from '../../shared/utils/uae-formatters';
import { formatPaymentFrequency } from '../../shared/utils/installment-generator';

@Component({
  selector: 'bm-owner-agreement-detail',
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
              routerLink="/app/owner-agreements"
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
              <span>Back to Owner Agreements</span>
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
                  [routerLink]="['/app/owner-agreements', agreement()!.id, 'edit']"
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
                  Approve Agreement
                </button>
                <a
                  [routerLink]="['/app/owner-agreements', agreement()!.id, 'edit']"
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
                  Commence Management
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
            <!-- Grid 1: Primary Asset & Owner Profile Hero Card (lg:col-span-5) -->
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
                    OWNER MANAGEMENT AGREEMENT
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

                <!-- Owner & Property Compact Summary -->
                <div class="mt-4 pt-3 border-t border-slate-700/60 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span
                      class="text-[10px] font-semibold uppercase tracking-wider text-slate-300 block mb-0.5"
                      >Property Owner</span
                    >
                    <div class="font-bold text-white text-sm truncate">{{ ownerName() }}</div>
                    @if (ownerCustomer()) {
                      <a
                        [routerLink]="['/app/customers', ownerCustomer()?.id]"
                        class="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:text-emerald-200 mt-1"
                      >
                        <span>Code: {{ ownerCustomer()?.customer_code }}</span>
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
                      >Managed Portfolio</span
                    >
                    <div class="font-bold text-white text-sm">
                      {{ propertiesList().length }}
                      {{ propertiesList().length === 1 ? 'Property' : 'Properties' }} Linked
                    </div>
                    <a
                      href="#linked-properties-section"
                      class="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:text-emerald-200 mt-1"
                    >
                      <span>View property list below</span>
                      <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </a>
                  </div>
                </div>
              </div>

              <div
                class="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between text-xs text-slate-300"
              >
                <span class="font-medium">Validity Term:</span>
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
                  >Total Value</span
                >
                <div class="my-1 text-xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                  <bm-money
                    [amount]="agreement()!.total_amount"
                    [currency]="agreement()!.currency_code || 'AED'"
                    size="0.8em"
                  ></bm-money>
                </div>
                <span class="text-[11px] text-slate-600 font-medium">Contract Sum</span>
              </div>

              <!-- Stat 2: Total Disbursed -->
              <div
                class="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col justify-between"
              >
                <span class="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider"
                  >Disbursed / Paid</span
                >
                <div class="my-1 text-xl font-extrabold text-emerald-700 tracking-tight tabular-nums">
                  <bm-money
                    [amount]="paidTotal()"
                    [currency]="agreement()!.currency_code || 'AED'"
                    size="0.8em"
                  ></bm-money>
                </div>
                <span class="text-[11px] text-emerald-700 font-medium">Cleared Amount</span>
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
                <span class="text-[11px] text-amber-700 font-medium">Pending Release</span>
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
                  @if (ownerCustomer()?.phone) {
                    <div class="flex items-center justify-between">
                      <span class="text-slate-600">Owner Contact:</span>
                      <a
                        [href]="'tel:' + ownerCustomer()?.phone"
                        class="font-semibold text-emerald-700 hover:underline"
                        >{{ ownerCustomer()?.phone }}</a
                      >
                    </div>
                  }
                  @if (ownerCustomer()?.representative?.email) {
                    <div class="flex items-center justify-between">
                      <span class="text-slate-600">Rep Email:</span>
                      <a
                        [href]="'mailto:' + ownerCustomer()?.representative?.email"
                        class="font-semibold text-emerald-700 hover:underline"
                        >{{ ownerCustomer()?.representative?.email }}</a
                      >
                    </div>
                  }
                  @if (ownerCustomer()?.representative) {
                    <div class="pt-1.5 border-t border-slate-100 text-[11px]">
                      <span class="text-slate-600">Rep:</span>
                      <span class="font-semibold text-slate-700 ml-1">{{
                        ownerCustomer()?.representative?.name
                      }}</span>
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
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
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
          </div>

          <!-- Schedule KPI Strip -->
          <div
            class="flex flex-wrap items-center gap-6 mb-6 pb-4 border-b border-slate-100 text-xs font-medium"
          >
            <div class="flex items-center gap-2">
              <span class="text-slate-600 uppercase tracking-wider text-[11px] font-semibold"
                >Scheduled Total:</span
              >
              <span class="text-base font-bold text-slate-900 tabular-nums">
                <bm-money
                  [amount]="scheduleTotal()"
                  [currency]="agreement()!.currency_code || 'AED'"
                ></bm-money>
              </span>
            </div>
            <div class="h-4 w-px bg-slate-200 hidden sm:block"></div>
            <div class="flex items-center gap-2">
              <span class="text-emerald-700 uppercase tracking-wider text-[11px] font-semibold"
                >Total Paid:</span
              >
              <span class="text-base font-bold text-emerald-700 tabular-nums">
                <bm-money
                  [amount]="paidTotal()"
                  [currency]="agreement()!.currency_code || 'AED'"
                ></bm-money>
              </span>
            </div>
            <div class="h-4 w-px bg-slate-200 hidden sm:block"></div>
            <div class="flex items-center gap-2">
              <span class="text-amber-700 uppercase tracking-wider text-[11px] font-semibold"
                >Outstanding Balance:</span
              >
              <span class="text-base font-bold text-amber-700 tabular-nums">
                <bm-money
                  [amount]="outstandingTotal()"
                  [currency]="agreement()!.currency_code || 'AED'"
                ></bm-money>
              </span>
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
                    @if (item.is_extra) {
                      <span
                        class="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200/70 text-blue-700 text-[11px] font-semibold"
                      >
                        Extra Line
                      </span>
                    }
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
                        title="View Receipt Voucher"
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
                        <span>View Voucher</span>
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
                        class="min-h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 inline-flex items-center gap-1.5 text-xs font-semibold transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-emerald-50"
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
                          class="min-h-9 px-3 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70 inline-flex items-center gap-1.5 text-xs font-semibold transition shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-50"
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

                <div class="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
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
                      Payment Mode &amp; Reference
                    </div>
                    <div class="mt-1 flex flex-wrap items-center gap-1.5">
                      <bm-status-badge [status]="item.payment_mode || 'cash'"></bm-status-badge>
                      @if (item.transaction_reference) {
                        <span class="font-mono text-[11px] text-slate-700 truncate">
                          {{ item.transaction_reference }}
                        </span>
                      }
                    </div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Paid / Balance
                    </div>
                    <div class="mt-1 flex flex-wrap items-center gap-1.5 tabular-nums font-semibold">
                      <span class="text-emerald-700">
                        <bm-money
                          [amount]="item.paid_amount"
                          [currency]="agreement()!.currency_code || 'AED'"
                          size="0.85em"
                        ></bm-money>
                      </span>
                      <span class="text-slate-400">/</span>
                      <span class="text-slate-900">
                        <bm-money
                          [amount]="item.balance"
                          [currency]="agreement()!.currency_code || 'AED'"
                          size="0.85em"
                        ></bm-money>
                      </span>
                    </div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Remarks / Terms
                    </div>
                    <div class="mt-1 text-slate-700">
                      {{ item.notes || item.particulars || '—' }}
                    </div>
                  </div>
                </div>

                @if (item.receipts?.length) {
                  <div card-footer class="flex flex-wrap items-center gap-2">
                    <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Vouchers:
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

        <!-- INTERACTIVE MANAGED PROPERTIES SECTION -->
        @defer (on viewport) {
          <div
            id="linked-properties-section"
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
                      Managed Assets & Linked Properties
                    </h2>
                    <span
                      class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                    >
                      {{ propertiesList().length }}
                      {{ propertiesList().length === 1 ? 'Property' : 'Properties' }}
                    </span>
                  </div>
                  <p class="text-xs text-slate-600 font-normal mt-0.5">
                    Real estate assets under management contract #{{ agreement()!.agreement_no }}
                  </p>
                </div>
              </div>

              <!-- Property Filter Search Bar -->
              @if (propertiesList().length > 1) {
                <div class="relative max-w-xs w-full sm:w-auto">
                  <input
                    type="text"
                    aria-label="Search linked properties"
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
              <!-- Interactive Properties Cards Row -->
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                @for (property of filteredProperties(); track property.id) {
                  <div
                    class="group bg-gradient-to-br from-white via-slate-50/50 to-slate-50 rounded-2xl border border-slate-200/90 p-4 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all duration-200 flex flex-col justify-between"
                  >
                    <div>
                      <div class="flex items-start justify-between gap-2 mb-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                          <span
                            class="w-8 h-8 rounded-xl bg-emerald-100/80 text-emerald-800 flex items-center justify-center text-xs font-bold shrink-0 shadow-2xs"
                          >
                            <svg
                              class="w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              aria-hidden="true"
                            >
                              <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                              />
                            </svg>
                          </span>
                          <div class="min-w-0">
                            <h3
                              class="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition-colors truncate"
                            >
                              {{ property.name || 'Unnamed Property' }}
                            </h3>
                            <span class="text-[11px] font-mono text-slate-600 block truncate">
                              Code: {{ property.property_code || '—' }}
                            </span>
                          </div>
                        </div>
                        <bm-status-badge [status]="property.status || 'active'"></bm-status-badge>
                      </div>

                      <!-- Property Info Strip -->
                      <div
                        class="mt-3 py-2.5 px-3 rounded-xl bg-slate-100/80 grid grid-cols-2 gap-2 text-xs border border-slate-200/50"
                      >
                        <div>
                          <span
                            class="text-[10px] font-semibold text-slate-600 uppercase tracking-wider block"
                            >{{ unitNumberTypeLabel(property.unit_number_type) }}</span
                          >
                          <span class="font-bold text-slate-800">{{
                            property.unit_number || '—'
                          }}</span>
                        </div>
                        <div>
                          <span
                            class="text-[10px] font-semibold text-slate-600 uppercase tracking-wider block"
                            >Type</span
                          >
                          <span class="font-medium text-slate-700 capitalize">{{
                            property.property_type || property.category || 'Residential'
                          }}</span>
                        </div>
                        @if (property.address || property.location) {
                          <div
                            class="col-span-2 pt-1 border-t border-slate-200/60 text-[11px] text-slate-600 truncate"
                          >
                            <span class="text-slate-600 font-medium">Location:</span>
                            {{ property.address || property.location }}
                          </div>
                        }
                      </div>
                    </div>

                    <div
                      class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs"
                    >
                      <span class="text-slate-600 text-[11px] font-medium">Managed Asset</span>
                      <a
                        [routerLink]="['/app/properties', property.id]"
                        class="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 transition group-hover:translate-x-0.5 transform"
                      >
                        <span>View Property Details</span>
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
                <svg
                  class="w-8 h-8 text-slate-500 mx-auto mb-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="1.5"
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
                @if (propertiesList().length === 0) {
                  <span>No properties linked to this owner management agreement.</span>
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
            title="Record Owner Payment"
            [busy]="paymentPosting()"
            [error]="modalError()"
            (closed)="closePaymentModal()"
          >
            <form id="ownerPostPaymentForm" (ngSubmit)="submitPayment()" class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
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
                form="ownerPostPaymentForm"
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
            <form id="ownerExtraPaymentForm" (ngSubmit)="saveExtraPayment()" class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label for="ownerPlDirection" class="block font-semibold text-slate-700 mb-1">Direction</label>
                <select
                  id="ownerPlDirection"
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
                <label for="ownerPlCategory" class="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  id="ownerPlCategory"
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
                <label for="ownerPlParticulars" class="block font-semibold text-slate-700 mb-1">Particulars</label>
                <input
                  id="ownerPlParticulars"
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
                <label for="ownerPlAmount" class="block font-semibold text-slate-700 mb-1">Amount</label>
                <input
                  id="ownerPlAmount"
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
                <label for="ownerPlDueDate" class="block font-semibold text-slate-700 mb-1">Due Date</label>
                <input id="ownerPlDueDate" [(ngModel)]="paymentLine.due_date" name="plDueDate" type="date" required class="bm-input" />
              </div>
              <div>
                <label for="ownerPlMode" class="block font-semibold text-slate-700 mb-1">Payment Mode</label>
                <select id="ownerPlMode" [(ngModel)]="paymentLine.payment_mode" name="plMode" class="bm-input">
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>
              @if (paymentLine.payment_mode === 'cheque') {
                <div>
                  <label for="ownerPlChequeNo" class="block font-semibold text-slate-700 mb-1">Cheque Number</label>
                  <input id="ownerPlChequeNo" [(ngModel)]="paymentLine.cheque_no" name="plChequeNo" class="bm-input" required />
                </div>
                <div>
                  <label for="ownerPlChequeDate" class="block font-semibold text-slate-700 mb-1">Cheque Date</label>
                  <input
                    id="ownerPlChequeDate"
                    [(ngModel)]="paymentLine.cheque_date"
                    name="plChequeDate"
                    type="date"
                    class="bm-input"
                    required
                  />
                </div>
                <div>
                  <label for="ownerPlChequeBank" class="block font-semibold text-slate-700 mb-1">Bank Name</label>
                  <input id="ownerPlChequeBank" [(ngModel)]="paymentLine.bank_name" name="plBankName" class="bm-input" />
                </div>
              }
              @if (paymentLine.payment_mode === 'bank_transfer') {
                <div>
                  <label for="ownerPlBankRef" class="block font-semibold text-slate-700 mb-1">Bank Reference</label>
                  <input id="ownerPlBankRef" [(ngModel)]="paymentLine.bank_reference" name="plBankRef" class="bm-input" required />
                </div>
                <div>
                  <label for="ownerPlTransferDate" class="block font-semibold text-slate-700 mb-1">Transfer Date</label>
                  <input
                    id="ownerPlTransferDate"
                    [(ngModel)]="paymentLine.transfer_date"
                    name="plTransferDate"
                    type="date"
                    class="bm-input"
                    required
                  />
                </div>
                <div>
                  <label for="ownerPlTransferBank" class="block font-semibold text-slate-700 mb-1">Bank Name</label>
                  <input id="ownerPlTransferBank" [(ngModel)]="paymentLine.bank_name" name="plTransferBankName" class="bm-input" />
                </div>
              }
              <div class="md:col-span-2">
                <label for="ownerPlTerms" class="block font-semibold text-slate-700 mb-1">Terms / Notes</label>
                <textarea
                  id="ownerPlTerms"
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
                form="ownerExtraPaymentForm"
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
            <form id="ownerHoldForm" (ngSubmit)="submitHold()">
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
                form="ownerHoldForm"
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
            title="Extend Owner Agreement"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closeExtendModal()"
          >
            <form id="ownerExtendForm" (ngSubmit)="submitExtend()" class="space-y-4">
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
                form="ownerExtendForm"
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
            title="Renew Owner Agreement"
            [busy]="submittingModal()"
            [error]="modalError()"
            (closed)="closeRenewModal()"
          >
            <form id="ownerRenewForm" (ngSubmit)="submitRenew()" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                form="ownerRenewForm"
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
            <form id="ownerDisputeForm" (ngSubmit)="submitDispute()" class="space-y-4">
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
                form="ownerDisputeForm"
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
            <form id="ownerCommentForm" (ngSubmit)="submitComment()">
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
                form="ownerCommentForm"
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
            title="Terminate Owner Agreement"
            message="Are you sure you want to terminate this owner management agreement? This action cannot be undone."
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
          [isOwnerAgreement]="true"
          [firstPartyName]="ownerName()"
          firstPartyRole="Owner / المالك"
          [firstParty]="ownerPrintParty()"
          secondPartyName="BAITHUL MADEENA REAL ESTATE"
          secondPartyRole="Tenant / المستأجر"
          [secondParty]="businessPrintParty()"
          [branch]="branchContext.activeBranch()"
          [properties]="propertiesList()"
        ></bm-agreement-print-sheet>
      }
    }
  `,
})
export class OwnerAgreementDetailComponent implements OnInit {
  readonly unitNumberTypeLabel = unitNumberTypeLabel;
  private api = inject(OwnerAgreementsApiService);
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

  agreement = signal<OwnerAgreement | null>(null);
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
    direction: 'outward' as 'inward' | 'outward',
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

  readonly ownerCustomer = computed<any>(() => {
    const a = this.agreement();
    if (!a || !a.owner) return null;
    if ('data' in a.owner && a.owner.data) return a.owner.data;
    if ('id' in a.owner) return a.owner;
    return null;
  });

  readonly ownerName = computed(() => {
    const oc = this.ownerCustomer();
    return oc ? oc.display_name : '—';
  });

  readonly propertiesList = computed<any[]>(() => {
    const a = this.agreement();
    if (!a || !a.properties) return [];
    if (Array.isArray(a.properties)) return a.properties;
    if ('data' in a.properties && Array.isArray(a.properties.data)) return a.properties.data;
    return [];
  });

  readonly filteredProperties = computed<any[]>(() => {
    const query = this.propertySearchQuery().toLowerCase().trim();
    const list = this.propertiesList();
    if (!query) return list;
    return list.filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(query)) ||
        (p.property_code && p.property_code.toLowerCase().includes(query)) ||
        (p.unit_number && String(p.unit_number).toLowerCase().includes(query)) ||
        (p.property_type && p.property_type.toLowerCase().includes(query)),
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
                this.error.set(err?.message || 'Owner agreement record not found.');
              } else {
                this.toast.error(err?.message || 'Unable to refresh owner agreement.');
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

  ownerPrintParty(): PrintableParty {
    return { name: this.ownerName(), role: 'Owner / المالك', customer: this.ownerCustomer() };
  }

  businessPrintParty(): PrintableParty {
    return { name: 'BAITHUL MADEENA REAL ESTATE', role: 'Tenant / المستأجر' };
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
          this.toast.success('Owner agreement terminated');
        },
        error: (err) => {
          this.isActioning.set(false);
          this.terminateError.set(err?.message || 'Failed to terminate agreement.');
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
      `Installment #${item.installment_no} for Owner Agreement ${this.agreement()?.agreement_no}`;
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
          this.router.navigate(['/app/owner-agreements', res.data.id]);
        },
        error: (err) => {
          this.submittingModal.set(false);
          this.modalError.set(err?.message || 'Unable to renew agreement.');
        },
      });
  }

  async confirmAndTransition(status: 'approved' | 'commenced'): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: status === 'approved' ? 'Approve Owner Agreement' : 'Commence Owner Agreement',
      message:
        status === 'approved'
          ? 'Approve this owner management agreement? Once approved, payments can be posted.'
          : 'Commence management for this owner agreement?',
      confirmLabel: status === 'approved' ? 'Approve Agreement' : 'Commence Management',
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
            approved: 'Agreement approved',
            commenced: 'Agreement commenced',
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
      direction: resolveAgreementPaymentDirection('owner', ''),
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
    this.paymentLine.direction = resolveAgreementPaymentDirection('owner', category);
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
    return `${this.ownerCustomer()?.customer_code || 'CUSTOMER'}/${this.agreement()?.agreement_no || 'AGREEMENT'}/${this.paymentLine.direction.toUpperCase()}/${this.paymentLine.category.toUpperCase() || 'CATEGORY'}/${this.paymentLine.particulars.trim() || '[particulars]'}`;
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
    const partyName = this.ownerName();
    const customerCode = this.ownerCustomer()?.customer_code || '';

    const receiptObj = voucher || item.receipt || (item as any).payment_receipt || null;
    const docNo =
      receiptObj?.document_no ||
      (item as any).document_no ||
      `VCH-${agr.agreement_no}-${item.installment_no || 1}`;
    const amountVal =
      voucher?.amount ??
      (item.paid_amount && Number(item.paid_amount) > 0 ? item.paid_amount : item.amount);

    const tx: AccountTransaction = {
      id: voucher?.id || (typeof item.id === 'number' ? item.id : 1),
      document_no: docNo,
      direction: voucher?.direction || item.direction || 'outward',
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
        `Installment #${item.installment_no} for Owner Agreement ${agr.agreement_no}`,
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
