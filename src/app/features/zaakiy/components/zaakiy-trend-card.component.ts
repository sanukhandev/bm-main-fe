import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmMoneyComponent } from '../../../shared/components/bm-money/bm-money.component';

export interface TrendPoint {
  period_start: string;
  label?: string;
  value: number | null;
  is_partial?: boolean;
}

@Component({
  selector: 'bm-zaakiy-trend-card',
  standalone: true,
  imports: [CommonModule, BmMoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-surface-200 bg-white p-4 space-y-3 shadow-2xs select-text">
      <!-- Trend Header -->
      <div class="flex items-center justify-between gap-2">
        <div>
          <h4 class="text-xs font-semibold text-ink">
            {{ trendData()['label'] || trendData()['metric'] || 'Verified Trend' }}
          </h4>
          <p class="text-[11px] text-slate-600 font-medium">
            Granularity: {{ trendData()['granularity'] || 'Period' }}
            @if (trendData()['as_of']) {
              · As of {{ trendData()['as_of'] }}
            }
          </p>
        </div>

        <span class="text-[10px] font-semibold text-brand-800 bg-brand-50 border border-brand-100 px-2 py-0.5 rounded-full">
          Verified Series
        </span>
      </div>

      <!-- Sparkline SVG chart -->
      @if (points().length >= 2) {
        <div class="relative w-full h-24 bg-surface-50 rounded-xl p-2 border border-surface-100 flex flex-col justify-end">
          <svg class="w-full h-full overflow-visible" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true">
            <!-- Background Grid lines -->
            <line x1="0" y1="20" x2="300" y2="20" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="2 2" />
            <line x1="0" y1="50" x2="300" y2="50" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="2 2" />

            <!-- Gradient area fill -->
            @if (svgPolylineArea()) {
              <polygon
                [attr.points]="svgPolylineArea()"
                [attr.fill]="'url(#' + gradientId + ')'"
                opacity="0.35"
              />
            }

            <!-- Trend Polyline -->
            @if (svgPolylinePoints()) {
              <polyline
                [attr.points]="svgPolylinePoints()"
                fill="none"
                stroke="#047857"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            }

            <!-- Data Point Circles -->
            @for (pt of calculatedCoords(); track pt.x + '-' + pt.y) {
              @if (pt.valid) {
                <circle
                  [attr.cx]="pt.x"
                  [attr.cy]="pt.y"
                  [attr.r]="pt.isLast ? 4.5 : 3"
                  [attr.fill]="pt.isLast ? '#DFFF62' : '#047857'"
                  [attr.stroke]="pt.isLast ? '#064E3B' : '#FFFFFF'"
                  stroke-width="1.5"
                />
              }
            }

            <defs>
              <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#10B981" />
                <stop offset="100%" stop-color="#ECFDF5" stop-opacity="0" />
              </linearGradient>
            </defs>
          </svg>

          <!-- Chart legend hint -->
          <div class="absolute bottom-1.5 right-2 text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#DFFF62] border border-[#064E3B]" aria-hidden="true"></span>
            <span>Latest</span>
          </div>
        </div>
      }

      <!-- Accessible Data Table -->
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left border-collapse" aria-label="Trend data points">
          <thead>
            <tr class="border-b border-surface-200 text-[11px] text-slate-600 uppercase tracking-wider font-semibold">
              <th scope="col" class="py-1.5 pr-2 font-medium">Period</th>
              <th scope="col" class="py-1.5 text-right font-medium">Value</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-surface-100">
            @for (pt of points(); track pt.period_start) {
              <tr class="hover:bg-surface-50/80 transition-colors">
                <td class="py-1.5 pr-2 text-slate-700 font-medium text-xs">
                  <span>{{ pt.label || pt.period_start }}</span>
                  @if (pt.is_partial) {
                    <span class="ml-1 text-[10px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      Partial
                    </span>
                  }
                </td>
                <td class="py-1.5 text-right font-semibold text-ink tabular-nums text-xs">
                  @if (pt.value === null || pt.value === undefined) {
                    Unavailable
                  } @else if (unitType() === 'currency') {
                    <bm-money [amount]="pt.value" size="0.85em" />
                  } @else {
                    {{ formatPointValue(pt.value) }}
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [],
})
export class ZaakiyTrendCardComponent {
  private static nextId = 0;

  readonly gradientId = `trendGradient-${++ZaakiyTrendCardComponent.nextId}`;
  readonly trendData = signal<Record<string, unknown>>({});

  @Input({ required: true })
  set trend(value: Record<string, unknown>) {
    this.trendData.set(value ?? {});
  }

  readonly unitType = computed<'currency' | 'percent' | 'days' | 'count'>(() => {
    const data = this.trendData();
    const rawUnit = String(data['unit'] || '').trim().toLowerCase();
    if (rawUnit === 'currency' || rawUnit === 'aed') return 'currency';
    if (rawUnit === 'percent' || rawUnit === '%' || rawUnit === 'percentage') return 'percent';
    if (rawUnit === 'days' || rawUnit === 'day') return 'days';
    if (rawUnit === 'count') return 'count';

    const metric = String(data['metric'] || '').toLowerCase();
    if (/percent|rate|ratio|occupancy/.test(metric)) return 'percent';
    if (/days/.test(metric)) return 'days';
    if (/count/.test(metric)) return 'count';
    if (/amount|revenue|balance|cash|rent|fee|cost|collected|outstanding|receivable/.test(metric)) {
      return 'currency';
    }
    return 'count';
  });

  readonly points = computed<TrendPoint[]>(() => {
    const raw = this.trendData()['points'];
    return Array.isArray(raw) ? (raw as TrendPoint[]) : [];
  });

  readonly calculatedCoords = computed<Array<{ x: number; y: number; valid: boolean; isLast: boolean }>>(() => {
    const pts = this.points();
    if (pts.length === 0) return [];

    const validValues = pts.map((p) => p.value).filter((v): v is number => v !== null && typeof v === 'number');
    if (validValues.length === 0) return [];

    const min = Math.min(...validValues);
    const max = Math.max(...validValues);
    const range = max - min === 0 ? 1 : max - min;

    const width = 300;
    const height = 80;
    const paddingY = 12;
    const drawHeight = height - paddingY * 2;

    return pts.map((p, idx) => {
      const x = (idx / (pts.length - 1 || 1)) * width;
      const valid = p.value !== null && typeof p.value === 'number';
      const normY = valid ? (p.value! - min) / range : 0;
      const y = height - paddingY - normY * drawHeight;
      return { x, y, valid, isLast: idx === pts.length - 1 };
    });
  });

  readonly svgPolylinePoints = computed<string>(() =>
    this.calculatedCoords()
      .filter((c) => c.valid)
      .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(' '),
  );

  readonly svgPolylineArea = computed<string>(() => {
    const coords = this.calculatedCoords().filter((c) => c.valid);
    if (coords.length < 2) return '';
    const firstX = coords[0].x.toFixed(1);
    const lastX = coords[coords.length - 1].x.toFixed(1);
    const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    return `${firstX},80 ${linePts} ${lastX},80`;
  });

  formatPointValue(value: number): string {
    const formatted = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
    const unit = this.unitType();
    if (unit === 'percent') return `${formatted}%`;
    if (unit === 'days') return `${formatted} days`;
    return formatted;
  }
}
