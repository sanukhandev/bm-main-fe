import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmSpinnerComponent } from '../bm-spinner/bm-spinner.component';

@Component({
  selector: 'bm-loading-state',
  standalone: true,
  imports: [CommonModule, BmSpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="containerClass" role="status" aria-busy="true">
      @if (type === 'table') {
        <!-- Table Skeleton Loader -->
        <div class="space-y-4">
          <div class="flex items-center justify-between gap-4 pb-2 border-b border-slate-200">
            <div class="h-6 animate-skeleton rounded-lg w-1/4"></div>
            <div class="flex items-center gap-2">
              <div class="h-9 animate-skeleton rounded-lg w-32"></div>
              <div class="h-9 animate-skeleton rounded-lg w-24"></div>
            </div>
          </div>

          <div class="overflow-hidden border border-slate-200 rounded-2xl bg-white shadow-xs">
            <div
              class="h-10 bg-slate-50 flex items-center justify-between px-4 border-b border-slate-100"
            >
              <div class="h-3 animate-skeleton rounded w-1/6"></div>
              <div class="h-3 animate-skeleton rounded w-1/4"></div>
              <div class="h-3 animate-skeleton rounded w-1/5"></div>
              <div class="h-3 animate-skeleton rounded w-1/6"></div>
            </div>
            <div class="divide-y divide-slate-100">
              @for (i of rowsArray(); track i) {
                <div class="h-14 flex items-center justify-between px-4">
                  <div class="flex items-center gap-3 w-1/4">
                    <div class="w-7 h-7 rounded-lg animate-skeleton shrink-0"></div>
                    <div class="h-3.5 animate-skeleton rounded w-3/4"></div>
                  </div>
                  <div class="h-3.5 animate-skeleton rounded w-1/4"></div>
                  <div
                    class="h-5 animate-skeleton border border-slate-200/60 rounded-full w-20"
                  ></div>
                  <div class="h-3.5 animate-skeleton rounded w-1/6"></div>
                </div>
              }
            </div>
          </div>

          <div class="flex items-center justify-between pt-2">
            <div class="h-3.5 animate-skeleton rounded w-48"></div>
            <div class="h-8 animate-skeleton rounded-lg w-36"></div>
          </div>
        </div>
      } @else if (type === 'kpi') {
        <!-- KPI Metrics Skeleton -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          @for (i of kpiItems; track i) {
            <div
              class="p-5 bg-white border border-slate-200 rounded-2xl flex flex-col justify-between h-32 relative overflow-hidden shadow-xs"
            >
              <div class="flex items-center justify-between">
                <div class="h-3.5 animate-skeleton rounded w-1/2"></div>
                <div class="w-8 h-8 rounded-lg animate-skeleton"></div>
              </div>
              <div class="space-y-2">
                <div class="h-7 animate-skeleton rounded-lg w-3/4"></div>
                <div class="h-3 animate-skeleton rounded w-2/3"></div>
              </div>
            </div>
          }
        </div>
      } @else if (type === 'form') {
        <!-- Form Fields Skeleton Loader -->
        <div class="space-y-6">
          <div class="p-6 bg-white border border-slate-200 rounded-2xl space-y-5 shadow-xs">
            <div class="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div class="w-9 h-9 rounded-lg animate-skeleton"></div>
              <div class="space-y-1.5 flex-1">
                <div class="h-4 animate-skeleton rounded w-1/4"></div>
                <div class="h-3 animate-skeleton rounded w-1/3"></div>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              @for (i of kpiItems; track i) {
                <div class="space-y-2">
                  <div class="h-3 animate-skeleton rounded w-1/3"></div>
                  <div class="h-10 animate-skeleton rounded-lg border border-slate-200 w-full"></div>
                </div>
              }
            </div>
          </div>
        </div>
      } @else if (type === 'detail') {
        <!-- Detail Document Skeleton Loader -->
        <div class="space-y-6">
          <div class="p-6 bg-white border border-slate-200 rounded-2xl space-y-6 shadow-xs">
            <div
              class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5"
            >
              <div class="space-y-2">
                <div class="h-6 animate-skeleton rounded-lg w-64"></div>
                <div class="h-3.5 animate-skeleton rounded w-48"></div>
              </div>
              <div class="flex items-center gap-2">
                <div class="h-9 animate-skeleton rounded-lg w-28"></div>
                <div class="h-9 animate-skeleton rounded-lg w-28"></div>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              @for (i of detailItems; track i) {
                <div class="p-4 bg-slate-50/80 rounded-xl space-y-2 border border-slate-200">
                  <div class="h-3 animate-skeleton rounded w-1/3"></div>
                  <div class="h-5 animate-skeleton rounded w-2/3"></div>
                </div>
              }
            </div>

            <div class="h-48 animate-skeleton rounded-xl border border-slate-200"></div>
          </div>
        </div>
      } @else if (type === 'spinner') {
        <!-- Inline / Centered Animated Spinner -->
        <div class="py-12 flex flex-col items-center justify-center text-center">
          <bm-spinner size="xl" color="emerald" [label]="message || 'Loading data...'"></bm-spinner>
        </div>
      } @else {
        <!-- General Card Skeleton Loader -->
        <div class="p-6 bg-white border border-slate-200 rounded-2xl space-y-4 shadow-xs">
          <div class="h-5 animate-skeleton rounded w-1/3"></div>
          <div class="h-24 animate-skeleton rounded-lg border border-slate-200 w-full"></div>
        </div>
      }
    </div>
  `,
})
export class BmLoadingStateComponent {
  readonly kpiItems = [1, 2, 3, 4] as const;
  readonly detailItems = [1, 2, 3] as const;

  private readonly rowsCount = signal(5);
  readonly rowsArray = computed(() =>
    Array.from({ length: this.rowsCount() }, (_, i) => i + 1),
  );

  @Input() type: 'table' | 'kpi' | 'card' | 'form' | 'detail' | 'spinner' = 'table';
  @Input() set rows(value: number) {
    this.rowsCount.set(Math.max(0, Number(value) || 0));
  }
  get rows(): number {
    return this.rowsCount();
  }
  @Input() message?: string;
  @Input() fullHeight = false;

  get containerClass(): string {
    return `w-full ${this.fullHeight ? 'min-h-[300px] flex items-center justify-center' : 'my-3'}`;
  }
}
