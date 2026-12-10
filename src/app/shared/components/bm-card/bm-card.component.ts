import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'bm-card',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="bm-card p-6 border border-slate-200"
      [ngClass]="
        variant === 'gradient'
          ? 'bg-gradient-to-br from-white via-emerald-50/20 to-slate-50'
          : 'bg-white'
      "
    >
      @if (title) {
        <div class="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 class="text-xs font-semibold uppercase tracking-[0.08em] text-slate-900">
            {{ title }}
          </h3>
          <ng-content select="[card-action]"></ng-content>
        </div>
      }
      <ng-content></ng-content>
    </div>
  `,
})
export class BmCardComponent {
  @Input() title?: string;
  @Input() variant: 'default' | 'gradient' = 'default';
}
