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
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, merge, of, startWith, switchMap } from 'rxjs';
import {
  AccountTransaction,
  AccountsApiService,
  AccountsDashboardSnapshot,
  RecentAccountTransaction,
} from '../../core/api/accounts-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmRecordCardComponent } from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmReceiptChequeModalComponent } from '../../shared/components/bm-receipt-cheque-modal/bm-receipt-cheque-modal.component';
import { formatUaeDate } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-accounts-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmMoneyComponent,
    BmRecordCardComponent,
    BmStatusBadgeComponent,
    BmReceiptChequeModalComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-5 font-sans text-[#0F172A]">
      <!-- TOP PAGE HEADER & SINGLE CLEAN ACCOUNTS ACTION STRIP -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
              Accounts &amp; Financial Ledger
            </h1>
            <span
              class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] uppercase tracking-wider"
            >
              {{ activeBranch()?.name || 'All Branches' }}
            </span>
          </div>
          <p class="text-xs text-slate-600 mt-0.5">
            Real-time cash flow, collection receipts, disbursements, and receivables ledger.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <a
            routerLink="/app/accounts/inward"
            [queryParams]="{ new: 1 }"
            class="h-9 px-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]/80 text-[#047857] hover:bg-[#D1FAE5] text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs"
          >
            <span class="text-base leading-none font-light" aria-hidden="true">+</span>
            <span>Receipt Voucher</span>
          </a>
          <a
            routerLink="/app/accounts/outward"
            [queryParams]="{ new: 1 }"
            class="h-9 px-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA]/80 text-[#DC2626] hover:bg-[#FEE2E2] text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs"
          >
            <span class="text-base leading-none font-light" aria-hidden="true">+</span>
            <span>Payment Voucher</span>
          </a>
          <a
            routerLink="/app/accounts/petty-cash"
            class="h-9 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-[#334155] hover:text-[#0F172A] hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs"
          >
            Petty Cash Daybook
          </a>
        </div>
      </div>

      @if (loading()) {
        <bm-loading-state type="kpi"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
      } @else {
        <!-- BENTO HERO SECTION -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 mb-6">
          <!-- Dark Slate Executive Net Movement Hero Card (lg:col-span-5) -->
          <div
            class="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white rounded-2xl p-6 shadow-md relative overflow-hidden flex flex-col justify-between group transition-all duration-300"
          >
            <div
              class="absolute -right-12 -bottom-12 opacity-10 pointer-events-none group-hover:scale-110 transition-transform duration-500"
              aria-hidden="true"
            >
              <svg class="w-64 h-64 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V6m0 12v-2m0 0c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>

            <div class="relative z-10">
              <div class="flex items-center justify-between gap-2 mb-3">
                <div class="flex items-center gap-2">
                  <span class="relative flex h-2.5 w-2.5" aria-hidden="true">
                    <span
                      class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"
                    ></span>
                    <span
                      class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"
                    ></span>
                  </span>
                  <span class="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                    Accounts Ledger Net Position
                  </span>
                </div>

                <span
                  class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-800/80 text-slate-300 border border-slate-700/60"
                >
                  {{ activeBranch()?.code || 'ALL' }}
                </span>
              </div>

              <div class="mt-2">
                <span class="text-xs font-medium text-slate-300 block mb-1">
                  Today's Net Cash Movement
                </span>
                <div
                  class="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight tabular-nums"
                  [class.text-emerald-400]="isNetMovementPositive()"
                  [class.text-rose-400]="isNetMovementNegative()"
                  [class.text-slate-200]="isNetMovementZero()"
                >
                  <bm-money
                    [amount]="snapshot()?.today_net_movement"
                    size="0.8em"
                    symbolClass="text-emerald-400"
                  />
                </div>
              </div>
            </div>

            <div
              class="mt-6 pt-4 border-t border-slate-700/60 flex items-center justify-between relative z-10 text-xs"
            >
              <span class="text-slate-300 font-medium">Flow Status:</span>
              <span
                class="px-2.5 py-1 rounded-lg text-xs font-bold transition-colors duration-200"
                [class.bg-emerald-500/20]="isNetMovementPositive()"
                [class.text-emerald-300]="isNetMovementPositive()"
                [class.bg-rose-500/20]="isNetMovementNegative()"
                [class.text-rose-300]="isNetMovementNegative()"
                [class.bg-slate-800]="isNetMovementZero()"
                [class.text-slate-300]="isNetMovementZero()"
              >
                {{
                  isNetMovementNegative()
                    ? '↓ Net Outflow'
                    : isNetMovementPositive()
                      ? '↑ Net Inflow'
                      : '• Balanced'
                }}
              </span>
            </div>
          </div>

          <!-- 2x2 Interactive Financial Metric Bento Cards (lg:col-span-7) -->
          <div class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <!-- Stat 1: Petty Cash -->
            <a
              routerLink="/app/accounts/petty-cash"
              class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col justify-between group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  Petty Cash
                </span>
                <div
                  class="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center group-hover:bg-slate-900 group-hover:text-white transition-colors"
                  aria-hidden="true"
                >
                  <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
              </div>
              <div class="my-2 text-xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                <bm-money [amount]="snapshot()?.petty_cash_balance" />
              </div>
              <span class="text-[11px] text-slate-600 font-medium">Ledger Balance →</span>
            </a>

            <!-- Stat 2: Pending Cheques -->
            <a
              routerLink="/app/accounts/inward"
              [queryParams]="{ payment_mode: 'cheque' }"
              class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col justify-between group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">
                  Pending Cheques
                </span>
                <div
                  class="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-colors"
                  aria-hidden="true"
                >
                  <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"
                    />
                  </svg>
                </div>
              </div>
              <div class="my-2 text-xl font-extrabold text-amber-700 tracking-tight tabular-nums">
                <bm-money [amount]="snapshot()?.pending_cheque_inward" />
              </div>
              <span class="text-[11px] text-amber-700 font-medium">Inward Clearing →</span>
            </a>

            <!-- Stat 3: Today's Inward -->
            <a
              routerLink="/app/accounts/inward"
              class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col justify-between group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                  Today's Inward
                </span>
                <div
                  class="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors"
                  aria-hidden="true"
                >
                  <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M7 11l5-5m0 0l5 5m-5-5v12"
                    />
                  </svg>
                </div>
              </div>
              <div class="my-2 text-xl font-extrabold text-emerald-700 tracking-tight tabular-nums">
                <bm-money [amount]="snapshot()?.today_inward" />
              </div>
              <span class="text-[11px] text-emerald-700 font-medium">Total Receipts →</span>
            </a>

            <!-- Stat 4: Today's Outward -->
            <a
              routerLink="/app/accounts/outward"
              class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col justify-between group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">
                  Today's Outward
                </span>
                <div
                  class="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center group-hover:bg-rose-600 group-hover:text-white transition-colors"
                  aria-hidden="true"
                >
                  <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M17 13l-5 5m0 0l-5-5m5 5V6"
                    />
                  </svg>
                </div>
              </div>
              <div class="my-2 text-xl font-extrabold text-rose-700 tracking-tight tabular-nums">
                <bm-money [amount]="snapshot()?.today_outward" />
              </div>
              <span class="text-[11px] text-rose-700 font-medium">Disbursements →</span>
            </a>
          </div>
        </div>

        <!-- 2. ACCOUNTS BENTO GRID -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
          <!-- BENTO MODULE 1 (Col 5): Monthly Cash Flow Position -->
          <div
            class="md:col-span-2 lg:col-span-5 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-emerald-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
          >
            <div
              class="absolute -right-6 -bottom-6 text-[#047857] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-44 h-44"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.5"
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>

            <div class="relative z-10">
              <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
                <div class="flex items-center gap-2.5">
                  <div
                    class="w-7 h-7 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]/60 text-[#047857] flex items-center justify-center shrink-0 shadow-2xs"
                    aria-hidden="true"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <h2 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                    Monthly Cash Flow Position
                  </h2>
                </div>
                <a
                  routerLink="/app/accounts/inward"
                  title="View Inward Receipts"
                  aria-label="View Inward Receipts"
                  class="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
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
                      d="M7 17L17 7M17 7H7M17 7V17"
                    />
                  </svg>
                </a>
              </div>

              <div class="py-4 space-y-4">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-slate-600">Month Total Inward</span>
                  <div class="text-2xl font-bold text-[#047857] tabular-nums">
                    <bm-money [amount]="snapshot()?.month_inward" size="0.95em" />
                  </div>
                </div>

                <div class="flex items-center justify-between border-t border-slate-100 pt-3">
                  <span class="text-xs font-semibold text-slate-600">Month Total Outward</span>
                  <div class="text-2xl font-bold text-[#DC2626] tabular-nums">
                    <bm-money [amount]="snapshot()?.month_outward" size="0.95em" />
                  </div>
                </div>

                <div class="flex items-center justify-between border-t border-slate-100 pt-3">
                  <span class="text-xs font-bold text-[#0F172A]">Month Net Cash Flow</span>
                  <div
                    class="text-2xl font-bold tabular-nums"
                    [class.text-[#047857]]="!isMonthNetNegative()"
                    [class.text-[#DC2626]]="isMonthNetNegative()"
                  >
                    <bm-money [amount]="snapshot()?.month_net_movement" size="0.95em" />
                  </div>
                </div>
              </div>
            </div>

            <a
              routerLink="/app/accounts/inward"
              [queryParams]="{ new: 1 }"
              class="relative z-10 text-xs font-semibold text-[#047857] hover:underline inline-flex items-center gap-1 pt-1"
            >
              Add New Receipt Voucher →
            </a>
          </div>

          <!-- BENTO MODULE 2 (Col 4): Receivables & Payables Ledger -->
          <div
            class="lg:col-span-4 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-amber-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
          >
            <div
              class="absolute -right-6 -bottom-6 text-[#D97706] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-44 h-44"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.5"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>

            <div class="relative z-10">
              <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
                <div class="flex items-center gap-2.5">
                  <div
                    class="w-7 h-7 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]/60 text-[#D97706] flex items-center justify-center shrink-0 shadow-2xs"
                    aria-hidden="true"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <h2 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                    Outstanding Schedules
                  </h2>
                </div>
                <a
                  routerLink="/app/tenant-agreements"
                  title="View Tenant Schedules"
                  aria-label="View Tenant Schedules"
                  class="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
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
                      d="M7 17L17 7M17 7H7M17 7V17"
                    />
                  </svg>
                </a>
              </div>

              <div class="py-4 space-y-4">
                <div>
                  <span class="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    Tenant Outstanding Receivables
                  </span>
                  <div class="text-2xl font-bold text-[#DC2626] tabular-nums mt-0.5">
                    <bm-money [amount]="snapshot()?.tenant_outstanding_receivable" size="0.95em" />
                  </div>
                  <span class="text-[10px] font-medium text-[#DC2626]">Overdue &amp; Pending Rent</span>
                </div>

                <div class="border-t border-slate-100 pt-3">
                  <span class="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    Owner Outstanding Payables
                  </span>
                  <div class="text-2xl font-bold text-[#334155] tabular-nums mt-0.5">
                    <bm-money [amount]="snapshot()?.owner_outstanding_payable" size="0.95em" />
                  </div>
                  <span class="text-[10px] font-medium text-[#2563EB]">Owner Payout Queue</span>
                </div>
              </div>
            </div>

            <a
              routerLink="/app/owner-agreements"
              class="relative z-10 text-xs font-semibold text-[#D97706] hover:underline inline-flex items-center gap-1 pt-1"
            >
              View Owner Settlement Schedules →
            </a>
          </div>

          <!-- BENTO MODULE 3 (Col 3): Bank Cheques Clearance Queue -->
          <div
            class="lg:col-span-3 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-blue-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
          >
            <div
              class="absolute -right-6 -bottom-6 text-[#2563EB] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-44 h-44"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.5"
                  d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"
                />
              </svg>
            </div>

            <div class="relative z-10">
              <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
                <div class="flex items-center gap-2.5">
                  <div
                    class="w-7 h-7 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]/60 text-[#2563EB] flex items-center justify-center shrink-0 shadow-2xs"
                    aria-hidden="true"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z"
                      />
                    </svg>
                  </div>
                  <h2 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                    Cheque Queue
                  </h2>
                </div>
                <a
                  routerLink="/app/accounts/inward"
                  [queryParams]="{ payment_mode: 'cheque' }"
                  title="View Inward Cheques"
                  aria-label="View Inward Cheques"
                  class="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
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
                      d="M7 17L17 7M17 7H7M17 7V17"
                    />
                  </svg>
                </a>
              </div>

              <div class="py-4 space-y-4">
                <div>
                  <span class="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    Inward Pending Deposit
                  </span>
                  <div class="text-xl font-bold text-[#D97706] tabular-nums mt-0.5">
                    <bm-money [amount]="snapshot()?.pending_cheque_inward" size="0.95em" />
                  </div>
                </div>

                <div class="border-t border-slate-100 pt-3">
                  <span class="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    Outward Pending Clearance
                  </span>
                  <div class="text-xl font-bold text-[#2563EB] tabular-nums mt-0.5">
                    <bm-money [amount]="snapshot()?.pending_cheque_outward" size="0.95em" />
                  </div>
                </div>
              </div>
            </div>

            <a
              routerLink="/app/accounts/inward"
              [queryParams]="{ payment_mode: 'cheque' }"
              class="relative z-10 text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1 pt-1"
            >
              Process Bank Deposits →
            </a>
          </div>
        </div>

        <!-- 3. RECENT FINANCIAL TRANSACTIONS RECORD CARDS -->
        @defer (on viewport) {
          <div
            class="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-slate-50/70 to-slate-100/40 border border-slate-200/80 p-5 sm:p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_18px_36px_rgba(15,23,42,0.10)] transition-all duration-300 space-y-4 mt-2"
          >
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
            <div>
              <h2 class="text-sm font-bold text-[#0F172A]">Recent Voucher Transactions</h2>
              <p class="text-xs text-slate-600">
                Posted inward receipts and outward payment vouchers for
                {{ activeBranch()?.name || 'this branch' }}. Select View Voucher on any entry to
                preview.
              </p>
            </div>
            <div class="flex items-center gap-2">
              <a
                routerLink="/app/accounts/inward"
                [queryParams]="{ new: 1 }"
                class="text-xs font-semibold text-[#047857] hover:underline"
              >
                + Receipt Voucher
              </a>
              <span class="text-slate-300" aria-hidden="true">•</span>
              <a
                routerLink="/app/accounts/outward"
                [queryParams]="{ new: 1 }"
                class="text-xs font-semibold text-[#DC2626] hover:underline"
              >
                + Payment Voucher
              </a>
            </div>
          </div>

          @if (snapshot()?.recent_transactions?.length) {
            <div class="space-y-2.5">
              @for (row of snapshot()?.recent_transactions || []; track row.id) {
                <bm-record-card
                  [compact]="true"
                  [accent]="row.direction === 'inward' ? 'emerald' : 'rose'"
                >
                  <div card-header class="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      class="px-2 py-0.5 rounded-md bg-slate-100 text-[#0F172A] border border-slate-200/80 font-mono text-[11px] font-bold tabular-nums"
                    >
                      {{ row.document_no }}
                    </span>
                    <span class="text-xs font-bold text-[#0F172A] truncate">
                      {{ row.party || 'Miscellaneous' }}
                    </span>
                    <bm-status-badge [status]="row.direction"></bm-status-badge>
                    @if (row.status) {
                      <bm-status-badge [status]="row.status"></bm-status-badge>
                    }
                  </div>

                  <div card-actions class="flex items-center gap-3">
                    <span
                      class="text-sm font-extrabold tabular-nums"
                      [class.text-[#047857]]="row.direction === 'inward'"
                      [class.text-[#DC2626]]="row.direction === 'outward'"
                    >
                      <bm-money
                        [amount]="row.amount"
                        [sign]="row.direction === 'inward' ? 'plus' : 'minus'"
                        size="0.9em"
                      />
                    </span>
                    <button
                      type="button"
                      class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 transition cursor-pointer"
                      [attr.aria-label]="'View voucher ' + row.document_no"
                      (click)="openRecentVoucher(row)"
                    >
                      View Voucher
                    </button>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div class="min-w-0">
                      <span
                        class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                      >
                        Date
                      </span>
                      <span class="font-medium text-slate-700 tabular-nums">
                        {{ formatDate(row.transaction_date) }}
                      </span>
                    </div>
                    <div class="min-w-0">
                      <span
                        class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                      >
                        Payment Mode
                      </span>
                      <span class="font-medium text-slate-700 capitalize">
                        {{ row.payment_mode.replace('_', ' ') }}
                      </span>
                    </div>
                    <div class="min-w-0">
                      <span
                        class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                      >
                        Remarks
                      </span>
                      <span
                        class="font-medium text-slate-600 block truncate"
                        [title]="row.particulars || ''"
                      >
                        {{ row.particulars || '—' }}
                      </span>
                    </div>
                  </div>
                </bm-record-card>
              }
            </div>
          } @else {
            <div class="py-8 text-center text-xs text-slate-600">
              No recent vouchers posted for this branch.
            </div>
          }
          </div>
        } @placeholder {
          <div aria-hidden="true"></div>
        }
      }
    </div>

    @defer (when selectedVoucher() !== null) {
      <bm-receipt-cheque-modal
        [isOpen]="selectedVoucher() !== null"
        [transaction]="selectedVoucher()"
        (close)="selectedVoucher.set(null)"
      ></bm-receipt-cheque-modal>
    }
  `,
})
export class AccountsDashboardComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  private readonly api = inject(AccountsApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  readonly activeBranch = this.branchContext.activeBranch;
  readonly snapshot = signal<AccountsDashboardSnapshot | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly selectedVoucher = signal<AccountTransaction | null>(null);

  readonly isNetMovementNegative = computed(
    () => Number(this.snapshot()?.today_net_movement || 0) < 0,
  );
  readonly isNetMovementPositive = computed(
    () => Number(this.snapshot()?.today_net_movement || 0) > 0,
  );
  readonly isNetMovementZero = computed(
    () => Number(this.snapshot()?.today_net_movement || 0) === 0,
  );
  readonly isMonthNetNegative = computed(
    () => Number(this.snapshot()?.month_net_movement || 0) < 0,
  );

  ngOnInit(): void {
    merge(this.reload$, this.branchContext.branchChanged$)
      .pipe(
        startWith(null),
        switchMap(() => {
          this.loading.set(true);
          this.error.set(null);
          return this.api.getDashboard().pipe(
            catchError((err) => {
              this.error.set(err.message || 'Unable to load accounts dashboard.');
              this.loading.set(false);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res) {
          this.snapshot.set(res.data);
          this.loading.set(false);
        }
      });
  }

  load(): void {
    this.reload$.next();
  }

  openRecentVoucher(row: RecentAccountTransaction): void {
    this.selectedVoucher.set({
      id: row.id,
      document_no: row.document_no,
      direction: row.direction,
      transaction_date: row.transaction_date,
      payment_mode: row.payment_mode,
      amount: row.amount,
      remarks: row.particulars,
      cheque_no: null,
      cheque_date: null,
      bank_name: null,
      bank_reference: null,
      transfer_date: null,
      status: (row.status as AccountTransaction['status']) || 'posted',
      party: row.party ? { id: 0, display_name: row.party, customer_code: '' } : null,
    });
  }
}
