import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';

export type MegaMenuTab = 'operations' | 'agreements' | 'accounts' | 'reports' | 'admin' | null;

@Component({
  selector: 'bm-layout-mega-menu',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (activeTab()) {
      <!-- Backdrop Overlay to close mega menu -->
      <div
        class="fixed inset-0 z-40 bg-slate-900/20 backdrop-blur-[1px] print:hidden"
        (click)="closed.emit()"
      ></div>

      <div
        class="absolute top-[72px] left-1/2 -translate-x-1/2 z-50 w-[720px] max-w-[94vw] bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_16px_40px_rgba(15,23,42,0.10)] p-6 transition-all duration-180 animate-fade-in print:hidden"
        (click)="$event.stopPropagation()"
      >
        <!-- OPERATIONS MEGA MENU -->
        @if (activeTab() === 'operations') {
          <div class="grid grid-cols-3 gap-6">
            <!-- Customers Column -->
            <div>
              <div class="text-[11px] font-semibold text-[#475569] uppercase tracking-wider mb-3">
                Customers
              </div>
              <div class="space-y-1">
                <a
                  routerLink="/app/customers/owners"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                      Owners
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Property owners & investors
                    </div>
                  </div>
                </a>
                <a
                  routerLink="/app/customers/tenants"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                      Tenants
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Active tenant directory
                    </div>
                  </div>
                </a>
                <a
                  routerLink="/app/customers/vendors"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#FFF7ED] text-[#C2410C] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M9 7h6m-7 4h8m-9 4h10M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#C2410C]">
                      Vendors
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Maintenance vendor directory
                    </div>
                  </div>
                </a>
              </div>

              <div
                class="text-[11px] font-semibold text-[#475569] uppercase tracking-wider mt-5 mb-3"
              >
                Portfolio
              </div>
              <div class="space-y-1">
                <a
                  routerLink="/app/properties"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#2563EB]">
                      Properties
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Master real estate directory
                    </div>
                  </div>
                </a>
              </div>
            </div>

            <!-- Maintenance Column -->
            <div>
              <div class="text-[11px] font-semibold text-[#475569] uppercase tracking-wider mb-3">
                Maintenance
              </div>
              <div class="space-y-1">
                <a
                  routerLink="/app/maintenance/work-orders"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 100-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#DC2626]">
                      Work Orders
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Service requests & repairs
                    </div>
                  </div>
                </a>
                <a
                  routerLink="/app/maintenance/inventory"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#DC2626]">
                      Inventory
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Spare parts & stock
                    </div>
                  </div>
                </a>
              </div>
            </div>

            <!-- Billing Column -->
            <div>
              <div class="text-[11px] font-semibold text-[#475569] uppercase tracking-wider mb-3">
                Billing
              </div>
              <div class="space-y-1">
                <a
                  routerLink="/app/billing/quotations"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M9 7h6m-6 4h6m-6 4h4m5 6H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#D97706]">
                      Quotations
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Price quotes & estimates
                    </div>
                  </div>
                </a>
                <a
                  routerLink="/app/billing/invoices"
                  routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                  (click)="closed.emit()"
                  class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
                >
                  <div
                    class="w-7 h-7 rounded-lg bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#D97706]">
                      Invoices
                    </div>
                    <div class="text-[10px] text-[#475569] leading-tight">
                      Receivable billing invoices
                    </div>
                  </div>
                </a>
              </div>
            </div>
          </div>
        }

        <!-- AGREEMENTS MEGA MENU -->
        @if (activeTab() === 'agreements') {
          <div class="grid grid-cols-2 gap-6">
            <a
              routerLink="/app/owner-agreements"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="group flex items-start gap-3 p-3 rounded-xl hover:bg-[#F8FAFC] transition border border-transparent hover:border-[#E2E8F0]"
            >
              <div
                class="w-9 h-9 rounded-xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5"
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
              <div>
                <div class="text-sm font-semibold text-[#0F172A] group-hover:text-[#D97706]">
                  Owner Agreements
                </div>
                <div class="text-xs text-[#475569] mt-0.5">
                  Management agreements & terms with property owners
                </div>
              </div>
            </a>

            <a
              routerLink="/app/tenant-agreements"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="group flex items-start gap-3 p-3 rounded-xl hover:bg-[#F8FAFC] transition border border-transparent hover:border-[#E2E8F0]"
            >
              <div
                class="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                  />
                </svg>
              </div>
              <div>
                <div class="text-sm font-semibold text-[#0F172A] group-hover:text-[#047857]">
                  Tenant Agreements
                </div>
                <div class="text-xs text-[#475569] mt-0.5">
                  Leasing contracts & rent schedules with tenants
                </div>
              </div>
            </a>
          </div>
        }

        <!-- ACCOUNTS MEGA MENU -->
        @if (activeTab() === 'accounts' && canViewAccounts()) {
          <div class="grid grid-cols-2 gap-6">
            <div class="space-y-1">
              <div class="text-[11px] font-semibold text-[#475569] uppercase tracking-wider mb-3">
                Accounting Operations
              </div>
              <a
                routerLink="/app/accounts/dashboard"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
              >
                <div
                  class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                      d="M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <div>
                  <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                    Accounts Overview
                  </div>
                  <div class="text-[10px] text-[#475569]">Real-time balances & ledger</div>
                </div>
              </a>

              <a
                routerLink="/app/accounts/inward"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
              >
                <div
                  class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                      d="M9 11l3 3m0 0l3-3m-3 3V8m0 13a9 9 0 110-18 9 9 0 010 18z"
                    />
                  </svg>
                </div>
                <div>
                  <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                    Receipt Vouchers
                  </div>
                  <div class="text-[10px] text-[#475569]">
                    Collection vouchers & incoming money
                  </div>
                </div>
              </a>

              <a
                routerLink="/app/accounts/outward"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
              >
                <div
                  class="w-7 h-7 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                      d="M15 13l-3-3m0 0l-3 3m3-3v6m0-13a9 9 0 110-18 9 9 0 010 18z"
                    />
                  </svg>
                </div>
                <div>
                  <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#DC2626]">
                    Payment Vouchers
                  </div>
                  <div class="text-[10px] text-[#475569]">Disbursements & payment vouchers</div>
                </div>
              </a>
            </div>

            <div class="space-y-1">
              <div class="text-[11px] font-semibold text-[#475569] uppercase tracking-wider mb-3">
                Ledger & Cash Flow
              </div>
              <a
                routerLink="/app/accounts/petty-cash"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
              >
                <div
                  class="w-7 h-7 rounded-lg bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                      d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
                <div>
                  <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#D97706]">
                    Petty Cash Daybook
                  </div>
                  <div class="text-[10px] text-[#475569]">Daily petty cash transactions</div>
                </div>
              </a>

              <a
                routerLink="/app/accounts/reports"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3 p-2 rounded-xl hover:bg-[#F8FAFC] transition"
              >
                <div
                  class="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                      d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                </div>
                <div>
                  <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#2563EB]">
                    Financial Reports
                  </div>
                  <div class="text-[10px] text-[#475569]">Income & expenditure statements</div>
                </div>
              </a>
            </div>
          </div>
        }

        <!-- REPORTS MEGA MENU -->
        @if (activeTab() === 'reports') {
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            @if (canViewAccounts()) {
              <a
                routerLink="/app/reports/intelligent"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3.5 p-3.5 rounded-2xl bg-emerald-50/50 hover:bg-emerald-50 border border-emerald-100 hover:border-emerald-200 transition-all"
              >
                <div
                  class="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs group-hover:scale-105 transition-transform"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-5 w-5"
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
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                      Intelligent Report
                    </span>
                    <span
                      class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                    >
                      AI Insights
                    </span>
                  </div>
                  <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                    Management intelligence, revenue leakage & AI metrics
                  </p>
                </div>
              </a>
            }

            <a
              routerLink="/app/reports/owner-agreements"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="group flex items-start gap-3.5 p-3.5 rounded-2xl hover:bg-slate-50 border border-slate-100 hover:border-slate-200 transition-all"
            >
              <div
                class="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <div>
                <span class="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                  Core Operational Reports
                </span>
                <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                  Master agreements, receivables, payables & cash metrics
                </p>
              </div>
            </a>

            @if (canViewAccounts()) {
              <a
                routerLink="/app/accounts/reports"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3.5 p-3.5 rounded-2xl hover:bg-slate-50 border border-slate-100 hover:border-slate-200 transition-all"
              >
                <div
                  class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-5 w-5"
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
                <div>
                  <span class="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                    Financial Statements
                  </span>
                  <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                    Income, expenditure & daily movement statements
                  </p>
                </div>
              </a>
            }

            @if (canViewAudit()) {
              <a
                routerLink="/app/administration/audit"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="group flex items-start gap-3.5 p-3.5 rounded-2xl hover:bg-slate-50 border border-slate-100 hover:border-slate-200 transition-all"
              >
                <div
                  class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                </div>
                <div>
                  <span class="text-sm font-bold text-slate-900 group-hover:text-rose-600">
                    Audit Trail
                  </span>
                  <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                    Sensitive activity & security logs
                  </p>
                </div>
              </a>
            }
          </div>
        }

        <!-- ADMINISTRATION MEGA MENU (Super Admin Only) -->
        @if (activeTab() === 'admin' && isSuperAdmin()) {
          <div class="grid grid-cols-3 gap-6">
            <a
              routerLink="/app/administration/branches"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="group flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8FAFC] transition"
            >
              <div
                class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
              </div>
              <div>
                <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                  Branches
                </div>
                <div class="text-[10px] text-[#475569]">Branch setup & scopes</div>
              </div>
            </a>

            <a
              routerLink="/app/administration/users"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="group flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8FAFC] transition"
            >
              <div
                class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                    d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              </div>
              <div>
                <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                  Users
                </div>
                <div class="text-[10px] text-[#475569]">Manage user accounts</div>
              </div>
            </a>

            <a
              routerLink="/app/administration/roles"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="group flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8FAFC] transition"
            >
              <div
                class="w-7 h-7 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform"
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
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div>
                <div class="text-xs font-semibold text-[#0F172A] group-hover:text-[#047857]">
                  Roles
                </div>
                <div class="text-[10px] text-[#475569]">Permissions & security</div>
              </div>
            </a>
          </div>
        }
      </div>
    }
  `,
})
export class LayoutMegaMenuComponent {
  readonly activeTab = input<MegaMenuTab>(null);
  readonly isSuperAdmin = input<boolean>(false);
  readonly canViewAccounts = input<boolean>(false);
  readonly canViewAudit = input<boolean>(false);

  readonly closed = output<void>();
}
