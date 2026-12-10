import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AccountsDashboardSnapshot } from '../../../core/api/accounts-api.service';
import { DashboardMetrics } from '../../../core/api/dashboard-api.service';
import { BmMoneyComponent } from '../../../shared/components/bm-money/bm-money.component';

@Component({
  selector: 'bm-dashboard-bento-grid',
  standalone: true,
  imports: [CommonModule, RouterLink, BmMoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
      <!-- BENTO MODULE 1 (Col 5): Money Movement Position -->
      <div
        class="md:col-span-2 lg:col-span-5 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-emerald-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
      >
        <div
          aria-hidden="true"
          class="absolute -right-6 -bottom-6 text-[#047857] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
        >
          <svg
            aria-hidden="true"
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
              >
                <svg
                  aria-hidden="true"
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
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Money Movement Position
              </h3>
            </div>
            @if (canViewAccounts()) {
              <a
                routerLink="/app/accounts/dashboard"
                aria-label="Open Accounts Dashboard"
                title="View Financial Ledger"
                class="min-w-9 min-h-9 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
              >
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  class="w-3.5 h-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M7 17L17 7M17 7H7M17 7V17"
                  />
                </svg>
              </a>
            }
          </div>

          @if (!canViewAccounts()) {
            <div
              data-testid="accounts-restricted-card"
              class="py-6 flex flex-col items-start gap-2 text-xs text-slate-600"
            >
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200"
              >
                Permission Scoped
              </span>
              <p class="leading-relaxed text-slate-600">
                Receivables, payables, and cash ledger balances are restricted to roles with
                Accounts view access.
              </p>
            </div>
          } @else if (accountsError()) {
            <div
              role="alert"
              class="my-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2.5"
            >
              <div class="font-semibold text-rose-900">Unable to load cash position</div>
              <p>{{ accountsError() }}</p>
              <button
                type="button"
                (click)="retryAccounts.emit()"
                class="text-xs font-semibold text-rose-900 underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          } @else {
            <div class="py-4 space-y-4">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-slate-600">Tenant Receivables</span>
                <div class="text-2xl font-bold text-[#DC2626] tabular-nums">
                  <bm-money
                    [amount]="accountsSnapshot()?.tenant_outstanding_receivable"
                    size="0.95em"
                  />
                </div>
              </div>

              <div class="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span class="text-xs font-semibold text-slate-600">Owner Payables</span>
                <div class="text-2xl font-bold text-[#334155] tabular-nums">
                  <bm-money
                    [amount]="accountsSnapshot()?.owner_outstanding_payable"
                    size="0.95em"
                    symbolClass="text-[#334155]"
                  />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 border-t border-slate-100 pt-3">
                <div>
                  <span class="text-[10px] text-[#047857] font-bold uppercase tracking-wider"
                    >Month Inward</span
                  >
                  <div class="text-xl font-bold text-[#047857] tabular-nums mt-0.5">
                    <bm-money [amount]="accountsSnapshot()?.month_inward" size="0.95em" />
                  </div>
                </div>
                <div>
                  <span class="text-[10px] text-[#DC2626] font-bold uppercase tracking-wider"
                    >Month Outward</span
                  >
                  <div class="text-xl font-bold text-[#DC2626] tabular-nums mt-0.5">
                    <bm-money [amount]="accountsSnapshot()?.month_outward" size="0.95em" />
                  </div>
                </div>
              </div>
            </div>
          }
        </div>

        @if (canViewAccounts()) {
          <a
            routerLink="/app/accounts/dashboard"
            class="relative z-10 text-xs font-semibold text-[#047857] hover:underline inline-flex items-center gap-1 pt-1"
          >
            Open Complete Ledger &amp; Accounts Dashboard →
          </a>
        } @else {
          <div class="relative z-10 text-[11px] text-slate-600 font-medium pt-1">
            Contact an administrator for Accounts access
          </div>
        }
      </div>

      <!-- BENTO MODULE 2 (Col 4): Agreements Overview -->
      <div
        class="lg:col-span-4 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-amber-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
      >
        <div
          aria-hidden="true"
          class="absolute -right-6 -bottom-6 text-[#D97706] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
        >
          <svg
            aria-hidden="true"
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
              >
                <svg
                  aria-hidden="true"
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
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Agreements Overview
              </h3>
            </div>
            <a
              routerLink="/app/tenant-agreements"
              aria-label="Open Tenant Lease Agreements"
              title="View Tenant Leases"
              class="min-w-9 min-h-9 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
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
            <div class="grid grid-cols-2 gap-4">
              <div>
                <span class="text-[10px] font-bold text-slate-600 uppercase tracking-wider"
                  >Tenant Leases</span
                >
                <div class="text-3xl font-bold text-[#047857] tabular-nums mt-0.5">
                  {{ metrics()?.total_tenant_agreements || 0 }}
                </div>
                <span class="text-[10px] font-medium text-[#047857]">Active Contracts</span>
              </div>

              <div>
                <span class="text-[10px] font-bold text-slate-600 uppercase tracking-wider"
                  >Owner Contracts</span
                >
                <div class="text-3xl font-bold text-[#2563EB] tabular-nums mt-0.5">
                  {{ metrics()?.total_owner_agreements || 0 }}
                </div>
                <span class="text-[10px] font-medium text-[#2563EB]">Management</span>
              </div>
            </div>

            <div class="flex items-center justify-between border-t border-slate-100 pt-3">
              <div class="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  class="w-2 h-2 rounded-full bg-[#D97706] motion-safe:animate-pulse"
                ></span>
                <span class="text-xs font-semibold text-[#334155]">Expiring Soon (30 days)</span>
              </div>
              <span class="text-2xl font-bold text-[#D97706] tabular-nums">
                {{ metrics()?.expiring_soon_agreements || 0 }}
              </span>
            </div>
          </div>
        </div>

        <a
          routerLink="/app/tenant-agreements"
          class="relative z-10 text-xs font-semibold text-[#D97706] hover:underline inline-flex items-center gap-1 pt-1"
        >
          Manage Tenant Lease Contracts →
        </a>
      </div>

      <!-- BENTO MODULE 3 (Col 3): Portfolio & Occupancy -->
      <div
        class="lg:col-span-3 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-blue-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
      >
        <div
          aria-hidden="true"
          class="absolute -right-6 -bottom-6 text-[#2563EB] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
        >
          <svg
            aria-hidden="true"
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
              d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
            />
          </svg>
        </div>

        <div class="relative z-10">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
            <div class="flex items-center gap-2.5">
              <div
                class="w-7 h-7 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]/60 text-[#2563EB] flex items-center justify-center shrink-0 shadow-2xs"
              >
                <svg
                  aria-hidden="true"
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
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
              </div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Portfolio</h3>
            </div>
            <a
              routerLink="/app/properties"
              aria-label="Open Property Directory"
              title="View Property Directory"
              class="min-w-9 min-h-9 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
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
              <span class="text-[10px] font-bold text-slate-600 uppercase tracking-wider"
                >Total Managed Units</span
              >
              <div class="text-3xl font-bold text-[#0F172A] tabular-nums mt-0.5">
                {{ metrics()?.total_properties || 0 }}
              </div>
            </div>

            <div class="space-y-1 text-xs border-t border-slate-100 pt-3">
              <div class="flex justify-between items-center text-[11px] text-slate-600">
                <span>Occupancy Rate</span>
                <span
                  data-testid="portfolio-occupancy-rate"
                  class="font-bold text-[#047857] text-sm tabular-nums"
                >
                  {{ occupancyRate() }}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Portfolio occupancy rate"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-valuenow]="occupancyRate()"
                class="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden"
              >
                <div
                  class="h-full bg-[#047857] rounded-full transition-all duration-500"
                  [style.width.%]="occupancyRate()"
                ></div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4 border-t border-slate-100 pt-3">
              <div>
                <span class="text-[10px] text-slate-600 font-semibold uppercase">Owners</span>
                <div class="text-xl font-bold text-[#2563EB] tabular-nums mt-0.5">
                  {{ metrics()?.total_owners || 0 }}
                </div>
              </div>
              <div>
                <span class="text-[10px] text-slate-600 font-semibold uppercase">Tenants</span>
                <div class="text-xl font-bold text-[#047857] tabular-nums mt-0.5">
                  {{ metrics()?.total_tenants || 0 }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <a
          routerLink="/app/properties"
          class="relative z-10 text-xs font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1 pt-1"
        >
          Property Directory →
        </a>
      </div>

      <!-- BENTO MODULE 4 (Col 4): Maintenance & Work Orders -->
      <div
        class="lg:col-span-4 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-rose-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
      >
        <div
          aria-hidden="true"
          class="absolute -right-6 -bottom-6 text-[#DC2626] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
        >
          <svg
            aria-hidden="true"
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
              d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 100-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"
            />
          </svg>
        </div>

        <div class="relative z-10">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
            <div class="flex items-center gap-2.5">
              <div
                class="w-7 h-7 rounded-xl bg-[#FEF2F2] border border-[#FECACA]/60 text-[#DC2626] flex items-center justify-center shrink-0 shadow-2xs"
              >
                <svg
                  aria-hidden="true"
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
                    d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 100-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"
                  />
                </svg>
              </div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">Maintenance</h3>
            </div>
            <a
              routerLink="/app/maintenance/work-orders"
              aria-label="Open Maintenance Work Orders"
              title="View Work Orders"
              class="min-w-9 min-h-9 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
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
              <div>
                <span class="text-xs font-semibold text-[#0F172A]">Active Work Orders</span>
                <div class="text-[11px] text-slate-600">Pending dispatch &amp; repairs</div>
              </div>
              <span
                data-testid="open-work-orders-count"
                class="text-3xl font-bold text-[#DC2626] tabular-nums"
              >
                {{ openWorkOrdersDisplay() }}
              </span>
            </div>

            <div class="grid grid-cols-2 gap-4 border-t border-slate-100 pt-3 text-xs">
              <a routerLink="/app/maintenance/vendors" class="hover:underline">
                <span class="text-[10px] text-slate-600 font-semibold uppercase">Vendors</span>
                <div class="font-bold text-[#0F172A] text-base mt-0.5">Approved →</div>
              </a>
              <a routerLink="/app/maintenance/inventory" class="hover:underline">
                <span class="text-[10px] text-slate-600 font-semibold uppercase">Inventory</span>
                <div class="font-bold text-[#0F172A] text-base mt-0.5">Stock Items →</div>
              </a>
            </div>
          </div>
        </div>

        <a
          routerLink="/app/maintenance/work-orders"
          class="relative z-10 text-xs font-semibold text-[#DC2626] hover:underline inline-flex items-center gap-1 pt-1"
        >
          Dispatch Work Orders →
        </a>
      </div>

      <!-- BENTO MODULE 5 (Col 4): Rent Collection Status -->
      <div
        class="lg:col-span-4 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-emerald-50/15 to-slate-50/80 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
      >
        <div
          aria-hidden="true"
          class="absolute -right-6 -bottom-6 text-[#047857] opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
        >
          <svg
            aria-hidden="true"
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
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
        </div>

        <div class="relative z-10">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
            <div class="flex items-center gap-2.5">
              <div
                class="w-7 h-7 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]/60 text-[#047857] flex items-center justify-center shrink-0 shadow-2xs"
              >
                <svg
                  aria-hidden="true"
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
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
              </div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Rent Collection Status
              </h3>
            </div>
            @if (canViewAccounts()) {
              <a
                routerLink="/app/accounts/inward"
                aria-label="Open Inward Rent Receipts"
                title="View Inward Receipts"
                class="min-w-9 min-h-9 rounded-full bg-slate-100 border border-slate-200 group-hover:bg-[#0F172A] group-hover:text-white transition-all flex items-center justify-center text-xs font-bold text-[#334155] shadow-2xs"
              >
                <svg
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  class="w-3.5 h-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M7 17L17 7M17 7H7M17 7V17"
                  />
                </svg>
              </a>
            }
          </div>

          @if (!canViewAccounts()) {
            <div class="py-6 flex flex-col items-start gap-2 text-xs text-slate-600">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200"
              >
                Permission Scoped
              </span>
              <p class="leading-relaxed">
                Collection breakdown requires Accounts view permissions.
              </p>
            </div>
          } @else if (accountsError()) {
            <div
              role="alert"
              class="my-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2.5"
            >
              <div class="font-semibold text-rose-900">Collection data unavailable</div>
              <button
                type="button"
                (click)="retryAccounts.emit()"
                class="text-xs font-semibold text-rose-900 underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          } @else {
            <div class="py-4 space-y-3">
              <div class="flex justify-between items-baseline text-xs">
                <span class="text-slate-600 font-semibold">Monthly Collection Progress</span>
                <span
                  data-testid="collection-progress-pct"
                  class="font-bold text-[#047857] text-xl tabular-nums"
                >
                  {{ collectionStats().progressPct }}%
                </span>
              </div>

              @if (!collectionStats().hasData) {
                <div class="text-xs text-slate-600 py-2">No receivables recorded</div>
              } @else {
                <div
                  role="progressbar"
                  aria-label="Rent collection progress"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  [attr.aria-valuenow]="collectionStats().progressPct"
                  class="w-full h-3 rounded-full bg-slate-200/80 overflow-hidden flex"
                >
                  <div
                    class="h-full bg-[#047857] transition-all duration-500"
                    [style.width.%]="collectionStats().collectedPct"
                    title="Collected"
                  ></div>
                  <div
                    class="h-full bg-[#F59E0B] transition-all duration-500"
                    [style.width.%]="collectionStats().chequesPct"
                    title="Pending Cheques"
                  ></div>
                  <div
                    class="h-full bg-[#DC2626]/40 transition-all duration-500"
                    [style.width.%]="collectionStats().duePct"
                    title="Outstanding"
                  ></div>
                </div>
              }

              <div class="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-100">
                <div>
                  <div class="text-lg font-bold text-[#047857] tabular-nums">
                    {{ collectionStats().collectedPct }}%
                  </div>
                  <div class="text-[10px] text-[#047857] font-semibold uppercase">Collected</div>
                </div>
                <div>
                  <div class="text-lg font-bold text-[#D97706] tabular-nums">
                    {{ collectionStats().chequesPct }}%
                  </div>
                  <div class="text-[10px] text-[#D97706] font-semibold uppercase">Cheques</div>
                </div>
                <div>
                  <div class="text-lg font-bold text-[#DC2626] tabular-nums">
                    {{ collectionStats().duePct }}%
                  </div>
                  <div class="text-[10px] text-[#DC2626] font-semibold uppercase">Due</div>
                </div>
              </div>
            </div>
          }
        </div>

        @if (canViewAccounts()) {
          <a
            routerLink="/app/accounts/inward"
            class="relative z-10 text-xs font-semibold text-[#047857] hover:underline inline-flex items-center gap-1 pt-1"
          >
            Issue Rent Inward Receipt →
          </a>
        } @else {
          <div class="relative z-10 text-[11px] text-slate-600 font-medium pt-1">
            Accounts permission required
          </div>
        }
      </div>

      <!-- BENTO MODULE 6 (Col 4): Operations Hub -->
      <div
        class="md:col-span-2 lg:col-span-4 h-full rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-slate-50/90 to-slate-100/60 border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between shadow-[0_10px_30px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_40px_rgba(15,23,42,0.12)] hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
      >
        <div
          aria-hidden="true"
          class="absolute -right-6 -bottom-6 text-slate-800 opacity-[0.035] pointer-events-none select-none transition-transform duration-500 group-hover:scale-110"
        >
          <svg
            aria-hidden="true"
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
              d="M13 10V3L4 14h7v7l9-11h-7z"
            />
          </svg>
        </div>

        <div class="relative z-10">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
            <div class="flex items-center gap-2.5">
              <div
                class="w-7 h-7 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shrink-0 shadow-2xs"
              >
                <svg
                  aria-hidden="true"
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
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              </div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Operations Hub
              </h3>
            </div>
            <span class="text-[10px] font-semibold text-slate-600 uppercase tracking-wider"
              >ERP Workflows</span
            >
          </div>

          <div class="py-3 grid grid-cols-2 gap-2.5">
            <a
              routerLink="/app/customers/owners/new"
              class="flex items-center justify-between text-xs font-semibold text-[#0F172A] hover:text-[#047857] transition group/btn py-1"
            >
              <span>+ Owner</span>
              <span
                aria-hidden="true"
                class="text-slate-600 group-hover/btn:translate-x-1 transition-transform"
                >→</span
              >
            </a>

            <a
              routerLink="/app/customers/tenants/new"
              class="flex items-center justify-between text-xs font-semibold text-[#0F172A] hover:text-[#047857] transition group/btn py-1"
            >
              <span>+ Tenant</span>
              <span
                aria-hidden="true"
                class="text-slate-600 group-hover/btn:translate-x-1 transition-transform"
                >→</span
              >
            </a>

            <a
              routerLink="/app/properties/new"
              class="flex items-center justify-between text-xs font-semibold text-[#0F172A] hover:text-[#2563EB] transition group/btn py-1"
            >
              <span>+ Property</span>
              <span
                aria-hidden="true"
                class="text-slate-600 group-hover/btn:translate-x-1 transition-transform"
                >→</span
              >
            </a>

            <a
              routerLink="/app/tenant-agreements/new"
              class="flex items-center justify-between text-xs font-semibold text-[#0F172A] hover:text-[#D97706] transition group/btn py-1"
            >
              <span>+ Lease</span>
              <span
                aria-hidden="true"
                class="text-slate-600 group-hover/btn:translate-x-1 transition-transform"
                >→</span
              >
            </a>

            @if (canViewAccounts()) {
              <a
                routerLink="/app/accounts/inward"
                class="flex items-center justify-between text-xs font-semibold text-[#047857] hover:underline transition group/btn py-1"
              >
                <span>+ Inward</span>
                <span
                  aria-hidden="true"
                  class="text-[#047857] group-hover/btn:translate-x-1 transition-transform"
                  >→</span
                >
              </a>

              <a
                routerLink="/app/accounts/outward"
                class="flex items-center justify-between text-xs font-semibold text-[#DC2626] hover:underline transition group/btn py-1"
              >
                <span>+ Voucher</span>
                <span
                  aria-hidden="true"
                  class="text-[#DC2626] group-hover/btn:translate-x-1 transition-transform"
                  >→</span
                >
              </a>
            }
          </div>
        </div>

        <div class="relative z-10 text-[11px] text-slate-600 font-medium pt-1">
          Permission-controlled real estate &amp; ERP actions
        </div>
      </div>
    </div>
  `,
})
export class DashboardBentoGridComponent {
  readonly canViewAccounts = input.required<boolean>();
  readonly accountsSnapshot = input<AccountsDashboardSnapshot | null>(null);
  readonly accountsError = input<string | null>(null);
  readonly metrics = input<DashboardMetrics | null>(null);
  readonly occupancyRate = input<number>(0);

  readonly retryAccounts = output<void>();

  readonly openWorkOrdersDisplay = computed<string | number>(() => {
    const m = this.metrics() as (DashboardMetrics & {
      open_work_orders?: number | null;
      work_orders_open?: number | null;
    }) | null;
    const count = m?.maintenance?.open_work_orders ?? m?.open_work_orders ?? m?.work_orders_open;
    return typeof count === 'number' && !Number.isNaN(count) ? count : '—';
  });

  readonly collectionStats = computed(() => {
    const snap = this.accountsSnapshot();
    const collected = Math.max(0, Number(snap?.month_inward || 0));
    const cheques = Math.max(0, Number(snap?.pending_cheque_inward || 0));
    const due = Math.max(0, Number(snap?.tenant_outstanding_receivable || 0));
    const total = collected + cheques + due;

    if (total <= 0) {
      return {
        hasData: false,
        progressPct: 0,
        collectedPct: 0,
        chequesPct: 0,
        duePct: 0,
      };
    }

    const collectedPct = Math.round((collected / total) * 100);
    const chequesPct = Math.round((cheques / total) * 100);
    const duePct = Math.max(0, 100 - collectedPct - chequesPct);
    const progressPct = Math.min(100, collectedPct + chequesPct);

    return {
      hasData: true,
      progressPct,
      collectedPct,
      chequesPct,
      duePct,
    };
  });
}
