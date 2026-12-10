import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

export interface PageSearchItem {
  title: string;
  subtitle?: string;
  category:
    | 'Pages'
    | 'Actions'
    | 'Customers'
    | 'Properties'
    | 'Agreements'
    | 'Financials'
    | 'Reports'
    | 'System';
  url: string;
  keywords: string[];
  badge?: string;
  adminOnly?: boolean;
  requiredPermission?: 'accounts.view' | 'audit.view';
}

@Component({
  selector: 'bm-layout-spotlight',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isOpen()) {
      <!-- Backdrop Overlay -->
      <div
        class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-start justify-center p-3 sm:p-4 pt-12 sm:pt-24 animate-fade-in print:hidden"
        (click)="close()"
      >
        <!-- Spotlight Card Modal -->
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Global Spotlight Search"
          class="w-full max-w-2xl bg-white rounded-2xl sm:rounded-3xl shadow-[0_25px_75px_rgba(15,23,42,0.28)] border border-slate-200/90 overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[620px] animate-scale-up"
          (click)="$event.stopPropagation()"
        >
          <!-- Spotlight Header Search Input -->
          <div
            class="px-4 py-3.5 sm:px-5 border-b border-slate-100 flex items-center gap-3 bg-slate-50/50 shrink-0"
          >
            <div
              class="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0"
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
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>

            <input
              #searchInput
              type="text"
              [value]="searchQuery()"
              (input)="onSearchInput($event)"
              (keydown)="onSearchKeydown($event)"
              placeholder="Type a command, page name, or search term..."
              class="w-full bg-transparent text-base font-medium text-slate-900 placeholder-slate-400 outline-none border-none focus:ring-0"
            />

            @if (searchQuery()) {
              <button
                type="button"
                (click)="clearSearch()"
                class="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition shrink-0 cursor-pointer"
                title="Clear query"
                aria-label="Clear search query"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            }

            <button
              type="button"
              (click)="close()"
              class="px-2 py-1 rounded-md text-[11px] font-bold text-slate-500 hover:text-slate-800 bg-slate-200/60 hover:bg-slate-200 transition shrink-0 cursor-pointer"
            >
              ESC
            </button>
          </div>

          <!-- Spotlight Results List -->
          <div #resultsContainer class="flex-1 overflow-y-auto p-2 sm:p-3 space-y-1">
            @if (filteredSearchResults().length > 0) {
              <div
                class="px-3 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex justify-between items-center"
              >
                <span>Spotlight Suggestions ({{ filteredSearchResults().length }})</span>
                <span>Press ↑↓ to navigate</span>
              </div>

              @for (
                item of filteredSearchResults();
                track item.url + item.title;
                let idx = $index
              ) {
                <button
                  type="button"
                  [attr.data-spotlight-index]="idx"
                  (click)="selectSearchResult(item)"
                  (mouseenter)="selectedIndex.set(idx)"
                  [class.bg-emerald-50/80]="selectedIndex() === idx"
                  [class.border-emerald-200]="selectedIndex() === idx"
                  [class.shadow-xs]="selectedIndex() === idx"
                  class="w-full text-left p-3 rounded-xl transition flex items-center justify-between group border border-transparent cursor-pointer"
                >
                  <div class="flex items-center gap-3.5 min-w-0">
                    <!-- Category Icon Box (Brand Slate/Emerald/Semantic Palette) -->
                    <div
                      class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs"
                      [class.bg-emerald-100/80]="
                        item.category === 'Pages' ||
                        item.category === 'Customers' ||
                        item.category === 'Reports'
                      "
                      [class.text-emerald-800]="
                        item.category === 'Pages' ||
                        item.category === 'Customers' ||
                        item.category === 'Reports'
                      "
                      [class.bg-blue-100/80]="item.category === 'Properties'"
                      [class.text-blue-800]="item.category === 'Properties'"
                      [class.bg-amber-100/80]="
                        item.category === 'Agreements' || item.category === 'Actions'
                      "
                      [class.text-amber-800]="
                        item.category === 'Agreements' || item.category === 'Actions'
                      "
                      [class.bg-rose-100/80]="item.category === 'Financials'"
                      [class.text-rose-800]="item.category === 'Financials'"
                      [class.bg-slate-100]="item.category === 'System'"
                      [class.text-slate-800]="item.category === 'System'"
                    >
                      @if (item.category === 'Customers') {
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
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                          />
                        </svg>
                      } @else if (item.category === 'Properties') {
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
                      } @else if (item.category === 'Agreements') {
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
                      } @else if (item.category === 'Financials') {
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
                      } @else if (item.category === 'Actions') {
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
                            d="M13 10V3L4 14h7v7l9-11h-7z"
                          />
                        </svg>
                      } @else {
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
                      }
                    </div>

                    <div class="min-w-0">
                      <div
                        class="text-xs sm:text-sm font-semibold text-slate-900 group-hover:text-emerald-800 flex items-center gap-2 min-w-0"
                      >
                        <span class="truncate">{{ item.title }}</span>
                        @if (item.badge) {
                          <span
                            class="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 shrink-0"
                          >
                            {{ item.badge }}
                          </span>
                        }
                      </div>
                      @if (item.subtitle) {
                        <div class="text-xs text-slate-600 truncate mt-0.5">
                          {{ item.subtitle }}
                        </div>
                      }
                    </div>
                  </div>

                  <div class="flex items-center gap-2 shrink-0 pl-2">
                    <span
                      class="text-[10px] font-medium uppercase tracking-wider px-2 py-1 rounded bg-slate-100 text-slate-600 group-hover:bg-emerald-100 group-hover:text-emerald-800"
                    >
                      {{ item.category }}
                    </span>
                    @if (selectedIndex() === idx) {
                      <span class="text-xs font-bold text-emerald-700">↵</span>
                    }
                  </div>
                </button>
              }
            } @else {
              <div class="py-12 text-center">
                <div
                  class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3"
                >
                  <svg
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
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
                <div class="text-sm font-semibold text-slate-700">
                  No results found for "{{ searchQuery() }}"
                </div>
                <div class="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Try searching for "Owner", "Tenant", "Lease", "Inward", "Petty Cash", "Work
                  Order", or "Intelligent Report".
                </div>
              </div>
            }
          </div>

          <!-- Spotlight Footer Legend -->
          <div
            class="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0"
          >
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
              <span
                ><kbd
                  class="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-700"
                  >↑↓</kbd
                >
                navigate</span
              >
              <span
                ><kbd
                  class="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-700"
                  >↵</kbd
                >
                select</span
              >
              <span
                ><kbd
                  class="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-700"
                  >ESC</kbd
                >
                close</span
              >
            </div>
            <span class="hidden sm:inline text-[10px] font-bold text-slate-500 uppercase tracking-widest"
              >Baithul Madeena Spotlight</span
            >
          </div>
        </div>
      </div>
    }
  `,
})
export class LayoutSpotlightComponent {
  private readonly router = inject(Router);

  readonly isOpen = input<boolean>(false);
  readonly isSuperAdmin = input<boolean>(false);
  readonly canViewAccounts = input<boolean>(false);
  readonly canViewAudit = input<boolean>(false);

  readonly closed = output<void>();

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('resultsContainer') resultsContainerRef?: ElementRef<HTMLDivElement>;

  readonly searchQuery = signal('');
  readonly selectedIndex = signal(0);

  readonly allSearchItems: PageSearchItem[] = [
    // Executive Dashboard & AI Assistant
    {
      title: 'Executive Overview',
      subtitle: 'Real-time ERP dashboard & metrics',
      category: 'Pages',
      url: '/app/dashboard',
      keywords: ['dashboard', 'home', 'overview', 'metrics', 'analytics'],
    },
    {
      title: 'Zaakiy AI Assistant',
      subtitle: 'AI copilot for natural language ERP queries & automation',
      category: 'Pages',
      url: '/app/zaakiy',
      keywords: ['zaakiy', 'ai', 'assistant', 'copilot', 'chat', 'bot', 'intelligence', 'gpt'],
      badge: 'AI Copilot',
    },

    // Customers: Owners
    {
      title: 'Owner Directory',
      subtitle: 'List of property owners & investors',
      category: 'Customers',
      url: '/app/customers/owners',
      keywords: ['owner', 'owners', 'investor', 'landlord', 'directory', 'customer'],
    },
    {
      title: 'Add New Owner',
      subtitle: 'Register a new property owner profile',
      category: 'Actions',
      url: '/app/customers/owners/new',
      keywords: ['add owner', 'new owner', 'create owner', 'register owner', '+owner'],
      badge: 'New Action',
    },

    // Customers: Tenants
    {
      title: 'Tenant Directory',
      subtitle: 'Active tenant directory & occupants',
      category: 'Customers',
      url: '/app/customers/tenants',
      keywords: ['tenant', 'tenants', 'renter', 'leaseholder', 'occupant'],
    },
    {
      title: 'Add New Tenant',
      subtitle: 'Register a new tenant profile',
      category: 'Actions',
      url: '/app/customers/tenants/new',
      keywords: ['add tenant', 'new tenant', 'create tenant', 'register tenant', '+tenant'],
      badge: 'New Action',
    },

    // Customers: Vendors
    {
      title: 'Vendor Directory',
      subtitle: 'Maintenance vendors, contractors & suppliers',
      category: 'Customers',
      url: '/app/customers/vendors',
      keywords: [
        'vendor',
        'vendors',
        'supplier',
        'contractor',
        'maintenance vendor',
        'plumber',
        'electrician',
      ],
    },
    {
      title: 'Add New Vendor',
      subtitle: 'Register a new maintenance vendor or contractor',
      category: 'Actions',
      url: '/app/customers/vendors/new',
      keywords: ['add vendor', 'new vendor', 'create vendor', 'register vendor', '+vendor'],
      badge: 'New Action',
    },

    // Properties & Units
    {
      title: 'Property Portfolio',
      subtitle: 'Master property & unit portfolio directory',
      category: 'Properties',
      url: '/app/properties',
      keywords: [
        'property',
        'properties',
        'unit',
        'building',
        'portfolio',
        'estate',
        'real estate',
      ],
    },
    {
      title: 'Add New Property',
      subtitle: 'Register a new property or building unit',
      category: 'Actions',
      url: '/app/properties/new',
      keywords: [
        'add property',
        'new property',
        'create property',
        'new unit',
        'building',
        '+property',
      ],
      badge: 'New Action',
    },

    // Owner Agreements
    {
      title: 'Owner Agreements',
      subtitle: 'Management contracts & terms with owners',
      category: 'Agreements',
      url: '/app/owner-agreements',
      keywords: ['owner agreement', 'management contract', 'owner terms', 'agreements'],
    },
    {
      title: 'New Owner Agreement',
      subtitle: 'Draft a new owner property management contract',
      category: 'Actions',
      url: '/app/owner-agreements/new',
      keywords: ['new owner agreement', 'create owner agreement', '+owner agreement'],
      badge: 'New Action',
    },

    // Tenant Agreements
    {
      title: 'Tenant Agreements',
      subtitle: 'Lease contracts & rent payment schedules',
      category: 'Agreements',
      url: '/app/tenant-agreements',
      keywords: ['tenant agreement', 'lease', 'rent contract', 'expiry', 'installments', 'tenancy'],
    },
    {
      title: 'New Tenant Lease',
      subtitle: 'Create a new tenant lease contract & payment terms',
      category: 'Actions',
      url: '/app/tenant-agreements/new',
      keywords: [
        'new lease',
        'create tenant agreement',
        'new rent contract',
        '+lease',
        '+tenant agreement',
      ],
      badge: 'New Action',
    },

    // Accounts & Financials (Permission-gated: accounts.view)
    {
      title: 'Accounts Dashboard',
      subtitle: 'Real-time financial ledger & monetary position',
      category: 'Financials',
      url: '/app/accounts/dashboard',
      keywords: ['accounts', 'finance', 'ledger', 'cash flow', 'balance', 'accounting'],
      requiredPermission: 'accounts.view',
    },
    {
      title: 'Receipt Vouchers',
      subtitle: 'Collection vouchers & incoming money',
      category: 'Financials',
      url: '/app/accounts/inward',
      keywords: ['inward', 'receipt', 'rent payment', 'income', 'cash in', 'collection'],
      requiredPermission: 'accounts.view',
    },
    {
      title: 'Add Receipt Voucher',
      subtitle: 'Post a manual incoming payment',
      category: 'Actions',
      url: '/app/accounts/inward?new=1',
      keywords: ['new receipt', 'issue inward', 'collect rent', 'post receipt', '+receipt'],
      badge: 'New Action',
      requiredPermission: 'accounts.view',
    },
    {
      title: 'Payment Vouchers',
      subtitle: 'Payment vouchers & expense disbursements',
      category: 'Financials',
      url: '/app/accounts/outward',
      keywords: ['outward', 'voucher', 'expense', 'payout', 'disbursement', 'payment voucher'],
      requiredPermission: 'accounts.view',
    },
    {
      title: 'Add Payment Voucher',
      subtitle: 'Post a manual outgoing payment',
      category: 'Actions',
      url: '/app/accounts/outward?new=1',
      keywords: ['new voucher', 'issue outward', 'make payment', 'post voucher', '+voucher'],
      badge: 'New Action',
      requiredPermission: 'accounts.view',
    },
    {
      title: 'Petty Cash Daybook',
      subtitle: 'Daily petty cash transactions & expenses log',
      category: 'Financials',
      url: '/app/accounts/petty-cash',
      keywords: ['petty cash', 'daybook', 'daily cash', 'expenses', 'cashbook'],
      requiredPermission: 'accounts.view',
    },
    {
      title: 'Financial Reports',
      subtitle: 'Income, expenditure & daily movement statements',
      category: 'Financials',
      url: '/app/accounts/reports',
      keywords: [
        'financial reports',
        'statement',
        'income statement',
        'expenditure',
        'p&l',
        'cashbook',
      ],
      requiredPermission: 'accounts.view',
    },

    // Maintenance & Inventory
    {
      title: 'Work Orders',
      subtitle: 'Maintenance requests, repairs & tickets',
      category: 'Pages',
      url: '/app/maintenance/work-orders',
      keywords: ['work order', 'maintenance', 'repair', 'ticket', 'dispatch', 'service request'],
    },
    {
      title: 'Create Work Order',
      subtitle: 'Issue a new repair or maintenance work order',
      category: 'Actions',
      url: '/app/maintenance/work-orders/new',
      keywords: ['new work order', 'create work order', 'issue ticket', '+work order', '+repair'],
      badge: 'New Action',
    },
    {
      title: 'Maintenance Vendors',
      subtitle: 'Approved contractors & service providers',
      category: 'Pages',
      url: '/app/maintenance/vendors',
      keywords: ['vendor', 'contractor', 'supplier', 'plumber', 'electrician'],
    },
    {
      title: 'Spare Parts & Inventory',
      subtitle: 'Stock items, spare parts & asset inventory',
      category: 'Pages',
      url: '/app/maintenance/inventory',
      keywords: ['inventory', 'stock', 'parts', 'spares', 'supplies'],
    },

    // Billing & Invoicing
    {
      title: 'Quotations',
      subtitle: 'Price quotes, estimates & fee estimations',
      category: 'Pages',
      url: '/app/billing/quotations',
      keywords: ['quotation', 'quote', 'estimate', 'fee quote', 'proforma'],
    },
    {
      title: 'Create Quotation',
      subtitle: 'Draft a new price quote or estimate',
      category: 'Actions',
      url: '/app/billing/quotations/new',
      keywords: ['new quotation', 'create quote', 'new estimate', '+quote', '+quotation'],
      badge: 'New Action',
    },
    {
      title: 'Invoices',
      subtitle: 'Receivable billing invoices & statements',
      category: 'Pages',
      url: '/app/billing/invoices',
      keywords: ['invoice', 'billing', 'statement', 'receivable', 'bill'],
    },
    {
      title: 'Create Invoice',
      subtitle: 'Draft a new receivable billing invoice',
      category: 'Actions',
      url: '/app/billing/invoices/new',
      keywords: ['new invoice', 'create invoice', 'bill tenant', '+invoice', '+bill'],
      badge: 'New Action',
    },

    // Reports & Analytics
    {
      title: 'Intelligent Report',
      subtitle: 'Management intelligence, revenue leakage & AI insights',
      category: 'Reports',
      url: '/app/reports/intelligent',
      keywords: ['intelligent', 'report', 'leakage', 'ai', 'analytics', 'revenue', 'insights'],
      badge: 'Analytics',
      requiredPermission: 'accounts.view',
    },
    {
      title: 'Owner Agreements Report',
      subtitle: 'Owner agreement tracking, payouts & status reports',
      category: 'Reports',
      url: '/app/reports/owner-agreements',
      keywords: ['owner agreement report', 'management report', 'owner payout report'],
    },
    {
      title: 'Tenant Agreements Report',
      subtitle: 'Tenant lease status, renewals & vacancy reports',
      category: 'Reports',
      url: '/app/reports/tenant-agreements',
      keywords: ['tenant agreement report', 'lease report', 'expiry report', 'occupancy report'],
    },

    // System & Administration
    {
      title: 'Branch Management',
      subtitle: 'Branches & office locations setup',
      category: 'System',
      url: '/app/administration/branches',
      keywords: ['branch', 'branches', 'location', 'office', 'fujairah', 'ajman'],
      adminOnly: true,
    },
    {
      title: 'User Management',
      subtitle: 'Staff accounts & system users',
      category: 'System',
      url: '/app/administration/users',
      keywords: ['user', 'users', 'staff', 'employee', 'account', 'admin'],
      adminOnly: true,
    },
    {
      title: 'Roles & Permissions',
      subtitle: 'Security roles & access control matrix',
      category: 'System',
      url: '/app/administration/roles',
      keywords: ['role', 'roles', 'permission', 'security', 'access', 'rbac'],
      adminOnly: true,
    },
    {
      title: 'Security Audit Trail',
      subtitle: 'Sensitive activity, login logs & audit history',
      category: 'System',
      url: '/app/administration/audit',
      keywords: ['audit', 'audit trail', 'log', 'security', 'activity', 'history'],
      requiredPermission: 'audit.view',
    },

    // Help & Legal
    {
      title: 'Help & FAQ Guide',
      subtitle: 'Answers for daily ERP tasks, workflows & user guide',
      category: 'Pages',
      url: '/app/faq',
      keywords: ['faq', 'help', 'guide', 'manual', 'how to', 'support', 'question'],
    },
    {
      title: 'About Application',
      subtitle: 'ERP Overview, Fujairah & Ajman branches, credits & AI details',
      category: 'Pages',
      url: '/app/about',
      keywords: [
        'about',
        'application',
        'system',
        'developer',
        'sanu khan',
        'dwtech',
        'desertwhales',
        'zaakiy',
        'credits',
      ],
      badge: 'Info',
    },
    {
      title: 'Terms of Use & Privacy Policy',
      subtitle: 'Enterprise license, terms & UAE data protection policy',
      category: 'Pages',
      url: '/app/privacy-terms',
      keywords: [
        'terms',
        'terms of use',
        'privacy',
        'privacy policy',
        'legal',
        'conditions',
        'agreement',
      ],
    },
  ];

  readonly filteredSearchResults = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const isAdmin = this.isSuperAdmin();
    const accountsAllowed = this.canViewAccounts();
    const auditAllowed = this.canViewAudit();

    const items = this.allSearchItems.filter((item) => {
      if (item.adminOnly && !isAdmin) return false;
      if (item.requiredPermission === 'accounts.view' && !accountsAllowed) return false;
      if (item.requiredPermission === 'audit.view' && !auditAllowed) return false;
      return true;
    });

    if (!query) {
      return items.slice(0, 8);
    }

    const matches = items.filter((item) => {
      const matchTitle = item.title.toLowerCase().includes(query);
      const matchSub = item.subtitle?.toLowerCase().includes(query) || false;
      const matchCat = item.category.toLowerCase().includes(query);
      const matchKeyword = item.keywords.some((k) => k.toLowerCase().includes(query));
      return matchTitle || matchSub || matchCat || matchKeyword;
    });

    return matches.length ? matches : this.recordSearchResults(query, auditAllowed);
  });

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.selectedIndex.set(0);
        setTimeout(() => this.searchInputRef?.nativeElement.focus(), 50);
      }
    });
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchQuery.set(val);
    this.selectedIndex.set(0);
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.selectedIndex.set(0);
    this.searchInputRef?.nativeElement.focus();
  }

  close(): void {
    this.closed.emit();
  }

  selectSearchResult(item: PageSearchItem): void {
    this.searchQuery.set('');
    this.closed.emit();
    this.router.navigateByUrl(item.url);
  }

  onSearchKeydown(event: KeyboardEvent): void {
    const results = this.filteredSearchResults();
    if (!results.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIdx = (this.selectedIndex() + 1) % results.length;
      this.selectedIndex.set(nextIdx);
      this.scrollResultIntoView(nextIdx);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIdx = (this.selectedIndex() - 1 + results.length) % results.length;
      this.selectedIndex.set(prevIdx);
      this.scrollResultIntoView(prevIdx);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const selected = results[this.selectedIndex()];
      if (selected) {
        this.selectSearchResult(selected);
      }
    }
  }

  private scrollResultIntoView(index: number): void {
    const el = this.resultsContainerRef?.nativeElement.querySelector<HTMLElement>(
      `[data-spotlight-index="${index}"]`,
    );
    el?.scrollIntoView({ block: 'nearest' });
  }

  private recordSearchResults(query: string, includeAudit: boolean): PageSearchItem[] {
    const search = encodeURIComponent(query);

    const results: PageSearchItem[] = [
      {
        title: `Search Owners for "${query}"`,
        subtitle: 'Find matching owner records',
        category: 'Customers',
        url: `/app/customers/owners?search=${search}`,
        keywords: ['owner', 'customer', 'record'],
        badge: 'Records',
      },
      {
        title: `Search Tenants for "${query}"`,
        subtitle: 'Find matching tenant records',
        category: 'Customers',
        url: `/app/customers/tenants?search=${search}`,
        keywords: ['tenant', 'customer', 'record'],
        badge: 'Records',
      },
      {
        title: `Search Vendors for "${query}"`,
        subtitle: 'Find matching vendor records',
        category: 'Customers',
        url: `/app/customers/vendors?search=${search}`,
        keywords: ['vendor', 'contractor', 'record'],
        badge: 'Records',
      },
      {
        title: `Search Properties for "${query}"`,
        subtitle: 'Find matching property records',
        category: 'Properties',
        url: `/app/properties?search=${search}`,
        keywords: ['property', 'record'],
        badge: 'Records',
      },
      {
        title: `Search Owner Agreements for "${query}"`,
        subtitle: 'Find matching owner contracts',
        category: 'Agreements',
        url: `/app/owner-agreements?search=${search}`,
        keywords: ['owner agreement', 'contract', 'record'],
        badge: 'Records',
      },
      {
        title: `Search Tenant Agreements for "${query}"`,
        subtitle: 'Find matching tenant leases',
        category: 'Agreements',
        url: `/app/tenant-agreements?search=${search}`,
        keywords: ['tenant agreement', 'lease', 'record'],
        badge: 'Records',
      },
      {
        title: `Search Work Orders for "${query}"`,
        subtitle: 'Find matching repair & service tickets',
        category: 'Pages',
        url: `/app/maintenance/work-orders?search=${search}`,
        keywords: ['work order', 'maintenance', 'repair'],
        badge: 'Records',
      },
      {
        title: `Search Invoices for "${query}"`,
        subtitle: 'Find matching receivable billing invoices',
        category: 'Pages',
        url: `/app/billing/invoices?search=${search}`,
        keywords: ['invoice', 'billing'],
        badge: 'Records',
      },
      {
        title: `Search Quotations for "${query}"`,
        subtitle: 'Find matching price estimates',
        category: 'Pages',
        url: `/app/billing/quotations?search=${search}`,
        keywords: ['quotation', 'estimate'],
        badge: 'Records',
      },
    ];

    if (includeAudit) {
      results.push({
        title: `Search Security Audit Trail for "${query}"`,
        subtitle: 'Find matching security log entries',
        category: 'System',
        url: `/app/administration/audit?search=${search}`,
        keywords: ['audit', 'security', 'log'],
        badge: 'Records',
      });
    }

    return results;
  }
}
