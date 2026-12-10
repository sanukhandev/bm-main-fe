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
import { Subject, catchError, combineLatest, of, startWith, switchMap } from 'rxjs';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmSearchInputComponent } from '../../shared/components/bm-search-input/bm-search-input.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmEmptyStateComponent } from '../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmConfirmDialogComponent } from '../../shared/components/bm-confirm-dialog/bm-confirm-dialog.component';
import { BmMoneyComponent } from '../../shared/components/bm-money/bm-money.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { TenantAgreementsApiService } from '../../core/api/tenant-agreements-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { TenantAgreement } from '../../shared/models/agreement.models';
import { PaginationMeta } from '../../core/api/api.models';
import { formatUaeDate } from '../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-tenant-agreements-list',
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
    BmMoneyComponent,
  ],
  template: `
    <bm-page-header title="Tenant Agreements" subtitle="Leasing contracts with tenants">
      <a routerLink="/app/tenant-agreements/new" class="bm-btn bm-btn-primary text-xs">
        + New Tenant Agreement
      </a>
    </bm-page-header>

    <!-- Top KPI Summary Strip -->
    <div class="bm-card p-5 mb-6">
      <div
        class="grid grid-cols-2 md:grid-cols-4 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-100"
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
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <span>Total Contracts</span>
          </div>
          <div class="text-2xl font-bold text-slate-900 tabular-nums">
            {{ paginationMeta()?.total || agreements().length }}
          </div>
        </div>

        <div class="space-y-1 pt-4 md:pt-0 md:pl-6">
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
          <div class="text-2xl font-bold text-emerald-700 tabular-nums">
            {{ activeCount() }}
          </div>
        </div>

        <div class="space-y-1 pt-4 md:pt-0 md:pl-6">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-amber-700 uppercase tracking-wider"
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
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>Pending (Page)</span>
          </div>
          <div class="text-2xl font-bold text-amber-700 tabular-nums">
            {{ pendingCount() }}
          </div>
        </div>

        <div class="space-y-1 pt-4 md:pt-0 md:pl-6">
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
                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>Page Value</span>
          </div>
          <div class="text-2xl font-bold text-slate-900 tabular-nums">
            <bm-money [amount]="totalPortfolioValue()" size="0.8em"></bm-money>
          </div>
        </div>
      </div>
    </div>

    <!-- Toolbar Filters -->
    <div class="bm-card p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
      <div class="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
        <bm-search-input
          [value]="searchQuery()"
          placeholder="Search agreement no, tenant, property..."
          (searchChange)="onSearchChange($event)"
        ></bm-search-input>

        <select
          aria-label="Filter tenant agreements by status"
          [value]="selectedStatus()"
          (change)="onStatusChange($event)"
          class="bm-input !w-auto text-xs font-medium"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="commenced">Commenced</option>
          <option value="on_hold">On Hold</option>
          <option value="expired">Expired</option>
          <option value="terminated">Terminated</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      @if (hasActiveFilters()) {
        <button
          type="button"
          (click)="clearFilters()"
          class="text-xs text-emerald-700 hover:text-emerald-800 font-medium"
        >
          Clear Filters
        </button>
      }
    </div>

    <!-- Data Table -->
    @if (isLoading()) {
      <bm-loading-state type="table"></bm-loading-state>
    } @else if (error()) {
      <bm-error-state [message]="error()!" (retry)="loadAgreements()"></bm-error-state>
    } @else if (agreements().length === 0) {
      <bm-empty-state
        title="No tenant agreements found"
        description="No tenant lease records match your filter criteria."
        actionLabel="+ New Tenant Agreement"
        (action)="navigateToCreate()"
      ></bm-empty-state>
    } @else {
      <div class="bm-card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                class="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]"
              >
                <th scope="col" class="py-3.5 px-4">Agreement No</th>
                <th scope="col" class="py-3.5 px-4">Tenant</th>
                <th scope="col" class="py-3.5 px-4">Leased Property</th>
                <th scope="col" class="py-3.5 px-4">Lease Period</th>
                <th scope="col" class="py-3.5 px-4">Total Amount</th>
                <th scope="col" class="py-3.5 px-4">Mode</th>
                <th scope="col" class="py-3.5 px-4">Status</th>
                <th scope="col" class="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (agr of agreements(); track agr.id) {
                <tr class="hover:bg-slate-50/60 transition-colors">
                  <td class="py-3.5 px-4 font-semibold text-slate-800 tabular-nums">
                    <a
                      [routerLink]="['/app/tenant-agreements', agr.id]"
                      class="hover:text-emerald-700 transition-colors"
                    >
                      {{ agr.agreement_no }}
                      @if (agr.file_no) {
                        <span class="block text-[10px] text-slate-600 font-normal"
                          >File: {{ agr.file_no }}</span
                        >
                      }
                    </a>
                  </td>
                  <td class="py-3.5 px-4 font-medium text-slate-900">
                    {{ getTenantName(agr) }}
                  </td>
                  <td class="py-3.5 px-4 font-medium text-slate-800">
                    <div class="inline-flex items-center gap-1.5 flex-wrap">
                      <span>{{ getLeasedPropertySummary(agr) }}</span>
                      @if ((agr.properties?.length || 0) > 1) {
                        <span
                          class="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold"
                        >
                          +{{ agr.properties!.length - 1 }} more
                        </span>
                      }
                    </div>
                  </td>
                  <td class="py-3.5 px-4 text-slate-600 tabular-nums">
                    {{ formatDate(agr.start_date) }} &rarr; {{ formatDate(agr.end_date) }}
                  </td>
                  <td class="py-3.5 px-4 font-semibold text-slate-900 tabular-nums">
                    <bm-money
                      [amount]="agr.total_amount"
                      [currency]="agr.currency_code || 'AED'"
                    ></bm-money>
                  </td>
                  <td class="py-3.5 px-4">
                    <bm-status-badge [status]="agr.payment_mode"></bm-status-badge>
                  </td>
                  <td class="py-3.5 px-4">
                    <bm-status-badge [status]="agr.status"></bm-status-badge>
                  </td>
                  <td class="py-3.5 px-4 text-right">
                    <div class="flex items-center justify-end gap-1.5">
                      <a
                        [routerLink]="['/app/tenant-agreements', agr.id]"
                        title="View Agreement Details"
                        aria-label="View Agreement Details"
                        class="min-w-9 min-h-9 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60 inline-flex items-center justify-center transition shadow-2xs"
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
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      </a>

                      @if (agr.status === 'draft' || agr.status === 'pending_approval') {
                        <a
                          [routerLink]="['/app/tenant-agreements', agr.id, 'edit']"
                          title="Edit Draft Agreement"
                          aria-label="Edit Draft Agreement"
                          class="min-w-9 min-h-9 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 inline-flex items-center justify-center transition shadow-2xs"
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
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </a>
                      }

                      @if (canTerminate(agr)) {
                        <button
                          type="button"
                          (click)="confirmTerminate(agr)"
                          title="Terminate Agreement"
                          aria-label="Terminate Agreement"
                          class="min-w-9 min-h-9 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800 border border-rose-200/60 inline-flex items-center justify-center transition shadow-2xs"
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
                              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                            />
                          </svg>
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <bm-pagination
          [meta]="paginationMeta()"
          (pageChange)="onPageChange($event)"
        ></bm-pagination>
      </div>
    }

    <bm-confirm-dialog
      [isOpen]="terminateDialogOpen()"
      title="Terminate Tenant Agreement"
      [message]="
        'Are you sure you want to terminate tenant agreement ' +
        selectedAgreement()?.agreement_no +
        '?'
      "
      confirmLabel="Terminate Agreement"
      [isDanger]="true"
      [isSubmitting]="isTerminating()"
      [errorMessage]="terminateError()"
      (confirm)="executeTerminate()"
      (cancel)="closeTerminateDialog()"
    ></bm-confirm-dialog>
  `,
})
export class TenantAgreementsListComponent implements OnInit {
  formatDate = formatUaeDate;
  private api = inject(TenantAgreementsApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private branchContext = inject(BranchContextService);
  private toast = inject(BmToastService);
  private destroyRef = inject(DestroyRef);

  private readonly refreshTrigger$ = new Subject<void>();

  agreements = signal<TenantAgreement[]>([]);
  paginationMeta = signal<PaginationMeta | undefined>(undefined);
  isLoading = signal(true);
  error = signal<string | null>(null);

  searchQuery = signal('');
  selectedStatus = signal('');
  currentPage = signal(1);

  terminateDialogOpen = signal(false);
  selectedAgreement = signal<TenantAgreement | null>(null);
  isTerminating = signal(false);
  terminateError = signal<string | null>(null);

  hasActiveFilters = computed(() => !!(this.searchQuery() || this.selectedStatus()));

  activeCount = computed(
    () =>
      this.agreements().filter((a) => a.status === 'commenced' || a.status === 'approved').length,
  );
  pendingCount = computed(
    () =>
      this.agreements().filter((a) => a.status === 'pending_approval' || a.status === 'draft')
        .length,
  );
  totalPortfolioValue = computed(() =>
    this.agreements().reduce((acc, a) => acc + (Number(a.total_amount) || 0), 0),
  );

  ngOnInit(): void {
    combineLatest([
      this.route.queryParams,
      this.branchContext.branchChanged$.pipe(startWith(null)),
      this.refreshTrigger$.pipe(startWith(undefined)),
    ])
      .pipe(
        switchMap(([queryParams]) => {
          const search = queryParams['search'] || '';
          const status = queryParams['status'] || '';
          const page = Number(queryParams['page']) || 1;
          this.searchQuery.set(search);
          this.selectedStatus.set(status);
          this.currentPage.set(page);

          if (this.agreements().length === 0) {
            this.isLoading.set(true);
          }
          this.error.set(null);

          return this.api
            .getAgreements({
              page,
              per_page: 25,
              search,
              status,
            })
            .pipe(
              catchError((err) => {
                this.error.set(err?.message || 'Failed to load tenant agreements.');
                this.isLoading.set(false);
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (!res) return;
        this.agreements.set(res.data);
        this.paginationMeta.set(res.meta);
        this.isLoading.set(false);
      });
  }

  loadAgreements(): void {
    this.refreshTrigger$.next();
  }

  updateQueryParams(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        search: this.searchQuery() || null,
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
    this.selectedStatus.set('');
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  canTerminate(agr: TenantAgreement): boolean {
    return agr.available_actions
      ? agr.available_actions.includes('terminate')
      : ['active', 'commenced', 'approved', 'on_hold'].includes(agr.status);
  }

  getTenantName(agr: TenantAgreement): string {
    if (!agr.tenant) return '—';
    if ('data' in agr.tenant && agr.tenant.data) return agr.tenant.data.display_name;
    if ('display_name' in agr.tenant) return (agr.tenant as any).display_name;
    return '—';
  }

  getLeasedPropertySummary(agr: TenantAgreement): string {
    if (!agr.properties || agr.properties.length === 0) return '—';
    const first = agr.properties[0];
    if (first.property) {
      return first.property.unit_number
        ? `${first.property.name} (${first.property.unit_number})`
        : first.property.name || first.property.property_code || 'Assigned Property';
    }
    return 'Assigned Property';
  }

  navigateToCreate(): void {
    this.router.navigate(['/app/tenant-agreements/new']);
  }

  confirmTerminate(agr: TenantAgreement): void {
    this.selectedAgreement.set(agr);
    this.terminateError.set(null);
    this.terminateDialogOpen.set(true);
  }

  closeTerminateDialog(): void {
    this.terminateDialogOpen.set(false);
    this.terminateError.set(null);
  }

  executeTerminate(): void {
    const agr = this.selectedAgreement();
    if (!agr || this.isTerminating()) return;

    this.isTerminating.set(true);
    this.terminateError.set(null);
    this.api
      .terminateAgreement(agr.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isTerminating.set(false);
          this.terminateDialogOpen.set(false);
          this.terminateError.set(null);
          this.toast.success('Agreement terminated');
          this.loadAgreements();
        },
        error: (err) => {
          this.isTerminating.set(false);
          this.terminateError.set(err?.message || 'Failed to terminate tenant agreement.');
        },
      });
  }
}
