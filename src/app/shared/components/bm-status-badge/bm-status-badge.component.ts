import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';

const POSITIVE_STATUSES = new Set([
  'active',
  'approved',
  'commenced',
  'paid',
  'completed',
  'resolved',
  'occupied',
  'available',
  'inward',
  'credit',
  'owner',
  'posted',
  'cleared',
]);

const WARNING_STATUSES = new Set([
  'pending_approval',
  'pending',
  'in_progress',
  'open',
  'assigned',
  'cheque',
  'medium',
  'normal',
  'partially_paid',
  'deposited',
  'on_hold',
  'partially_occupied',
]);

const DANGER_STATUSES = new Set([
  'terminated',
  'inactive',
  'overdue',
  'defaulted',
  'cancelled',
  'urgent',
  'high',
  'outward',
  'debit',
  'under_maintenance',
  'unpaid',
  'void',
  'voided',
  'bounced',
  'suspended',
]);

const INFO_STATUSES = new Set([
  'tenant',
  'residential',
  'individual',
  'monthly',
  'quarterly',
  'bank_transfer',
  'apartment',
  'building',
  'flats',
  'villa',
  'low',
  'sent',
  'commercial',
  'residential_commercial',
  'organization',
  'semi_annual',
  'annual',
  'shop',
  'office',
  'warehouse',
  'bedspace',
  'labor_camp',
  'store',
  'workshop',
  'land',
  'garage',
  'converted',
]);

@Component({
  selector: 'bm-status-badge',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-1.5 px-2.5 h-[22px] rounded-full text-[11px] font-semibold capitalize border shadow-2xs whitespace-nowrap"
      [ngClass]="badgeClass()"
    >
      <span class="w-1.5 h-1.5 rounded-full" [ngClass]="dotClass()"></span>
      {{ formatLabel(status()) }}
    </span>
  `,
})
export class BmStatusBadgeComponent {
  readonly status = input.required<string>();

  readonly badgeClass = computed(() => {
    const s = (this.status() || '').toLowerCase();
    if (POSITIVE_STATUSES.has(s)) {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    if (WARNING_STATUSES.has(s)) {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (DANGER_STATUSES.has(s)) {
      return 'bg-rose-50 text-rose-800 border-rose-200';
    }
    if (INFO_STATUSES.has(s)) {
      return 'bg-blue-50 text-blue-800 border-blue-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  });

  readonly dotClass = computed(() => {
    const s = (this.status() || '').toLowerCase();
    if (POSITIVE_STATUSES.has(s)) {
      return 'bg-emerald-600';
    }
    if (WARNING_STATUSES.has(s)) {
      return 'bg-amber-600';
    }
    if (DANGER_STATUSES.has(s)) {
      return 'bg-rose-600';
    }
    if (INFO_STATUSES.has(s)) {
      return 'bg-blue-600';
    }
    return 'bg-slate-500';
  });

  formatLabel(val: string): string {
    if (!val) return '';
    return val.replace(/_/g, ' ');
  }
}
