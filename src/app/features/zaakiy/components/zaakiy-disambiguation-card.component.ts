import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ZaakiyDisambiguationCandidate } from '../../../core/api/zaakiy-api.service';
import { BmStatusBadgeComponent } from '../../../shared/components/bm-status-badge/bm-status-badge.component';

@Component({
  selector: 'bm-zaakiy-disambiguation-card',
  standalone: true,
  imports: [CommonModule, BmStatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rounded-2xl border border-slate-200/80 bg-white overflow-hidden select-text">
      <div class="px-3.5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2 text-xs">
        <span class="font-medium text-slate-700">Which record did you mean?</span>
        @if (query) {
          <span class="text-[11px] text-slate-600">"{{ query }}"</span>
        }
      </div>

      <div class="divide-y divide-slate-100">
        @for (candidate of candidates; track candidateKey(candidate)) {
          <button
            type="button"
            [disabled]="selectedKey() !== null"
            (click)="selectCandidate(candidate)"
            class="w-full text-left px-3.5 py-2.5 transition flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 group"
            [ngClass]="{
              'bg-emerald-50/80 cursor-default': selectedKey() === candidateKey(candidate),
              'opacity-60 cursor-not-allowed': selectedKey() !== null && selectedKey() !== candidateKey(candidate),
              'hover:bg-slate-50 cursor-pointer': selectedKey() === null
            }"
          >
            <div class="min-w-0 space-y-0.5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-medium text-slate-900 truncate">{{ candidate.label }}</span>
                @if (candidate.code) {
                  <span class="font-mono text-[11px] text-slate-700 bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 rounded shrink-0">
                    {{ candidate.code }}
                  </span>
                }
                @if (candidate.status) {
                  <bm-status-badge [status]="candidate.status" />
                }
              </div>
              @if (candidate.subtitle) {
                <div class="text-[11px] text-slate-600 truncate">{{ candidate.subtitle }}</div>
              }
            </div>
            <span
              class="text-xs transition shrink-0"
              [ngClass]="
                selectedKey() === candidateKey(candidate)
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-500 group-hover:text-emerald-700'
              "
              aria-hidden="true"
            >
              {{ selectedKey() === candidateKey(candidate) ? '✓' : '→' }}
            </span>
          </button>
        }
      </div>
    </div>
  `,
  styles: [],
})
export class ZaakiyDisambiguationCardComponent {
  @Input() query?: string;
  @Input({ required: true }) candidates: ZaakiyDisambiguationCandidate[] = [];
  @Output() onSelectPrompt = new EventEmitter<string>();

  readonly selectedKey = signal<string | null>(null);

  candidateKey(candidate: ZaakiyDisambiguationCandidate): string {
    return `${candidate.type}:${candidate.id}`;
  }

  selectCandidate(candidate: ZaakiyDisambiguationCandidate): void {
    if (this.selectedKey() !== null) return;
    this.selectedKey.set(this.candidateKey(candidate));
    const prompt =
      candidate.follow_up_prompt ||
      `Tell me about ${candidate.type} #${candidate.id} (${candidate.label})`;
    this.onSelectPrompt.emit(prompt);
  }
}
