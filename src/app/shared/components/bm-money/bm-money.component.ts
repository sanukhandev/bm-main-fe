import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatMoney } from '../../utils/uae-formatters';

@Component({
  selector: 'bm-money',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <span class="inline-flex items-center gap-1 tabular-nums">
      @if (signPrefix()) {
        <span>{{ signPrefix() }}</span>
      }
      @if (isAed()) {
        <dirham-symbol
          [attr.size]="size()"
          [attr.weight]="weight()"
          [class]="'select-none shrink-0 ' + symbolClass()"
          aria-hidden="true"
        ></dirham-symbol>
      } @else {
        <span>{{ currency() }}</span>
      }
      <span>{{ formattedAmount() }}</span>
    </span>
  `,
})
export class BmMoneyComponent {
  readonly amount = input<string | number | null | undefined>(0);
  readonly currency = input<string>('AED');
  readonly size = input<string>('0.9em');
  readonly weight = input<'normal' | 'bold'>('bold');
  readonly sign = input<'none' | 'auto' | 'plus' | 'minus'>('none');
  readonly symbolClass = input<string>('');

  readonly numericAmount = computed(() => {
    const val = this.amount();
    const num = typeof val === 'number' ? val : Number(val || 0);
    return Number.isNaN(num) ? 0 : num;
  });

  readonly isAed = computed(() => (this.currency() || 'AED').toUpperCase() === 'AED');

  readonly signPrefix = computed(() => {
    const mode = this.sign();
    if (mode === 'plus') return '+';
    if (mode === 'minus') return '-';
    if (mode === 'auto') {
      const num = this.numericAmount();
      if (num > 0) return '+';
      if (num < 0) return '-';
    }
    return '';
  });

  readonly formattedAmount = computed(() =>
    this.signPrefix() ? formatMoney(Math.abs(this.numericAmount())) : formatMoney(this.amount()),
  );
}
