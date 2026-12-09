import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmSearchInputComponent } from '../../shared/components/bm-search-input/bm-search-input.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmEmptyStateComponent } from '../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmConfirmDialogComponent } from '../../shared/components/bm-confirm-dialog/bm-confirm-dialog.component';
import { PropertiesApiService } from '../../core/api/properties-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { Property } from '../../shared/models/property.models';
import { Customer } from '../../shared/models/customer.models';
import { PaginationMeta } from '../../core/api/api.models';
import { formatUaeDate } from '../../shared/utils/uae-formatters';

type PropertyListDetailFilters = {
  usage: string;
  owner_customer_id: string;
  city: string;
  landmark: string;
  state_or_emirate: string;
  country_code: string;
  utilities_paid_by: string;
  occupancy_status: string;
  area_min: string;
  area_max: string;
};

const emptyDetailFilters = (): PropertyListDetailFilters => ({
  usage: '', owner_customer_id: '', city: '', landmark: '', state_or_emirate: '', country_code: '',
  utilities_paid_by: '', occupancy_status: '', area_min: '', area_max: '',
});

@Component({
  selector: 'bm-properties-list',
  standalone: true,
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
  ],
  template: `
    <bm-page-header title="Properties" subtitle="Master list of leasable real estate assets">
      <a routerLink="/app/properties/new" class="bm-btn bm-btn-primary text-xs"> + Add Property </a>
    </bm-page-header>

    <!-- Top Bento KPI Summary Strip -->
    <div class="rounded-2xl border border-slate-200/90 bg-white p-5 mb-6 shadow-xs">
      <div
        class="grid grid-cols-2 md:grid-cols-5 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-100"
      >
        <div class="space-y-1">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider"
          >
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
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
            <span>Total Properties</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
            {{ paginationMeta()?.total || properties().length }}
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
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>Active Units</span>
          </div>
          <div class="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {{ activeCount() }}
          </div>
        </div>

        <div class="space-y-1 pt-4 md:pt-0 md:pl-6">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-blue-700 uppercase tracking-wider"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4 text-blue-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
              />
            </svg>
            <span>Occupied Units</span>
          </div>
          <div class="text-2xl font-extrabold text-blue-700 tabular-nums">
            {{ occupiedCount() }}
          </div>
        </div>

        <div class="space-y-1 pt-4 md:pt-0 md:pl-6">
          <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase tracking-wider">
            <span>Vacant Units</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-700 tabular-nums">{{ vacantCount() }}</div>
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
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 8V4m0 0h4M4 4l5 5m11-2V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
              />
            </svg>
            <span>Total Area (sq ft)</span>
          </div>
          <div class="text-2xl font-extrabold text-amber-700 tabular-nums">
            {{ totalArea() | number: '1.0-0' }}
          </div>
        </div>
      </div>
    </div>

    <!-- Bento Toolbar Filters -->
    <div class="rounded-2xl border border-slate-200/90 bg-white p-4 mb-3 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
      <div class="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
        <bm-search-input
          [value]="searchQuery()"
          placeholder="Search code, name, property number..."
          (searchChange)="onSearchChange($event)"
        ></bm-search-input>

        <select
          [value]="selectedType()"
          (change)="onTypeChange($event)"
          class="bm-input !w-auto text-xs font-medium"
        >
          <option value="">All Property Types</option>
          <option value="apartment">Apartment</option>
          <option value="villa">Villa</option>
          <option value="shop">Shop</option>
          <option value="office">Office</option>
          <option value="space">Space</option>
          <option value="labor_camp">Labor Camp</option>
          <option value="warehouse">Warehouse</option>
          <option value="land">Land</option>
          <option value="garage">Garage</option>
        </select>

        <select
          [value]="selectedStatus()"
          (change)="onStatusChange($event)"
          class="bm-input !w-auto text-xs font-medium"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="archived">Archived</option>
        </select>

        <button type="button" (click)="filtersExpanded.update((value) => !value)" [attr.aria-expanded]="filtersExpanded()" class="bm-btn bm-btn-secondary text-xs whitespace-nowrap">
          {{ filtersExpanded() ? 'Hide filters' : 'More filters' }}
          <span class="ml-1 text-slate-500">{{ activeDetailFilterCount() || '' }}</span>
        </button>
      </div>

      @if (hasActiveFilters()) {
        <button
          type="button"
          (click)="clearFilters()"
          class="text-xs text-emerald-700 hover:text-emerald-800 font-medium cursor-pointer"
        >
          Clear Filters
        </button>
      }
    </div>

    @if (filtersExpanded()) {
      <div class="rounded-2xl border border-slate-200/90 bg-white p-4 mb-6 shadow-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label class="text-[11px] font-semibold text-slate-600">Usage
            <select [value]="detailFilters().usage" (change)="onDetailFilterChange('usage', $event)" class="bm-input mt-1 text-xs">
              <option value="">All usages</option><option value="residential">Residential</option><option value="commercial">Commercial</option><option value="others">Others</option>
            </select>
          </label>
          <label class="text-[11px] font-semibold text-slate-600">Owner
            <select [value]="detailFilters().owner_customer_id" (change)="onDetailFilterChange('owner_customer_id', $event)" class="bm-input mt-1 text-xs">
              <option value="">All owners</option>
              @for (owner of owners(); track owner.id) { <option [value]="owner.id">{{ owner.display_name }}</option> }
            </select>
          </label>
          <label class="text-[11px] font-semibold text-slate-600">City
            <input [value]="detailFilters().city" (change)="onDetailFilterChange('city', $event)" class="bm-input mt-1 text-xs" placeholder="Filter by city" />
          </label>
          <label class="text-[11px] font-semibold text-slate-600">Landmark
            <input [value]="detailFilters().landmark" (change)="onDetailFilterChange('landmark', $event)" class="bm-input mt-1 text-xs" placeholder="Filter by landmark" />
          </label>
          <label class="text-[11px] font-semibold text-slate-600">Emirate / State
            <input [value]="detailFilters().state_or_emirate" (change)="onDetailFilterChange('state_or_emirate', $event)" class="bm-input mt-1 text-xs" placeholder="Filter by emirate" />
          </label>
          <label class="text-[11px] font-semibold text-slate-600">Country code
            <input [value]="detailFilters().country_code" (change)="onDetailFilterChange('country_code', $event)" maxlength="2" class="bm-input mt-1 text-xs uppercase" placeholder="e.g. AE" />
          </label>
          <label class="text-[11px] font-semibold text-slate-600">Utilities paid by
            <select [value]="detailFilters().utilities_paid_by" (change)="onDetailFilterChange('utilities_paid_by', $event)" class="bm-input mt-1 text-xs">
              <option value="">Any payer</option><option value="owner">Owner</option><option value="tenant">Tenant</option>
            </select>
          </label>
          <label class="text-[11px] font-semibold text-slate-600">Occupancy
            <select [value]="detailFilters().occupancy_status" (change)="onDetailFilterChange('occupancy_status', $event)" class="bm-input mt-1 text-xs">
              <option value="">Any occupancy</option><option value="vacant">Vacant</option><option value="partially_occupied">Partially occupied</option><option value="occupied">Occupied</option>
            </select>
          </label>
          <div class="text-[11px] font-semibold text-slate-600">Area (sq ft)
            <div class="mt-1 flex gap-2">
              <input type="number" min="0" [value]="detailFilters().area_min" (change)="onDetailFilterChange('area_min', $event)" class="bm-input text-xs" placeholder="Min" aria-label="Minimum area" />
              <input type="number" min="0" [value]="detailFilters().area_max" (change)="onDetailFilterChange('area_max', $event)" class="bm-input text-xs" placeholder="Max" aria-label="Maximum area" />
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Data Table Container -->
    @if (isLoading()) {
      <bm-loading-state type="table"></bm-loading-state>
    } @else if (error()) {
      <bm-error-state [message]="error()!" (retry)="loadProperties()"></bm-error-state>
    } @else if (properties().length === 0) {
      <bm-empty-state
        title="No properties found"
        description="No property records match your search criteria."
        actionLabel="+ Add Property"
        (action)="navigateToCreate()"
      ></bm-empty-state>
    } @else {
      <div class="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                class="bg-[#F2EFE9] border-b border-[#E5E0D8] text-[#1B1E1C]/60 font-semibold uppercase tracking-[0.08em] text-[10px]"
              >
                <th class="py-3.5 px-4">Code / Property No.</th>
                <th class="py-3.5 px-4">Property Name</th>
                <th class="py-3.5 px-4">Type</th>
                <th class="py-3.5 px-4">Owner</th>
                <th class="py-3.5 px-4">Location</th>
                <th class="py-3.5 px-4">Area (sq ft)</th>
                <th class="py-3.5 px-4">Rooms</th>
                <th class="py-3.5 px-4">Occupancy / Current Agreements</th>
                <th class="py-3.5 px-4">Status</th>
                <th class="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#E5E0D8]">
              @for (prop of properties(); track prop.id) {
                <tr class="hover:bg-[#F2EFE9]/40 transition-colors">
                  <td class="py-3.5 px-4 font-semibold text-[#1B1E1C] tabular-nums">
                    <div>{{ prop.property_code }}</div>
                    <div class="text-[10px] text-[#1B1E1C]/50 font-normal">
                      Unit No.: {{ prop.unit_number }}
                    </div>
                  </td>
                  <td class="py-3.5 px-4 font-medium text-[#1B1E1C]">
                    <a
                      [routerLink]="['/app/properties', prop.id]"
                      class="hover:text-[#193D32] transition-colors font-semibold"
                    >
                      {{ prop.name }}
                    </a>
                    @if (prop.building_name) {
                      <div class="text-[10px] text-[#1B1E1C]/50 font-normal">
                        {{ prop.building_name }}
                      </div>
                    }
                  </td>
                  <td class="py-3.5 px-4">
                    <bm-status-badge [status]="prop.property_type"></bm-status-badge>
                  </td>
                  <td class="py-3.5 px-4 font-medium text-[#1B1E1C]">
                    {{ getOwnerName(prop) }}
                  </td>
                  <td class="py-3.5 px-4 text-[#1B1E1C]/70">
                    {{ prop.city || 'Dubai' }}
                  </td>
                  <td class="py-3.5 px-4 tabular-nums text-[#1B1E1C] font-medium">
                    {{ prop.area ? prop.area : '—' }}
                  </td>
                  <td class="py-3.5 px-4 tabular-nums text-[#1B1E1C] font-medium">{{ prop.rooms_count ?? 0 }}</td>
                  <td class="py-3.5 px-4 min-w-[220px]">
                    <span class="inline-flex rounded-full px-2 py-1 text-[10px] font-bold" [class.bg-slate-100]="prop.occupancy_status === 'vacant'" [class.text-slate-700]="prop.occupancy_status === 'vacant'" [class.bg-amber-50]="prop.occupancy_status === 'partially_occupied'" [class.text-amber-800]="prop.occupancy_status === 'partially_occupied'" [class.bg-emerald-50]="prop.occupancy_status === 'occupied'" [class.text-emerald-800]="prop.occupancy_status === 'occupied'">{{ occupancyLabel(prop.occupancy_status) }}</span>
                    @if ((prop.rooms_count || 0) > 0) {
                      <div class="text-[10px] text-slate-500 mt-1">{{ prop.occupied_rooms_count || 0 }} / {{ prop.rooms_count }} rooms leased</div>
                    }
                    @for (agreement of (prop.active_tenant_agreements || []); track agreement.id) {
                      <div class="mt-1 text-[10px] leading-4">
                        <a [routerLink]="['/app/tenant-agreements', agreement.id]" class="font-semibold text-emerald-800 hover:underline">{{ agreement.agreement_no }}</a>
                        <span class="text-slate-600"> · {{ agreement.tenant_name }} · {{ agreement.room_count ? agreement.room_count + ' room(s)' : 'Full unit' }} · {{ formatDate(agreement.start_date) }}–{{ formatDate(agreement.end_date) }}</span>
                      </div>
                    }
                  </td>
                  <td class="py-3.5 px-4">
                    <bm-status-badge [status]="prop.status"></bm-status-badge>
                  </td>
                  <td class="py-3.5 px-4 text-right">
                    <div class="flex items-center justify-end gap-1.5">
                      <a
                        [routerLink]="['/app/properties', prop.id]"
                        title="View Details"
                        aria-label="View Details"
                        class="w-7 h-7 rounded-lg bg-[#F2EFE9] text-[#193D32] hover:bg-[#193D32] hover:text-white border border-[#E5E0D8] inline-flex items-center justify-center transition"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          class="h-3.5 w-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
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
                      <a
                        [routerLink]="['/app/properties', prop.id, 'edit']"
                        title="Edit Property"
                        aria-label="Edit Property"
                        class="w-7 h-7 rounded-lg bg-[#F2EFE9] text-[#1B1E1C] hover:bg-[#1B1E1C] hover:text-white border border-[#E5E0D8] inline-flex items-center justify-center transition"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          class="h-3.5 w-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                          />
                        </svg>
                      </a>
                      <button
                        type="button"
                        (click)="confirmArchive(prop)"
                        title="Archive Property"
                        aria-label="Archive Property"
                        class="w-7 h-7 rounded-lg bg-[#B98D91]/15 text-[#B98D91] hover:bg-[#B98D91] hover:text-white border border-[#B98D91]/30 inline-flex items-center justify-center transition"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          class="h-3.5 w-3.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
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
      [isOpen]="archiveDialogOpen()"
      title="Archive Property"
      [message]="'Are you sure you want to archive property ' + selectedProperty()?.name + '?'"
      confirmLabel="Archive Property"
      [isDanger]="true"
      [isSubmitting]="isArchiving()"
      (confirm)="executeArchive()"
      (cancel)="archiveDialogOpen.set(false)"
    ></bm-confirm-dialog>
  `,
})
export class PropertiesListComponent implements OnInit, OnDestroy {
  private api = inject(PropertiesApiService);
  private customersApi = inject(CustomersApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private branchContext = inject(BranchContextService);

  properties = signal<Property[]>([]);
  paginationMeta = signal<PaginationMeta | undefined>(undefined);
  isLoading = signal(true);
  error = signal<string | null>(null);

  searchQuery = signal('');
  selectedType = signal('');
  selectedStatus = signal('');
  detailFilters = signal<PropertyListDetailFilters>(emptyDetailFilters());
  filtersExpanded = signal(false);
  owners = signal<Customer[]>([]);
  currentPage = signal(1);

  archiveDialogOpen = signal(false);
  selectedProperty = signal<Property | null>(null);
  isArchiving = signal(false);

  readonly activeCount = computed(
    () => this.properties().filter((p) => (p.status || 'active').toLowerCase() === 'active').length,
  );
  readonly occupiedCount = computed(
    () => this.properties().filter((property) => property.occupancy_status === 'occupied' || property.occupancy_status === 'partially_occupied').length,
  );
  readonly vacantCount = computed(() => this.properties().filter((property) => property.occupancy_status === 'vacant').length);
  readonly activeDetailFilterCount = computed(() => Object.values(this.detailFilters()).filter(Boolean).length);
  readonly totalArea = computed(() =>
    this.properties().reduce((acc, p) => acc + (Number(p.area) || 0), 0),
  );

  private branchSub?: Subscription;
  formatDate = formatUaeDate;

  ngOnInit(): void {
    this.route.queryParams.subscribe((queryParams) => {
      this.searchQuery.set(queryParams['search'] || '');
      this.selectedType.set(queryParams['property_type'] || '');
      this.selectedStatus.set(queryParams['status'] || '');
      this.detailFilters.set(Object.fromEntries(Object.keys(emptyDetailFilters()).map((key) => [key, queryParams[key] || ''])) as PropertyListDetailFilters);
      this.currentPage.set(Number(queryParams['page']) || 1);
      this.loadProperties();
    });

    this.customersApi.getCustomers({ per_page: 100, role: 'owner' }).subscribe({ next: (response) => this.owners.set(response.data) });

    this.branchSub = this.branchContext.branchChanged$.subscribe(() => {
      this.loadProperties();
    });
  }

  loadProperties(silent = false): void {
    if (!silent && this.properties().length === 0) {
      this.isLoading.set(true);
    }
    this.error.set(null);

    this.api
      .getProperties({
        page: this.currentPage(),
        per_page: 25,
        search: this.searchQuery(),
        property_type: this.selectedType(),
        status: this.selectedStatus(),
        ...this.detailFilters(),
      })
      .subscribe({
        next: (res) => {
          this.properties.set(res.data);
          this.paginationMeta.set(res.meta);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err.message || 'Failed to load properties.');
          this.isLoading.set(false);
        },
      });
  }

