import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ZaakiyActionProposal } from '../../../core/api/zaakiy-api.service';
import { formatUaeDateTime } from '../../../shared/utils/uae-formatters';

@Component({
  selector: 'bm-zaakiy-action-proposal-card',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="rounded-2xl border p-4 space-y-3.5 transition-all select-text"
      [ngClass]="{
        'bg-white border-slate-200/90': effectiveStatus === 'pending',
        'bg-emerald-50/50 border-emerald-200/80': effectiveStatus === 'executed',
        'bg-slate-50/80 border-slate-200/70': effectiveStatus === 'rejected' || effectiveStatus === 'expired'
      }"
    >
      <!-- Header -->
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-1 min-w-0">
          <div class="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
            <span
              class="w-2 h-2 rounded-full shrink-0"
              [ngClass]="{
                'bg-amber-500': proposal.risk_level === 'high' && effectiveStatus === 'pending',
                'bg-emerald-500': (proposal.risk_level !== 'high' && effectiveStatus === 'pending') || effectiveStatus === 'executed',
                'bg-slate-500': effectiveStatus === 'rejected' || effectiveStatus === 'expired'
              }"
              aria-hidden="true"
            ></span>
            <span>
              @if (effectiveStatus === 'executed') {
                Executed
              } @else if (effectiveStatus === 'rejected') {
                Cancelled
              } @else if (effectiveStatus === 'expired') {
                Expired
              } @else {
                Review before executing
              }
            </span>
            @if (proposal.risk_level === 'high') {
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-200">
                High Risk
              </span>
            }
            @if (proposal.branch_name) {
              <span class="text-slate-500" aria-hidden="true">·</span>
              <span>{{ proposal.branch_name }}</span>
            }
            @if (effectiveStatus === 'pending' && formattedExpiresAt) {
              <span class="text-slate-500" aria-hidden="true">·</span>
              <span class="tabular-nums">Expires {{ formattedExpiresAt }}</span>
            }
          </div>
          <h4 class="text-sm font-semibold text-slate-900">
            {{ proposal.title || 'Proposed ERP Action' }}
          </h4>
          @if (proposal.summary) {
            <p class="text-xs text-slate-600 leading-relaxed">{{ proposal.summary }}</p>
          }
        </div>
      </div>

      <!-- Key/Value Context Summary -->
      @if (proposal.fields?.length) {
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 py-2.5 border-y border-slate-100 text-xs">
          @for (field of proposal.fields; track field.key) {
            <div class="min-w-0">
              <div class="text-[11px] text-slate-600">{{ field.label }}</div>
              <div class="font-medium text-slate-900 truncate">{{ field.value }}</div>
            </div>
          }
        </div>
      }

      <!-- Form wrapping Editable Fields & Actions -->
      @if (effectiveStatus === 'pending') {
        <form (ngSubmit)="emitConfirm()" class="space-y-3.5">
          @if (proposal.editable_fields?.length) {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              @for (field of proposal.editable_fields; track field.key) {
                <label class="block space-y-1" [class.sm:col-span-2]="field.type === 'textarea'">
                  <span class="text-[11px] font-medium text-slate-600">{{ field.label }}</span>
                  @if (field.type === 'select') {
                    <select
                      [value]="fieldValue(field.key)"
                      [disabled]="submitting"
                      (change)="onFieldChange(field.key, $any($event.target).value)"
                      class="bm-input !h-9 text-base sm:!text-xs"
                    >
                      @for (opt of field.options || []; track opt) {
                        <option [value]="opt">{{ opt }}</option>
                      }
                    </select>
                  } @else if (field.type === 'textarea') {
                    <textarea
                      rows="2"
                      [value]="fieldValue(field.key)"
                      [disabled]="submitting"
                      (input)="onFieldChange(field.key, $any($event.target).value)"
                      class="bm-input !min-h-[68px] text-base sm:!text-xs"
                    ></textarea>
                  } @else {
                    <input
                      [type]="field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'"
                      [step]="field.type === 'number' ? '0.01' : null"
                      [value]="fieldValue(field.key)"
                      [disabled]="submitting"
                      (input)="onFieldChange(field.key, $any($event.target).value)"
                      class="bm-input !h-9 text-base sm:!text-xs"
                    />
                  }
                </label>
              }
            </div>
          }

          <!-- Inline Error -->
          @if (errorMessage) {
            <div
              role="alert"
              class="rounded-xl bg-rose-50 border border-rose-200/80 text-rose-800 px-3 py-2 text-xs font-medium"
            >
              {{ errorMessage }}
            </div>
          }

          <!-- Footer Actions -->
          <div class="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              [disabled]="submitting"
              (click)="onReject.emit(proposal.proposal_id)"
              class="bm-btn bm-btn-secondary !min-h-9 !h-9 !px-3.5 !text-xs !rounded-full"
            >
              Reject
            </button>
            <button
              type="submit"
              [disabled]="submitting"
              class="bm-btn bm-btn-primary hover:!bg-emerald-700 !min-h-9 !h-9 !px-4 !text-xs !rounded-full"
            >
              {{ submitting ? 'Executing...' : 'Confirm & Execute' }}
            </button>
          </div>
        </form>
      } @else {
        @if (errorMessage) {
          <div
            role="alert"
            class="rounded-xl bg-rose-50 border border-rose-200/80 text-rose-800 px-3 py-2 text-xs font-medium"
          >
            {{ errorMessage }}
          </div>
        }

        @if (effectiveStatus === 'executed') {
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span class="text-xs font-medium text-emerald-800">
              {{ proposal.result_label || 'Action executed successfully' }}
            </span>
            @if (proposal.result_route) {
              <button
                type="button"
                (click)="onNavigate.emit(proposal.result_route)"
                class="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded cursor-pointer"
              >
                <span>Open Record</span>
                <span aria-hidden="true">→</span>
              </button>
            }
          </div>
        } @else if (effectiveStatus === 'rejected') {
          <div class="text-xs text-slate-600">
            Cancelled. No ERP records were changed.
          </div>
        } @else {
          <div class="text-xs text-slate-600">
            Expired before confirmation. Ask Zaakiy to prepare a fresh proposal.
          </div>
        }
      }
    </div>
  `,
  styles: [],
})
export class ZaakiyActionProposalCardComponent implements OnInit, OnChanges, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  @Input({ required: true }) proposal!: ZaakiyActionProposal;
  @Input() submitting = false;
  @Input() errorMessage: string | null = null;

  @Output() onConfirm = new EventEmitter<{ proposalId: string; overrides: Record<string, unknown> }>();
  @Output() onReject = new EventEmitter<string>();
  @Output() onNavigate = new EventEmitter<string>();

  draftValues: Record<string, string> = {};
  private initialValues: Record<string, string> = {};
  private initializedProposalId: string | null = null;
  private expiredByClock = signal(false);

  ngOnInit(): void {
    this.syncInitialValues();
    this.scheduleExpiryCheck();
  }

  ngOnChanges(): void {
    this.syncInitialValues();
    this.scheduleExpiryCheck();
    this.cdr.markForCheck();
  }

  ngOnDestroy(): void {
    this.clearExpiryTimer();
  }

  get effectiveStatus(): 'pending' | 'executed' | 'rejected' | 'expired' {
    const status = this.proposal?.status ?? 'pending';
    if (status !== 'pending') return status;
    return this.expiredByClock() ? 'expired' : 'pending';
  }

  get formattedExpiresAt(): string | null {
    if (!this.proposal?.expires_at) return null;
    const formatted = formatUaeDateTime(this.proposal.expires_at);
    return formatted === '—' ? null : formatted;
  }

  fieldValue(key: string): string {
    return this.draftValues[key] ?? '';
  }

  onFieldChange(key: string, value: string): void {
    this.draftValues[key] = value;
  }

  emitConfirm(): void {
    if (this.submitting || this.effectiveStatus !== 'pending') return;
    const fieldTypes = new Map(
      (this.proposal.editable_fields || []).map((f) => [f.key, f.type]),
    );
    const overrides: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(this.draftValues)) {
      if (value !== this.initialValues[key]) {
        if (fieldTypes.get(key) === 'number' && value.trim() !== '') {
          const parsed = Number(value);
          overrides[key] = Number.isNaN(parsed) ? value : parsed;
        } else {
          overrides[key] = value;
        }
      }
    }
    this.onConfirm.emit({
      proposalId: this.proposal.proposal_id,
      overrides,
    });
  }

  private syncInitialValues(): void {
    if (!this.proposal || this.initializedProposalId === this.proposal.proposal_id) {
      return;
    }
    this.initializedProposalId = this.proposal.proposal_id;
    const initial: Record<string, string> = {};
    for (const field of this.proposal.editable_fields || []) {
      initial[field.key] = field.value === null || field.value === undefined ? '' : String(field.value);
    }
    this.initialValues = initial;
    this.draftValues = { ...initial };
  }

  private scheduleExpiryCheck(): void {
    this.clearExpiryTimer();
    if (!this.proposal || (this.proposal.status ?? 'pending') !== 'pending' || !this.proposal.expires_at) {
      this.expiredByClock.set(false);
      return;
    }
    const expiresMs = Date.parse(this.proposal.expires_at);
    if (Number.isNaN(expiresMs)) {
      this.expiredByClock.set(false);
      return;
    }
    const remainingMs = expiresMs - Date.now();
    if (remainingMs <= 0) {
      this.expiredByClock.set(true);
      return;
    }
    this.expiredByClock.set(false);
    // Cap timeout delay to prevent 32-bit signed int overflow
    const delay = Math.min(remainingMs, 2_147_483_647);
    this.expiryTimer = setTimeout(() => {
      this.expiredByClock.set(true);
      this.cdr.markForCheck();
    }, delay);
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}
