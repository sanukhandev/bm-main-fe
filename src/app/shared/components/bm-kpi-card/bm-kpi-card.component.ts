import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BmMoneyComponent } from '../bm-money/bm-money.component';

export type KpiIconType =
  | 'owners'
  | 'tenants'
  | 'properties'
  | 'owner_agreements'
  | 'tenant_agreements'
  | 'inward'
  | 'outward'
  | 'petty_cash'
  | 'receivable'
  | 'payable';

@Component({
  selector: 'bm-kpi-card',
  standalone: true,
  imports: [CommonModule, BmMoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="rounded-xl p-5 border shadow-xs transition-all duration-200 flex flex-col justify-between h-full relative group"
      [ngClass]="cardClass"
    >
      <div>
        <div class="flex items-center justify-between gap-2 mb-3">
          <div class="flex items-center gap-2 min-w-0">
            @if (icon) {
              <span
                class="w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0"
                [ngClass]="iconBadgeClass"
                aria-hidden="true"
              >
                @switch (icon) {
                  @case ('owners') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  }
                  @case ('tenants') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  }
                  @case ('properties') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4" />
                    </svg>
                  }
                  @case ('owner_agreements') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  }
                  @case ('tenant_agreements') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  }
                  @case ('inward') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                    </svg>
                  }
                  @case ('outward') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M5 10l7-7m0 0l7 7m-7-7v18" />
                    </svg>
                  }
                  @case ('petty_cash') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  }
                  @case ('receivable') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  }
                  @case ('payable') {
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  }
                }
              </span>
            }

            <span
              class="text-[10px] font-semibold uppercase tracking-[0.08em] truncate"
              [class.text-slate-300]="variant === 'featured'"
              [class.text-emerald-800]="variant === 'soft'"
              [class.text-slate-600]="variant === 'default'"
            >
              {{ label }}
            </span>
          </div>

          @if (badgeText) {
            <span
              class="px-2 py-0.5 rounded text-[10px] font-semibold shrink-0"
              [class.bg-white/15]="variant === 'featured'"
              [class.text-white]="variant === 'featured'"
              [class.bg-emerald-100]="variant !== 'featured'"
              [class.text-emerald-800]="variant !== 'featured'"
            >
              {{ badgeText }}
            </span>
          }
        </div>

        <div
          class="text-3xl lg:text-4xl font-semibold tabular-nums tracking-tight my-1"
          [class.text-white]="variant === 'featured'"
          [class.text-[#0F172A]]="variant !== 'featured'"
        >
          @if (isMoney) {
            <bm-money [amount]="value" />
          } @else {
            {{ value }}
          }
        </div>
      </div>

      @if (subtext) {
        <p
          class="text-xs mt-3 font-normal"
          [class.text-slate-300]="variant === 'featured'"
          [class.text-slate-600]="variant !== 'featured'"
        >
          {{ subtext }}
        </p>
      }
    </div>
  `,
})
export class BmKpiCardComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) value!: string | number;
  @Input() subtext?: string;
  @Input() badgeText?: string;
  @Input() icon?: KpiIconType;
  @Input() variant: 'default' | 'featured' | 'soft' = 'default';
  @Input() isMoney = false;

  get cardClass(): string {
    switch (this.variant) {
      case 'featured':
        return 'bg-[#0F172A] text-white border-slate-800 hover:border-slate-700';
      case 'soft':
        return 'bg-emerald-50/60 border-emerald-200/80 hover:border-emerald-300';
      default:
        return 'bg-white border-slate-200 hover:border-emerald-700/30';
    }
  }

  get iconBadgeClass(): string {
    switch (this.variant) {
      case 'featured':
        return 'bg-white/10 text-emerald-300';
      case 'soft':
        return 'bg-emerald-100 text-emerald-700';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  }
}
