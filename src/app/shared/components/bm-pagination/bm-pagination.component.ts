import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaginationMeta } from '../../../core/api/api.models';

@Component({
  selector: 'bm-pagination',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (meta && meta.total > 0) {
      <div
        class="flex flex-col sm:flex-row items-center justify-between gap-4 py-3.5 px-6 bg-slate-50/80 border-t border-slate-200 text-xs text-slate-600 font-medium"
      >
        <div>
          Showing
          <span class="font-semibold text-slate-900 tabular-nums">{{ meta.from || 1 }}</span>
          to
          <span class="font-semibold text-slate-900 tabular-nums">{{ meta.to || meta.total }}</span>
          of
          <span class="font-semibold text-slate-900 tabular-nums">{{ meta.total }}</span>
          results
        </div>

        <div class="flex items-center gap-1.5">
          <!-- Previous Button -->
          <button
            type="button"
            (click)="onPageChange(meta.current_page - 1)"
            [disabled]="meta.current_page <= 1"
            title="Previous Page"
            aria-label="Previous Page"
            class="inline-flex items-center justify-center gap-1.5 min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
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
                d="M15 19l-7-7 7-7"
              />
            </svg>
            <span class="hidden md:inline">Previous</span>
          </button>

          <!-- Page Number Buttons -->
          <div class="flex items-center gap-1">
            @for (p of pageNumbers; track $index) {
              @if (p === '...') {
                <span
                  class="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 flex items-center justify-center text-slate-500 font-medium select-none"
                  aria-hidden="true"
                  >...</span
                >
              } @else {
                <button
                  type="button"
                  (click)="onPageChange(+p)"
                  [attr.aria-current]="meta.current_page === p ? 'page' : null"
                  [ngClass]="
                    meta.current_page === p
                      ? 'bg-[#0F172A] text-white font-semibold border border-[#0F172A]'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  "
                  class="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 rounded-lg text-xs transition flex items-center justify-center tabular-nums"
                >
                  {{ p }}
                </button>
              }
            }
          </div>

          <!-- Next Button -->
          <button
            type="button"
            (click)="onPageChange(meta.current_page + 1)"
            [disabled]="meta.current_page >= meta.last_page"
            title="Next Page"
            aria-label="Next Page"
            class="inline-flex items-center justify-center gap-1.5 min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span class="hidden md:inline">Next</span>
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
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>
    }
  `,
})
export class BmPaginationComponent {
  @Input() meta?: PaginationMeta;
  @Output() pageChange = new EventEmitter<number>();

  get pageNumbers(): (number | string)[] {
    if (!this.meta) return [];
    const current = this.meta.current_page;
    const last = this.meta.last_page;
    const delta = 1;
    const range: (number | string)[] = [];

    for (let i = 1; i <= last; i++) {
      if (i === 1 || i === last || (i >= current - delta && i <= current + delta)) {
        range.push(i);
      } else if (range[range.length - 1] !== '...') {
        range.push('...');
      }
    }
    return range;
  }

  onPageChange(page: number): void {
    if (this.meta && page >= 1 && page <= this.meta.last_page) {
      this.pageChange.emit(page);
    }
  }
}
