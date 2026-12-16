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
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, debounceTime, merge, switchMap, tap } from 'rxjs';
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
import {
  BmComboboxComponent,
  ComboboxOption,
} from '../../shared/components/bm-combobox/bm-combobox.component';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { PropertiesApiService } from '../../core/api/properties-api.service';
import { CustomersApiService } from '../../core/api/customers-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { Property, unitNumberTypeLabel } from '../../shared/models/property.models';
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
  usage: '',
  owner_customer_id: '',
  city: '',
  landmark: '',
  state_or_emirate: '',
  country_code: '',
  utilities_paid_by: '',
  occupancy_status: '',
  area_min: '',
  area_max: '',
});

@Component({
  selector: 'bm-properties-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BmPageHeaderComponent,
    BmSearchInputComponent,
    BmPaginationComponent,
    BmStatusBadgeComponent,
    BmEmptyStateComponent,
    BmErrorStateComponent,
    BmLoadingStateComponent,
    BmConfirmDialogComponent,
    BmComboboxComponent,
    BmRecordCardComponent,
  ],
  template: `
    <bm-page-header title="Properties" subtitle="Master list of leasable real estate assets">
      <a routerLink="/app/properties/new" class="bm-btn bm-btn-primary text-xs">
        + Add Property
      </a>
    </bm-page-header>

    <!-- Top Bento KPI Summary Strip -->
    <div class="rounded-2xl border border-slate-200/90 bg-white p-5 mb-6 shadow-xs">
      <div
        class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 lg:divide-x lg:divide-slate-100"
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
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
            <span>Total Properties</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
            {{ paginationMeta()?.total ?? properties().length }}
          </div>
        </div>

        <div class="space-y-1 lg:pl-6">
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

        <div class="space-y-1 lg:pl-6">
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
                d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
              />
            </svg>
            <span>Occupied (Page)</span>
          </div>
          <div class="text-2xl font-extrabold text-blue-700 tabular-nums">
            {{ occupiedCount() }}
          </div>
        </div>

        <div class="space-y-1 lg:pl-6">
          <div
            class="flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase tracking-wider"
          >
            <span>Vacant (Page)</span>
          </div>
          <div class="text-2xl font-extrabold text-slate-700 tabular-nums">
            {{ vacantCount() }}
          </div>
        </div>

        <div class="space-y-1 lg:pl-6">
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
                d="M4 8V4m0 0h4M4 4l5 5m11-2V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
              />
            </svg>
            <span>Area sq ft (Page)</span>
          </div>
          <div class="text-2xl font-extrabold text-amber-700 tabular-nums">
            {{ totalArea() | number: '1.0-0' }}
          </div>
        </div>
      </div>
    </div>

    <!-- Bento Toolbar Filters -->
    <div
      class="rounded-2xl border border-slate-200/90 bg-white p-4 mb-3 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs"
    >
      <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto">
        <bm-search-input
          [value]="searchQuery()"
          placeholder="Search code, name, property number..."
          (searchChange)="onSearchChange($event)"
        ></bm-search-input>

        <select
          [value]="selectedType()"
          (change)="onTypeChange($event)"
          aria-label="Filter by property type"
          class="bm-input w-full sm:w-auto text-xs font-medium"
        >
          <option value="">All Property Types</option>
          <option value="apartment">Apartment</option>
          <option value="building">Building</option>
          <option value="flats">Flats</option>
          <option value="villa">Villa</option>
          <option value="shop">Shop</option>
          <option value="store">Store</option>
          <option value="office">Office</option>
          <option value="bedspace">Bedspace</option>
          <option value="labor_camp">Labor Camp</option>
          <option value="warehouse">Warehouse</option>
          <option value="workshop">Workshop</option>
          <option value="land">Land</option>
          <option value="garage">Garage</option>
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

        <button
          type="button"
          (click)="filtersExpanded.update((value) => !value)"
          [attr.aria-expanded]="filtersExpanded()"
          class="bm-btn bm-btn-secondary text-xs whitespace-nowrap"
        >
          {{ filtersExpanded() ? 'Hide filters' : 'More filters' }}
          @if (activeDetailFilterCount() > 0) {
            <span class="ml-1 text-emerald-700 font-bold">({{ activeDetailFilterCount() }})</span>
          }
        </button>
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

    @if (filtersExpanded()) {
      <div class="rounded-2xl border border-slate-200/90 bg-white p-4 mb-6 shadow-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label for="filter-usage" class="block text-[11px] font-semibold text-slate-600 mb-1">
              Usage
            </label>
            <select
              id="filter-usage"
              [value]="detailFilters().usage"
              (change)="onDetailFilterSelect('usage', $event)"
              class="bm-input w-full text-xs"
            >
              <option value="">All usages</option>
              <option value="residential">Residential</option>
              <option value="commercial">Commercial</option>
              <option value="residential_commercial">Residential/Commercial</option>
              <option value="others">Others</option>
            </select>
          </div>
          <div>
            <label for="filter-owner" class="block text-[11px] font-semibold text-slate-600 mb-1">
              Owner
            </label>
            <bm-combobox
              inputId="filter-owner"
              ariaLabel="Filter by owner"
              [ngModel]="detailFilters().owner_customer_id || null"
              (change)="onOwnerFilterChange($event)"
              (searchChange)="loadOwners($event)"
              [options]="ownerOptions()"
              placeholder="All owners"
              searchPlaceholder="Search owner..."
            ></bm-combobox>
          </div>
          <div>
            <label for="filter-city" class="block text-[11px] font-semibold text-slate-600 mb-1">
              City
            </label>
            <input
              id="filter-city"
              [value]="detailFilters().city"
              (input)="onDetailFilterInput('city', $event)"
              class="bm-input w-full text-xs"
              placeholder="Filter by city"
            />
          </div>
          <div>
            <label
              for="filter-landmark"
              class="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Landmark
            </label>
            <input
              id="filter-landmark"
              [value]="detailFilters().landmark"
              (input)="onDetailFilterInput('landmark', $event)"
              class="bm-input w-full text-xs"
              placeholder="Filter by landmark"
            />
          </div>
          <div>
            <label for="filter-emirate" class="block text-[11px] font-semibold text-slate-600 mb-1">
              Emirate / State
            </label>
            <input
              id="filter-emirate"
              [value]="detailFilters().state_or_emirate"
              (input)="onDetailFilterInput('state_or_emirate', $event)"
              class="bm-input w-full text-xs"
              placeholder="Filter by emirate"
            />
          </div>
          <div>
            <label for="filter-country" class="block text-[11px] font-semibold text-slate-600 mb-1">
              Country code
            </label>
            <input
              id="filter-country"
              [value]="detailFilters().country_code"
              (input)="onDetailFilterInput('country_code', $event)"
              maxlength="2"
              class="bm-input w-full text-xs uppercase"
              placeholder="e.g. AE"
            />
          </div>
          <div>
            <label
              for="filter-utilities"
              class="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Utilities paid by
            </label>
            <select
              id="filter-utilities"
              [value]="detailFilters().utilities_paid_by"
              (change)="onDetailFilterSelect('utilities_paid_by', $event)"
              class="bm-input w-full text-xs"
            >
              <option value="">Any payer</option>
              <option value="owner">Owner</option>
              <option value="tenant">Tenant</option>
            </select>
          </div>
          <div>
            <label
              for="filter-occupancy"
              class="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Occupancy
            </label>
            <select
              id="filter-occupancy"
              [value]="detailFilters().occupancy_status"
              (change)="onDetailFilterSelect('occupancy_status', $event)"
              class="bm-input w-full text-xs"
            >
              <option value="">Any occupancy</option>
              <option value="vacant">Vacant</option>
              <option value="partially_occupied">Partially occupied</option>
              <option value="occupied">Occupied</option>
            </select>
          </div>
          <div>
            <span class="block text-[11px] font-semibold text-slate-600 mb-1">Area (sq ft)</span>
            <div class="flex gap-2">
              <input
                type="number"
                min="0"
                [value]="detailFilters().area_min"
                (input)="onDetailFilterInput('area_min', $event)"
                class="bm-input w-full text-xs"
                placeholder="Min"
                aria-label="Minimum area"
              />
              <input
                type="number"
                min="0"
                [value]="detailFilters().area_max"
                (input)="onDetailFilterInput('area_max', $event)"
                class="bm-input w-full text-xs"
                placeholder="Max"
                aria-label="Maximum area"
              />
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
      <div
        class="space-y-3 transition-opacity duration-150"
        [class.opacity-60]="isFetching()"
      >
        @for (prop of properties(); track prop.id) {
          <bm-record-card [accent]="getCardAccent(prop)">
            <div card-header>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[11px] font-mono font-semibold text-slate-700 tabular-nums"
                >
                  {{ prop.property_code }}
                </span>
                <a
                  [routerLink]="['/app/properties', prop.id]"
                  class="text-sm sm:text-[15px] font-bold text-[#0F172A] hover:text-[#047857] transition-colors break-words"
                >
                  {{ prop.name }}
                </a>
                @if (prop.unit_number) {
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700 tabular-nums"
                  >
                    {{ unitNumberTypeLabel(prop.unit_number_type) }} {{ prop.unit_number }}
                  </span>
                }
                <bm-status-badge [status]="prop.status"></bm-status-badge>
                <bm-status-badge [status]="prop.occupancy_status || 'vacant'"></bm-status-badge>
              </div>
              @if (prop.building_name) {
                <div class="text-xs text-slate-600 mt-0.5">
                  {{ prop.building_name }}
                </div>
              }
            </div>

            <div card-actions class="flex flex-wrap items-center gap-2">
              <a
                [routerLink]="['/app/properties', prop.id]"
                title="View Details"
                [attr.aria-label]="'View ' + prop.name"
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
                [routerLink]="['/app/properties', prop.id, 'edit']"
                title="Edit Property"
                [attr.aria-label]="'Edit ' + prop.name"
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
              @if (prop.status !== 'archived') {
                <button
                  type="button"
                  (click)="confirmArchive(prop)"
                  title="Archive Property"
                  [attr.aria-label]="'Archive ' + prop.name"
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

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Property Type &amp; Area
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <bm-status-badge [status]="prop.property_type"></bm-status-badge>
                  @if (prop.area) {
                    <span class="font-semibold text-[#0F172A] tabular-nums">
                      {{ prop.area | number: '1.0-2' }} sq ft
                    </span>
                  }
                </div>
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Owner
                </div>
                <div class="font-semibold text-[#0F172A] break-words">
                  {{ getOwnerName(prop) }}
                </div>
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Location &amp; Landmark
                </div>
                <div class="text-[#334155] font-medium break-words">
                  {{ getLocationSummary(prop) }}
                </div>
                @if (prop.landmark) {
                  <div class="text-[11px] text-slate-600 mt-0.5 break-words">
                    Near {{ prop.landmark }}
                  </div>
                }
              </div>

              <div>
                <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Rooms
                </div>
                <div class="text-[#334155] font-medium tabular-nums">
                  @if ((prop.rooms_count || 0) > 0) {
                    <span>{{ prop.occupied_rooms_count || 0 }} / {{ prop.rooms_count }} rooms leased</span>
                  } @else {
                    <span>{{ prop.rooms_count ?? 0 }} rooms</span>
                  }
                </div>
                @if (prop.utilities_paid_by) {
                  <div class="text-[11px] text-slate-600 mt-0.5 capitalize">
                    Utilities paid by: {{ prop.utilities_paid_by }}
                  </div>
                }
              </div>
            </div>

            @if ((prop.active_tenant_agreements?.length || 0) > 0) {
              <div card-footer class="flex flex-wrap items-center gap-2 text-xs">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Active Leases:
                </span>
                @for (agreement of prop.active_tenant_agreements || []; track agreement.id) {
                  <a
                    [routerLink]="['/app/tenant-agreements', agreement.id]"
                    class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50/80 hover:bg-emerald-100/80 border border-emerald-200/80 text-[11px] transition-colors"
                  >
                    <span class="font-mono font-bold text-[#047857] tabular-nums">
                      {{ agreement.agreement_no }}
                    </span>
                    <span class="text-[#334155] font-medium">· {{ agreement.tenant_name }}</span>
                    <span class="text-slate-600 tabular-nums">
                      · {{ agreement.room_count ? agreement.room_count + ' room(s)' : 'Full unit' }}
                      · {{ formatDate(agreement.start_date) }}–{{ formatDate(agreement.end_date) }}
                    </span>
                  </a>
                }
              </div>
            }
          </bm-record-card>
        }
      </div>

      <div class="mt-4 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
        <bm-pagination
          [meta]="paginationMeta()"
          (pageChange)="onPageChange($event)"
        ></bm-pagination>
      </div>
    }

    <bm-confirm-dialog
      [isOpen]="archiveDialogOpen()"
      title="Archive Property"
      [message]="
        'Are you sure you want to archive property ' + (selectedProperty()?.name || '') + '?'
      "
      confirmLabel="Archive Property"
      [isDanger]="true"
      [isSubmitting]="isArchiving()"
      [errorMessage]="archiveError()"
      (confirm)="executeArchive()"
      (cancel)="closeArchiveDialog()"
    ></bm-confirm-dialog>
  `,
})
export class PropertiesListComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  readonly unitNumberTypeLabel = unitNumberTypeLabel;

  private readonly api = inject(PropertiesApiService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly branchContext = inject(BranchContextService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new Subject<void>();
  private readonly detailInput$ = new Subject<void>();

  properties = signal<Property[]>([]);
  paginationMeta = signal<PaginationMeta | undefined>(undefined);
  isLoading = signal(true);
  isFetching = signal(false);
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
  archiveError = signal<string | null>(null);

  readonly ownerOptions = computed<ComboboxOption[]>(() =>
    this.owners().map((owner) => ({
      id: String(owner.id),
      label: owner.display_name,
      code: owner.customer_code,
      subtitle: owner.phone || owner.email || '',
    })),
  );

  readonly activeCount = computed(
    () => this.properties().filter((p) => (p.status || 'active').toLowerCase() === 'active').length,
  );
  readonly occupiedCount = computed(
    () =>
      this.properties().filter(
        (property) =>
          property.occupancy_status === 'occupied' ||
          property.occupancy_status === 'partially_occupied',
      ).length,
  );
  readonly vacantCount = computed(
    () => this.properties().filter((property) => property.occupancy_status === 'vacant').length,
  );
  readonly activeDetailFilterCount = computed(
    () => Object.values(this.detailFilters()).filter(Boolean).length,
  );
  readonly totalArea = computed(() =>
    this.properties().reduce((acc, p) => acc + (Number(p.area) || 0), 0),
  );

  ngOnInit(): void {
    this.detailInput$
      .pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentPage.set(1);
        this.updateQueryParams();
      });

    this.loadOwners();

    const queryParams$ = this.route.queryParams.pipe(
      tap((queryParams) => {
        this.searchQuery.set(queryParams['search'] || '');
        this.selectedType.set(queryParams['property_type'] || '');
        this.selectedStatus.set(queryParams['status'] || '');
        this.detailFilters.set(
          Object.fromEntries(
            Object.keys(emptyDetailFilters()).map((key) => [key, queryParams[key] || '']),
          ) as PropertyListDetailFilters,
        );
        this.currentPage.set(Number(queryParams['page']) || 1);
      }),
    );

    const branchChanged$ = this.branchContext.branchChanged$.pipe(
      tap(() => this.loadOwners()),
    );

    merge(queryParams$, branchChanged$, this.reload$)
      .pipe(
        switchMap(() => {
          if (this.properties().length === 0) {
            this.isLoading.set(true);
          }
          this.isFetching.set(true);
          this.error.set(null);

          return this.api
            .getProperties({
              page: this.currentPage(),
              per_page: 25,
              search: this.searchQuery(),
              property_type: this.selectedType(),
              status: this.selectedStatus(),
              ...this.detailFilters(),
            })
            .pipe(
              catchError((err) => {
                this.error.set(err.message || 'Failed to load properties.');
                this.isLoading.set(false);
                this.isFetching.set(false);
                return EMPTY;
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        this.properties.set(res.data);
        this.paginationMeta.set(res.meta);
        this.isLoading.set(false);
        this.isFetching.set(false);
      });
  }

  loadOwners(search = ''): void {
    this.customersApi
      .getCustomers({ per_page: 100, role: 'owner', search: search || undefined })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.owners.set(response.data),
      });
  }

  loadProperties(): void {
    this.reload$.next();
  }

  updateQueryParams(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        search: this.searchQuery() || null,
        property_type: this.selectedType() || null,
        status: this.selectedStatus() || null,
        ...Object.fromEntries(
          Object.entries(this.detailFilters()).map(([key, value]) => [key, value || null]),
        ),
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

  onOwnerFilterChange(val: number | string | null): void {
    this.detailFilters.update((filters) => ({
      ...filters,
      owner_customer_id: val !== null && val !== undefined ? String(val) : '',
    }));
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  onDetailFilterSelect(key: keyof PropertyListDetailFilters, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.detailFilters.update((filters) => ({ ...filters, [key]: value }));
    this.currentPage.set(1);
    this.updateQueryParams();
  }

  onDetailFilterInput(key: keyof PropertyListDetailFilters, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.detailFilters.update((filters) => ({
      ...filters,
      [key]: key === 'country_code' ? value.toUpperCase() : value,
    }));
    this.detailInput$.next();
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
    return !!(
      this.searchQuery() ||
      this.selectedType() ||
      this.selectedStatus() ||
      this.activeDetailFilterCount()
    );
  }

  getOwnerName(prop: Property): string {
    if (!prop.owner) return '—';
    if ('data' in prop.owner && prop.owner.data) return prop.owner.data.display_name;
    if ('display_name' in prop.owner) return prop.owner.display_name;
    return '—';
  }

  getLocationSummary(prop: Property): string {
    const parts = [prop.city, prop.state_or_emirate].filter((part): part is string => !!part?.trim());
    return parts.length > 0 ? parts.join(', ') : '—';
  }

  getCardAccent(prop: Property): BmRecordCardAccent {
    if (prop.status === 'archived') return 'slate';
    if (prop.status === 'inactive') return 'amber';
    if (prop.occupancy_status === 'occupied') return 'blue';
    if (prop.occupancy_status === 'partially_occupied') return 'amber';
    return 'emerald';
  }

  navigateToCreate(): void {
    this.router.navigate(['/app/properties/new']);
  }

  confirmArchive(prop: Property): void {
    this.selectedProperty.set(prop);
    this.archiveError.set(null);
    this.archiveDialogOpen.set(true);
  }

  closeArchiveDialog(): void {
    if (this.isArchiving()) return;
    this.archiveDialogOpen.set(false);
    this.archiveError.set(null);
  }

  executeArchive(): void {
    const prop = this.selectedProperty();
    if (!prop) return;

    this.isArchiving.set(true);
    this.archiveError.set(null);
    this.api
      .archiveProperty(prop.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isArchiving.set(false);
          this.archiveDialogOpen.set(false);
          this.toast.success('Property archived');
          this.loadProperties();
        },
        error: (err) => {
          this.isArchiving.set(false);
          this.archiveError.set(err.error?.message || err.message || 'Failed to archive property.');
        },
      });
  }
}
