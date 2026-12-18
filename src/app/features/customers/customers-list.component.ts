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
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, EMPTY, merge, switchMap, tap } from 'rxjs';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmSearchInputComponent } from '../../shared/components/bm-search-input/bm-search-input.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmEmptyStateComponent } from '../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmConfirmDialogComponent } from '../../shared/components/bm-confirm-dialog/bm-confirm-dialog.component';
import {
  BmRecordCardAccent,
  BmRecordCardComponent,
} from '../../shared/components/bm-record-card/bm-record-card.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { Customer } from '../../shared/models/customer.models';
import { PaginationMeta } from '../../core/api/api.models';

interface CustomerRowViewModel {
  customer: Customer;
  visiblePhones: { type: string; label: string; number: string }[];
  extraPhoneCount: number;
}

@Component({
  selector: 'bm-customers-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    BmPageHeaderComponent,
    BmSearchInputComponent,
    BmPaginationComponent,
    BmStatusBadgeComponent,
    BmEmptyStateComponent,
    BmErrorStateComponent,
    BmLoadingStateComponent,
    BmConfirmDialogComponent,
    BmRecordCardComponent,
  ],
  template: `
    <bm-page-header
      [title]="role() ? roleLabel() : 'Customers'"
      subtitle="Branch-scoped customer directory"
    >
      <a
        [routerLink]="
          role()
            ? [
                '/app/customers',
                role() === 'owner' ? 'owners' : role() === 'tenant' ? 'tenants' : 'vendors',
                'new',
              ]
            : ['/app/customers/new']
        "
        class="bm-btn bm-btn-primary text-xs"
      >
        + Create {{ singularRoleLabel() || 'Customer' }}
      </a>
    </bm-page-header>

    <!-- Top Bento KPI Summary Strip -->
    <div class="rounded-2xl border border-slate-200/90 bg-white p-5 mb-6 shadow-xs">
      <div
        class="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 md:divide-x md:divide-slate-100"
      >
        <div class="space-y-1">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase tracking-wider"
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
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
            <span>Total Records</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
            {{ paginationMeta()?.total ?? customers().length }}
          </div>
        </div>

        <div class="space-y-1 md:pl-6">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 uppercase tracking-wider"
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
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>Active (Page)</span>
          </div>
          <div class="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {{ activeCount() }}
          </div>
        </div>

        <div class="space-y-1 md:pl-6">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-blue-700 uppercase tracking-wider"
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
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
            <span>Corporate (Page)</span>
          </div>
          <div class="text-2xl font-extrabold text-blue-700 tabular-nums">
            {{ corporateCount() }}
          </div>
        </div>

        <div class="space-y-1 md:pl-6">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4 text-slate-600"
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
            <span>Individual (Page)</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-700 tabular-nums">
            {{ individualCount() }}
          </div>
        </div>
      </div>
    </div>

    <!-- Bento Toolbar Filters -->
    <div
      class="rounded-2xl border border-slate-200/90 bg-white p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs"
    >
      <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto">
        <bm-search-input
          [value]="searchQuery()"
          placeholder="Search code, name, phone..."
          (searchChange)="onSearchChange($event)"
        ></bm-search-input>

        <select
          [value]="selectedType()"
          (change)="onTypeChange($event)"
          aria-label="Filter by customer type"
          class="bm-input w-full sm:w-auto text-xs font-medium"
        >
          <option value="">All Types</option>
          <option value="individual">Individual</option>
          <option value="organization">Organization</option>
        </select>

        <select
          [value]="selectedStatus()"
          (change)="onStatusChange($event)"
          aria-label="Filter by status"
          class="bm-input w-full sm:w-auto text-xs font-medium"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <div class="flex items-center gap-3 self-end md:self-auto">
        @if (isFetching() && !isLoading()) {
          <span
            role="status"
            aria-live="polite"
            class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600"
          >
            <svg
              class="animate-spin h-3.5 w-3.5 text-emerald-600"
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
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              ></path>
            </svg>
            Updating…
          </span>
        }
        @if (hasActiveFilters()) {
          <button
            type="button"
            (click)="clearFilters()"
            class="text-xs text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer"
          >
            Clear Filters
          </button>
        }
      </div>
    </div>

    <!-- Data Table Container -->
    @if (isLoading()) {
      <bm-loading-state type="table"></bm-loading-state>
    } @else if (error()) {
      <bm-error-state [message]="error()!" (retry)="loadCustomers()"></bm-error-state>
    } @else if (customers().length === 0) {
      <bm-empty-state
        title="No customers found"
        description="No customer records match your filter criteria."
        [actionLabel]="'+ Create ' + (singularRoleLabel() || 'Customer')"
        (action)="navigateToCreate()"
      ></bm-empty-state>
    } @else {
      <div
        class="space-y-3 transition-opacity duration-150"
        [class.opacity-60]="isFetching()"
      >
        @for (row of customerRows(); track row.customer.id) {
          <bm-record-card [accent]="getCardAccent(row.customer.status)">
            <div card-header>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[11px] font-mono font-semibold text-slate-700 tabular-nums"
                >
                  {{ row.customer.customer_code }}
                </span>
                <a
                  [routerLink]="['/app/customers', row.customer.id]"
                  class="text-sm sm:text-[15px] font-bold text-[#0F172A] hover:text-[#047857] transition-colors break-words"
                >
                  {{ row.customer.display_name }}
                </a>
                <bm-status-badge [status]="row.customer.status"></bm-status-badge>
                <bm-status-badge [status]="row.customer.customer_type"></bm-status-badge>
              </div>
              @if (
                row.customer.legal_name &&
                row.customer.legal_name !== row.customer.display_name
              ) {
                <div class="text-xs text-slate-600 mt-0.5">
                  {{ row.customer.legal_name }}
                </div>
              }
            </div>

            <div card-actions class="flex flex-wrap items-center gap-2">
              <a
                [routerLink]="['/app/customers', row.customer.id]"
                title="View Details"
                [attr.aria-label]="'View ' + row.customer.display_name"
                class="min-h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/70 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs"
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
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
                <span>View</span>
              </a>
              <a
                [routerLink]="
                  role()
                    ? [
                        '/app/customers',
                        role() === 'owner'
                          ? 'owners'
                          : role() === 'tenant'
                            ? 'tenants'
                            : 'vendors',
                        row.customer.id,
                        'edit',
                      ]
                    : ['/app/customers', row.customer.id, 'edit']
                "
                title="Edit Customer"
                [attr.aria-label]="'Edit ' + row.customer.display_name"
                class="min-h-9 px-3 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs"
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
                    d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                  />
                </svg>
                <span>Edit</span>
              </a>
              @if (row.customer.status !== 'archived') {
                <button
                  type="button"
                  (click)="confirmArchive(row.customer)"
                  title="Archive Customer"
                  [attr.aria-label]="'Archive ' + row.customer.display_name"
                  class="min-h-9 px-3 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800 border border-rose-200/70 text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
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
                      d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
                    />
                  </svg>
                  <span>Archive</span>
                </button>
              }
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Contact Numbers
                </div>
                @if (row.visiblePhones.length > 0) {
                  <div class="space-y-1">
                    @for (phone of row.visiblePhones; track phone.type + phone.number) {
                      <div class="flex flex-wrap items-center gap-1.5 text-[#334155]">
                        <span
                          class="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200/80 text-[10px] font-semibold uppercase tracking-wide text-slate-600"
                        >
                          {{ phone.label }}
                        </span>
                        <span class="font-medium tabular-nums select-text">{{ phone.number }}</span>
                      </div>
                    }
                    @if (row.extraPhoneCount > 0) {
                      <span
                        class="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600"
                      >
                        +{{ row.extraPhoneCount }} more
                      </span>
                    }
                  </div>
                } @else {
                  <div class="text-slate-600">—</div>
                }
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Email
                </div>
                @if (row.customer.email) {
                  <a
                    [href]="'mailto:' + row.customer.email"
                    class="text-[#334155] hover:text-[#047857] font-medium break-all select-text transition-colors"
                  >
                    {{ row.customer.email }}
                  </a>
                } @else {
                  <div class="text-slate-600">—</div>
                }
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Assigned Roles
                </div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  @if ((row.customer.roles || []).length > 0) {
                    @for (r of row.customer.roles || []; track r) {
                      <bm-status-badge [status]="r"></bm-status-badge>
                    }
                  } @else {
                    <span class="text-slate-600">—</span>
                  }
                </div>
              </div>
            </div>
          </bm-record-card>
        }
      </div>

      @defer (on viewport) {
        <div class="mt-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
          <bm-pagination
            [meta]="paginationMeta()"
            (pageChange)="onPageChange($event)"
          ></bm-pagination>
        </div>
      } @placeholder {
        <div aria-hidden="true"></div>
      }
    }

    <!-- Confirm Archive Dialog -->
    @defer (when archiveDialogOpen()) {
      <bm-confirm-dialog
        [isOpen]="archiveDialogOpen()"
        title="Archive Customer"
        [message]="
          'Are you sure you want to archive customer ' +
          (selectedCustomer()?.display_name || '') +
          '?'
        "
        confirmLabel="Archive Customer"
        [isDanger]="true"
        [isSubmitting]="isArchiving()"
        [errorMessage]="archiveError()"
        (confirm)="executeArchive()"
        (cancel)="closeArchiveDialog()"
      ></bm-confirm-dialog>
    }
  `,
})
export class CustomersListComponent implements OnInit {
  private readonly api = inject(CustomersApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly branchContext = inject(BranchContextService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new Subject<void>();

  customers = signal<Customer[]>([]);
  paginationMeta = signal<PaginationMeta | undefined>(undefined);
  isLoading = signal(true);
  isFetching = signal(false);
  error = signal<string | null>(null);

  searchQuery = signal('');
  selectedType = signal('');
  selectedStatus = signal('');
  role = signal<'owner' | 'tenant' | 'vendor' | null>(null);
  currentPage = signal(1);

  archiveDialogOpen = signal(false);
  selectedCustomer = signal<Customer | null>(null);
  isArchiving = signal(false);
  archiveError = signal<string | null>(null);

  readonly singularRoleLabel = computed(() => {
    switch (this.role()) {
      case 'owner':
        return 'Owner';
      case 'tenant':
        return 'Tenant';
      case 'vendor':
        return 'Vendor';
      default:
        return '';
    }
  });

  readonly activeCount = computed(
    () => this.customers().filter((c) => (c.status || 'active').toLowerCase() === 'active').length,
  );
  readonly corporateCount = computed(
    () =>
      this.customers().filter((c) => (c.customer_type || '').toLowerCase() === 'organization')
        .length,
  );
  readonly individualCount = computed(
    () =>
      this.customers().filter((c) => (c.customer_type || '').toLowerCase() === 'individual').length,
  );

  readonly customerRows = computed<CustomerRowViewModel[]>(() =>
    this.customers().map((customer) => {
      const phones = this.extractPhoneNumbers(customer);
      return {
        customer,
        visiblePhones: phones.slice(0, 3).map((p) => ({
          type: p.type,
          label: this.phoneTypeLabel(p.type),
          number: p.number,
        })),
        extraPhoneCount: Math.max(0, phones.length - 3),
      };
    }),
  );

  ngOnInit(): void {
    const routePath = this.router.url.split('?')[0];
    this.role.set(
      routePath.includes('/customers/owners')
        ? 'owner'
        : routePath.includes('/customers/tenants')
          ? 'tenant'
          : routePath.includes('/customers/vendors')
            ? 'vendor'
            : null,
    );

    const queryParams$ = this.route.queryParams.pipe(
      tap((queryParams) => {
        this.searchQuery.set(queryParams['search'] || '');
        this.selectedType.set(queryParams['customer_type'] || '');
        this.selectedStatus.set(queryParams['status'] || '');
        this.currentPage.set(Number(queryParams['page']) || 1);
      }),
    );

    merge(queryParams$, this.branchContext.branchChanged$, this.reload$)
      .pipe(
        switchMap(() => {
          if (this.customers().length === 0) {
            this.isLoading.set(true);
          }
          this.isFetching.set(true);
          this.error.set(null);
          return this.api
            .getCustomers({
              page: this.currentPage(),
              per_page: 25,
              search: this.searchQuery(),
              customer_type: this.selectedType(),
              status: this.selectedStatus(),
              role: this.role() || undefined,
            })
            .pipe(
              catchError((err) => {
                this.error.set(err.message || 'Failed to load customers.');
                this.isLoading.set(false);
                this.isFetching.set(false);
                return EMPTY;
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        this.customers.set(res.data);
        this.paginationMeta.set(res.meta);
        this.isLoading.set(false);
        this.isFetching.set(false);
      });
  }

  loadCustomers(): void {
    this.reload$.next();
  }

  roleLabel(): string {
    return this.role() === 'owner'
      ? 'Owners'
      : this.role() === 'tenant'
        ? 'Tenants'
        : this.role() === 'vendor'
          ? 'Vendors'
          : '';
  }

  updateQueryParams(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        search: this.searchQuery() || null,
        customer_type: this.selectedType() || null,
        status: this.selectedStatus() || null,
        page: this.currentPage() > 1 ? this.currentPage() : null,
      },
      queryParamsHandling: 'merge',
    });
  }

  onSearchChange(val: string): void {
    this.searchQuery.set(val);
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  onTypeChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedType.set(val);
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  onStatusChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedStatus.set(val);
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.updateQueryParams();
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedType.set('');
    this.selectedStatus.set('');
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  hasActiveFilters(): boolean {
    return !!(this.searchQuery() || this.selectedType() || this.selectedStatus());
  }

  private extractPhoneNumbers(customer: Customer): { type: string; number: string }[] {
    const numbers = (customer.phone_numbers || [])
      .filter((phone) => !!phone?.number?.trim())
      .map((phone) => ({ type: phone.type || 'contact', number: phone.number.trim() }));

    if (numbers.length > 0) return numbers;
    return customer.phone?.trim()
      ? [{ type: 'contact', number: customer.phone.trim() }]
      : [];
  }

  phoneTypeLabel(type: string): string {
    return type === 'whatsapp'
      ? 'WhatsApp'
      : type === 'landline'
        ? 'Landline'
        : type === 'other'
          ? 'Other'
          : 'Contact';
  }

  getCardAccent(status?: string | null): BmRecordCardAccent {
    switch ((status || '').toLowerCase()) {
      case 'active':
        return 'emerald';
      case 'inactive':
        return 'amber';
      case 'archived':
        return 'slate';
      default:
        return 'none';
    }
  }

  navigateToCreate(): void {
    this.router.navigate(
      this.role() ? ['/app/customers', `${this.role()}s`, 'new'] : ['/app/customers/new'],
    );
  }

  confirmArchive(cust: Customer): void {
    this.selectedCustomer.set(cust);
    this.archiveError.set(null);
    this.archiveDialogOpen.set(true);
  }

  closeArchiveDialog(): void {
    if (this.isArchiving()) return;
    this.archiveDialogOpen.set(false);
    this.archiveError.set(null);
  }

  executeArchive(): void {
    const cust = this.selectedCustomer();
    if (!cust) return;

    this.isArchiving.set(true);
    this.archiveError.set(null);
    this.api
      .archiveCustomer(cust.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isArchiving.set(false);
          this.archiveDialogOpen.set(false);
          this.toast.success('Customer archived');
          this.loadCustomers();
        },
        error: (err) => {
          this.isArchiving.set(false);
          this.archiveError.set(err.error?.message || err.message || 'Failed to archive customer.');
        },
      });
  }
}
