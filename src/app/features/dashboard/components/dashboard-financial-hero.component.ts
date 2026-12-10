import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AccountsDashboardSnapshot } from '../../../core/api/accounts-api.service';
import { DashboardMetrics } from '../../../core/api/dashboard-api.service';
import { BmMoneyComponent } from '../../../shared/components/bm-money/bm-money.component';

@Component({
  selector: 'bm-dashboard-financial-hero',
  standalone: true,
  imports: [CommonModule, RouterLink, BmMoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!canViewAccounts()) {
      <!-- OPERATIONAL PORTFOLIO HERO (Non-Accounts Roles: No Financial 0.00 Fallbacks) -->
      <section
        aria-label="Operational portfolio overview"
        data-testid="operational-portfolio-hero"
        class="rounded-2xl sm:rounded-3xl border border-[#E2E8F0] bg-white relative overflow-hidden p-6 sm:p-8 shadow-[0_12px_36px_rgba(15,23,42,0.06)] mb-6"
      >
        <div
          aria-hidden="true"
          class="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-slate-50/80 pointer-events-none z-0"
        ></div>

        <div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200/70">
          <div>
            <span class="text-xs font-bold text-slate-600 uppercase tracking-widest">
              Operational Portfolio Overview
            </span>
            <h2 class="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight mt-1">
              {{ branchName() }} Portfolio Snapshot
            </h2>
            <p class="text-xs text-slate-600 mt-0.5">
              Live occupancy, active leases, and upcoming renewals across managed units.
            </p>
          </div>

          <button
            type="button"
            (click)="refresh.emit()"
            class="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-semibold text-[#047857] hover:text-[#065f46] bg-[#ECFDF5] hover:bg-emerald-100 px-3 py-1.5 rounded-full border border-[#A7F3D0] transition cursor-pointer shadow-2xs"
          >
            <span
              aria-hidden="true"
              class="w-1.5 h-1.5 rounded-full bg-[#047857] motion-safe:animate-pulse"
            ></span>
            <span>Live Sync</span>
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              class="w-3.5 h-3.5 transition-transform duration-500"
              [class.animate-spin]="isLoading()"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        </div>

        <div class="relative z-10 mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <a
            routerLink="/app/tenant-agreements"
            class="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 hover:border-emerald-300 transition group"
          >
            <div class="text-xs font-semibold text-slate-600 group-hover:text-[#047857]">
              Tenant Leases
            </div>
            <div class="text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums mt-1">
              {{ metrics()?.total_tenant_agreements || 0 }}
            </div>
          </a>

          <a
            routerLink="/app/owner-agreements"
            class="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 hover:border-blue-300 transition group"
          >
            <div class="text-xs font-semibold text-slate-600 group-hover:text-[#2563EB]">
              Owner Contracts
            </div>
            <div class="text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums mt-1">
              {{ metrics()?.total_owner_agreements || 0 }}
            </div>
          </a>

          <a
            routerLink="/app/properties"
            class="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/70 hover:border-emerald-400 transition group"
          >
            <div class="text-xs font-semibold text-slate-600 group-hover:text-[#047857]">
              Occupied Units
            </div>
            <div class="flex items-center gap-2 mt-1">
              <span class="text-2xl sm:text-3xl font-bold text-[#047857] tabular-nums">
                {{ metrics()?.occupancy?.occupied_properties || 0 }}
              </span>
              <span
                class="text-[11px] font-bold text-[#047857] bg-[#ECFDF5] px-2 py-0.5 rounded-full border border-[#A7F3D0]"
              >
                {{ occupancyRate() }}%
              </span>
            </div>
          </a>

          <a
            routerLink="/app/properties"
            class="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 hover:border-blue-300 transition group"
          >
            <div class="text-xs font-semibold text-slate-600 group-hover:text-[#2563EB]">
              Available Units
            </div>
            <div class="text-2xl sm:text-3xl font-bold text-[#2563EB] tabular-nums mt-1">
              {{ metrics()?.occupancy?.available_properties || 0 }}
            </div>
          </a>

          <a
            routerLink="/app/tenant-agreements"
            class="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/70 hover:border-amber-400 transition group col-span-2 sm:col-span-1"
          >
            <div class="text-xs font-semibold text-slate-600 group-hover:text-[#D97706]">
              Expiring Soon
            </div>
            <div class="text-2xl sm:text-3xl font-bold text-[#D97706] tabular-nums mt-1">
              {{ metrics()?.expiring_soon_agreements || 0 }}
            </div>
          </a>
        </div>
      </section>
    } @else {
      <!-- EDITORIAL FINANCIAL HERO CARD (Accounts-Permitted Roles) -->
      <section
        aria-label="Financial cash movement overview"
        data-testid="financial-hero"
        class="rounded-2xl sm:rounded-3xl border border-[#E2E8F0] bg-white relative overflow-hidden p-6 sm:p-8 shadow-[0_12px_36px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_45px_rgba(15,23,42,0.09)] transition-all duration-300 min-h-[320px] flex flex-col justify-between mb-6"
      >
        <!-- Static Top-to-Bottom Light Ambient Shade Overlay -->
        <div
          aria-hidden="true"
          class="absolute inset-0 bg-gradient-to-b from-amber-400/12 via-amber-300/4 to-transparent pointer-events-none z-0"
        ></div>

        <!-- Bottom Fluid Wave Animation Overlay -->
        @if (!accountsError()) {
          <div
            aria-hidden="true"
            class="absolute bottom-0 inset-x-0 h-44 sm:h-52 pointer-events-none overflow-hidden z-0 transition-opacity duration-500"
            [class.opacity-100]="!isNetMovementZero()"
            [class.opacity-0]="isNetMovementZero()"
          >
            <div
              class="absolute inset-0 transition-colors duration-500 bg-gradient-to-t"
              [class.from-emerald-500/15]="isNetMovementPositive()"
              [class.via-emerald-500/5]="isNetMovementPositive()"
              [class.from-rose-500/15]="isNetMovementNegative()"
              [class.via-rose-500/5]="isNetMovementNegative()"
              [class.to-transparent]="true"
            ></div>

            <svg
              aria-hidden="true"
              class="absolute bottom-0 inset-x-0 w-full h-full animate-wave-bottom-slow transition-colors duration-500 select-none opacity-40"
              [class.text-emerald-500/25]="isNetMovementPositive()"
              [class.text-rose-500/25]="isNetMovementNegative()"
              [class.text-transparent]="isNetMovementZero()"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              fill="currentColor"
            >
              <path
                d="M0,45 C200,85 400,35 600,65 C800,25 1000,70 1200,40 C1300,25 1380,60 1440,50 L1440,120 L0,120 Z"
              ></path>
            </svg>

            <svg
              aria-hidden="true"
              class="absolute bottom-0 inset-x-0 w-full h-full animate-wave-bottom transition-colors duration-500 select-none"
              [class.text-emerald-500/20]="isNetMovementPositive()"
              [class.text-rose-500/20]="isNetMovementNegative()"
              [class.text-transparent]="isNetMovementZero()"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              fill="currentColor"
            >
              <path
                d="M0,65 C160,25 320,95 480,50 C640,10 800,75 960,35 C1120,70 1280,20 1440,55 L1440,120 L0,120 Z"
              ></path>
            </svg>
          </div>
        }

        @if (accountsError()) {
          <!-- Inline Accounts Error State (Never silently render 0.00 on API failure) -->
          <div
            role="alert"
            data-testid="accounts-error-alert"
            class="relative z-10 p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 my-auto"
          >
            <div class="flex items-start gap-3">
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="h-5 w-5 text-rose-600 shrink-0 mt-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <div>
                <h2 class="text-sm font-bold text-rose-900">
                  Financial cash snapshot unavailable
                </h2>
                <p class="text-xs text-rose-800 mt-0.5">{{ accountsError() }}</p>
              </div>
            </div>
            <button
              type="button"
              (click)="retryAccounts.emit()"
              class="bm-btn bm-btn-secondary !h-9 px-4 text-xs font-semibold self-start sm:self-auto shrink-0"
            >
              Retry Accounts
            </button>
          </div>
        } @else {
          <!-- Top Row Grid Structure: Left Balances | Center Hero Metric | Right Inward/Outward -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center z-10 relative">
            <!-- LEFT COLUMN (Col 3): Cash Balance & Bank/Cheque Summary -->
            <div class="lg:col-span-3 space-y-4">
              <a
                routerLink="/app/accounts/dashboard"
                class="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-100/70 transition-all group cursor-pointer"
                title="View Petty Cash Details in Accounts"
              >
                <div
                  class="w-8 h-8 text-[#0F172A] group-hover:scale-110 flex items-center justify-center shrink-0 transition-transform"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
                <div class="flex flex-col justify-center">
                  <span
                    class="text-xs font-semibold text-slate-600 group-hover:text-[#0F172A] uppercase tracking-wider transition-colors"
                    >Petty Cash Balance</span
                  >
                  <div
                    class="text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums tracking-tight"
                  >
                    <bm-money
                      [amount]="accountsSnapshot()?.petty_cash_balance"
                      size="0.95em"
                      symbolClass="text-slate-600"
                    />
                  </div>
                </div>
              </a>

              <a
                routerLink="/app/accounts/dashboard"
                class="flex items-center gap-3 p-2 rounded-xl hover:bg-amber-50/70 transition-all group cursor-pointer"
                title="View Pending Cheques in Accounts"
              >
                <div
                  class="w-8 h-8 text-[#D97706] group-hover:scale-110 flex items-center justify-center shrink-0 transition-transform"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-6 w-6"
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
                <div class="flex flex-col justify-center">
                  <span
                    class="text-xs font-semibold text-slate-600 group-hover:text-[#D97706] uppercase tracking-wider transition-colors"
                    >Pending Cheques (In)</span
                  >
                  <div
                    class="text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums tracking-tight"
                  >
                    <bm-money
                      [amount]="accountsSnapshot()?.pending_cheque_inward"
                      size="0.95em"
                      symbolClass="text-slate-600"
                    />
                  </div>
                </div>
              </a>
            </div>

            <!-- CENTER COLUMN (Col 6): Editorial Hero Net Cash Movement Metric -->
            <div class="lg:col-span-6 flex flex-col items-center justify-center py-2 text-center">
              <div class="flex items-center gap-4 sm:gap-5">
                <div
                  class="w-10 h-10 flex items-center justify-center shrink-0 transition-colors duration-300"
                  [class.text-[#047857]]="isNetMovementPositive()"
                  [class.text-[#DC2626]]="isNetMovementNegative()"
                  [class.text-slate-600]="isNetMovementZero()"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-8 w-8 sm:h-9 sm:w-9"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                    />
                  </svg>
                </div>

                <div class="flex flex-col items-start text-left">
                  <span class="text-xs font-bold text-slate-600 uppercase tracking-widest">
                    Today's Net Cash Movement
                  </span>

                  <div
                    class="my-0.5 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight tabular-nums transition-colors duration-300"
                    [class.text-[#047857]]="isNetMovementPositive()"
                    [class.text-[#DC2626]]="isNetMovementNegative()"
                    [class.text-slate-600]="isNetMovementZero()"
                  >
                    <bm-money [amount]="accountsSnapshot()?.today_net_movement" size="0.85em" />
                  </div>

                  <div class="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span class="font-medium">Scope: {{ branchName() }}</span>
                    <span aria-hidden="true">•</span>
                    <span
                      class="font-semibold transition-colors duration-300"
                      [class.text-[#047857]]="isNetMovementPositive()"
                      [class.text-[#DC2626]]="isNetMovementNegative()"
                      [class.text-slate-600]="isNetMovementZero()"
                    >
                      {{
                        isNetMovementNegative()
                          ? '- Net Outflow'
                          : isNetMovementPositive()
                            ? '+ Net Inflow'
                            : '0 Balance'
                      }}
                    </span>
                    <span aria-hidden="true">•</span>
                    <button
                      type="button"
                      (click)="refresh.emit()"
                      title="Click to refresh live dashboard metrics"
                      class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#047857] hover:text-[#065f46] bg-[#ECFDF5] hover:bg-emerald-100 px-2.5 py-0.5 rounded-full border border-[#A7F3D0] transition cursor-pointer shadow-2xs"
                    >
                      <span
                        aria-hidden="true"
                        class="w-1.5 h-1.5 rounded-full bg-[#047857] motion-safe:animate-pulse"
                      ></span>
                      <span>Live Sync</span>
                      <svg
                        aria-hidden="true"
                        xmlns="http://www.w3.org/2000/svg"
                        class="w-3 h-3 transition-transform duration-500"
                        [class.animate-spin]="isLoading() || isAccountsLoading()"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Cash Movement Inward vs Outward Ratio Bar -->
              @if (accountsSnapshot()?.today_inward || accountsSnapshot()?.today_outward) {
                <div class="w-full max-w-sm mt-3.5 space-y-1 z-10 text-left">
                  <div
                    role="progressbar"
                    aria-label="Today's inward cash ratio"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    [attr.aria-valuenow]="inwardRatio()"
                    class="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex shadow-inner border border-slate-200/60"
                  >
                    <div
                      class="bg-[#047857] h-full transition-all duration-500"
                      [style.width.%]="inwardRatio()"
                      title="Inward Cash Ratio"
                    ></div>
                    <div
                      class="bg-[#DC2626] h-full transition-all duration-500"
                      [style.width.%]="outwardRatio()"
                      title="Outward Cash Ratio"
                    ></div>
                  </div>
                  <div
                    class="flex items-center justify-between text-[10px] font-bold tracking-tight px-0.5"
                  >
                    <span class="text-[#047857] flex items-center gap-1">
                      <span aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-[#047857]"></span>
                      {{ inwardRatio() }}% Inward
                    </span>
                    <span class="text-[#DC2626] flex items-center gap-1">
                      {{ outwardRatio() }}% Outward
                      <span aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-[#DC2626]"></span>
                    </span>
                  </div>
                </div>
              }
            </div>

            <!-- RIGHT COLUMN (Col 3): Inward & Outward Summary -->
            <div class="lg:col-span-3 space-y-4">
              <a
                routerLink="/app/accounts/dashboard"
                class="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 transition-all group cursor-pointer"
                title="View Receipts in Accounts Dashboard"
              >
                <div
                  class="w-8 h-8 text-[#047857] group-hover:scale-110 flex items-center justify-center shrink-0 transition-transform"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M7 11l5-5m0 0l5 5m-5-5v12"
                    />
                  </svg>
                </div>
                <div class="flex flex-col justify-center">
                  <span class="text-xs font-semibold uppercase tracking-wider text-[#047857]"
                    >Today's Inward</span
                  >
                  <div
                    class="text-2xl sm:text-3xl font-bold text-[#047857] tabular-nums tracking-tight"
                  >
                    <bm-money
                      [amount]="accountsSnapshot()?.today_inward"
                      size="0.95em"
                      symbolClass="text-[#047857]/80"
                    />
                  </div>
                </div>
              </a>

              <a
                routerLink="/app/accounts/dashboard"
                class="flex items-center gap-3 p-2 rounded-xl hover:bg-rose-50/70 transition-all group cursor-pointer"
                title="View Outward Disbursements in Accounts Dashboard"
              >
                <div
                  class="w-8 h-8 text-[#DC2626] group-hover:scale-110 flex items-center justify-center shrink-0 transition-transform"
                >
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M17 13l-5 5m0 0l-5-5m5 5V6"
                    />
                  </svg>
                </div>
                <div class="flex flex-col justify-center">
                  <span class="text-xs font-semibold uppercase tracking-wider text-[#DC2626]"
                    >Today's Outward</span
                  >
                  <div
                    class="text-2xl sm:text-3xl font-bold text-[#DC2626] tabular-nums tracking-tight"
                  >
                    <bm-money
                      [amount]="accountsSnapshot()?.today_outward"
                      size="0.95em"
                      symbolClass="text-[#DC2626]/80"
                    />
                  </div>
                </div>
              </a>
            </div>
          </div>
        }

        <!-- High-Level Operational Summary Strip (4-item strip -> lg:grid-cols-4) -->
        <div
          class="mt-6 pt-5 border-t border-slate-200/60 grid grid-cols-2 lg:grid-cols-4 gap-y-4 lg:gap-y-0 z-10 relative lg:divide-x divide-slate-200/60"
        >
          <a
            routerLink="/app/tenant-agreements"
            class="flex flex-col hover:opacity-80 transition group px-3 sm:px-4 lg:px-6 lg:first:pl-0"
          >
            <div class="text-xl sm:text-2xl font-normal text-[#0F172A] tabular-nums">
              <span>{{ metrics()?.total_tenant_agreements || 0 }}</span>
            </div>
            <span
              class="text-xs sm:text-sm font-normal text-slate-600 group-hover:text-[#047857] transition-colors mt-0.5"
              >Tenant Leases</span
            >
          </a>

          <a
            routerLink="/app/owner-agreements"
            class="flex flex-col hover:opacity-80 transition group px-3 sm:px-4 lg:px-6"
          >
            <div class="text-xl sm:text-2xl font-normal text-[#0F172A] tabular-nums">
              <span>{{ metrics()?.total_owner_agreements || 0 }}</span>
            </div>
            <span
              class="text-xs sm:text-sm font-normal text-slate-600 group-hover:text-[#2563EB] transition-colors mt-0.5"
              >Owner Contracts</span
            >
          </a>

          <a
            routerLink="/app/properties"
            class="flex flex-col hover:opacity-80 transition group px-3 sm:px-4 lg:px-6"
          >
            <div class="flex flex-wrap items-center gap-2">
              <div class="text-xl sm:text-2xl font-normal text-[#047857] tabular-nums">
                <span>{{ metrics()?.occupancy?.occupied_properties || 0 }}</span>
              </div>
              @if (occupancyRate() > 0) {
                <span
                  class="text-[10px] font-bold text-[#047857] bg-[#ECFDF5] px-1.5 py-0.5 rounded-full border border-[#A7F3D0] shadow-2xs"
                >
                  {{ occupancyRate() }}% Occupancy
                </span>
              }
            </div>
            <span
              class="text-xs sm:text-sm font-normal text-slate-600 group-hover:text-[#047857] transition-colors mt-0.5"
              >Occupied Units</span
            >
          </a>

          <a
            routerLink="/app/properties"
            class="flex flex-col hover:opacity-80 transition group px-3 sm:px-4 lg:px-6"
          >
            <div class="text-xl sm:text-2xl font-normal text-[#2563EB] tabular-nums">
              <span>{{ metrics()?.occupancy?.available_properties || 0 }}</span>
            </div>
            <span
              class="text-xs sm:text-sm font-normal text-slate-600 group-hover:text-[#2563EB] transition-colors mt-0.5"
              >Available Units</span
            >
          </a>
        </div>
      </section>
    }
  `,
})
export class DashboardFinancialHeroComponent {
  readonly canViewAccounts = input.required<boolean>();
  readonly accountsSnapshot = input<AccountsDashboardSnapshot | null>(null);
  readonly isAccountsLoading = input<boolean>(false);
  readonly accountsError = input<string | null>(null);
  readonly metrics = input<DashboardMetrics | null>(null);
  readonly branchName = input<string>('All Branches');
  readonly occupancyRate = input<number>(0);
  readonly inwardRatio = input<number>(50);
  readonly outwardRatio = input<number>(50);
  readonly isNetMovementPositive = input<boolean>(false);
  readonly isNetMovementNegative = input<boolean>(false);
  readonly isNetMovementZero = input<boolean>(true);
  readonly isLoading = input<boolean>(false);

  readonly refresh = output<void>();
  readonly retryAccounts = output<void>();
}
