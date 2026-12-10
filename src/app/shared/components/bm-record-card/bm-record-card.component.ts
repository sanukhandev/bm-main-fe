import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BmRecordCardAccent = 'none' | 'emerald' | 'amber' | 'rose' | 'blue' | 'slate';

const ACCENT_CLASSES: Record<BmRecordCardAccent, string> = {
  none: '',
  emerald: 'border-l-4 border-l-emerald-600',
  amber: 'border-l-4 border-l-amber-500',
  rose: 'border-l-4 border-l-rose-500',
  blue: 'border-l-4 border-l-blue-600',
  slate: 'border-l-4 border-l-slate-400',
};

@Component({
  selector: 'bm-record-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article [class]="articleClasses()">
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div class="min-w-0 flex-1"><ng-content select="[card-header]"></ng-content></div>
        <div class="flex flex-wrap items-center gap-2 shrink-0 sm:justify-end"><ng-content select="[card-actions]"></ng-content></div>
      </div>
      <div class="mt-3.5 pt-3.5 border-t border-slate-100 empty:hidden"><ng-content></ng-content></div>
      <div class="mt-3 pt-3 border-t border-slate-100 empty:hidden"><ng-content select="[card-footer]"></ng-content></div>
    </article>
  `,
})
export class BmRecordCardComponent {
  readonly accent = input<BmRecordCardAccent>('none');
  readonly interactive = input<boolean>(true);
  readonly compact = input<boolean>(false);

  protected readonly articleClasses = computed(() => {
    const base =
      'rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-150';
    const padding = this.compact() ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5';
    const hover = this.interactive() ? 'hover:border-emerald-300/80 hover:shadow-md' : '';
    const accent = ACCENT_CLASSES[this.accent()] ?? '';
    return [base, padding, hover, accent].filter(Boolean).join(' ');
  });
}
