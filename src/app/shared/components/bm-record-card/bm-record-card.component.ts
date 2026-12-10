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
  host: {
    class: 'block',
  },
  styles: [
    `
      :host {
        display: block;
      }

      .bm-record-card-surface {
        animation: bmRecordCardReveal 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
        will-change: transform, box-shadow;
      }

      @keyframes bmRecordCardReveal {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .bm-record-card-surface {
          animation: none;
          transition: none;
          transform: none !important;
        }
      }
    `,
  ],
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
      'bm-record-card-surface rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 ease-out focus-within:border-emerald-400/80 focus-within:ring-2 focus-within:ring-emerald-500/15';
    const padding = this.compact() ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5';
    const hover = this.interactive()
      ? 'hover:-translate-y-0.5 hover:border-emerald-300/90 hover:shadow-[0_10px_24px_-6px_rgba(15,23,42,0.08),0_4px_10px_-4px_rgba(4,120,87,0.08)] active:translate-y-0'
      : '';
    const accent = ACCENT_CLASSES[this.accent()] ?? '';
    return [base, padding, hover, accent].filter(Boolean).join(' ');
  });
}
