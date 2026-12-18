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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BmPageHeaderComponent } from '../../../shared/components/bm-page-header/bm-page-header.component';
import { BmStatusBadgeComponent } from '../../../shared/components/bm-status-badge/bm-status-badge.component';
import { BmLoadingStateComponent } from '../../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../../shared/components/bm-error-state/bm-error-state.component';
import { BmEmptyStateComponent } from '../../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmSearchInputComponent } from '../../../shared/components/bm-search-input/bm-search-input.component';
import { BmPaginationComponent } from '../../../shared/components/bm-pagination/bm-pagination.component';
import { BmRecordCardComponent } from '../../../shared/components/bm-record-card/bm-record-card.component';
import { BmModalComponent } from '../../../shared/components/bm-modal/bm-modal.component';
import { BmToastService } from '../../../shared/components/bm-toast/bm-toast.service';
import { AdministrationApiService } from '../../../core/api/administration-api.service';
import { Branch } from '../../../core/branch-context/branch.models';
import { BranchContextService } from '../../../core/branch-context/branch-context.service';
import { PaginationMeta } from '../../../core/api/api.models';
import { UAE_EMIRATES } from '../../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-branches-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    BmPageHeaderComponent,
    BmStatusBadgeComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmEmptyStateComponent,
    BmSearchInputComponent,
    BmPaginationComponent,
    BmRecordCardComponent,
    BmModalComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-6 font-sans text-[#0F172A]">
      <bm-page-header
        title="Branches Administration"
        subtitle="Super Admin multi-branch organization control & regional site management"
      >
        <button
          type="button"
          (click)="openCreate()"
          class="bm-btn bm-btn-primary text-xs font-semibold"
        >
          + Create Branch
        </button>
      </bm-page-header>

      <!-- TOP SUMMARY STRIP -->
      <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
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
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
              <span>Total Branches</span>
            </div>
            <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
              {{ branches().length }} Regional Sites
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
              <span>Active Operations</span>
            </div>
            <div class="text-2xl font-extrabold text-emerald-700 tabular-nums">
              {{ activeBranchesCount() }} Active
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
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
              </svg>
              <span>UAE Emirates</span>
            </div>
            <div class="text-2xl font-extrabold text-blue-700 tabular-nums">
              {{ uniqueEmiratesCount() }} Emirates
            </div>
          </div>

          <div class="space-y-1 md:pl-6">
            <div
              class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 uppercase tracking-wider"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4 text-emerald-700"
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
              <span>Currency &amp; Timezone</span>
            </div>
            <div class="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums truncate">
              {{ currencyTimezoneSummary() }}
            </div>
          </div>
        </div>
      </div>

      <!-- TOOLBAR FILTERS -->
      <div
        class="rounded-2xl border border-slate-200/90 bg-white p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs"
      >
        <div class="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <bm-search-input
            [value]="searchQuery()"
            placeholder="Search branch code, name, timezone, currency..."
            (searchChange)="onSearchChange($event)"
          ></bm-search-input>

          <select
            [value]="selectedStatus()"
            (change)="onStatusChange($event)"
            aria-label="Filter by branch status"
            class="bm-input !w-auto text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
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

      @if (isLoading()) {
        <bm-loading-state type="table"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="loadBranches()"></bm-error-state>
      } @else if (filteredBranches().length === 0) {
        <bm-empty-state
          title="No branches found"
          description="No branch records match your search criteria."
        ></bm-empty-state>
      } @else {
        <!-- RECORD CARDS -->
        <div class="space-y-3">
          @for (b of paginatedBranches(); track b.id) {
            <bm-record-card [accent]="b.status === 'active' ? 'emerald' : 'slate'">
              <div card-header class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-mono text-xs font-bold tabular-nums"
                  >
                    {{ b.code }}
                  </span>
                  <h3 class="text-sm font-bold text-slate-900 truncate">{{ b.name }}</h3>
                  <bm-status-badge [status]="b.status"></bm-status-badge>
                </div>
                @if (b.legal_name && b.legal_name !== b.name) {
                  <p class="text-xs text-slate-500 font-medium truncate">{{ b.legal_name }}</p>
                }
              </div>

              <div card-actions class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 transition cursor-pointer"
                  (click)="openView(b)"
                >
                  View
                </button>
                <button
                  type="button"
                  class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer"
                  (click)="openEdit(b)"
                >
                  Edit
                </button>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Emirate &amp; Location
                  </div>
                  <div class="font-semibold text-slate-900 truncate">
                    {{ b.state_or_emirate || '—' }}{{ b.city ? ' · ' + b.city : '' }}
                  </div>
                  @if (b.address_line_1) {
                    <div class="text-[11px] text-slate-500 truncate">{{ b.address_line_1 }}</div>
                  }
                </div>

                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Contact
                  </div>
                  <div class="font-semibold text-slate-900 truncate tabular-nums">
                    {{ b.phone || '—' }}
                  </div>
                  @if (b.email) {
                    <div class="text-[11px] text-slate-500 font-mono truncate">{{ b.email }}</div>
                  }
                </div>

                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Currency &amp; Timezone
                  </div>
                  <div class="font-bold text-slate-900 font-mono uppercase">
                    {{ b.currency_code || '—' }}
                  </div>
                  <div class="text-[11px] text-slate-500 font-mono truncate">
                    {{ b.timezone || '—' }}
                  </div>
                </div>

                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    License ID
                  </div>
                  <div class="font-semibold text-slate-900 font-mono truncate">
                    {{ b.license_id || '—' }}
                  </div>
                </div>
              </div>
            </bm-record-card>
          }
        </div>

        <div class="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
          @defer (on viewport) {
            <bm-pagination
              [meta]="paginationMeta()"
              (pageChange)="currentPage.set($event)"
            ></bm-pagination>
          } @placeholder {
            <div aria-hidden="true"></div>
          }
        </div>
      }

      <!-- CREATE / EDIT MODAL -->
      @defer (when formOpen()) {
        <bm-modal
          [isOpen]="formOpen()"
          [title]="editingBranch() ? 'Edit Branch Profile' : 'Create New Branch'"
          subtitle="Branch code is automatically generated based on the selected UAE emirate."
          size="lg"
          [busy]="saving()"
          [error]="formError()"
          (closed)="closeForm()"
        >
          <form id="branch-form" class="space-y-4" (ngSubmit)="saveBranch()">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  for="br-name"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Branch Name <span class="text-rose-600">*</span>
                </label>
                <input
                  id="br-name"
                  class="bm-input"
                  name="name"
                  [(ngModel)]="form.name"
                  placeholder="e.g. Fujairah Head Office"
                  required
                />
              </div>
              <div>
                <label
                  for="br-emirate"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Emirate <span class="text-rose-600">*</span>
                </label>
                <select
                  id="br-emirate"
                  class="bm-input"
                  name="state_or_emirate"
                  [(ngModel)]="form.state_or_emirate"
                  required
                >
                  <option value="">Select emirate</option>
                  @for (emirate of emirates; track emirate) {
                    <option [value]="emirate">{{ emirate }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  for="br-legal-name"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Agreement Tenant / Legal Name
                </label>
                <input
                  id="br-legal-name"
                  class="bm-input"
                  name="legal_name"
                  [(ngModel)]="form.legal_name"
                  placeholder="BAITHUL MADEENA REAL ESTATE"
                />
              </div>
              <div>
                <label
                  for="br-license-id"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Business License / ID
                </label>
                <input
                  id="br-license-id"
                  class="bm-input"
                  name="license_id"
                  [(ngModel)]="form.license_id"
                  placeholder="1014157"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  for="br-phone"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Phone Number
                </label>
                <input
                  id="br-phone"
                  class="bm-input"
                  name="phone"
                  [(ngModel)]="form.phone"
                  placeholder="+971 9 123 4567"
                />
              </div>
              <div>
                <label
                  for="br-email"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="br-email"
                  class="bm-input"
                  type="email"
                  name="email"
                  [(ngModel)]="form.email"
                  placeholder="branch@baithulmadeena.ae"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  for="br-timezone"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Timezone <span class="text-rose-600">*</span>
                </label>
                <input
                  id="br-timezone"
                  class="bm-input"
                  name="timezone"
                  [(ngModel)]="form.timezone"
                  required
                />
              </div>
              <div>
                <label
                  for="br-currency"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Currency Code <span class="text-rose-600">*</span>
                </label>
                <input
                  id="br-currency"
                  class="bm-input"
                  name="currency_code"
                  maxlength="3"
                  [(ngModel)]="form.currency_code"
                  required
                />
              </div>
            </div>

            <div>
              <label
                for="br-addr1"
                class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Street Address
              </label>
              <input
                id="br-addr1"
                class="bm-input"
                name="address_line_1"
                [(ngModel)]="form.address_line_1"
                placeholder="Official physical address"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  for="br-addr2"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Address Line 2
                </label>
                <input
                  id="br-addr2"
                  class="bm-input"
                  name="address_line_2"
                  [(ngModel)]="form.address_line_2"
                />
              </div>
              <div>
                <label
                  for="br-city"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  City
                </label>
                <input id="br-city" class="bm-input" name="city" [(ngModel)]="form.city" />
              </div>
            </div>

            @if (editingBranch()) {
              <div>
                <label
                  for="br-status"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Branch Status
                </label>
                <select id="br-status" class="bm-input" name="status" [(ngModel)]="form.status">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            }
          </form>

          <ng-container modal-footer>
            <button
              type="button"
              class="bm-btn bm-btn-secondary text-xs"
              [disabled]="saving()"
              (click)="closeForm()"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="branch-form"
              class="bm-btn bm-btn-primary text-xs"
              [disabled]="saving()"
            >
              {{ saving() ? 'Saving…' : 'Save Branch' }}
            </button>
          </ng-container>
        </bm-modal>
      }

      <!-- VIEW DETAILS MODAL -->
      @defer (when viewingBranch() !== null) {
        <bm-modal
          [isOpen]="viewingBranch() !== null"
          title="Branch Details"
          [subtitle]="viewingBranch() ? viewingBranch()!.name + ' · ' + viewingBranch()!.code : ''"
          size="lg"
          (closed)="closeView()"
        >
          @if (viewingBranch(); as branch) {
            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">Status</dt>
                <dd class="mt-1"><bm-status-badge [status]="branch.status"></bm-status-badge></dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">Emirate</dt>
                <dd class="mt-1 text-slate-900 font-medium">{{ branch.state_or_emirate || '—' }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">Currency</dt>
                <dd class="mt-1 text-slate-900 font-mono font-semibold">{{ branch.currency_code || '—' }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">Timezone</dt>
                <dd class="mt-1 text-slate-900 font-mono">{{ branch.timezone || '—' }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">
                  Agreement Tenant / Legal Name
                </dt>
                <dd class="mt-1 text-slate-900">{{ branch.legal_name || '—' }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">Business License / ID</dt>
                <dd class="mt-1 text-slate-900">{{ branch.license_id || '—' }}</dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-xs font-semibold uppercase text-slate-600">Address</dt>
                <dd class="mt-1 text-slate-900">{{ branchAddress(branch) }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">Contact Phone</dt>
                <dd class="mt-1 text-slate-900">{{ branch.phone || '—' }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase text-slate-600">Email</dt>
                <dd class="mt-1 text-slate-900">{{ branch.email || '—' }}</dd>
              </div>
            </dl>
          }

          <ng-container modal-footer>
            <button type="button" class="bm-btn bm-btn-secondary text-xs" (click)="closeView()">
              Close
            </button>
            @if (viewingBranch(); as branch) {
              <button type="button" class="bm-btn bm-btn-primary text-xs" (click)="openEdit(branch)">
                Edit Branch
              </button>
            }
          </ng-container>
        </bm-modal>
      }
    </div>
  `,
})
export class BranchesListComponent implements OnInit {
  private readonly api = inject(AdministrationApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly emirates = [...UAE_EMIRATES];

  readonly branches = signal<Branch[]>([]);
  readonly searchQuery = signal('');
  readonly selectedStatus = signal<string>('all');
  readonly currentPage = signal(1);
  readonly pageSize = signal(10);
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);
  readonly formOpen = signal(false);
  readonly editingBranch = signal<Branch | null>(null);
  readonly viewingBranch = signal<Branch | null>(null);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  form: Partial<Branch> = this.emptyForm();

  readonly activeBranchesCount = computed(
    () => this.branches().filter((b) => (b.status || 'active').toLowerCase() === 'active').length,
  );

  readonly uniqueEmiratesCount = computed(() => {
    const states = new Set<string>();
    for (const b of this.branches()) {
      if (b.state_or_emirate) states.add(b.state_or_emirate);
    }
    return states.size;
  });

  readonly currencyTimezoneSummary = computed(() => {
    const list = this.branches();
    if (!list.length) return '—';
    const currencies = Array.from(new Set(list.map((b) => b.currency_code).filter(Boolean)));
    const timezones = Array.from(new Set(list.map((b) => b.timezone).filter(Boolean)));
    const currText = currencies.length ? currencies.join('/') : 'AED';
    const tzText = timezones.length === 1 ? timezones[0] : `${timezones.length} zones`;
    return `${currText} · ${tzText}`;
  });

  readonly filteredBranches = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const st = this.selectedStatus();
    return this.branches().filter((b) => {
      if (st !== 'all' && (b.status || '').toLowerCase() !== st) return false;
      if (!q) return true;
      const code = (b.code || '').toLowerCase();
      const name = (b.name || '').toLowerCase();
      const tz = (b.timezone || '').toLowerCase();
      const curr = (b.currency_code || '').toLowerCase();
      return code.includes(q) || name.includes(q) || tz.includes(q) || curr.includes(q);
    });
  });

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const total = this.filteredBranches().length;
    const page = this.currentPage();
    const size = this.pageSize();
    const lastPage = Math.max(1, Math.ceil(total / size));
    const from = total === 0 ? 0 : (page - 1) * size + 1;
    const to = Math.min(total, page * size);
    return { current_page: page, per_page: size, total, last_page: lastPage, from, to };
  });

  readonly paginatedBranches = computed(() => {
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredBranches().slice(start, start + size);
  });

  readonly hasActiveFilters = computed(
    () => !!this.searchQuery() || this.selectedStatus() !== 'all',
  );

  ngOnInit(): void {
    this.loadBranches();
  }

  loadBranches(silent = false): void {
    if (!silent && this.branches().length === 0) {
      this.isLoading.set(true);
    }
    this.error.set(null);

    this.api
      .getBranches()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.branches.set(res.data);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err.message || 'Unable to load branch registry.');
          this.isLoading.set(false);
        },
      });
  }

  openCreate(): void {
    this.editingBranch.set(null);
    this.form = this.emptyForm();
    this.formError.set(null);
    this.formOpen.set(true);
  }

  openEdit(branch: Branch): void {
    this.viewingBranch.set(null);
    this.editingBranch.set(branch);
    this.form = { ...branch };
    this.formError.set(null);
    this.formOpen.set(true);
  }

  openView(branch: Branch): void {
    this.viewingBranch.set(branch);
  }

  closeView(): void {
    this.viewingBranch.set(null);
  }

  branchAddress(branch: Branch): string {
    return (
      [branch.address_line_1, branch.address_line_2, branch.city, branch.state_or_emirate]
        .filter(Boolean)
        .join(', ') || '—'
    );
  }

  closeForm(): void {
    if (!this.saving()) {
      this.formOpen.set(false);
      this.formError.set(null);
    }
  }

  saveBranch(): void {
    this.formError.set(null);
    if (!this.form.name?.trim()) {
      this.formError.set('Branch name is required.');
      return;
    }
    if (!this.form.state_or_emirate?.trim()) {
      this.formError.set('Please select an Emirate.');
      return;
    }
    if (!this.form.timezone?.trim() || !this.form.currency_code?.trim()) {
      this.formError.set('Timezone and 3-letter currency code are required.');
      return;
    }

    this.saving.set(true);
    const isEdit = !!this.editingBranch();
    const request = isEdit
      ? this.api.updateBranch(this.editingBranch()!.id, this.form)
      : this.api.createBranch(this.form);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.branchContext.updateBranch(res.data);
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success(isEdit ? 'Branch updated' : 'Branch created');
        this.loadBranches(true);
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(err.error?.message || err.message || 'Unable to save branch.');
      },
    });
  }

  private emptyForm(): Partial<Branch> {
    return {
      name: '',
      state_or_emirate: '',
      timezone: 'Asia/Dubai',
      currency_code: 'AED',
      status: 'active',
      phone: '',
      email: '',
      legal_name: '',
      license_id: '',
      address_line_1: '',
      address_line_2: '',
      city: '',
    };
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

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedStatus.set('all');
    this.currentPage.set(1);
  }
}
