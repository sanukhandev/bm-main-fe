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
import { Subject, catchError, map, merge, of, switchMap } from 'rxjs';
import { AuditApiService, AuditLog } from '../../../core/api/audit-api.service';
import { BranchContextService } from '../../../core/branch-context/branch-context.service';
import { BmErrorStateComponent } from '../../../shared/components/bm-error-state/bm-error-state.component';
import { BmLoadingStateComponent } from '../../../shared/components/bm-loading-state/bm-loading-state.component';
import { BmPageHeaderComponent } from '../../../shared/components/bm-page-header/bm-page-header.component';
import { BmPaginationComponent } from '../../../shared/components/bm-pagination/bm-pagination.component';
import {
  BmRecordCardAccent,
  BmRecordCardComponent,
} from '../../../shared/components/bm-record-card/bm-record-card.component';
import { BmStatusBadgeComponent } from '../../../shared/components/bm-status-badge/bm-status-badge.component';
import { PaginationMeta } from '../../../core/api/api.models';
import { AuthService } from '../../../core/auth/auth.service';
import { formatUaeDateTime, uaeDateInput } from '../../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-audit-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    BmPageHeaderComponent,
    BmLoadingStateComponent,
    BmErrorStateComponent,
    BmPaginationComponent,
    BmRecordCardComponent,
    BmStatusBadgeComponent,
  ],
  template: `
    <div class="max-w-[1740px] mx-auto space-y-6 font-sans text-[#0F172A]">
      <bm-page-header
        [title]="auth.isSuperAdmin() ? 'Super Admin Activity Log' : 'Audit Trail'"
        [subtitle]="
          auth.isSuperAdmin()
            ? 'All-branch user activity, page usage, and operational history'
            : 'Append-only branch activity history, user actions, and system access telemetry'
        "
      >
        @if (logs().length > 0) {
          <button
            type="button"
            (click)="exportCsv()"
            class="bm-btn bm-btn-secondary text-xs"
          >
            Export CSV
          </button>
        }
      </bm-page-header>

      <!-- FILTER TOOLBAR FORM -->
      <form
        (ngSubmit)="load(1)"
        class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
      >
        <div>
          <label
            for="audit-date-from"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            From Date
          </label>
          <input
            id="audit-date-from"
            name="date_from"
            class="bm-input"
            type="date"
            [(ngModel)]="filters.date_from"
          />
        </div>
        <div>
          <label
            for="audit-date-to"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            To Date
          </label>
          <input
            id="audit-date-to"
            name="date_to"
            class="bm-input"
            type="date"
            [(ngModel)]="filters.date_to"
          />
        </div>
        <div>
          <label
            for="audit-search"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            Activity Search
          </label>
          <input
            id="audit-search"
            name="search"
            class="bm-input"
            [(ngModel)]="filters.search"
            placeholder="Search activity or actor..."
          />
        </div>
        <div>
          <label
            for="audit-action"
            class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
          >
            Action Name
          </label>
          <input
            id="audit-action"
            name="action"
            class="bm-input"
            [(ngModel)]="filters.action"
            placeholder="Action name..."
          />
        </div>
        <div class="flex gap-2">
          <button class="bm-btn bm-btn-primary text-xs flex-1 cursor-pointer" type="submit">
            Apply
          </button>
          <button
            class="bm-btn bm-btn-secondary text-xs cursor-pointer"
            type="button"
            (click)="reset()"
          >
            Reset
          </button>
        </div>
      </form>

      <!-- TOP SUMMARY STRIP -->
      <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div
          class="grid grid-cols-1 sm:grid-cols-3 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100"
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
              <span>Total Logged Events</span>
            </div>
            <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
              {{ paginationMeta()?.total || logs().length }} Records
            </div>
          </div>

          <div class="space-y-1 pt-4 sm:pt-0 sm:pl-6">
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
                  d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
              <span>Active Actors (This Page)</span>
            </div>
            <div class="text-2xl font-extrabold text-emerald-700 tabular-nums">
              {{ uniqueActorsCount() }} Users
            </div>
          </div>

          <div class="space-y-1 pt-4 sm:pt-0 sm:pl-6">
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
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
              <span>Entity Types (This Page)</span>
            </div>
            <div class="text-2xl font-extrabold text-blue-700 tabular-nums">
              {{ uniqueEntitiesCount() }} Entities
            </div>
          </div>
        </div>
      </div>

      @if (loading()) {
        <bm-loading-state type="table"></bm-loading-state>
      } @else if (error()) {
        <bm-error-state [message]="error()!" (retry)="load(currentPage())"></bm-error-state>
      } @else {
        <!-- RECORD CARDS -->
        <div class="space-y-3">
          @for (log of logs(); track log.id) {
            <bm-record-card [accent]="getAccent(log)">
              <div card-header class="flex flex-wrap items-center gap-2">
                <span
                  class="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 text-[11px] font-semibold tabular-nums"
                >
                  {{ formatDateTime(log.created_at) }}
                </span>
                <bm-status-badge [status]="log.action" />
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70 text-[11px] font-semibold font-mono"
                >
                  {{ log.entity_type || 'System' }}{{ log.entity_id ? ' #' + log.entity_id : '' }}
                </span>
                @if (auth.isSuperAdmin()) {
                  <span
                    class="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/70 text-[11px] font-semibold"
                  >
                    {{ log.branch?.name || 'All Branches' }}
                  </span>
                }
              </div>

              <div card-actions>
                @if (hasPayload(log)) {
                  <button
                    type="button"
                    (click)="toggleExpanded(log.id)"
                    [attr.aria-expanded]="isExpanded(log.id)"
                    class="min-h-9 px-3 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 transition inline-flex items-center gap-1.5 cursor-pointer select-none"
                  >
                    <span>{{ isExpanded(log.id) ? 'Hide Payload' : 'View Payload' }}</span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      class="h-3.5 w-3.5 transition-transform"
                      [class.rotate-180]="isExpanded(log.id)"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </button>
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Actor / User
                  </div>
                  <div class="font-semibold text-slate-900 truncate">
                    {{ log.actor?.name || 'System' }}
                  </div>
                  @if (log.actor?.email) {
                    <div class="text-[11px] text-slate-500 font-mono truncate">
                      {{ log.actor!.email }}
                    </div>
                  }
                </div>

                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Page / Endpoint
                  </div>
                  <div class="text-slate-700 font-medium break-all">
                    {{ log.page || '—' }}
                  </div>
                </div>

                <div class="space-y-0.5 min-w-0">
                  <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {{ auth.isSuperAdmin() ? 'Branch / Entity' : 'Entity' }}
                  </div>
                  <div class="text-slate-800 font-semibold truncate">
                    {{ log.entity_type || 'System' }}{{ log.entity_id ? ' #' + log.entity_id : '' }}
                  </div>
                  @if (auth.isSuperAdmin()) {
                    <div class="text-[11px] text-slate-500 truncate">
                      {{ log.branch?.name || '—' }}
                    </div>
                  }
                </div>
              </div>

              @if (isExpanded(log.id)) {
                <div card-footer class="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
                  <div class="space-y-1.5 min-w-0">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Before
                    </div>
                    <pre
                      class="whitespace-pre-wrap break-words max-h-56 overflow-auto rounded-xl bg-slate-50 p-3 text-[11px] font-mono text-slate-800 border border-slate-200"
                    >{{ prettyJson(log.before) }}</pre>
                  </div>
                  <div class="space-y-1.5 min-w-0">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      After
                    </div>
                    <pre
                      class="whitespace-pre-wrap break-words max-h-56 overflow-auto rounded-xl bg-slate-50 p-3 text-[11px] font-mono text-slate-800 border border-slate-200"
                    >{{ prettyJson(log.after) }}</pre>
                  </div>
                  <div class="space-y-1.5 min-w-0">
                    <div class="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Metadata
                    </div>
                    <pre
                      class="whitespace-pre-wrap break-words max-h-56 overflow-auto rounded-xl bg-slate-50 p-3 text-[11px] font-mono text-slate-800 border border-slate-200"
                    >{{ prettyJson(log.metadata) }}</pre>
                  </div>
                </div>
              }
            </bm-record-card>
          } @empty {
            <div
              class="rounded-2xl border border-slate-200/90 bg-white p-8 text-center text-xs text-slate-600 font-medium shadow-xs"
            >
              No audit activity found for the selected filters.
            </div>
          }
        </div>

        @if (paginationMeta()) {
          <div class="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
            @defer (on viewport) {
              <bm-pagination [meta]="paginationMeta()!" (pageChange)="load($event)"></bm-pagination>
            } @placeholder {
              <div aria-hidden="true"></div>
            }
          </div>
        }
      }
    </div>
  `,
})
export class AuditListComponent implements OnInit {
  readonly formatDateTime = formatUaeDateTime;
  private readonly api = inject(AuditApiService);
  private readonly branchContext = inject(BranchContextService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  private readonly loadTrigger$ = new Subject<number>();

  readonly logs = signal<AuditLog[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly currentPage = signal(1);
  readonly paginationMeta = signal<PaginationMeta | null>(null);
  readonly expandedIds = signal<Set<number>>(new Set());

  filters: { date_from: string; date_to: string; search: string; action: string } = {
    date_from: '',
    date_to: '',
    search: '',
    action: '',
  };

  readonly uniqueActorsCount = computed(() => {
    const actors = new Set<string>();
    for (const log of this.logs()) {
      if (log.actor?.name) actors.add(log.actor.name);
    }
    return actors.size;
  });

  readonly uniqueEntitiesCount = computed(() => {
    const entities = new Set<string>();
    for (const log of this.logs()) {
      if (log.entity_type) entities.add(log.entity_type);
    }
    return entities.size;
  });

  ngOnInit(): void {
    merge(
      this.loadTrigger$,
      this.branchContext.branchChanged$.pipe(map(() => 1)),
    )
      .pipe(
        switchMap((page) => {
          this.currentPage.set(page);
          this.loading.set(true);
          this.error.set(null);
          return this.api
            .getLogs({
              ...this.filters,
              ...(this.auth.isSuperAdmin() ? { all_branches: true } : {}),
              page,
              per_page: 20,
            })
            .pipe(
              catchError((err) => {
                this.logs.set([]);
                this.paginationMeta.set(null);
                this.error.set(
                  err?.error?.message || err?.message || 'Unable to load audit trail.',
                );
                this.loading.set(false);
                return of(null);
              }),
            );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        if (response) {
          this.logs.set(response.data);
          this.paginationMeta.set(response.meta);
          this.expandedIds.set(new Set());
          this.loading.set(false);
        }
      });

    this.load(1);
  }

  load(page = 1): void {
    this.loadTrigger$.next(page);
  }

  reset(): void {
    this.filters = { date_from: '', date_to: '', search: '', action: '' };
    this.load(1);
  }

  isExpanded(id: number): boolean {
    return this.expandedIds().has(id);
  }

  getAccent(log: AuditLog): BmRecordCardAccent {
    const action = (log.action || '').toLowerCase();
    if (action.includes('delete') || action.includes('void')) return 'rose';
    if (action.includes('approve') || action.includes('create')) return 'emerald';
    return 'slate';
  }

  hasPayload(log: AuditLog): boolean {
    return !!(log.before || log.after || log.metadata);
  }

  toggleExpanded(id: number): void {
    this.expandedIds.update((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  label(action: string): string {
    return action
      .split('.')
      .map((part) => part.replaceAll('_', ' '))
      .join(' ')
      .replace(/\b\w/g, (part) => part.toUpperCase());
  }

  prettyJson(value: Record<string, unknown> | null): string {
    return value ? JSON.stringify(value, null, 2) : '—';
  }

  exportCsv(): void {
    const includeBranch = this.auth.isSuperAdmin();
    const headers = includeBranch
      ? ['Date & Time', 'User', 'Branch', 'Page', 'Action', 'Entity']
      : ['Date & Time', 'User', 'Page', 'Action', 'Entity'];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escape).join(','),
      ...this.logs().map((log) => {
        const base = [
          this.formatDateTime(log.created_at),
          log.actor?.name || 'System',
          ...(includeBranch ? [log.branch?.name || ''] : []),
          log.page || '',
          this.label(log.activity || log.action),
          `${log.entity_type || 'System'}${log.entity_id ? ' #' + log.entity_id : ''}`,
        ];
        return base.map(escape).join(',');
      }),
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-trail-${uaeDateInput()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