  updateQueryParams(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        search: this.searchQuery() || null,
        property_type: this.selectedType() || null,
        status: this.selectedStatus() || null,
        ...Object.fromEntries(Object.entries(this.detailFilters()).map(([key, value]) => [key, value || null])),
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

  onDetailFilterChange(key: keyof PropertyListDetailFilters, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.detailFilters.update((filters) => ({ ...filters, [key]: key === 'country_code' ? value.toUpperCase() : value }));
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
    this.detailFilters.set(emptyDetailFilters());
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  hasActiveFilters(): boolean {
    return !!(this.searchQuery() || this.selectedType() || this.selectedStatus() || this.activeDetailFilterCount());
  }

  occupancyLabel(status?: string): string {
    return status === 'partially_occupied' ? 'Partially Occupied' : status ? status.charAt(0).toUpperCase() + status.slice(1) : '—';
  }

  formatType(typeStr: string): string {
    return (typeStr || '').replace(/_/g, ' ');
  }

  getOwnerName(prop: Property): string {
    if (!prop.owner) return '—';
    if ('data' in prop.owner && prop.owner.data) return prop.owner.data.display_name;
    if ('display_name' in prop.owner) return (prop.owner as any).display_name;
    return '—';
  }

  navigateToCreate(): void {
    this.router.navigate(['/app/properties/new']);
  }

  confirmArchive(prop: Property): void {
    this.selectedProperty.set(prop);
    this.archiveDialogOpen.set(true);
  }

  executeArchive(): void {
    const prop = this.selectedProperty();
    if (!prop) return;

    this.isArchiving.set(true);
    this.api.archiveProperty(prop.id).subscribe({
      next: () => {
        this.isArchiving.set(false);
        this.archiveDialogOpen.set(false);
        this.loadProperties();
      },
      error: (err) => {
        this.isArchiving.set(false);
        alert(err.message || 'Failed to archive property.');
      },
    });
  }

  ngOnDestroy(): void {
    this.branchSub?.unsubscribe();
  }
}
