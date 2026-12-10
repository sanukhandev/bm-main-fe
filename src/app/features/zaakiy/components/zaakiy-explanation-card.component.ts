import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmMoneyComponent } from '../../../shared/components/bm-money/bm-money.component';

@Component({
  selector: 'bm-zaakiy-explanation-card',
  standalone: true,
  imports: [CommonModule, BmMoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-surface-200 bg-white p-4 space-y-3 shadow-2xs select-text">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h4 class="text-xs font-semibold text-ink">
            {{ explanation['title'] || explanation['label'] || 'Measured drivers' }}
          </h4>
          <p class="text-[11px] text-slate-600 font-medium">
            Deterministic backend attribution
          </p>
        </div>
        <span class="text-[10px] font-semibold text-brand-700 bg-brand-50 border border-brand-100 px-2 py-0.5 rounded-full">
          Verified Analysis
        </span>
      </div>

      <div class="space-y-1.5 text-xs">
        @for (driver of drivers; track driver['key'] || driver['label'] || $index) {
          <div class="flex items-center justify-between gap-3 p-2 rounded-xl bg-surface-50 border border-surface-100 hover:bg-surface-100/60 transition">
            <span class="font-medium text-slate-800 text-xs truncate">
              {{ driver['label'] || driver['key'] || 'Contributor' }}
            </span>
            <span
              class="font-semibold text-xs tabular-nums shrink-0"
              [class.text-emerald-700]="isPositive(driver['absolute_delta'])"
              [class.text-rose-700]="isNegative(driver['absolute_delta'])"
              [class.text-slate-700]="!isPositive(driver['absolute_delta']) && !isNegative(driver['absolute_delta'])"
            >
              @if (unitType === 'currency' && parseNumeric(driver['absolute_delta']) !== null) {
                <bm-money [amount]="parseNumeric(driver['absolute_delta'])!" sign="auto" size="0.85em" />
              } @else {
                {{ formatDelta(driver['absolute_delta']) }}
              }
            </span>
          </div>
        }

        @if (explanation['residual_delta'] !== undefined && explanation['residual_delta'] !== null) {
          <div class="flex items-center justify-between gap-3 p-2 rounded-xl bg-slate-50/80 border border-dashed border-slate-200 text-xs text-slate-600 mt-2">
            <span class="font-medium italic text-[11px]">Other contributors</span>
            <span class="font-semibold tabular-nums text-slate-700">
              @if (unitType === 'currency' && parseNumeric(explanation['residual_delta']) !== null) {
                <bm-money [amount]="parseNumeric(explanation['residual_delta'])!" sign="auto" size="0.85em" />
              } @else {
                {{ formatDelta(explanation['residual_delta']) }}
              }
            </span>
          </div>
        }
      </div>
    </div>
  `,
  styles: [],
})
export class ZaakiyExplanationCardComponent {
  @Input({ required: true }) explanation!: Record<string, unknown>;

  get drivers(): Array<Record<string, unknown>> {
    return Array.isArray(this.explanation['drivers'])
      ? (this.explanation['drivers'] as Array<Record<string, unknown>>)
      : [];
  }

  get unitType(): 'currency' | 'percent' | 'days' | 'count' {
    const rawUnit = String(this.explanation['unit'] || '').trim().toLowerCase();
    if (rawUnit === 'currency' || rawUnit === 'aed') return 'currency';
    if (rawUnit === 'percent' || rawUnit === '%' || rawUnit === 'percentage') return 'percent';
    if (rawUnit === 'days' || rawUnit === 'day') return 'days';
    if (rawUnit === 'count') return 'count';

    const metric = String(this.explanation['metric'] || '').toLowerCase();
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

  isPositive(val: unknown): boolean {
    const num = this.parseNumeric(val);
    return num !== null && num > 0;
  }

  isNegative(val: unknown): boolean {
    const num = this.parseNumeric(val);
    return num !== null && num < 0;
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
}
