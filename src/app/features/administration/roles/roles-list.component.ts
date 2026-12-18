import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';
import { AdministrationApiService } from '../../../core/api/administration-api.service';
import { BmPageHeaderComponent } from '../../../shared/components/bm-page-header/bm-page-header.component';
import { BmLoadingStateComponent } from '../../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmErrorStateComponent } from '../../../shared/components/bm-error-state/bm-error-state.component';
import { BmEmptyStateComponent } from '../../../shared/components/bm-empty-state/bm-empty-state.component';
import { BmModalComponent } from '../../../shared/components/bm-modal/bm-modal.component';
import { BmSearchInputComponent } from '../../../shared/components/bm-search-input/bm-search-input.component';
import { BmToastService } from '../../../shared/components/bm-toast/bm-toast.service';
import { PermissionAdmin, RoleAdmin } from '../../../shared/models/admin.models';

interface PermissionGroup {
  module: string;
  items: PermissionAdmin[];
}

@Component({
  selector: 'bm-roles-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmEmptyStateComponent,
    BmModalComponent,
    BmSearchInputComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-6 font-sans text-[#0F172A]">
      <bm-page-header
        title="Roles & Access Control"
        subtitle="Create roles, assign module permissions, and manage access policies"
      >
        <button
          class="bm-btn bm-btn-secondary text-xs"
          type="button"
          (click)="openPermission()"
        >
          + New Permission
        </button>
        <button class="bm-btn bm-btn-primary text-xs" type="button" (click)="openRole()">
          + New Role
        </button>
      </bm-page-header>

      @if (isLoading()) {
        <bm-loading-state type="card"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load()"></bm-error-state>
      } @else {
        <!-- ROLES GRID -->
        @if (roles().length === 0) {
          <bm-empty-state
            title="No roles configured"
            description="Create a security role to assign permissions to users."
            actionLabel="Create Role"
            (action)="openRole()"
          ></bm-empty-state>
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            @for (role of roles(); track role.id) {
              <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between">
                <div>
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <h2 class="text-base font-bold text-slate-900">{{ role.label }}</h2>
                      <span class="font-mono text-[11px] text-slate-600">{{ role.name }}</span>
                    </div>
                    <button
                      class="bm-btn bm-btn-secondary text-xs"
                      type="button"
                      (click)="openRole(role)"
                    >
                      Edit
                    </button>
                  </div>
                  <p class="text-xs text-slate-600 leading-relaxed my-4">
                    {{ role.description || 'No description provided.' }}
                  </p>
                </div>
                <div class="flex flex-wrap gap-1.5 pt-3 border-t border-slate-100">
                  @for (permission of role.permissions; track permission) {
                    <span
                      class="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-mono text-[11px]"
                    >
                      {{ permission }}
                    </span>
                  } @empty {
                    <span class="text-xs text-slate-600">No permissions assigned</span>
                  }
                </div>
              </div>
            }
          </div>
        }

        <!-- PERMISSION CATALOG GROUPED BY MODULE -->
        @defer (on viewport) {
          <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 class="text-base font-bold text-slate-900">Permission Catalog</h2>
                <p class="text-xs text-slate-600 mt-0.5">
                  {{ permissions().length }} permissions grouped by module prefix
                </p>
              </div>
              <bm-search-input
                [value]="catalogSearch()"
                placeholder="Filter permissions by key or name..."
                ariaLabel="Filter permission catalog"
                (searchChange)="catalogSearch.set($event)"
              ></bm-search-input>
            </div>

            @if (filteredPermissionGroups().length === 0) {
              <bm-empty-state
                title="No permissions found"
                description="No permissions match your search query."
              ></bm-empty-state>
            } @else {
              <div class="space-y-6">
                @for (group of filteredPermissionGroups(); track group.module) {
                  <div class="space-y-2.5">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-2">
                      <span>{{ group.module }}</span>
                      <span class="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px]">
                        {{ group.items.length }}
                      </span>
                    </h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      @for (permission of group.items; track permission.id) {
                        <div
                          class="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3"
                        >
                          <div class="min-w-0">
                            <div class="font-mono text-xs font-semibold text-slate-800 truncate">
                              {{ permission.key }}
                            </div>
                            <div class="text-xs text-slate-600 truncate">{{ permission.name }}</div>
                          </div>
                          <button
                            class="bm-btn bm-btn-secondary text-xs shrink-0"
                            type="button"
                            (click)="openPermission(permission)"
                          >
                            Edit
                          </button>
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        } @placeholder {
          <div aria-hidden="true"></div>
        }
      }

      <!-- ROLE CREATE / EDIT MODAL -->
      @defer (when roleFormOpen()) {
        <bm-modal
          [isOpen]="roleFormOpen()"
          [title]="editingRole() ? 'Edit Role' : 'Create Role'"
          subtitle="Configure role metadata and assign module permissions."
          size="lg"
          [busy]="saving()"
          [error]="modalError()"
          (closed)="closeForms()"
        >
          <form id="role-form" class="space-y-4" (ngSubmit)="saveRole()">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="role-key" class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Role Key <span class="text-rose-600">*</span>
                </label>
                <input
                  id="role-key"
                  class="bm-input"
                  name="key"
                  [(ngModel)]="roleForm.key"
                  placeholder="e.g. branch_manager"
                  [disabled]="!!editingRole()"
                  required
                />
              </div>
              <div>
                <label for="role-name" class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Display Name <span class="text-rose-600">*</span>
                </label>
                <input
                  id="role-name"
                  class="bm-input"
                  name="name"
                  [(ngModel)]="roleForm.name"
                  placeholder="e.g. Branch Manager"
                  required
                />
              </div>
            </div>

            <div>
              <label for="role-desc" class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Description
              </label>
              <textarea
                id="role-desc"
                class="bm-input !h-auto p-3"
                rows="2"
                name="description"
                [(ngModel)]="roleForm.description"
                placeholder="Describe this role's operational scope..."
              ></textarea>
            </div>

            <div class="space-y-3 pt-2 border-t border-slate-100">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Permissions ({{ selectedPermissionKeys().size }} selected)
                </span>
                <input
                  type="search"
                  [ngModel]="modalPermissionSearch()"
                  (ngModelChange)="modalPermissionSearch.set($event)"
                  name="modalPermissionSearch"
                  aria-label="Filter permissions in role dialog"
                  placeholder="Filter permissions..."
                  class="bm-input !h-9 sm:w-56 text-xs"
                />
              </div>

              <div class="max-h-64 overflow-y-auto space-y-4 pr-1">
                @for (group of modalPermissionGroups(); track group.module) {
                  <div class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                      {{ group.module }}
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      @for (permission of group.items; track permission.id) {
                        <label class="flex gap-2 items-center text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            class="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                            [checked]="selectedPermissionKeys().has(permission.key)"
                            (change)="togglePermission(permission.key)"
                          />
                          <span class="truncate" [title]="permission.key">
                            {{ permission.name }}
                          </span>
                        </label>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>
          </form>

          <ng-container modal-footer>
            <button
              type="button"
              class="bm-btn bm-btn-secondary text-xs"
              [disabled]="saving()"
              (click)="closeForms()"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="role-form"
              class="bm-btn bm-btn-primary text-xs"
              [disabled]="saving()"
            >
              {{ saving() ? 'Saving…' : 'Save Role' }}
            </button>
          </ng-container>
        </bm-modal>
      }

      <!-- PERMISSION CREATE / EDIT MODAL -->
      @defer (when permissionFormOpen()) {
        <bm-modal
          [isOpen]="permissionFormOpen()"
          [title]="editingPermission() ? 'Edit Permission' : 'Create Permission'"
          subtitle="Define a module.action permission key and human-readable label."
          size="sm"
          [busy]="saving()"
          [error]="modalError()"
          (closed)="closeForms()"
        >
          <form id="permission-form" class="space-y-4" (ngSubmit)="savePermission()">
            <div>
              <label for="perm-key" class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Permission Key <span class="text-rose-600">*</span>
              </label>
              <input
                id="perm-key"
                class="bm-input font-mono"
                name="key"
                [(ngModel)]="permissionForm.key"
                placeholder="module.action"
                [disabled]="!!editingPermission()"
                required
              />
            </div>
            <div>
              <label for="perm-name" class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Display Name <span class="text-rose-600">*</span>
              </label>
              <input
                id="perm-name"
                class="bm-input"
                name="name"
                [(ngModel)]="permissionForm.name"
                placeholder="Display name"
                required
              />
            </div>
          </form>

          <ng-container modal-footer>
            <button
              type="button"
              class="bm-btn bm-btn-secondary text-xs"
              [disabled]="saving()"
              (click)="closeForms()"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="permission-form"
              class="bm-btn bm-btn-primary text-xs"
              [disabled]="saving()"
            >
              {{ saving() ? 'Saving…' : 'Save Permission' }}
            </button>
          </ng-container>
        </bm-modal>
      }
    </div>
  `,
})
export class RolesListComponent implements OnInit {
  private readonly api = inject(AdministrationApiService);
  private readonly toast = inject(BmToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly roles = signal<RoleAdmin[]>([]);
  readonly permissions = signal<PermissionAdmin[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);
  readonly modalError = signal<string | null>(null);
  readonly saving = signal(false);

  readonly roleFormOpen = signal(false);
  readonly permissionFormOpen = signal(false);
  readonly editingRole = signal<RoleAdmin | null>(null);
  readonly editingPermission = signal<PermissionAdmin | null>(null);

  readonly catalogSearch = signal('');
  readonly modalPermissionSearch = signal('');
  readonly selectedPermissionKeys = signal<Set<string>>(new Set());

  roleForm = { key: '', name: '', description: '' };
  permissionForm = { key: '', name: '' };

  readonly filteredPermissionGroups = computed(() =>
    this.groupPermissions(this.permissions(), this.catalogSearch()),
  );

  readonly modalPermissionGroups = computed(() =>
    this.groupPermissions(this.permissions(), this.modalPermissionSearch()),
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.error.set(null);
    forkJoin({
      roles: this.api.getRoles(),
      permissions: this.api.getPermissions(),
    })
      .pipe(
        catchError((err) => {
          this.error.set(err?.error?.message || err?.message || 'Unable to load roles and permissions.');
          this.isLoading.set(false);
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res) {
          this.roles.set(res.roles.data);
          this.permissions.set(res.permissions.data);
          this.isLoading.set(false);
        }
      });
  }

  openRole(role?: RoleAdmin): void {
    this.editingRole.set(role || null);
    this.roleForm = role
      ? { key: role.name, name: role.label, description: role.description || '' }
      : { key: '', name: '', description: '' };
    this.selectedPermissionKeys.set(new Set(role ? role.permissions : []));
    this.modalPermissionSearch.set('');
    this.modalError.set(null);
    this.roleFormOpen.set(true);
  }

  openPermission(permission?: PermissionAdmin): void {
    this.editingPermission.set(permission || null);
    this.permissionForm = permission
      ? { key: permission.key, name: permission.name }
      : { key: '', name: '' };
    this.modalError.set(null);
    this.permissionFormOpen.set(true);
  }

  closeForms(): void {
    if (this.saving()) return;
    this.roleFormOpen.set(false);
    this.permissionFormOpen.set(false);
    this.modalError.set(null);
  }

  togglePermission(key: string): void {
    this.selectedPermissionKeys.update((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  saveRole(): void {
    if (!this.roleForm.key.trim() || !this.roleForm.name.trim()) {
      this.modalError.set('Role key and display name are required.');
      return;
    }
    this.saving.set(true);
    this.modalError.set(null);
    const payload = {
      key: this.roleForm.key.trim(),
      name: this.roleForm.name.trim(),
      description: this.roleForm.description.trim(),
      permission_keys: Array.from(this.selectedPermissionKeys()),
    };
    const isEdit = !!this.editingRole();
    const request = isEdit
      ? this.api.updateRole(this.editingRole()!.id, payload)
      : this.api.createRole(payload);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.roleFormOpen.set(false);
        this.toast.success(isEdit ? 'Role updated' : 'Role created');
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.modalError.set(err?.error?.message || err?.message || 'Unable to save role.');
      },
    });
  }

  savePermission(): void {
    if (!this.permissionForm.key.trim() || !this.permissionForm.name.trim()) {
      this.modalError.set('Permission key and display name are required.');
      return;
    }
    this.saving.set(true);
    this.modalError.set(null);
    const isEdit = !!this.editingPermission();
    const request = isEdit
      ? this.api.updatePermission(this.editingPermission()!.id, {
          name: this.permissionForm.name.trim(),
        })
      : this.api.createPermission({
          key: this.permissionForm.key.trim(),
          name: this.permissionForm.name.trim(),
        });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.permissionFormOpen.set(false);
        this.toast.success(isEdit ? 'Permission updated' : 'Permission created');
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.modalError.set(err?.error?.message || err?.message || 'Unable to save permission.');
      },
    });
  }

  private groupPermissions(items: PermissionAdmin[], query: string): PermissionGroup[] {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? items.filter(
          (p) =>
            p.key.toLowerCase().includes(q) || p.name.toLowerCase().includes(q),
        )
      : items;

    const map = new Map<string, PermissionAdmin[]>();
    for (const perm of filtered) {
      const prefix = (perm.key.split('.')[0] || 'general').replaceAll('_', ' ');
      const list = map.get(prefix) || [];
      list.push(perm);
      map.set(prefix, list);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([module, groupItems]) => ({ module, items: groupItems }));
  }
}
