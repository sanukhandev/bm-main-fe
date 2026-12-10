import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmMoneyComponent } from '../bm-money/bm-money.component';

export interface SummaryItem {
  label: string;
  value: string | number;
  subtext?: string;
  variant?: 'normal' | 'pine' | 'sand' | 'danger';
  isMoney?: boolean;
}

@Component({
  selector: 'bm-summary-strip',
  standalone: true,
  imports: [CommonModule, BmMoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="bm-paper-card p-4 flex flex-wrap items-center divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
    >
      @for (item of items; track item.label) {
        <div class="py-2 sm:py-0 px-4 first:pl-0 last:pr-0 flex-1 min-w-[140px]">
          <div class="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
            {{ item.label }}
          </div>
          <div class="text-xl font-bold tabular-nums mt-0.5" [ngClass]="valueClass(item.variant)">
            @if (item.isMoney) {
              <bm-money [amount]="item.value" />
            } @else {
              {{ item.value }}
            }
          </div>
          @if (item.subtext) {
            <div class="text-[11px] text-slate-600 font-medium mt-0.5">{{ item.subtext }}</div>
          }
        </div>
      }
    </div>
  `,
})
export class BmSummaryStripComponent {
  @Input({ required: true }) items: SummaryItem[] = [];

  valueClass(variant?: 'normal' | 'pine' | 'sand' | 'danger'): string {
    switch (variant) {
      case 'pine':
        return 'text-emerald-700';
      case 'sand':
        return 'text-amber-700';
      case 'danger':
        return 'text-rose-700';
      default:
        return 'text-slate-900';
    }
  }
}
