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
import { BmConfirmService } from '../../../shared/components/bm-confirm-dialog/bm-confirm.service';
import { BmToastService } from '../../../shared/components/bm-toast/bm-toast.service';
import { AdministrationApiService } from '../../../core/api/administration-api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { UserAdmin, UserAdminPayload, RoleAdmin } from '../../../shared/models/admin.models';
import { PaginationMeta } from '../../../core/api/api.models';
import { Branch } from '../../../core/branch-context/branch.models';
import { formatUaeDate, formatUaeDateTime } from '../../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-users-list',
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
        title="Users Administration"
        subtitle="System user access, permission policy, and multi-branch role assignments"
      >
        <button
          type="button"
          (click)="openCreate()"
          class="bm-btn bm-btn-primary text-xs font-semibold"
        >
          + Create User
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
                  d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
              <span>Total System Users</span>
            </div>
            <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
              {{ users().length }} Accounts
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
              <span>Active Accounts</span>
            </div>
            <div class="text-2xl font-extrabold text-emerald-700 tabular-nums">
              {{ activeUsersCount() }} Active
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
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
              <span>Super Admins</span>
            </div>
            <div class="text-2xl font-extrabold text-blue-700 tabular-nums">
              {{ superAdminsCount() }} Global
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
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
              <span>Branch Managers</span>
            </div>
            <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
              {{ branchManagersCount() }} Managers
            </div>
          </div>
        </div>
      </div>

      <!-- TOOLBAR FILTERS -->
      <div
        class="rounded-2xl border border-slate-200/90 bg-white p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs"
      >
        <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto">
          <bm-search-input
            [value]="searchQuery()"
            placeholder="Search user name, email, role, branch..."
            (searchChange)="onSearchChange($event)"
          ></bm-search-input>

          <select
            [value]="selectedRole()"
            (change)="onRoleChange($event)"
            aria-label="Filter by role"
            class="bm-input !w-auto text-xs font-medium"
          >
            <option value="all">All Roles</option>
            @for (role of roleOptions(); track role.name) {
              <option [value]="role.name">{{ role.label }}</option>
            }
          </select>

          <select
            [value]="selectedStatus()"
            (change)="onStatusChange($event)"
            aria-label="Filter by status"
            class="bm-input !w-auto text-xs font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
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
        <bm-error-state [message]="error()!" (retry)="loadUsers()"></bm-error-state>
      } @else if (filteredUsers().length === 0) {
        <bm-empty-state
          title="No user records found"
          description="No user records match your search criteria."
        ></bm-empty-state>
      } @else {
        <!-- RECORD CARDS -->
        <div class="space-y-3">
          @for (u of paginatedUsers(); track u.id) {
            <bm-record-card [accent]="u.status === 'active' ? 'emerald' : 'rose'">
              <div card-header class="flex items-center gap-3 min-w-0">
                <div
                  class="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border"
                  [class.bg-emerald-50]="u.status === 'active'"
                  [class.text-emerald-800]="u.status === 'active'"
                  [class.border-emerald-200]="u.status === 'active'"
                  [class.bg-rose-50]="u.status !== 'active'"
                  [class.text-rose-700]="u.status !== 'active'"
                  [class.border-rose-200]="u.status !== 'active'"
                  aria-hidden="true"
                >
                  {{ getInitials(u.name) }}
                </div>
                <div class="min-w-0 flex-1 space-y-0.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-sm font-bold text-slate-900 truncate">{{ u.name }}</h3>
                    @if (isSelf(u)) {
                      <span
                        class="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 rounded"
                      >
                        You
                      </span>
                    }
                    <bm-status-badge [status]="u.status || 'active'"></bm-status-badge>
                  </div>
                  <div class="text-xs text-slate-500 font-mono truncate">{{ u.email }}</div>
                </div>
              </div>

              <div card-actions class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer"
                  (click)="openEdit(u)"
                >
                  Edit
                </button>
                @if (u.status === 'active') {
                  <button
                    type="button"
                    [disabled]="isSelf(u) || statusBusyId() === u.id"
                    [title]="isSelf(u) ? 'You cannot suspend your own account' : 'Suspend user'"
                    class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    (click)="changeStatus(u, 'suspended')"
                  >
                    Suspend
                  </button>
                } @else {
                  <button
                    type="button"
                    [disabled]="statusBusyId() === u.id"
                    class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    (click)="changeStatus(u, 'active')"
                  >
                    Activate
                  </button>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div class="space-y-1 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Assigned Roles
                  </div>
                  <div class="flex items-center gap-1.5 flex-wrap">
                    @for (r of u.roles; track r) {
                      <bm-status-badge [status]="r"></bm-status-badge>
                    } @empty {
                      <span class="text-slate-500">—</span>
                    }
                  </div>
                </div>

                <div class="space-y-1 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Operating Branches
                  </div>
                  @if (u.branches && u.branches.length > 0) {
                    <div class="flex items-center gap-1.5 flex-wrap">
                      @for (b of u.branches; track b.id) {
                        <span
                          [title]="b.name"
                          class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 font-mono text-[11px] font-semibold"
                        >
                          {{ b.code }}
                        </span>
                      }
                    </div>
                  } @else {
                    <div class="font-medium text-slate-600">{{ getBranchesSummary(u) }}</div>
                  }
                </div>

                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Account Info
                  </div>
                  <div class="text-slate-800 font-medium tabular-nums truncate">
                    Last login:
                    <span class="font-semibold">{{
                      u.last_login_at ? formatDateTime(u.last_login_at) : 'Never'
                    }}</span>
                  </div>
                  @if (u.created_at) {
                    <div class="text-[11px] text-slate-500 tabular-nums truncate">
                      Created: {{ formatDate(u.created_at) }}
                    </div>
                  }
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

      <!-- CREATE / EDIT USER MODAL -->
      @defer (when formOpen()) {
        <bm-modal
          [isOpen]="formOpen()"
          [title]="editingUser() ? 'Edit User Credentials & Roles' : 'Create New User'"
          subtitle="Assign access strictly to authorized active branches."
          size="lg"
          [busy]="saving()"
          [error]="formError()"
          (closed)="closeForm()"
        >
          <form id="user-form" class="space-y-4" (ngSubmit)="saveUser()">
            <div class="space-y-3">
              <div>
                <label
                  for="usr-name"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Full Name <span class="text-rose-600">*</span>
                </label>
                <input
                  id="usr-name"
                  class="bm-input"
                  name="name"
                  [(ngModel)]="form.name"
                  placeholder="Full legal name"
                  required
                />
              </div>
              <div>
                <label
                  for="usr-email"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Email Address <span class="text-rose-600">*</span>
                </label>
                <input
                  id="usr-email"
                  class="bm-input"
                  type="email"
                  name="email"
                  [(ngModel)]="form.email"
                  placeholder="user@baithulmadeena.ae"
                  required
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label
                    for="usr-password"
                    class="block text-xs font-bold text-slate-700 uppercase tracking-wider"
                  >
                    {{ editingUser() ? 'New Password (optional)' : 'Password' }}
                    @if (!editingUser()) {
                      <span class="text-rose-600">*</span>
                    }
                  </label>
                  <button
                    type="button"
                    (click)="showPassword.set(!showPassword())"
                    class="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    {{ showPassword() ? 'Hide' : 'Show' }}
                  </button>
                </div>
                <input
                  id="usr-password"
                  class="bm-input"
                  [type]="showPassword() ? 'text' : 'password'"
                  name="password"
                  [(ngModel)]="form.password"
                  [required]="!editingUser()"
                  minlength="8"
                />
                <p class="mt-1 text-[11px] text-slate-600">Minimum 8 characters.</p>
              </div>
              <div>
                <label
                  for="usr-password-confirm"
                  class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="usr-password-confirm"
                  class="bm-input"
                  [type]="showPassword() ? 'text' : 'password'"
                  name="password_confirmation"
                  [(ngModel)]="form.password_confirmation"
                  [required]="!!form.password"
                />
              </div>
            </div>

            <fieldset class="pt-2 border-t border-slate-100">
              <legend class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Permitted Branch Contexts <span class="text-rose-600">*</span>
              </legend>
              <div
                class="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80"
              >
                @for (branch of branchOptions(); track branch.id) {
                  <label
                    class="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      class="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      [checked]="form.branch_ids.includes(branch.id)"
                      (change)="toggleBranch(branch.id)"
                    />
                    <span>{{ branch.code }} — {{ branch.name }}</span>
                  </label>
                }
              </div>
            </fieldset>

            <fieldset class="pt-2 border-t border-slate-100">
              <legend class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Assigned Security Roles <span class="text-rose-600">*</span>
              </legend>
              <div
                class="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80"
              >
                @for (role of roleOptions(); track role.name) {
                  <label
                    class="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      class="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      [checked]="form.roles.includes(role.name)"
                      (change)="toggleRole(role.name)"
                    />
                    <span>{{ role.label }}</span>
                  </label>
                }
              </div>
            </fieldset>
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
              form="user-form"
              class="bm-btn bm-btn-primary text-xs"
              [disabled]="saving()"
            >
              {{ saving() ? 'Saving…' : 'Save User' }}
            </button>
          </ng-container>
        </bm-modal>
      }
    </div>
  `,
})
export class UsersListComponent implements OnInit {
  readonly formatDate = formatUaeDate;
  readonly formatDateTime = formatUaeDateTime;
  private readonly api = inject(AdministrationApiService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(BmConfirmService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly users = signal<UserAdmin[]>([]);
  readonly searchQuery = signal('');
  readonly selectedRole = signal<string>('all');
  readonly selectedStatus = signal<string>('all');
  readonly currentPage = signal(1);
  readonly pageSize = signal(10);
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);
  readonly branchOptions = signal<Branch[]>([]);
  readonly roleOptions = signal<RoleAdmin[]>([]);
  readonly formOpen = signal(false);
  readonly editingUser = signal<UserAdmin | null>(null);
  readonly saving = signal(false);
  readonly statusBusyId = signal<number | null>(null);
  readonly formError = signal<string | null>(null);
  readonly showPassword = signal(false);

  form: UserAdminPayload = {
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    branch_ids: [],
    roles: [],
  };

  readonly activeUsersCount = computed(
    () => this.users().filter((u) => (u.status || 'active').toLowerCase() === 'active').length,
  );

  readonly superAdminsCount = computed(
    () => this.users().filter((u) => (u.roles || []).includes('super_admin')).length,
  );

  readonly branchManagersCount = computed(
    () => this.users().filter((u) => (u.roles || []).includes('branch_manager')).length,
  );

  readonly filteredUsers = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const role = this.selectedRole();
    const st = this.selectedStatus();

    return this.users().filter((u) => {
      if (st !== 'all' && (u.status || '').toLowerCase() !== st) return false;
      if (role !== 'all' && !(u.roles || []).includes(role)) return false;

      if (!q) return true;
      const name = (u.name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const rolesStr = (u.roles || []).join(' ').toLowerCase();
      const branches = this.getBranchesSummary(u).toLowerCase();
      const status = (u.status || '').toLowerCase();
      return (
        name.includes(q) ||
        email.includes(q) ||
        rolesStr.includes(q) ||
        branches.includes(q) ||
        status.includes(q)
      );
    });
  });

  readonly paginationMeta = computed<PaginationMeta>(() => {
    const total = this.filteredUsers().length;
    const page = this.currentPage();
    const size = this.pageSize();
    const lastPage = Math.max(1, Math.ceil(total / size));
    const from = total === 0 ? 0 : (page - 1) * size + 1;
    const to = Math.min(total, page * size);
    return { current_page: page, per_page: size, total, last_page: lastPage, from, to };
  });

  readonly paginatedUsers = computed(() => {
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredUsers().slice(start, start + size);
  });

  readonly hasActiveFilters = computed(
    () => !!this.searchQuery() || this.selectedRole() !== 'all' || this.selectedStatus() !== 'all',
  );

  ngOnInit(): void {
    this.loadUsers();
    this.api
      .getBranches()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (res) => this.branchOptions.set(res.data) });
    this.api
      .getRoles()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (res) => this.roleOptions.set(res.data) });
  }

  loadUsers(silent = false): void {
    if (!silent && this.users().length === 0) {
      this.isLoading.set(true);
    }
    this.error.set(null);

    this.api
      .getUsers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.users.set(res.data);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err.message || 'Unable to fetch user list.');
          this.isLoading.set(false);
        },
      });
  }

  isSelf(u: UserAdmin): boolean {
    return u.id === this.auth.currentUser()?.id;
  }

  getInitials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  onSearchChange(q: string): void {
    this.searchQuery.set(q);
    this.currentPage.set(1);
  }

  onRoleChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedRole.set(val);
    this.currentPage.set(1);
  }

  onStatusChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedStatus.set(val);
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedRole.set('all');
    this.selectedStatus.set('all');
    this.currentPage.set(1);
  }

  getBranchesSummary(u: UserAdmin): string {
    if (!u.branches || u.branches.length === 0) {
      return (u.roles || []).includes('super_admin') ? 'All Branches' : 'No branch assigned';
    }
    return u.branches.map((b) => b.code).join(', ');
  }

  openCreate(): void {
    this.editingUser.set(null);
    this.form = {
      name: '',
      email: '',
      password: '',
      password_confirmation: '',
      branch_ids: [],
      roles: [],
    };
    this.showPassword.set(false);
    this.formError.set(null);
    this.formOpen.set(true);
  }

  openEdit(user: UserAdmin): void {
    this.editingUser.set(user);
    this.form = {
      name: user.name,
      email: user.email,
      password: '',
      password_confirmation: '',
      branch_ids: user.branches.map((b) => b.id),
      roles: [...user.roles],
    };
    this.showPassword.set(false);
    this.formError.set(null);
    this.formOpen.set(true);
  }

  closeForm(): void {
    if (!this.saving()) {
      this.formOpen.set(false);
      this.formError.set(null);
    }
  }

  toggleBranch(id: number): void {
    this.form.branch_ids = this.form.branch_ids.includes(id)
      ? this.form.branch_ids.filter((value) => value !== id)
      : [...this.form.branch_ids, id];
  }

  toggleRole(role: string): void {
    this.form.roles = this.form.roles.includes(role)
      ? this.form.roles.filter((value) => value !== role)
      : [...this.form.roles, role];
  }

  saveUser(): void {
    this.formError.set(null);
    if (!this.form.name.trim() || !this.form.email.trim()) {
      this.formError.set('Full name and email address are required.');
      return;
    }
    if (!this.editingUser() && (!this.form.password || this.form.password.length < 8)) {
      this.formError.set('Password must be at least 8 characters.');
      return;
    }
    if (this.form.password && this.form.password.length < 8) {
      this.formError.set('Password must be at least 8 characters.');
      return;
    }
    if (this.form.password !== this.form.password_confirmation) {
      this.formError.set('Passwords do not match.');
      return;
    }
    if (!this.form.branch_ids.length || !this.form.roles.length) {
      this.formError.set('Select at least one branch and one role.');
      return;
    }

    this.saving.set(true);
    const isEdit = !!this.editingUser();
    const request = isEdit
      ? this.api.updateUser(this.editingUser()!.id, this.form)
      : this.api.createUser(this.form);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.formOpen.set(false);
        this.saving.set(false);
        this.toast.success(isEdit ? 'User account updated' : 'User account created');
        this.loadUsers(true);
      },
      error: (err) => {
        this.formError.set(err.error?.message || err.message || 'Unable to save user.');
        this.saving.set(false);
      },
    });
  }

  async changeStatus(user: UserAdmin, status: 'active' | 'suspended'): Promise<void> {
    if (status === 'suspended' && this.isSelf(user)) return;
    if (this.statusBusyId() !== null) return;

    const isSuspend = status === 'suspended';
    const accepted = await this.confirm.confirm({
      title: isSuspend ? 'Suspend User Account' : 'Activate User Account',
      message: isSuspend
        ? `Are you sure you want to suspend ${user.name}? They will lose access immediately.`
        : `Reactivate ${user.name}'s account and restore branch access?`,
      confirmLabel: isSuspend ? 'Suspend User' : 'Activate User',
      isDanger: isSuspend,
    });
    if (!accepted) return;

    this.statusBusyId.set(user.id);
    this.api
      .updateUserStatus(user.id, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.statusBusyId.set(null);
          this.toast.success(isSuspend ? 'User account suspended' : 'User account activated');
          this.loadUsers(true);
        },
        error: (err) => {
          this.statusBusyId.set(null);
          this.toast.error(
            'Status update failed',
            err.error?.message || err.message || 'Unable to update user status.',
          );
        },
      });
  }
}
