import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'bm-layout-mobile-drawer',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isOpen()) {
      <div
        class="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs xl:hidden print:hidden"
        (click)="closed.emit()"
      ></div>

      <aside
        aria-label="Mobile Navigation"
        class="fixed top-0 right-0 bottom-0 z-50 w-72 bg-white border-l border-[#E2E8F0] p-5 flex flex-col justify-between shadow-2xl xl:hidden animate-fade-in print:hidden"
      >
        <div class="min-h-0 flex-1 flex flex-col">
          <div class="flex items-center justify-between pb-4 border-b border-[#E2E8F0] mb-4 shrink-0">
            <div class="flex items-center gap-2.5 select-none">
              <div
                class="w-8 h-8 rounded-lg bg-[#0F172A] text-white flex items-center justify-center font-bold text-xs"
              >
                BM
              </div>
              <div class="font-bold text-sm text-[#0F172A]">Navigation</div>
            </div>
            <button
              type="button"
              aria-label="Close navigation menu"
              (click)="closed.emit()"
              class="p-1.5 rounded-lg text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 cursor-pointer"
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          <nav class="space-y-1 overflow-y-auto flex-1 pr-1">
            @if (activeBranchName() || activeBranchCode()) {
              <div
                class="mb-2.5 px-3 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 flex items-center justify-between gap-2"
              >
                <div class="min-w-0">
                  <div class="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                    Active Branch
                  </div>
                  <div class="flex items-center gap-1.5 mt-0.5 min-w-0">
                    @if (activeBranchCode()) {
                      <span
                        class="text-[10px] px-1.5 py-0.5 rounded bg-white text-emerald-800 font-bold border border-emerald-200 uppercase tracking-wider shrink-0"
                      >
                        {{ activeBranchCode() }}
                      </span>
                    }
                    <span class="text-xs font-semibold text-[#0F172A] truncate">
                      {{ activeBranchName() }}
                    </span>
                  </div>
                </div>
                @if (canSwitchBranch()) {
                  <button
                    type="button"
                    (click)="$event.stopPropagation(); switchBranch.emit(); closed.emit()"
                    class="shrink-0 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100/60 transition cursor-pointer"
                  >
                    Switch
                  </button>
                }
              </div>
            }

            <button
              type="button"
              (click)="closed.emit(); openSearch.emit()"
              class="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition mb-2 cursor-pointer border border-slate-200/60"
            >
              <span class="flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 text-emerald-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <span>Search Spotlight...</span>
              </span>
              <kbd
                class="text-[10px] bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-600 font-bold"
                >Ctrl K</kbd
              >
            </button>

            <a
              routerLink="/app/dashboard"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              [routerLinkActiveOptions]="{ exact: true }"
              (click)="closed.emit()"
              class="block px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-slate-100"
            >
              Dashboard
            </a>

            <div
              class="pt-2 text-[10px] font-semibold text-[#475569] uppercase tracking-wider px-3"
            >
              Customers & Portfolio
            </div>
            <a
              routerLink="/app/customers/owners"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Owners</a
            >
            <a
              routerLink="/app/customers/tenants"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Tenants</a
            >
            <a
              routerLink="/app/customers/vendors"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Vendors</a
            >
            <a
              routerLink="/app/properties"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Properties</a
            >

            <div
              class="pt-2 text-[10px] font-semibold text-[#475569] uppercase tracking-wider px-3"
            >
              Agreements
            </div>
            <a
              routerLink="/app/owner-agreements"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Owner Agreements</a
            >
            <a
              routerLink="/app/tenant-agreements"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Tenant Agreements</a
            >

            @if (canViewAccounts()) {
              <div
                class="pt-2 text-[10px] font-semibold text-[#475569] uppercase tracking-wider px-3"
              >
                Accounts & Financials
              </div>
              <a
                routerLink="/app/accounts/dashboard"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Accounts Dashboard</a
              >
              <a
                routerLink="/app/accounts/inward"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Receipt Vouchers</a
              >
              <a
                routerLink="/app/accounts/outward"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Payment Vouchers</a
              >
              <a
                routerLink="/app/accounts/petty-cash"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Petty Cash Daybook</a
              >
              <a
                routerLink="/app/accounts/reports"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Financial Reports</a
              >
            }

            <div
              class="pt-2 text-[10px] font-semibold text-[#475569] uppercase tracking-wider px-3"
            >
              Maintenance & Billing
            </div>
            <a
              routerLink="/app/maintenance/work-orders"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Work Orders</a
            >
            <a
              routerLink="/app/maintenance/inventory"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Inventory</a
            >
            <a
              routerLink="/app/billing/quotations"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Quotations</a
            >
            <a
              routerLink="/app/billing/invoices"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Invoices</a
            >

            <div
              class="pt-2 text-[10px] font-semibold text-[#475569] uppercase tracking-wider px-3"
            >
              Reports & AI
            </div>
            <a
              routerLink="/app/zaakiy"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
            >
              <span>Zaakiy AI</span>
              <span
                class="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase tracking-wider"
              >
                Copilot
              </span>
            </a>
            @if (canViewAccounts()) {
              <a
                routerLink="/app/reports/intelligent"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Intelligent AI Report</a
              >
            }
            <a
              routerLink="/app/reports/owner-agreements"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Core Operational Reports</a
            >

            @if (isSuperAdmin()) {
              <div
                class="pt-2 text-[10px] font-semibold text-[#475569] uppercase tracking-wider px-3"
              >
                Administration
              </div>
              <a
                routerLink="/app/administration/branches"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Branches</a
              >
              <a
                routerLink="/app/administration/users"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Users</a
              >
              <a
                routerLink="/app/administration/roles"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Roles</a
              >
            }

            @if (canViewAudit()) {
              <a
                routerLink="/app/administration/audit"
                routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
                (click)="closed.emit()"
                class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
                >Audit Log</a
              >
            }

            <div
              class="pt-2 text-[10px] font-semibold text-[#475569] uppercase tracking-wider px-3"
            >
              Help & Legal
            </div>
            <a
              routerLink="/app/about"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >About Application</a
            >
            <a
              routerLink="/app/faq"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >FAQ & Guide</a
            >
            <a
              routerLink="/app/privacy-terms"
              routerLinkActive="bg-emerald-50/80 text-emerald-800 font-semibold"
              (click)="closed.emit()"
              class="block px-3 py-2.5 rounded-lg text-xs text-[#334155] hover:bg-slate-100"
              >Terms & Privacy</a
            >
          </nav>
        </div>

        <div class="pt-4 border-t border-[#E2E8F0] flex items-center justify-between shrink-0">
          <div class="text-xs font-semibold text-[#0F172A] truncate pr-2">{{ userName() }}</div>
          <button
            type="button"
            (click)="logout.emit()"
            class="text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer shrink-0"
          >
            Logout
          </button>
        </div>
      </aside>
    }
  `,
})
export class LayoutMobileDrawerComponent {
  readonly isOpen = input<boolean>(false);
  readonly userName = input<string>('');
  readonly isSuperAdmin = input<boolean>(false);
  readonly canViewAccounts = input<boolean>(false);
  readonly canViewAudit = input<boolean>(false);
  readonly activeBranchName = input<string>('');
  readonly activeBranchCode = input<string>('');
  readonly canSwitchBranch = input<boolean>(false);

  readonly closed = output<void>();
  readonly openSearch = output<void>();
  readonly switchBranch = output<void>();
  readonly logout = output<void>();
}
