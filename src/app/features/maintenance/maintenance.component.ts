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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, merge, switchMap, tap } from 'rxjs';
import { MaintenanceApiService } from '../../core/api/maintenance-api.service';
import { BranchContextService } from '../../core/branch-context/branch-context.service';
import { InventoryItem, Vendor, WorkOrder } from '../../shared/models/maintenance.models';
import { BmPageHeaderComponent } from '../../shared/components/bm-page-header/bm-page-header.component';
import { BmStatusBadgeComponent } from '../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmLoadingStateComponent } from '../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmEmptyStateComponent } from '../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmErrorStateComponent } from '../../shared/components/bm-error-state/bm-error-state.component';
import { BmModalComponent } from '../../shared/components/bm-modal/bm-modal.component';
import { BmSpinnerComponent } from '../../shared/components/bm-spinner/bm-spinner.component';
import { BmSearchInputComponent } from '../../shared/components/bm-search-input/bm-search-input.component';
import { BmPaginationComponent } from '../../shared/components/bm-pagination/bm-pagination.component';
import { BmConfirmService } from '../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../shared/components/bm-toast/bm-toast.service';
import { PaginationMeta } from '../../core/api/api.models';

@Component({
  selector: 'bm-maintenance',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    BmPageHeaderComponent,
    BmStatusBadgeComponent,
    BmLoadingStateComponent,
    BmEmptyStateComponent,
    BmErrorStateComponent,
    BmModalComponent,
    BmSpinnerComponent,
    BmSearchInputComponent,
    BmPaginationComponent,
  ],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <bm-page-header
        [title]="title()"
        subtitle="Branch-scoped maintenance operations and work order management"
        [breadcrumbs]="[{ label: 'Maintenance' }, { label: title() }]"
      >
        @if (section() === 'work-orders') {
          <a class="bm-btn bm-btn-primary text-xs" routerLink="/app/maintenance/work-orders/new">
            + Create Work Order
          </a>
        } @else if (section() === 'vendors') {
          <a class="bm-btn bm-btn-primary text-xs" routerLink="/app/customers/vendors/new">
            + Create Vendor
          </a>
        } @else {
          <button
            type="button"
            class="bm-btn bm-btn-primary text-xs cursor-pointer"
            (click)="openInventoryModal()"
          >
            + Create Inventory Item
          </button>
        }
      </bm-page-header>

      <nav aria-label="Maintenance sections" class="flex gap-2 border-b border-slate-200">
        <a
          routerLink="/app/maintenance/work-orders"
          class="px-4 py-3 text-sm font-medium transition"
          [class.text-emerald-700]="section() === 'work-orders'"
          [class.font-semibold]="section() === 'work-orders'"
          [class.border-b-2]="section() === 'work-orders'"
          [class.border-emerald-600]="section() === 'work-orders'"
          [class.text-slate-600]="section() !== 'work-orders'"
          >Work Orders</a
        >
        <a
          routerLink="/app/maintenance/vendors"
          class="px-4 py-3 text-sm font-medium transition"
          [class.text-emerald-700]="section() === 'vendors'"
          [class.font-semibold]="section() === 'vendors'"
          [class.border-b-2]="section() === 'vendors'"
          [class.border-emerald-600]="section() === 'vendors'"
          [class.text-slate-600]="section() !== 'vendors'"
          >Vendors</a
        >
        <a
          routerLink="/app/maintenance/inventory"
          class="px-4 py-3 text-sm font-medium transition"
          [class.text-emerald-700]="section() === 'inventory'"
          [class.font-semibold]="section() === 'inventory'"
          [class.border-b-2]="section() === 'inventory'"
          [class.border-emerald-600]="section() === 'inventory'"
          [class.text-slate-600]="section() !== 'inventory'"
          >Inventory</a
        >
      </nav>

      <!-- Toolbar Search & Filters -->
      <div class="bm-card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          <bm-search-input
            [value]="searchQuery()"
            [placeholder]="
              section() === 'vendors'
                ? 'Search vendor name, phone, email...'
                : section() === 'inventory'
                  ? 'Search SKU, item name...'
                  : 'Search work order no, title, property, vendor...'
            "
            (searchChange)="onSearchChange($event)"
          ></bm-search-input>

          <!-- Status Filter -->
          <select
            [value]="selectedStatus()"
            (change)="onStatusChange($event)"
            aria-label="Filter by status"
            class="bm-input w-full sm:w-auto text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            @if (section() === 'work-orders') {
              <option value="open">Open</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            } @else {
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              @if (section() === 'vendors') {
                <option value="archived">Archived</option>
              }
            }
          </select>

          <!-- Priority Filter for Work Orders -->
          @if (section() === 'work-orders') {
            <select
              [value]="selectedPriority()"
              (change)="onPriorityChange($event)"
              aria-label="Filter by priority"
              class="bm-input w-full sm:w-auto text-xs font-medium"
            >
              <option value="all">All Priorities</option>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          }
        </div>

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

      @if (loading()) {
        <bm-loading-state type="table"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
      } @else {
        @if (section() === 'vendors') {
          @if (filteredVendors().length === 0) {
            <bm-empty-state
              title="No vendors found"
              description="No maintenance vendors match your current filter criteria."
              actionLabel="+ Create Vendor"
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
                      <th scope="col" class="py-3.5 px-4">Vendor Name</th>
                      <th scope="col" class="py-3.5 px-4">Phone</th>
                      <th scope="col" class="py-3.5 px-4">Email</th>
                      <th scope="col" class="py-3.5 px-4">Status</th>
                      <th scope="col" class="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (row of paginatedVendors(); track row.id) {
                      <tr class="hover:bg-slate-50/60 transition-colors">
                        <td class="py-3.5 px-4 font-semibold text-slate-900">
                          <a
                            [routerLink]="['/app/customers', row.id]"
                            class="hover:text-emerald-700 transition-colors"
                          >
                            {{ row.name }}
                          </a>
                        </td>
                        <td class="py-3.5 px-4 text-slate-700 tabular-nums">
                          {{ row.phone || '—' }}
                        </td>
                        <td class="py-3.5 px-4 text-slate-600">{{ row.email || '—' }}</td>
                        <td class="py-3.5 px-4">
                          <bm-status-badge [status]="row.status"></bm-status-badge>
                        </td>
                        <td class="py-3.5 px-4 text-right">
                          <div class="flex items-center justify-end gap-1.5">
                            <a
                              [routerLink]="['/app/customers', row.id]"
                              title="View Vendor"
                              [attr.aria-label]="'View ' + row.name"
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
                            <a
                              [routerLink]="['/app/customers/vendors', row.id, 'edit']"
                              title="Edit Vendor"
                              [attr.aria-label]="'Edit ' + row.name"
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
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <bm-pagination
                [meta]="paginationMeta()"
                (pageChange)="currentPage.set($event)"
              ></bm-pagination>
            </div>
          }
        }

        @if (section() === 'inventory') {
          @if (filteredInventory().length === 0) {
            <bm-empty-state
              title="No inventory items found"
              description="No maintenance inventory items match your current filter criteria."
              actionLabel="+ Create Inventory Item"
              (action)="openInventoryModal()"
            ></bm-empty-state>
          } @else {
            <div class="bm-card overflow-hidden">
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr
                      class="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]"
                    >
                      <th scope="col" class="py-3.5 px-4">SKU</th>
                      <th scope="col" class="py-3.5 px-4">Item Name</th>
                      <th scope="col" class="py-3.5 px-4">Unit of Measure</th>
                      <th scope="col" class="py-3.5 px-4">Stock on Hand</th>
                      <th scope="col" class="py-3.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (row of paginatedInventory(); track row.id) {
                      <tr class="hover:bg-slate-50/60 transition-colors">
                        <td class="py-3.5 px-4 font-semibold text-emerald-700 tabular-nums">
                          {{ row.sku }}
                        </td>
                        <td class="py-3.5 px-4 font-medium text-slate-900">{{ row.name }}</td>
                        <td class="py-3.5 px-4 text-slate-600">{{ row.unit_of_measure }}</td>
                        <td class="py-3.5 px-4 tabular-nums font-semibold text-slate-900">
                          {{ row.stock_on_hand }}
                        </td>
                        <td class="py-3.5 px-4">
                          <bm-status-badge [status]="row.status"></bm-status-badge>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <bm-pagination
                [meta]="paginationMeta()"
                (pageChange)="currentPage.set($event)"
              ></bm-pagination>
            </div>
          }
        }

        @if (section() === 'work-orders') {
          @if (filteredWorkOrders().length === 0) {
            <bm-empty-state
              title="No work orders found"
              description="No maintenance work orders match your current filter criteria."
              actionLabel="+ Create Work Order"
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
                      <th scope="col" class="py-3.5 px-4">Number</th>
                      <th scope="col" class="py-3.5 px-4">Property</th>
                      <th scope="col" class="py-3.5 px-4">Title</th>
                      <th scope="col" class="py-3.5 px-4">Vendor</th>
                      <th scope="col" class="py-3.5 px-4">Priority</th>
                      <th scope="col" class="py-3.5 px-4">Status</th>
                      <th scope="col" class="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (row of paginatedWorkOrders(); track row.id) {
                      <tr class="hover:bg-slate-50/60 transition-colors">
                        <td class="py-3.5 px-4 font-semibold tabular-nums">
                          <a
                            [routerLink]="['/app/maintenance/work-orders', row.id]"
                            class="text-emerald-700 hover:underline"
                          >
                            {{ row.work_order_no }}
                          </a>
                        </td>
                        <td class="py-3.5 px-4 font-medium text-slate-800">
                          {{ row.property?.name || row.property?.property_code || '—' }}
                        </td>
                        <td class="py-3.5 px-4 font-medium text-slate-900">{{ row.title }}</td>
                        <td class="py-3.5 px-4 text-slate-700">{{ row.vendor?.name || '—' }}</td>
                        <td class="py-3.5 px-4">
                          <bm-status-badge [status]="row.priority"></bm-status-badge>
                        </td>
                        <td class="py-3.5 px-4">
                          <bm-status-badge [status]="row.status"></bm-status-badge>
                        </td>
                        <td class="py-3.5 px-4 text-right">
                          <select
                            class="bm-input !h-8 text-xs font-medium"
                            [value]="row.status"
                            [attr.aria-label]="'Change status for ' + row.work_order_no"
                            (change)="changeStatus(row, $event)"
                          >
                            <option value="open">Open</option>
                            <option value="assigned">Assigned</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <bm-pagination
                [meta]="paginationMeta()"
                (pageChange)="currentPage.set($event)"
              ></bm-pagination>
            </div>
          }
        }
      }

      <!-- Create Inventory Item Modal -->
      <bm-modal
        [isOpen]="showInventoryModal()"
        title="Create Inventory Item"
        subtitle="Add a new stock item to branch maintenance inventory."
        [busy]="saving()"
        [error]="modalError()"
        (closed)="closeInventoryModal()"
      >
        <form
          id="inventory-item-form"
          [formGroup]="inventoryForm"
          (ngSubmit)="saveInventory()"
          class="space-y-4"
        >
          <div>
            <label for="inv-sku" class="block text-xs font-semibold text-slate-800 mb-1.5">
              SKU <span class="text-rose-600">*</span>
            </label>
            <input
              id="inv-sku"
              class="bm-input w-full text-sm"
              placeholder="e.g. AC-FIL-01"
              formControlName="sku"
            />
          </div>
          <div>
            <label for="inv-name" class="block text-xs font-semibold text-slate-800 mb-1.5">
              Item Name <span class="text-rose-600">*</span>
            </label>
            <input
              id="inv-name"
              class="bm-input w-full text-sm"
              placeholder="e.g. AC Filter 18x24"
              formControlName="name"
            />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="inv-uom" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Unit of Measure <span class="text-rose-600">*</span>
              </label>
              <input
                id="inv-uom"
                class="bm-input w-full text-sm"
                placeholder="piece, box, meter"
                formControlName="unit_of_measure"
              />
            </div>
            <div>
              <label for="inv-qty" class="block text-xs font-semibold text-slate-800 mb-1.5">
                Opening Quantity <span class="text-rose-600">*</span>
              </label>
              <input
                id="inv-qty"
                class="bm-input w-full text-sm tabular-nums"
                type="number"
                min="0"
                placeholder="0"
                formControlName="opening_quantity"
              />
            </div>
          </div>
        </form>

        <div modal-footer class="flex items-center gap-3">
          <button
            type="button"
            class="bm-btn bm-btn-secondary text-xs"
            [disabled]="saving()"
            (click)="closeInventoryModal()"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="inventory-item-form"
            class="bm-btn bm-btn-primary text-xs"
            [disabled]="inventoryForm.invalid || saving()"
          >
            @if (saving()) {
              <bm-spinner size="sm" color="white" label="Saving..."></bm-spinner>
            } @else {
              Save Item
            }
          </button>
        </div>
      </bm-modal>
    </div>
  `,
})
export class MaintenanceComponent implements OnInit {
  private readonly api = inject(MaintenanceApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly branchContext = inject(BranchContextService);
  private readonly confirmService = inject(BmConfirmService);
  private readonly toast = inject(BmToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new Subject<void>();

  section = signal('work-orders');
  title = signal('Work Orders');
  searchQuery = signal('');
  selectedStatus = signal<string>('all');
  selectedPriority = signal<string>('all');
  currentPage = signal(1);
  pageSize = signal(10);
  loading = signal(true);
  showInventoryModal = signal(false);
  saving = signal(false);
  error = signal<string | null>(null);
  modalError = signal<string | null>(null);
  vendors = signal<Vendor[]>([]);
  inventory = signal<InventoryItem[]>([]);
  workOrders = signal<WorkOrder[]>([]);

  readonly filteredVendors = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const st = this.selectedStatus();
    return this.vendors().filter((v) => {
      if (st !== 'all' && (v.status || '').toLowerCase() !== st) return false;
      if (!q) return true;
      return (
        (v.name || '').toLowerCase().includes(q) ||
        (v.phone || '').toLowerCase().includes(q) ||
        (v.email || '').toLowerCase().includes(q)
      );
    });
  });

  readonly filteredInventory = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const st = this.selectedStatus();
    return this.inventory().filter((i) => {
      if (st !== 'all' && (i.status || '').toLowerCase() !== st) return false;
      if (!q) return true;
      return (i.sku || '').toLowerCase().includes(q) || (i.name || '').toLowerCase().includes(q);
    });
  });

  readonly filteredWorkOrders = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const st = this.selectedStatus();
    const pr = this.selectedPriority();
    return this.workOrders().filter((w) => {
      if (st !== 'all' && (w.status || '').toLowerCase() !== st) return false;
      if (pr !== 'all' && (w.priority || '').toLowerCase() !== pr) return false;
      if (!q) return true;
      return (
        (w.work_order_no || '').toLowerCase().includes(q) ||
        (w.title || '').toLowerCase().includes(q) ||
        (w.property?.name || '').toLowerCase().includes(q) ||
        (w.vendor?.name || '').toLowerCase().includes(q)
      );
    });
  });

  readonly currentFilteredRows = computed(() => {
    if (this.section() === 'vendors') return this.filteredVendors();
    if (this.section() === 'inventory') return this.filteredInventory();
    return this.filteredWorkOrders();
  });

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const total = this.currentFilteredRows().length;
    const page = this.currentPage();
    const size = this.pageSize();
    const lastPage = Math.max(1, Math.ceil(total / size));
    const from = total === 0 ? 0 : (page - 1) * size + 1;
    const to = Math.min(total, page * size);
    return { current_page: page, per_page: size, total, last_page: lastPage, from, to };
  });

  readonly paginatedVendors = computed(() => {
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredVendors().slice(start, start + size);
  });

  readonly paginatedInventory = computed(() => {
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredInventory().slice(start, start + size);
  });

  readonly paginatedWorkOrders = computed(() => {
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredWorkOrders().slice(start, start + size);
  });

  readonly hasActiveFilters = computed(
    () =>
      !!this.searchQuery() || this.selectedStatus() !== 'all' || this.selectedPriority() !== 'all',
  );

  inventoryForm = this.fb.nonNullable.group({
    sku: ['', Validators.required],
    name: ['', Validators.required],
    unit_of_measure: ['piece', Validators.required],
    opening_quantity: [0, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    const routeData$ = this.route.data.pipe(
      tap((data) => {
        this.section.set(data['section'] || 'work-orders');
        this.title.set(data['title'] || 'Work Orders');
        this.clearFilters();
      }),
    );

    merge(routeData$, this.branchContext.branchChanged$, this.reload$)
      .pipe(
        switchMap(() => {
          const sec = this.section();
          const hasData =
            (sec === 'vendors' && this.vendors().length > 0) ||
            (sec === 'inventory' && this.inventory().length > 0) ||
            (sec === 'work-orders' && this.workOrders().length > 0);
          if (!hasData) {
            this.loading.set(true);
          }
          this.error.set(null);

          if (sec === 'vendors') {
            return this.api.vendors().pipe(
              tap((r) => {
                this.vendors.set(r.data);
                this.loading.set(false);
              }),
              catchError((e) => {
                this.error.set(e.message || 'Failed to load vendors.');
                this.loading.set(false);
                return EMPTY;
              }),
            );
          }

          if (sec === 'inventory') {
            return this.api.inventory().pipe(
              tap((r) => {
                this.inventory.set(r.data);
                this.loading.set(false);
              }),
              catchError((e) => {
                this.error.set(e.message || 'Failed to load inventory.');
                this.loading.set(false);
                return EMPTY;
              }),
            );
          }

          return this.api.workOrders().pipe(
            tap((r) => {
              this.workOrders.set(r.data);
              this.loading.set(false);
            }),
            catchError((e) => {
              this.error.set(e.message || 'Failed to load work orders.');
              this.loading.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  load(): void {
    this.reload$.next();
  }

  navigateToCreate(): void {
    if (this.section() === 'vendors') {
      this.router.navigate(['/app/customers/vendors/new']);
    } else if (this.section() === 'work-orders') {
      this.router.navigate(['/app/maintenance/work-orders/new']);
    } else {
      this.openInventoryModal();
    }
  }

  openInventoryModal(): void {
    this.modalError.set(null);
    this.showInventoryModal.set(true);
  }

  closeInventoryModal(): void {
    if (this.saving()) return;
    this.showInventoryModal.set(false);
    this.modalError.set(null);
  }

  onSearchChange(q: string): void {
    this.searchQuery.set(q);
    this.currentPage.set(1);
  }

  onStatusChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedStatus.set(val);
    this.currentPage.set(1);
  }

  onPriorityChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedPriority.set(val);
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedStatus.set('all');
    this.selectedPriority.set('all');
    this.currentPage.set(1);
  }

  saveInventory(): void {
    if (this.inventoryForm.invalid) return;
    this.saving.set(true);
    this.modalError.set(null);
    this.api
      .createInventory(this.inventoryForm.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.showInventoryModal.set(false);
          this.inventoryForm.reset({
            sku: '',
            name: '',
            unit_of_measure: 'piece',
            opening_quantity: 0,
          });
          this.toast.success('Inventory item created');
          this.load();
        },
        error: (e) => {
          this.saving.set(false);
          this.modalError.set(e.error?.message || e.message || 'Failed to create inventory item.');
        },
      });
  }

  async changeStatus(row: WorkOrder, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const newStatus = select.value;
    if (newStatus === row.status) return;

    if (newStatus === 'completed' || newStatus === 'cancelled') {
      const confirmed = await this.confirmService.confirm({
        title:
          newStatus === 'completed'
            ? `Mark ${row.work_order_no} as Completed?`
            : `Cancel ${row.work_order_no}?`,
        message:
          newStatus === 'completed'
            ? 'Completing this work order finalizes operational progress.'
            : 'Cancelling this work order will mark it as cancelled.',
        confirmLabel: newStatus === 'completed' ? 'Mark Completed' : 'Cancel Work Order',
        isDanger: newStatus === 'cancelled',
      });

      if (!confirmed) {
        select.value = row.status;
        return;
      }
    }

    this.api
      .updateWorkOrderStatus(row.id, newStatus)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.toast.success('Work order status updated');
          this.load();
        },
        error: (e) => {
          select.value = row.status;
          this.toast.error('Status update failed', e.error?.message || e.message);
        },
      });
  }
}
