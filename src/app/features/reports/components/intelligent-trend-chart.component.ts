import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmMoneyComponent } from '../../../shared/components/bm-money/bm-money.component';

export interface IncomeVsCostRow {
  period: string;
  income: string;
  cost: string;
}

@Component({
  selector: 'bm-intelligent-trend-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, BmMoneyComponent],
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-sm bg-[#059669]" aria-hidden="true"></span>
          <span>Operating Income</span>
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-sm bg-[#E11D48]" aria-hidden="true"></span>
          <span>Operating Cost</span>
        </span>
      </div>

      @if (!rows().length) {
        <p class="py-6 text-center text-xs text-slate-600 font-medium">
          No trend periods available for the selected range.
        </p>
      } @else {
        <div class="space-y-4">
          @for (item of normalizedRows(); track item.period) {
            <div class="space-y-1.5">
              <div class="flex flex-wrap justify-between items-center gap-2 text-xs font-semibold text-slate-700">
                <span>{{ item.period }}</span>
                <div class="flex items-center gap-2 tabular-nums">
                  <span class="text-emerald-700 inline-flex items-center gap-1">
                    <span>In:</span>
                    <bm-money [amount]="item.income" size="0.85em" />
                  </span>
                  <span class="text-slate-300" aria-hidden="true">/</span>
                  <span class="text-rose-700 inline-flex items-center gap-1">
                    <span>Out:</span>
                    <bm-money [amount]="item.cost" size="0.85em" />
                  </span>
                </div>
              </div>

              <!-- Dual horizontal bars scaled against a single maxVal -->
              <div class="space-y-1">
                <div
                  class="h-2.5 overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  [attr.aria-label]="item.period + ' operating income bar'"
                >
                  <div
                    class="h-full rounded-full bg-[#059669] transition-all duration-500"
                    [style.width.%]="item.incomePct"
                  ></div>
                </div>
                <div
                  class="h-2.5 overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  [attr.aria-label]="item.period + ' operating cost bar'"
                >
                  <div
                    class="h-full rounded-full bg-[#E11D48] transition-all duration-500"
                    [style.width.%]="item.costPct"
                  ></div>
                </div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class IntelligentTrendChartComponent {
  readonly rows = input<IncomeVsCostRow[]>([]);

  readonly maxVal = computed(() =>
    Math.max(
      1,
      ...this.rows().flatMap((r) => [Math.max(0, Number(r.income) || 0), Math.max(0, Number(r.cost) || 0)]),
    ),
  );

  readonly normalizedRows = computed(() => {
    const max = this.maxVal();
    return this.rows().map((r) => {
      const incomeNum = Math.max(0, Number(r.income) || 0);
      const costNum = Math.max(0, Number(r.cost) || 0);
      return {
        period: r.period,
        income: r.income,
        cost: r.cost,
        incomePct: Math.min(100, (incomeNum / max) * 100),
        costPct: Math.min(100, (costNum / max) * 100),
      };
    });
  });
}
