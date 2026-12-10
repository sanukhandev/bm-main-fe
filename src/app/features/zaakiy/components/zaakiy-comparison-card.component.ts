import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmMoneyComponent } from '../../../shared/components/bm-money/bm-money.component';

@Component({
  selector: 'bm-zaakiy-comparison-card',
  standalone: true,
  imports: [CommonModule, BmMoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-surface-200 bg-white p-4 transition hover:shadow-xs select-text">
      <div class="flex items-center justify-between gap-2 mb-3">
        <span class="text-xs font-semibold text-ink">
          {{ comparison['label'] || comparison['metric'] || 'Metric Comparison' }}
        </span>
        @if (comparison['period_label']) {
          <span class="text-[11px] font-medium text-slate-600 bg-surface-100 px-2 py-0.5 rounded-full">
            {{ comparison['period_label'] }}
          </span>
        }
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
        <div class="bg-surface-50 p-2.5 rounded-xl border border-surface-100">
          <div class="text-[11px] text-slate-600 font-medium mb-0.5">Current</div>
          <div class="font-semibold text-ink text-sm tabular-nums">
            @if (unitType === 'currency' && parseNumeric(comparison['current_value']) !== null) {
              <bm-money [amount]="parseNumeric(comparison['current_value'])!" size="0.85em" />
            } @else {
              {{ formatVal(comparison['current_value']) }}
            }
          </div>
        </div>

        <div class="bg-surface-50 p-2.5 rounded-xl border border-surface-100">
          <div class="text-[11px] text-slate-600 font-medium mb-0.5">Previous</div>
          <div class="font-semibold text-slate-700 text-sm tabular-nums">
            @if (unitType === 'currency' && parseNumeric(comparison['comparison_value']) !== null) {
              <bm-money [amount]="parseNumeric(comparison['comparison_value'])!" size="0.85em" />
            } @else {
              {{ formatVal(comparison['comparison_value']) }}
            }
          </div>
        </div>

        <div class="col-span-2 sm:col-span-1 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex flex-col justify-center">
          <div class="text-[11px] text-slate-600 font-medium mb-0.5 flex items-center justify-between">
            <span>Change</span>
            <span
              class="text-slate-700 font-bold"
              role="img"
              [attr.aria-label]="isPositiveDelta ? 'Increased' : isNegativeDelta ? 'Decreased' : 'No change'"
            >
              @if (isPositiveDelta) {
                ↑
              } @else if (isNegativeDelta) {
                ↓
              } @else {
                →
              }
            </span>
          </div>
          <div class="font-semibold text-ink text-xs tabular-nums flex items-baseline flex-wrap gap-1">
            <span>
              @if (unitType === 'currency' && parseNumeric(comparison['absolute_delta']) !== null) {
                <bm-money [amount]="parseNumeric(comparison['absolute_delta'])!" sign="auto" size="0.85em" />
              } @else {
                {{ formatDelta(comparison['absolute_delta']) }}
              }
            </span>
            @if (formattedPctDelta !== null) {
              <span class="text-[11px] text-slate-600 font-medium">
                ({{ formattedPctDelta }})
              </span>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [],
})
export class ZaakiyComparisonCardComponent {
  @Input({ required: true }) comparison!: Record<string, unknown>;

  get unitType(): 'currency' | 'percent' | 'days' | 'count' {
    const rawUnit = String(this.comparison['unit'] || '').trim().toLowerCase();
    if (rawUnit === 'currency' || rawUnit === 'aed') return 'currency';
    if (rawUnit === 'percent' || rawUnit === '%' || rawUnit === 'percentage') return 'percent';
    if (rawUnit === 'days' || rawUnit === 'day') return 'days';
    if (rawUnit === 'count') return 'count';

    const metric = String(this.comparison['metric'] || '').toLowerCase();
    if (/percent|rate|ratio|occupancy/.test(metric)) return 'percent';
    if (/days/.test(metric)) return 'days';
    if (/count/.test(metric)) return 'count';
    if (/amount|revenue|balance|cash|rent|fee|cost|collected|outstanding|receivable/.test(metric)) {
      return 'currency';
    }
    return 'count';
  }

  parseNumeric(val: unknown): number | null {
    if (val === null || val === undefined || val === '') return null;
    const num = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
    return Number.isNaN(num) ? null : num;
  }

  formatVal(val: unknown): string {
    if (val === null || val === undefined) return '—';
    const num = this.parseNumeric(val);
    if (num === null) return String(val);
    const formatted = num.toLocaleString('en-US', { maximumFractionDigits: 2 });
    if (this.unitType === 'percent') return `${formatted}%`;
    if (this.unitType === 'days') return `${formatted} days`;
    return formatted;
  }

  formatDelta(val: unknown): string {
    if (val === null || val === undefined) return '—';
    const num = this.parseNumeric(val);
    if (num === null) return String(val);
    const sign = num > 0 ? '+' : num < 0 ? '-' : '';
    const formatted = Math.abs(num).toLocaleString('en-US', { maximumFractionDigits: 2 });
    if (this.unitType === 'percent') return `${sign}${formatted}%`;
    if (this.unitType === 'days') return `${sign}${formatted} days`;
    return `${sign}${formatted}`;
  }

  get isPositiveDelta(): boolean {
    const delta = this.parseNumeric(this.comparison['absolute_delta']);
    return delta !== null && delta > 0;
  }

  get isNegativeDelta(): boolean {
    const delta = this.parseNumeric(this.comparison['absolute_delta']);
    return delta !== null && delta < 0;
  }

  get formattedPctDelta(): string | null {
    const pct = this.parseNumeric(this.comparison['percentage_delta']);
    if (pct === null) return null;
    const rounded = Number(pct.toFixed(1));
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${rounded}%`;
  }
}
